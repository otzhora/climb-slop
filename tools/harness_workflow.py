"""Work item records and the lifecycle rules shared by the CLI and Git checks."""

import hashlib
import json
import re
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory

from harness_records import ITEMS, ITEM_FILES, HarnessError, next_name, record_id, single_line, title_for

PHASES = {
    "intent": None,
    "specified": "spec.md",
    "planned": "plan.md",
    "implemented": "log.md",
    "reviewed": "review.md",
    "verified": "verify.md",
    "done": "log.md",
}
PASS_MARKERS = {"reviewed": "- [x] Review passed", "verified": "- [x] Verification passed"}
SOURCES = ("measured", "estimated", "unavailable")
REQUIRED_TASK_FIELDS = ("Outcome", "Scope and context", "Checks and return")
CRITERION = r"^- (AC-[1-9][0-9]*) — \S"


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def valid_id(value):
    if not isinstance(value, str) or not re.fullmatch(r"WI-[1-9][0-9]*", value):
        raise HarnessError("Expected a work item ID such as WI-1.")
    return value


def read_json(raw, collection):
    data = json.loads(raw)
    if not isinstance(data, dict) or type(data.get("schema")) is not int or data["schema"] != 1:
        raise HarnessError("Expected a schema 1 record.")
    if not isinstance(data.get(collection), list):
        raise HarnessError(f"Expected a {collection} list.")
    fields = {"schema", collection}
    if collection == "history":
        fields |= {"id", "intent"}
    if set(data) != fields:
        raise HarnessError(f"Unexpected top-level fields in the {collection} record.")
    return data


