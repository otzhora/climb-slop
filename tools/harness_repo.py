"""Repository snapshots, project checks, and adoption into an existing repo."""

import os
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path, PurePosixPath

from harness_records import DOCS, ITEMS, PROJECT_FILES, RECORDS, HarnessError, collect, title_for
from harness_workflow import read_item, read_json


def git(root, *args, optional=False):
    result = subprocess.run(["git", "-C", str(root), *args], capture_output=True)
    if result.returncode and not optional:
        raise HarnessError(result.stderr.decode("utf-8", errors="replace").strip() or "Git command failed.")
    return None if result.returncode else result.stdout


def disk_read(path):
    return path.read_text(encoding="utf-8")


def snapshot(root, ref=None, staged=False):
    if not staged and ref is None:
        paths = [path.relative_to(root) for path in (root / DOCS).rglob("*") if path.is_file()
                 and not any(part.startswith((".harness-", ".record-")) for part in path.relative_to(root).parts)]
        return paths, lambda path: disk_read(root / path)
    if staged:
        paths = git(root, "ls-files", "--cached", "-z", "--", DOCS.as_posix())
        prefix = ":"
    else:
        paths = git(root, "ls-tree", "-r", "--name-only", "-z", ref, "--", DOCS.as_posix())
        prefix = f"{ref}:"
    names = [Path(PurePosixPath(raw)) for raw in paths.decode("utf-8").split("\0") if raw]
    return names, lambda path: git(root, "show", prefix + path.as_posix()).decode("utf-8")


def check(root, staged=False, base=None):
    paths, read = snapshot(root, staged=staged)
    records = collect(paths)
    for index, links in (("idea", ("idea.md", "roadmap.md", "intents/")),
                         ("standards", tuple(records["STD"].values()))):
        text = read(DOCS / index / "README.md")
        if any(f"]({link})" not in text for link in links):
            raise HarnessError(f"docs/{index}/README.md must link to {', '.join(links)}.")
    for prefix in ("INT", "ADR", "STD", "DEBT"):
        for identifier, name in records[prefix].items():
            title_for(read(RECORDS[prefix] / name), identifier)
    if base:
        base = git(root, "rev-parse", "--verify", "--end-of-options", f"{base}^{{commit}}")
    elif staged:
        base = git(root, "rev-parse", "--verify", "HEAD", optional=True)
    prior_paths, old_read = snapshot(root, ref=base.decode("ascii").strip()) if base else ([], None)
    initialized = all(DOCS / name in prior_paths for name in PROJECT_FILES)
    earlier = collect(prior_paths) if initialized else {prefix: {} for prefix in RECORDS}
    errors = []
    for prefix, old_names in earlier.items():
        for identifier, name in old_names.items():
            current_name = records[prefix].get(identifier)
            if current_name is None or (prefix != "WI" and current_name != name):
                errors.append(f"{identifier}: committed record paths must be retained ({name}).")
            elif prefix == "INT":
                path = RECORDS[prefix] / name
                if read(path).splitlines() != old_read(path).splitlines():
                    errors.append(f"{identifier}: committed intent must be retained. Add a follow-up intent.")
    for identifier, name in records["WI"].items():
        directory = ITEMS / name
        try:
            _, state, usage = read_item(directory, read, records["INT"])
            previous_name = earlier["WI"].get(identifier)
            if previous_name is not None:
                previous_directory = ITEMS / previous_name
                previous_state = read_json(old_read(previous_directory / "state.json"), "history")
                previous_usage = read_json(old_read(previous_directory / "usage.json"), "runs")
                if state["intent"] != previous_state["intent"] or state["schema"] != previous_state["schema"]:
                    raise HarnessError("The linked intent and lifecycle schema are immutable.")
                old_log = old_read(previous_directory / "log.md").rstrip().splitlines()
                if read(directory / "log.md").splitlines()[:len(old_log)] != old_log:
                    raise HarnessError("The activity log is append-only. Add a dated correction entry.")
                for previous, current, label in ((previous_state["history"], state["history"], "Lifecycle history"),
                                                 (previous_usage["runs"], usage["runs"], "Usage history")):
                    if current[:len(previous)] != previous:
                        raise HarnessError(f"{label} is append-only.")
        except (HarnessError, OSError, ValueError) as error:
            errors.append(f"{name}: {error}")
    if errors:
        raise HarnessError("\n".join(errors))
    return len(records["WI"])


