"""Install the personal bootstrap skill or generate project-local Codex profiles."""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[3]
SKILL = "project-from-harness"
ROLE_DESCRIPTIONS = {
    "backend-engineer": "Implement a scoped backend task and return tests-first evidence.",
    "business-analyst": "Turn product intent into observable acceptance criteria and resolve scope ambiguity.",
    "code-reviewer": "Review an integrated revision for correctness, test evidence, and regressions.",
    "frontend-engineer": "Implement a scoped user-facing task and verify the actual interaction.",
    "lead-developer": "Coordinate a harness work item through planning, owner approval, delivery, and handoff.",
    "plan-reviewer": "Review a proposed work-item plan before requesting owner approval.",
    "qa-engineer": "Exercise the acceptance criteria against a named candidate and report the observed results.",
    "security-reviewer": "Review changed trust boundaries and recommend defensive fixes and checks.",
    "software-architect": "Evaluate architecture tradeoffs and produce a proposed decision record.",
}


def install_files(base, files, apply, keep_existing=False):
    base = base.resolve()
    additions = []
    collisions = []
    for relative, content in sorted(files.items()):
        destination = base / relative
        parents = (base / parent for parent in Path(relative).parents)
        if (not destination.resolve().is_relative_to(base) or destination.is_symlink()
                or any(parent.is_symlink() or (parent.exists() and not parent.is_dir()) for parent in parents)):
            collisions.append(destination)
        elif not destination.exists():
            additions.append((destination, content))
        elif (not destination.is_file()
              or destination.read_bytes().replace(b"\r\n", b"\n") != content.replace(b"\r\n", b"\n")):
            collisions.append(destination)

    for destination in collisions:
        print(f"Keep existing {destination}.", file=sys.stderr)
    if collisions and not keep_existing:
        print("Reconcile the personal skill files before applying.", file=sys.stderr)
        return 1
    for destination, content in additions:
        print(f"{'Add' if apply else 'Would add'} {destination}")
        if apply:
            destination.parent.mkdir(parents=True, exist_ok=True)
            with destination.open("xb") as handle:
                handle.write(content)
    if not additions and not collisions:
        print("Codex files are already configured.")
    return 0


def user_skill(root, skills_dir, apply):
    source = root / "harness/integrations/codex" / SKILL / "SKILL.md"
    settings = json.dumps({"root": str(root)}, ensure_ascii=False, indent=2) + "\n"
    return install_files(skills_dir, {
        f"{SKILL}/SKILL.md": source.read_bytes(),
        f"{SKILL}/source.json": settings.encode("utf-8"),
    }, apply)


def project_profiles(root, target, apply):
    target = target.resolve()
    if root not in (target, target / ".harness") or not (target / "docs/idea/README.md").is_file():
        raise ValueError("Initialize the target project with tools/harness.py init first.")
    linked = root != target
    files = {}
    for skill in (root / "harness/skills").glob("*/SKILL.md"):
        content = skill.read_bytes()
        if linked:
            frontmatter, separator, _ = skill.read_text(encoding="utf-8").partition("\n---\n")
            if not frontmatter.startswith("---\n") or not separator:
                raise ValueError(f"Missing skill frontmatter in {skill.name}.")
            canonical = skill.relative_to(target).as_posix()
            content = (frontmatter + separator + f"\nRead `{canonical}` from the project root and follow it.\n").encode("utf-8")
        files[f".agents/skills/{skill.parent.name}/SKILL.md"] = content
    for role in (root / "harness/roles").glob("*.md"):
        name = role.stem
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name):
            raise ValueError(f"Invalid Codex role filename {role.name}.")
        description = ROLE_DESCRIPTIONS.get(name, f"Follow the harness {name} role for an assigned task.")
        # JSON quoting produces valid TOML basic strings, including escaped multi-line instructions.
        instructions = (f"Read `{role.relative_to(target).as_posix()}` from the project root and follow it."
                        if linked else role.read_text(encoding="utf-8"))
        config = {"name": name, "description": description, "developer_instructions": instructions}
        files[f".codex/agents/{name}.toml"] = "".join(
            f"{key} = {json.dumps(value, ensure_ascii=False)}\n" for key, value in config.items()
        ).encode("utf-8")
    return install_files(target, files, apply, keep_existing=True)


