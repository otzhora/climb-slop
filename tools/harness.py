"""Run with Python 3.11+ from any working directory."""

import argparse
import json
import re
import sys
from pathlib import Path

from harness_records import ITEMS, RECORDS, HarnessError, collect, next_name, record_id, single_line, title_for
from harness_repo import check, disk_read, install, run_tests, snapshot
from harness_workflow import (
    PHASES, SOURCES, check_evidence, create_item, event, evidence_hash, item_data, item_lock,
    read_item, read_json, replay, task_units, timestamp, valid_id, validate_usage, write_json,
)


ROOT = Path(__file__).resolve().parents[1]


def parser():
    cli = argparse.ArgumentParser(description="Create, advance and verify work items.")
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
    for name in ("advance", "rework", "block", "unblock"):
        change = commands.add_parser(name, help=f"Record a lifecycle {name} event")
        change.add_argument("id")
        if name in ("advance", "rework"):
            change.add_argument("phase", choices=tuple(PHASES))
        change.add_argument("--note", required=True)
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
        template = disk_read(root / "harness/templates/records" / f"{args.command}.md")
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
    tasks = task_units(disk_read(root / directory / "plan.md"))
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
        print(f"{item['id']} [{item['phase']}] {item['title']}{progress}")


def change_phase(root, args):
    with item_lock(root, valid_id(args.id)):
        records = project_records(root)
        directory = item_directory(records, args.id)
        _, state, files, intent = item_data(directory, lambda path: disk_read(root / path), records["INT"])
        current, _, _ = replay(state, args.id)
        target = getattr(args, "phase", current)
        evidence = evidence_hash(target, files, intent) if args.command == "advance" else None
        state["history"].append(event(args.command, target, args.note, evidence))
        phase, blocked, accepted = replay(state, args.id)
        check_evidence(files, intent, accepted)
        write_json(root / directory / "state.json", state)
    print(f"{args.id} [{phase}]" + (f" blocked: {blocked}" if blocked else ""))


def record_usage(root, args):
    with item_lock(root, valid_id(args.id)):
        directory = root / item_directory(project_records(root), args.id)
        state = read_json(disk_read(directory / "state.json"), "history")
        current, _, _ = replay(state, args.id)
        usage = read_json(disk_read(directory / "usage.json"), "runs")
        validate_usage(usage)
        existing = next((entry for entry in usage["runs"] if entry["run"] == args.run), None)
        phase = args.phase or (existing["phase"] if existing else current)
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
        elif args.command in ("advance", "rework", "block", "unblock"):
            change_phase(root, args)
        elif args.command == "usage":
            (record_usage if args.operation == "record" else report_usage)(root, args)
        elif args.command == "check":
            count = check(root, staged=args.staged, base=args.base)
            print(f"Validated project layout and {count} work item(s).")
        elif args.command == "test":
            run_tests(root, args.full)
        elif args.command == "init":
            install(root, args.target, args.apply)
    except (HarnessError, OSError, ValueError) as error:
        print(f"harness: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
