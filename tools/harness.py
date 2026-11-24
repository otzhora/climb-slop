"""Run with Python 3.11+ from any working directory."""

import argparse
import json
import re
import sys
from pathlib import Path

from harness_records import ITEMS, RECORDS, HarnessError, collect, next_name, record_id, single_line, title_for
from harness_repo import check, disk_read, install, run_tests, snapshot
from harness_workflow import (
    PHASES, PLAN_ACTIONS, PLAN_REVIEW_LIMIT, SOURCES, check_evidence, create_item, event, evidence_hash,
    item_data, item_lock, next_phase, read_item, read_json, replay, task_units, timestamp, valid_id,
    validate_usage, write_json,
)


ROOT = Path(__file__).resolve().parents[1]


def parser():
    cli = argparse.ArgumentParser(
        description="Create project records and run a gated software delivery workflow.",
        epilog="See harness/setup/cli.md for the command reference and a worked example.",
    )
    commands = cli.add_subparsers(dest="command", required=True)
    for name, fields in RECORD_FIELDS.items():
        create = commands.add_parser(name, help=f"Create a numbered {name} record")
        create.add_argument("slug")
        create.add_argument("--title", required=True)
        for field in fields:
            create.add_argument(f"--{field}", required=True)
    index = commands.add_parser("index", help="List typed records and their paths")
    index.add_argument("type", choices=tuple(RECORDS))
    new = commands.add_parser("new", help="Create a work item from an intent")
    new.add_argument("slug")
    new.add_argument("--title", required=True)
    new.add_argument("--intent", required=True)
    brief = commands.add_parser("brief", help="Print the smallest worker handoff for one plan unit")
    brief.add_argument("id")
    brief.add_argument("task")
    status = commands.add_parser("status", help="Show workflow status")
    status.add_argument("id", nargs="?")
    status.add_argument("--json", action="store_true")
    actions = {
        "advance": "Accept evidence and enter the next phase",
        "rework": "Return to an earlier phase and reopen later gates",
        "block": "Record an explicit blocker on the current phase",
        "unblock": "Record how an explicit blocker was resolved",
        "plan-review": "Record an independent plan-review verdict",
        "approve-plan": "Record the owner's explicit decision to start implementation",
        "owner-plan-changes": "Record owner feedback and reopen planning with a fresh review cycle",
    }
    for name, help_text in actions.items():
        change = commands.add_parser(name, help=help_text, description=help_text)
        change.add_argument("id", help="Work item ID, such as WI-1")
        if name in ("advance", "rework"):
            change.add_argument("phase", choices=tuple(PHASES), help="Target lifecycle phase")
        if name in PLAN_ACTIONS:
            change.add_argument("--by", required=True, help="Actual plan reviewer or owner who made the decision")
        if name == "plan-review":
            change.add_argument("--verdict", required=True, choices=("pass", "changes-requested"))
        if name == "approve-plan":
            change.add_argument("--accept-open-findings", action="store_true",
                                help="Record that the owner explicitly accepted unresolved findings after the review limit")
        change.add_argument("--note", required=True, help="Evidence, findings, or the actual decision and its rationale")
    usage = commands.add_parser("usage", help="Record and report AI usage")
    usage_commands = usage.add_subparsers(dest="operation", required=True)
    record = usage_commands.add_parser("record")
    record.add_argument("id")
    record.add_argument("--run", required=True)
    record.add_argument("--role", required=True)
    record.add_argument("--model", default="unknown")
    record.add_argument("--source", choices=SOURCES, required=True)
    record.add_argument("--input", type=int)
    record.add_argument("--cached-input", type=int)
    record.add_argument("--output", type=int)
    record.add_argument("--phase", choices=tuple(PHASES), help="Defaults to the work item's current phase")
    report = usage_commands.add_parser("report")
    report.add_argument("id", nargs="?")
    report.add_argument("--json", action="store_true")
    verify = commands.add_parser("check", help="Validate work item records and append-only history")
    verify.add_argument("--staged", action="store_true", help="Read Git index and compare with HEAD by default")
    verify.add_argument("--base", help="Compare history with this Git commit or ref")
    tests = commands.add_parser("test", help="Run harness tests and configured project checks")
    tests.add_argument("--full", action="store_true")
    adopt = commands.add_parser("init", help="Preview or generate the project harness in a Git repository")
    adopt.add_argument("target", type=Path)
    adopt.add_argument("--apply", action="store_true")
    adopt.add_argument("--submodule", action="store_true", help="Keep the harness source in the target's .harness submodule")
    return cli


