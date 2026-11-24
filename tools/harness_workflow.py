"""Work item records and the lifecycle rules shared by the CLI and Git checks."""

import hashlib
import json
import re
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory

from harness_records import ITEMS, ITEM_FILES, HarnessError, next_name, record_id, single_line, title_for

PHASES = {
    "intent": None,
    "specified": "spec.md",
    "planned": "plan.md",
    "plan-reviewed": None,
    "approved": None,
    "implemented": "log.md",
    "reviewed": "review.md",
    "qa-passed": "verify.md",
    "verified": "verify.md",
    "done": "log.md",
}
PASS_MARKERS = {"reviewed": "- [x] Review passed", "verified": "- [x] Verification passed"}
SOURCES = ("measured", "estimated", "unavailable")
REQUIRED_TASK_FIELDS = ("Outcome", "Scope and context", "Checks and return")
CRITERION = r"^- (AC-[1-9][0-9]*) — \S"
PLAN_REVIEW_LIMIT = 3
PLAN_ACTIONS = ("plan-review", "approve-plan", "owner-plan-changes")
LEGACY_PHASES = tuple(phase for phase in PHASES if phase not in ("plan-reviewed", "approved", "qa-passed"))


@dataclass
class Lifecycle:
    phase: str | None = None
    blocked: str | None = None
    accepted: dict = field(default_factory=dict)
    plan_reviews: int = 0
    plan_limit_reached: bool = False

    def retain(self, phase, phases):
        self.phase = phase
        self.accepted = {key: proof for key, proof in self.accepted.items() if phases.index(key) <= phases.index(phase)}


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def valid_id(value):
    if not isinstance(value, str) or not re.fullmatch(r"WI-[1-9][0-9]*", value):
        raise HarnessError("Expected a work item ID such as WI-1.")
    return value


def read_json(raw, collection):
    data = json.loads(raw)
    supported = (1, 2) if collection == "history" else (1,)
    if not isinstance(data, dict) or type(data.get("schema")) is not int or data["schema"] not in supported:
        raise HarnessError(f"Unsupported schema for {collection}.")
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
    active_level = 0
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
                active_level = len(line) - len(line.lstrip("#"))
                found.append((match.groups(), active))
                continue
            other_heading = re.match(r"^(#{1,6})[ \t]+", line)
            if other_heading and len(other_heading[1]) <= active_level:
                active = None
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


def evidence_hash(phase, files, intent, schema=1):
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
        if schema == 2 and phase == "implemented":
            red = re.search(r"^- Red — \S", entry, re.MULTILINE)
            exception = re.search(r"^- Tests-first exception — \S", entry, re.MULTILINE)
            green = re.search(r"^- Green — \S", entry, re.MULTILINE)
            if bool(red) == bool(exception) or not green:
                raise HarnessError("Implementation needs Red or Tests-first exception evidence and a Green result in log.md.")
        body = f"{identifier}\n{entry}"
    marker = PASS_MARKERS.get(phase)
    if schema == 2 and phase in ("qa-passed", "verified"):
        heading = "QA" if phase == "qa-passed" else "Final verification"
        evidence = [value for (name,), value in sections(raw, r"## (QA|Final verification)") if name == heading]
        if len(evidence) != 1:
            raise HarnessError(f"verify.md needs exactly one {heading} section.")
        body = evidence[0]
        marker = "- [x] QA passed" if phase == "qa-passed" else "- [x] Verification passed"
    if marker:
        status, _, body = body.partition("\n")
        if status.strip() != marker:
            raise HarnessError(f"Put `{marker}` first in the {phase} evidence in {PHASES[phase]}.")
    if phase == "qa-passed" or (schema == 1 and phase == "verified"):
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


def apply_plan_action(status, entry, phases):
    action = entry["action"]
    extras = {"plan-review": {"verdict"}, "approve-plan": {"accept_open_findings"}, "owner-plan-changes": set()}
    required = {"action", "phase", "at", "note", "evidence", "actor"} | extras[action]
    if set(entry) != required or not isinstance(entry["actor"], str) or not entry["actor"].strip():
        raise HarnessError(f"{action} needs the named actor and its required fields.")
    if status.blocked or entry["phase"] != status.phase or entry["evidence"] != status.accepted.get("planned"):
        raise HarnessError(f"Cannot {action} without the current, unblocked plan.")
    if action == "plan-review":
        if status.phase != "planned" or status.plan_reviews >= PLAN_REVIEW_LIMIT:
            raise HarnessError("Plan review is closed. Record the owner's decision before proceeding.")
        verdict = entry["verdict"]
        if verdict not in ("pass", "changes-requested"):
            raise HarnessError("Plan review verdict must be pass or changes-requested.")
        status.plan_reviews += 1
        if verdict == "pass":
            status.phase = "plan-reviewed"
        elif status.plan_reviews == PLAN_REVIEW_LIMIT:
            status.plan_limit_reached = True
        else:
            status.retain("specified", phases)
    elif status.phase != "plan-reviewed" and not status.plan_limit_reached:
        raise HarnessError("The owner decision requires a passed plan review or the exhausted review limit.")
    elif action == "owner-plan-changes":
        status.retain("specified", phases)
        status.plan_reviews = 0
        status.plan_limit_reached = False
    else:
        if entry["accept_open_findings"] is not status.plan_limit_reached:
            raise HarnessError("Use --accept-open-findings exactly when the owner accepts unresolved findings at the review limit.")
        status.phase = "approved"
        status.plan_limit_reached = False


