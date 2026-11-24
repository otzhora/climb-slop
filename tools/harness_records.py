"""The fixed project layout and typed Markdown records."""

import re
from pathlib import Path, PurePosixPath


DOCS = Path("docs")
ITEMS = DOCS / "work-items"
RECORDS = {"INT": DOCS / "idea/intents", "ADR": DOCS / "arch", "STD": DOCS / "standards",
           "DEBT": DOCS / "debt", "WI": ITEMS}
PROJECT_FILES = (
    "idea/README.md", "idea/idea.md", "idea/roadmap.md", "idea/intents/.gitkeep",
    "arch/.gitkeep", "standards/README.md", "standards/STD-1-testing.md", "debt/README.md", "work-items/README.md",
)
ITEM_FILES = ("spec.md", "plan.md", "review.md", "verify.md", "log.md", "state.json", "usage.json")
SLUG = r"[a-z0-9]+(?:-[a-z0-9]+)*"


class HarnessError(Exception):
    pass


def record_id(name, prefix, suffix=""):
    match = re.fullmatch(rf"({prefix}-[1-9][0-9]*)-({SLUG}){suffix}", name)
    if not match or len(name) > 110:
        raise HarnessError(f"Expected a name like {prefix}-1-account-export{'.md' if suffix else ''}, got {name}.")
    return match[1]


def numbering(paths, prefix, suffix=""):
    result = {}
    for name in sorted(paths):
        identifier = record_id(name, prefix, suffix)
        if identifier in result:
            raise HarnessError(f"Duplicate {identifier} in {result[identifier]} and {name}.")
        result[identifier] = name
    return dict(sorted(result.items(), key=lambda row: int(row[0].split("-")[1])))


def next_name(names, prefix, slug, suffix=""):
    if not re.fullmatch(SLUG, slug) or len(slug) > 80:
        raise HarnessError("Use a lowercase, hyphenated slug of up to 80 characters.")
    number = max((int(key.split("-")[1]) for key in names), default=0) + 1
    return f"{prefix}-{number}-{slug}{suffix}"


def collect(paths):
    paths = {PurePosixPath(path.as_posix()) for path in paths}
    missing = [f"docs/{name}" for name in PROJECT_FILES if PurePosixPath("docs") / name not in paths]
    if missing:
        raise HarnessError("Missing required project files:\n" + "\n".join(missing))
    records = {}
    for prefix, directory in RECORDS.items():
        directory = PurePosixPath(directory.as_posix())
        children = {path.relative_to(directory).parts[0] for path in paths if path.is_relative_to(directory)}
        children.discard("README.md" if prefix in ("STD", "DEBT", "WI") else ".gitkeep")
        records[prefix] = numbering(children, prefix, "" if prefix == "WI" else r"\.md")
        if prefix == "WI":
            for name in records[prefix].values():
                missing = [str(directory / name / file) for file in ITEM_FILES if directory / name / file not in paths]
                if missing:
                    raise HarnessError("Missing required work-item files:\n" + "\n".join(missing))
        elif any(directory / name not in paths for name in records[prefix].values()):
            raise HarnessError(f"{directory} must contain individual Markdown records.")
    return records


def title_for(text, identifier):
    first = text.splitlines()[0] if text.splitlines() else ""
    prefix = f"# {identifier} — "
    if not first.startswith(prefix) or not first[len(prefix):].strip():
        raise HarnessError(f"Expected a title starting with `{prefix}`.")
    return first[len(prefix):].strip()


def single_line(value, field):
    if not value.strip() or len(value.splitlines()) != 1:
        raise HarnessError(f"Supply a nonempty, single-line {field}.")
    return value.strip()