def git(root, *args, optional=False):
    result = subprocess.run(["git", "-C", str(root), *args], capture_output=True,
                            encoding="utf-8", errors="replace")
    if result.returncode and not optional:
        raise ValueError(result.stderr.strip() or "Git command failed.")
    return result.stdout.strip() if result.returncode == 0 else None


def published_url(root):
    pushed = git(root, "for-each-ref", "--contains=HEAD", "--format=%(refname)", "refs/remotes/origin", optional=True)
    return git(root, "remote", "get-url", "origin", optional=True) if pushed else None


def attach_project(root, target, url, apply):
    target = target.resolve()
    top = Path(git(target, "rev-parse", "--show-toplevel")).resolve()
    if target != top or root == target or root == target / ".harness":
        raise ValueError("Use the root of a separate target Git repository.")

    checkout = target / ".harness"
    indexed = git(target, "ls-files", "--stage", "--", ".harness")
    registered = indexed.startswith("160000 ")
    if checkout.is_symlink() or (not registered and (checkout.exists() or indexed)):
        raise ValueError("The .harness path is occupied. Resolve it before adding the harness submodule.")

    if registered:
        print("Reuse the registered .harness submodule.", flush=True)
        source = git(target, "config", "--file", ".gitmodules", "--get", "submodule.harness.url", optional=True)
    else:
        source = url or published_url(root) or str(root)
        print(f"{'Attach' if apply else 'Would attach'} the harness as .harness.", flush=True)
    use_local_source = (source is not None and Path(source).is_absolute() and Path(source).is_dir()
                        and (not registered or source in (str(root), url)))
    transport = ("-c", "protocol.file.allow=always") if use_local_source else ()

    if apply and not registered:
        preview = subprocess.run([sys.executable, str(root / "tools/harness.py"), "init", str(target), "--submodule"])
        if preview.returncode:
            return preview.returncode
        if use_local_source:
            if git(Path(source), "cat-file", "-e", "HEAD:harness/templates/submodule/launcher.py", optional=True) is None:
                raise ValueError("The source checkout must have a committed revision with submodule support.")
        git(target, *transport, "submodule", "add", "--name", "harness", "--", source, ".harness")
        if url is None:
            pin = git(root, "rev-parse", "HEAD")
            if git(checkout, "rev-parse", "HEAD") != pin:
                git(checkout, "switch", "--detach", pin)
                git(target, "add", "--", ".harness")
    elif apply and not (checkout / "tools/harness.py").is_file():
        git(target, *transport, "submodule", "update", "--init", "--", ".harness")

    scaffold = checkout if (checkout / "tools/harness.py").is_file() else root
    if apply and not (checkout / "harness/templates/submodule/launcher.py").is_file():
        raise ValueError("The pinned harness revision lacks submodule support. Check out a revision containing it.")
    command = [sys.executable, str(scaffold / "tools/harness.py"), "init", str(target), "--submodule"]
    if apply:
        command.append("--apply")
    result = subprocess.run(command)
    if result.returncode or not apply:
        return result.returncode
    return project_profiles(checkout, target, apply=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    personal = commands.add_parser("install-skill", help="Install project-from-harness for the current Codex user")
    personal.add_argument("--skills-dir", type=Path, default=Path.home() / ".agents/skills")
    project = commands.add_parser("configure-project", help="Generate the initialized project's native Codex profiles")
    project.add_argument("--target", type=Path, default=ROOT)
    attach = commands.add_parser("attach-project", help="Initialize a project backed by a .harness Git submodule")
    attach.add_argument("target", type=Path)
    attach.add_argument("--url", help="Use a specific trusted harness clone URL or absolute checkout path")
    for command in (personal, project, attach):
        command.add_argument("--apply", action="store_true", help="Write files instead of previewing them")
    args = parser.parse_args()
    try:
        if args.command == "install-skill":
            return user_skill(ROOT, args.skills_dir, args.apply)
        if args.command == "attach-project":
            return attach_project(ROOT, args.target, args.url, args.apply)
        return project_profiles(ROOT, args.target, args.apply)
    except (OSError, ValueError) as error:
        print(f"codex setup: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