def replay(state, item_id):
    if state.get("id") != item_id:
        raise HarnessError("state.json ID must match its folder.")
    schema = state["schema"]
    phases = tuple(PHASES) if schema == 2 else LEGACY_PHASES
    status = Lifecycle()
    last_evidence = {}
    for entry in state["history"]:
        if not isinstance(entry, dict):
            raise HarnessError("Invalid lifecycle event fields.")
        check_timestamp(entry.get("at"))
        note = entry.get("note")
        if not isinstance(note, str) or not note.strip():
            raise HarnessError("Every lifecycle event needs a note.")
        action, target = entry.get("action"), entry.get("phase")
        if not isinstance(target, str) or target not in phases:
            raise HarnessError("Unknown lifecycle phase.")
        if schema == 2 and action in PLAN_ACTIONS:
            apply_plan_action(status, entry, phases)
            continue
        if set(entry) - {"action", "phase", "at", "note", "evidence"}:
            raise HarnessError("Invalid lifecycle event fields.")
        phase = status.phase
        if action in ("create", "advance"):
            if target in ("plan-reviewed", "approved"):
                raise HarnessError("Use plan-review or approve-plan to record the actual decision.")
            expected = next_phase(phase, schema)
            if status.blocked or target != expected or (action == "create") != (phase is None):
                raise HarnessError(f"Cannot {action} from {phase} to {target}.")
            proof = entry.get("evidence")
            if not isinstance(proof, str) or not re.fullmatch(r"[a-f0-9]{64}", proof):
                raise HarnessError(f"The {target} event needs an evidence hash.")
            if proof == last_evidence.get(target):
                raise HarnessError(f"Refresh the {PHASES[target]} evidence after rework.")
            status.accepted[target] = last_evidence[target] = proof
            status.phase = target
            continue
        if "evidence" in entry or phase is None or phase == "done":
            raise HarnessError(f"Cannot {action} from {phase}.")
        if action == "rework" and not status.blocked and phases.index(target) < phases.index(phase):
            if schema == 2:
                if phase == "plan-reviewed" or status.plan_limit_reached:
                    raise HarnessError("Record the owner's decision before revising the submitted plan.")
                if target in ("planned", "plan-reviewed"):
                    raise HarnessError("Rework to approved for implementation fixes or to specified for a new plan.")
                if phases.index(target) < phases.index("approved") <= phases.index(phase):
                    status.plan_reviews = 0
            status.retain(target, phases)
        elif action == "block" and target == phase and not status.blocked:
            status.blocked = note
        elif action == "unblock" and target == phase and status.blocked:
            status.blocked = None
        else:
            raise HarnessError(f"Cannot {action} from {phase} to {target}.")
    if status.phase is None:
        raise HarnessError("Lifecycle history is empty.")
    return status


def next_phase(phase, schema):
    phases = [None, *(PHASES if schema == 2 else LEGACY_PHASES), None]
    return phases[phases.index(phase) + 1]


def check_evidence(files, intent, accepted, schema):
    for phase, proof in accepted.items():
        if evidence_hash(phase, files, intent, schema) != proof:
            if phase == "intent":
                raise HarnessError("Recorded intent changed. Capture revised scope in spec.md or open a new intent.")
            raise HarnessError(f"Accepted evidence for {phase} changed. Restore it or record rework before replacing it.")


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
            template = (Path(__file__).resolve().parents[1] / "harness/templates/work-item" / file).read_text(encoding="utf-8")
            content = re.sub(r"{{[a-z_]+}}", lambda match: replacements[match[0]], template)
            (staged / file).write_text(content, encoding="utf-8", newline="\n")
        write_json(staged / "state.json", {"schema": 2, "id": item_id, "intent": intent_id, "history": history})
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
    status = replay(state, item_id)
    schema = state["schema"]
    check_evidence(files, intent, status.accepted, schema)
    usage = read_json(read(directory / "usage.json"), "runs")
    validate_usage(usage)
    next_step = None if status.blocked else next_phase(status.phase, schema)
    if schema == 2 and not status.blocked:
        if status.phase == "plan-reviewed" or status.plan_limit_reached:
            next_step = "owner decision"
        elif status.phase == "planned":
            next_step = "plan-review"
    return {"id": item_id, "path": directory.as_posix(), "intent": state["intent"],
            "title": title, "phase": status.phase, "blocked": status.blocked, "next": next_step,
            "plan_reviews": status.plan_reviews if schema == 2 else None,
            "plan_review_limit_reached": status.plan_limit_reached}, state, usage