def run_tests(root, full):
    settings = root / "harness.toml"
    with settings.open("rb") as handle:
        profiles = tomllib.load(handle).get("checks", {})
    tests = Path(__file__).resolve().parent / "harness_tests"
    commands = [[sys.executable, "-m", "unittest", "discover", "-s", str(tests)]]
    for profile in ("quick", "full") if full else ("quick",):
        configured = profiles.get(profile, [])
        if not isinstance(configured, list) or any(
            not isinstance(command, list) or not command
            or any(not isinstance(arg, str) or not arg for arg in command) for command in configured
        ):
            raise HarnessError(f"checks.{profile} must contain argument arrays.")
        commands.extend(configured)
    for raw in commands:
        command = [sys.executable if raw[0] == "{python}" else raw[0], *raw[1:]]
        # Resolve PATH using Python so Windows launchers such as npm.cmd are usable.
        executable = shutil.which(command[0]) or command[0]
        print(f"Running {subprocess.list2cmdline(command)}", flush=True)
        result = subprocess.run(command, executable=executable, cwd=root)
        if result.returncode:
            raise HarnessError(f"Check exited with status {result.returncode}.")


def install(root, target, apply, submodule=False):
    target = target.resolve()
    top = Path(git(target, "rev-parse", "--show-toplevel").decode("utf-8").strip()).resolve()
    if top != target:
        raise HarnessError("Use the root of the target Git repository.")
    if submodule and apply:
        entry = git(target, "ls-files", "--stage", "--", ".harness")
        if root != target / ".harness" or not entry.startswith(b"160000 "):
            raise HarnessError("Apply --submodule using the target's registered .harness/tools/harness.py checkout.")
    project_files = {"AGENTS.md", "harness.toml", ".githooks/pre-commit", ".gitignore", ".gitattributes"}
    paths = {name: root / name for name in project_files}
    if submodule:
        paths["AGENTS.md"] = root / "harness/templates/submodule/AGENTS.md"
        paths["tools/harness.py"] = root / "harness/templates/submodule/launcher.py"
    else:
        for pattern in ("harness/**/*", "tools/harness*.py", "tools/harness_tests/test_*.py"):
            paths.update({path.relative_to(root).as_posix(): path for path in root.glob(pattern)
                          if path.is_file() and "__pycache__" not in path.parts})
    paths.update({f"docs/{name}": root / "harness/templates/project" / name for name in PROJECT_FILES})
    paths[".github/workflows/harness-project.yml"] = root / "harness/integrations/github/workflow.yml"
    existing_paths, _ = snapshot(target)
    collect(set(existing_paths) | {DOCS / name for name in PROJECT_FILES})
    added, conflicts = {}, []
    for name, source in sorted(paths.items()):
        relative = Path(name)
        destination = target / relative
        content = source.read_bytes()
        if submodule and name == ".github/workflows/harness-project.yml":
            content = content.replace(b"fetch-depth: 0", b"fetch-depth: 0\n          submodules: true\n"
                                      b"          token: ${{ secrets.HARNESS_READ_TOKEN || github.token }}", 1)
        if not destination.resolve().is_relative_to(target) or any(
            (target / parent).is_symlink() for parent in relative.parents if parent != Path(".")
        ) or destination.is_symlink():
            conflicts.append(name)
        elif not destination.exists() and all(
            not (target / parent).exists() or (target / parent).is_dir() for parent in relative.parents
        ):
            added[name] = content
        elif destination.is_file() and destination.read_bytes().replace(b"\r\n", b"\n") == content.replace(b"\r\n", b"\n"):
            continue
        elif destination.is_file() and (name in project_files or name in {f"docs/{path}" for path in PROJECT_FILES}):
            print(f"Keep existing {name}; reconcile it with the setup contract.")
        else:
            conflicts.append(name)
    for name in added:
        print(f"{'Add' if apply and not conflicts else 'Would add'} {name}")
    if conflicts:
        raise HarnessError("Resolve existing paths before applying:\n" + "\n".join(conflicts))
    if apply:
        for name, content in added.items():
            destination = target / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            with destination.open("xb") as handle:
                handle.write(content)
            if name == ".githooks/pre-commit" and os.name != "nt":
                destination.chmod(0o755)