def write_json(path, data):
    temporary = None
    try:
        with NamedTemporaryFile(mode="w", encoding="utf-8", newline="\n", dir=path.parent,
                                prefix=".record-", delete=False) as handle:
            temporary = Path(handle.name)
            handle.write(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
        temporary.replace(path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


@contextmanager
def item_lock(root, name):
    directory = root / ITEMS
    if not directory.is_dir():
        raise HarnessError("Initialize the project with `init` before creating records.")
    lock = directory / f".harness-{name}.lock"
    try:
        handle = lock.open("x", encoding="utf-8")
    except FileExistsError as error:
        raise HarnessError(f"{name} is locked. Retry after the other harness command exits.") from error
    try:
        with handle:
            handle.write(timestamp() + "\n")
        yield
    finally:
        lock.unlink()


def clean(text):
    return re.sub(r"<!--.*?-->", "", text, flags=re.DOTALL).strip()


def sections(raw, heading):
    """Return exact matched headings and bodies, excluding headings inside fences."""
    found = []
    fence = ""
    active = None
    for line in raw.splitlines():
        marker = re.match(r"^ {0,3}(`{3,}|~{3,})(.*)$", line)
        if fence:
            if marker and marker[1].startswith(fence) and not marker[2].strip():
                fence = ""
        elif marker:
            fence = marker[1]
        else:
            match = re.fullmatch(heading, line.rstrip())
            if match:
                active = []
                found.append((match.groups(), active))
                continue
        if active is not None:
            active.append(line)
    return [(fields, clean("\n".join(lines))) for fields, lines in found]


def task_units(raw):
    tasks = {}
    for (identifier, title), body in sections(raw, r"## (TASK-[1-9][0-9]*) — (.+)"):
        if identifier in tasks:
            raise HarnessError(f"Duplicate {identifier} in plan.md.")
        fields = sections(body, r"### (Outcome|Scope and context|Checks and return)")
        if tuple(name for (name,), _ in fields) != REQUIRED_TASK_FIELDS or any(not value for _, value in fields):
            raise HarnessError(f"{identifier} needs Outcome, Scope and context, and Checks and return sections.")
        tasks[identifier] = f"## {identifier} — {title}\n\n{body}\n"
    if not tasks:
        raise HarnessError("plan.md needs at least one numbered TASK section.")
    return tasks


def log_entries(raw):
    entries = sections(raw, r"## (LOG-[1-9][0-9]*) — (.+)")
    expected = [f"LOG-{number}" for number in range(1, len(entries) + 1)]
    if [fields[0] for fields, _ in entries] != expected:
        raise HarnessError("Log entries must be numbered in order starting at LOG-1.")
    for (identifier, _), body in entries:
        for field in ("When", "Actor", "Action", "Rationale", "Evidence"):
            if not re.search(rf"^- {field} — \S", body, re.MULTILINE):
                raise HarnessError(f"{identifier} needs a {field} field.")
        when = re.search(r"^- When — (.+)$", body, re.MULTILINE)
        check_timestamp(when[1].strip())
    return entries


def evidence_hash(phase, files, intent):
    if phase == "intent":
        body = clean(intent)
    else:
        raw = files[PHASES[phase]]
        body = clean("\n".join(raw.splitlines()[1:]))
    if phase == "specified":
        criteria = re.findall(CRITERION, body, re.MULTILINE)
        if not criteria or len(set(criteria)) != len(criteria):
            raise HarnessError("spec.md needs uniquely numbered acceptance criteria such as `- AC-1 — …`.")
    if phase == "planned":
        task_units(body)
    if phase in ("implemented", "done"):
        expected = "Implementation" if phase == "implemented" else "Handoff"
        receipts = [(identifier, entry) for (identifier, title), entry in log_entries(raw) if title == expected]
        if not receipts:
            raise HarnessError(f"Record an entry such as `## LOG-1 — {expected}` in log.md.")
        identifier, entry = receipts[-1]
        body = f"{identifier}\n{entry}"
    marker = PASS_MARKERS.get(phase)
    if marker:
        status, _, body = body.partition("\n")
        if status.strip() != marker:
            raise HarnessError(f"Put `{marker}` first under the title in {PHASES[phase]}.")
    if phase == "verified":
        missing = set(re.findall(CRITERION, clean(files["spec.md"]), re.MULTILINE)) - set(
            re.findall(CRITERION, body, re.MULTILINE)
        )
        if missing:
            raise HarnessError("Record verification results for " + ", ".join(sorted(missing)) + ".")
    if not body.strip():
        raise HarnessError(f"Write evidence in {PHASES[phase]}.")
    return hashlib.sha256(body.strip().encode("utf-8")).hexdigest()


def event(action, phase, note, evidence=None):
    entry = {"action": action, "phase": phase, "at": timestamp(), "note": note}
    if evidence is not None:
        entry["evidence"] = evidence
    return entry


def check_timestamp(value):
    if not isinstance(value, str) or datetime.fromisoformat(value).utcoffset() != timezone.utc.utcoffset(None):
        raise HarnessError("Timestamps must be ISO 8601 UTC values.")


def replay(state, item_id):
    if state.get("id") != item_id:
        raise HarnessError("state.json ID must match its folder.")
    phases = list(PHASES)
    phase = None
    blocked = None
    accepted = {}
    last_evidence = {}
    for entry in state["history"]:
        if not isinstance(entry, dict) or set(entry) - {"action", "phase", "at", "note", "evidence"}:
            raise HarnessError("Invalid lifecycle event fields.")
        check_timestamp(entry.get("at"))
        note = entry.get("note")
        if not isinstance(note, str) or not note.strip():
            raise HarnessError("Every lifecycle event needs a note.")
        action, target = entry.get("action"), entry.get("phase")
        if not isinstance(target, str) or target not in PHASES:
            raise HarnessError("Unknown lifecycle phase.")
        if action in ("create", "advance"):
            expected = next_phase(phase)
            if blocked or target != expected or (action == "create") != (phase is None):
                raise HarnessError(f"Cannot {action} from {phase} to {target}.")
            proof = entry.get("evidence")
            if not isinstance(proof, str) or not re.fullmatch(r"[a-f0-9]{64}", proof):
                raise HarnessError(f"The {target} event needs an evidence hash.")
            if proof == last_evidence.get(target):
                raise HarnessError(f"Refresh the {PHASES[target]} evidence after rework.")
            accepted[target] = last_evidence[target] = proof
            phase = target
            continue
        if "evidence" in entry or phase is None or phase == "done":
            raise HarnessError(f"Cannot {action} from {phase}.")
        if action == "rework" and not blocked and phases.index(target) < phases.index(phase):
            phase = target
            accepted = {key: proof for key, proof in accepted.items() if phases.index(key) <= phases.index(target)}
        elif action == "block" and target == phase and not blocked:
            blocked = note
        elif action == "unblock" and target == phase and blocked:
            blocked = None
        else:
            raise HarnessError(f"Cannot {action} from {phase} to {target}.")
    if phase is None:
        raise HarnessError("Lifecycle history is empty.")
    return phase, blocked, accepted


def next_phase(phase):
    phases = [None, *PHASES, None]
    return phases[phases.index(phase) + 1]


def check_evidence(files, intent, accepted):
    for phase, proof in accepted.items():
        if evidence_hash(phase, files, intent) != proof:
            if phase == "intent":
                raise HarnessError("Recorded intent changed. Capture revised scope in spec.md or open a new intent.")
            raise HarnessError(f"Accepted evidence for {phase} changed. Rework to {previous_phase(phase)} first.")


def previous_phase(phase):
    phases = list(PHASES)
    return phases[phases.index(phase) - 1]


def validate_usage(usage):
    seen = set()
    fields = {"run", "role", "model", "phase", "source", "input", "cached_input", "output", "at"}
    for record in usage["runs"]:
        if not isinstance(record, dict) or set(record) != fields:
            raise HarnessError("Invalid usage entry fields.")
        if any(not isinstance(record[key], str) or not record[key].strip() for key in ("run", "role", "model")):
            raise HarnessError("Usage entries need a run ID, role and model.")
        if record["run"] in seen:
            raise HarnessError(f"Duplicate usage run {record['run']}.")
        seen.add(record["run"])
        check_timestamp(record["at"])
        if not isinstance(record["phase"], str) or record["phase"] not in PHASES or record["source"] not in SOURCES:
            raise HarnessError("Invalid usage phase or source.")
        counts = [record[key] for key in ("input", "cached_input", "output")]
        if any(value is not None and (type(value) is not int or value < 0) for value in counts):
            raise HarnessError("Token counts must be nonnegative integers or unknown.")
        incoming, cached, outgoing = counts
        if cached is not None and (incoming is None or cached > incoming):
            raise HarnessError("Cached input must be a subset of input tokens.")
        if (record["source"] == "unavailable") != (incoming is None and outgoing is None):
            raise HarnessError("Use unavailable exactly when both input and output counts are unknown.")


def create_item(root, records, slug, title, intent_id):
    name = next_name(records["WI"], "WI", slug)
    item_id = record_id(name, "WI")
    title = single_line(title, "title")
    intent_name = records["INT"].get(intent_id)
    if intent_name is None:
        raise HarnessError(f"Unknown intent {intent_id}. Create it with `intent` first.")
    intent_path = root / "docs/idea/intents" / intent_name
    proof = evidence_hash("intent", {}, intent_path.read_text(encoding="utf-8"))
    history = [event("create", "intent", f"Linked {intent_id}", proof)]
    directory = root / ITEMS / name
    with TemporaryDirectory(dir=directory.parent, prefix=".harness-") as staging:
        staged = Path(staging) / name
        staged.mkdir()
        replacements = {"{{id}}": item_id, "{{title}}": title, "{{intent_id}}": intent_id,
                        "{{intent_path}}": intent_name}
        for file in ITEM_FILES[:5]:
            template = (root / "harness/templates/work-item" / file).read_text(encoding="utf-8")
            content = re.sub(r"{{[a-z_]+}}", lambda match: replacements[match[0]], template)
            (staged / file).write_text(content, encoding="utf-8", newline="\n")
        write_json(staged / "state.json", {"schema": 1, "id": item_id, "intent": intent_id, "history": history})
        write_json(staged / "usage.json", {"schema": 1, "runs": []})
        staged.rename(directory)
    return name


def item_data(directory, read, intents):
    item_id = record_id(directory.name, "WI")
    state = read_json(read(directory / "state.json"), "history")
    intent_id = state.get("intent")
    if not isinstance(intent_id, str) or intent_id not in intents:
        raise HarnessError(f"Unknown linked intent {intent_id}.")
    intent = read(Path("docs/idea/intents") / intents[intent_id])
    files = {name: read(directory / name) for name in ITEM_FILES[:5]}
    title = title_for(files["spec.md"], item_id)
    log_entries(files["log.md"])
    if f"[{intent_id}](../../idea/intents/{intents[intent_id]})" not in files["spec.md"]:
        raise HarnessError(f"spec.md needs a link to {intent_id}.")
    return title, state, files, intent


def read_item(directory, read, intents):
    item_id = record_id(directory.name, "WI")
    title, state, files, intent = item_data(directory, read, intents)
    phase, blocked, accepted = replay(state, item_id)
    check_evidence(files, intent, accepted)
    usage = read_json(read(directory / "usage.json"), "runs")
    validate_usage(usage)
    return {"id": item_id, "path": directory.as_posix(), "intent": state["intent"],
            "title": title, "phase": phase, "blocked": blocked,
            "next": None if blocked else next_phase(phase)}, state, usage