RECORD_FIELDS = {"intent": ("what", "why"), "adr": ("decision", "why"), "standard": ("rule", "scope"),
                 "debt": ("impact", "revisit")}
RECORD_TYPES = {"intent": "INT", "adr": "ADR", "standard": "STD", "debt": "DEBT"}


def project_records(root):
    return collect(snapshot(root)[0])


def item_directory(records, item_id):
    name = records["WI"].get(valid_id(item_id))
    if name is None:
        raise HarnessError(f"Unknown work item {item_id}.")
    return ITEMS / name


def add_record(root, args):
    prefix = RECORD_TYPES[args.command]
    fields = RECORD_FIELDS[args.command]
    title = single_line(args.title, "title")
    values = {f"{{{{{field}}}}}": getattr(args, field).strip() for field in fields}
    if not all(values.values()):
        raise HarnessError("Record fields must contain text.")
    with item_lock(root, "allocate"):
        records = project_records(root)
        name = next_name(records[prefix], prefix, args.slug, ".md")
        identifier = record_id(name, prefix, r"\.md")
        values.update({"{{id}}": identifier, "{{title}}": title})
        template = disk_read(ROOT / "harness/templates/records" / f"{args.command}.md")
        content = re.sub(r"{{[a-z]+}}", lambda match: values[match[0]], template)
        path = RECORDS[prefix] / name
        with (root / path).open("x", encoding="utf-8", newline="\n") as handle:
            handle.write(content)
    print(path.as_posix())


def show_index(root, args):
    for identifier, name in project_records(root)[args.type].items():
        path = RECORDS[args.type] / name
        title_path = path / "spec.md" if args.type == "WI" else path
        title = title_for(disk_read(root / title_path), identifier)
        print(f"{identifier} | {title} | {path.as_posix()}")


def print_brief(root, args):
    records = project_records(root)
    directory = item_directory(records, args.id)
    _, state, files, intent = item_data(directory, lambda path: disk_read(root / path), records["INT"])
    status = replay(state, args.id)
    if state["schema"] == 2 and (tuple(PHASES).index(status.phase) < tuple(PHASES).index("approved") or status.blocked):
        raise HarnessError("Worker briefs require an approved, unblocked plan.")
    check_evidence(files, intent, status.accepted, state["schema"])
    tasks = task_units(files["plan.md"])
    if args.task not in tasks:
        raise HarnessError(f"Unknown task {args.task} in {args.id}.")
    print(f"# Worker brief for {args.id}\n\nSource — {(directory / 'plan.md').as_posix()}\n\n{tasks[args.task]}")


def show_status(root, args):
    project = project_records(root)
    ids = [args.id] if args.id else project["WI"]
    records = [read_item(item_directory(project, item_id), lambda path: disk_read(root / path), project["INT"])[0]
               for item_id in ids]
    if args.json:
        print(json.dumps(records[0] if args.id else records, ensure_ascii=False, indent=2))
        return
    if not records:
        print("No work items yet.")
    for item in records:
        progress = f" | next {item['next']}" if item["next"] else ""
        if item["blocked"]:
            progress = f" | blocked: {item['blocked']}"
        elif item["plan_review_limit_reached"]:
            progress += f" | review limit reached ({PLAN_REVIEW_LIMIT})"
        print(f"{item['id']} [{item['phase']}] {item['title']}{progress}")


def change_phase(root, args):
    with item_lock(root, valid_id(args.id)):
        records = project_records(root)
        directory = item_directory(records, args.id)
        _, state, files, intent = item_data(directory, lambda path: disk_read(root / path), records["INT"])
        schema = state["schema"]
        current = replay(state, args.id)
        target = getattr(args, "phase", current.phase)
        entry = event(args.command, target, args.note)
        if args.command in PLAN_ACTIONS:
            if schema == 1:
                raise HarnessError("This item uses the original lifecycle. See the CLI guide for existing items.")
            check_evidence(files, intent, current.accepted, schema)
            entry.update(actor=args.by, evidence=current.accepted.get("planned"))
            if args.command == "plan-review":
                entry["verdict"] = args.verdict
            elif args.command == "approve-plan":
                entry["accept_open_findings"] = args.accept_open_findings
        elif args.command == "advance":
            if target in ("plan-reviewed", "approved"):
                raise HarnessError("Use plan-review or approve-plan to record the actual decision.")
            if current.blocked or target != next_phase(current.phase, schema):
                raise HarnessError(f"Cannot advance from {current.phase} to {target}. Run status for the next step.")
            entry["evidence"] = evidence_hash(target, files, intent, schema)
        state["history"].append(entry)
        updated = replay(state, args.id)
        check_evidence(files, intent, updated.accepted, schema)
        write_json(root / directory / "state.json", state)
    print(f"{args.id} [{updated.phase}]" + (f" blocked: {updated.blocked}" if updated.blocked else ""))
    if updated.plan_limit_reached:
        print(f"Plan review limit reached ({PLAN_REVIEW_LIMIT}); record the owner's decision.")


def record_usage(root, args):
    with item_lock(root, valid_id(args.id)):
        directory = root / item_directory(project_records(root), args.id)
        state = read_json(disk_read(directory / "state.json"), "history")
        current = replay(state, args.id)
        usage = read_json(disk_read(directory / "usage.json"), "runs")
        validate_usage(usage)
        existing = next((entry for entry in usage["runs"] if entry["run"] == args.run), None)
        phase = args.phase or (existing["phase"] if existing else current.phase)
        record = dict(run=args.run, role=args.role, model=args.model, phase=phase, source=args.source,
                      input=args.input, cached_input=args.cached_input, output=args.output,
                      at=existing["at"] if existing else timestamp())
        if existing:
            if record != existing:
                raise HarnessError(f"Run {args.run} already exists with different usage data.")
            print(f"Run {args.run} already recorded.")
            return
        usage["runs"].append(record)
        validate_usage(usage)
        write_json(directory / "usage.json", usage)
    print(f"Recorded {args.run} for {args.id}.")


def report_usage(root, args):
    records = project_records(root)
    ids = [args.id] if args.id else records["WI"]
    rows = []
    for item_id in ids:
        directory = root / item_directory(records, item_id)
        usage = read_json(disk_read(directory / "usage.json"), "runs")
        validate_usage(usage)
        rows.extend(usage["runs"])
    report = {}
    for source in SOURCES:
        matching = [row for row in rows if row["source"] == source]
        totals = {"runs": len(matching)}
        for field in ("input", "cached_input", "output"):
            values = [row[field] for row in matching if row[field] is not None]
            totals[field] = sum(values) if values else None
            totals[f"{field}_unknown_runs"] = len(matching) - len(values)
        report[source] = totals
    if args.json:
        print(json.dumps(report, indent=2))
        return
    for source, totals in report.items():
        counts = []
        for field in ("input", "cached_input", "output"):
            value = totals[field] if totals[field] is not None else "unknown"
            counts.append(f"{field} {value} ({totals[f'{field}_unknown_runs']} unknown runs)")
        print(f"{source}: {totals['runs']} runs | " + " | ".join(counts))


def main(argv=None, root=ROOT):
    args = parser().parse_args(argv)
    try:
        if args.command == "new":
            with item_lock(root, "allocate"):
                name = create_item(root, project_records(root), args.slug, args.title, args.intent)
            print((ITEMS / name).as_posix())
        elif args.command in RECORD_FIELDS:
            add_record(root, args)
        elif args.command == "index":
            show_index(root, args)
        elif args.command == "brief":
            print_brief(root, args)
        elif args.command == "status":
            show_status(root, args)
        elif args.command in ("advance", "rework", "block", "unblock", *PLAN_ACTIONS):
            change_phase(root, args)
        elif args.command == "usage":
            (record_usage if args.operation == "record" else report_usage)(root, args)
        elif args.command == "check":
            count = check(root, staged=args.staged, base=args.base)
            print(f"Validated project layout and {count} work item(s).")
        elif args.command == "test":
            run_tests(root, args.full)
        elif args.command == "init":
            install(ROOT, args.target, args.apply, args.submodule)
    except (HarnessError, OSError, ValueError) as error:
        print(f"harness: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
