import json
import os
import shutil
import subprocess
import sys
import tempfile
import tomllib
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
ADAPTER = Path("harness/integrations/codex/setup.py")


class CodexSetupTests(unittest.TestCase):
    def run_command(self, *args):
        env = {name: value for name, value in os.environ.items() if not name.startswith("GIT_")}
        result = subprocess.run(args, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if os.name == "nt" and "NtCreateDirectoryObject" in result.stderr:
            self.skipTest("The Windows sandbox blocked the Git for Windows shell.")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        return result.stdout + result.stderr

    def test_personal_skill_preview_apply_and_repeat(self):
        with tempfile.TemporaryDirectory() as path:
            skill_root = Path(path) / "personal skills"
            command = (sys.executable, str(ROOT / ADAPTER), "install-skill", "--skills-dir", str(skill_root))
            self.assertIn("Would add", self.run_command(*command))
            self.assertFalse(skill_root.exists())
            self.run_command(*command, "--apply")
            installed = skill_root / "project-from-harness"
            self.assertIn("name: project-from-harness", (installed / "SKILL.md").read_text(encoding="utf-8"))
            settings = json.loads((installed / "source.json").read_text(encoding="utf-8"))
            self.assertEqual(Path(settings["root"]), ROOT)
            self.assertIn("already configured", self.run_command(*command, "--apply"))

    def test_project_profiles_preserve_collisions_and_render_native_files(self):
        with tempfile.TemporaryDirectory() as path:
            project = Path(path) / "Project with spaces"
            project.mkdir()
            self.run_command("git", "-C", str(project), "init", "-q", "-b", "main")
            self.run_command(sys.executable, str(ROOT / "tools/harness.py"), "init", str(project), "--apply")
            command = (sys.executable, str(project / ADAPTER), "configure-project")
            skill_path = project / ".agents/skills/long-plan/SKILL.md"
            skill_path.parent.mkdir(parents=True)
            skill_path.write_text("existing customization", encoding="utf-8")
            self.assertIn("Keep existing", self.run_command(*command, "--apply"))
            self.assertEqual(skill_path.read_text(encoding="utf-8"), "existing customization")
            skill_path.unlink()

            self.run_command(*command, "--apply")
            self.assertEqual(skill_path.read_bytes(), (ROOT / "harness/skills/long-plan/SKILL.md").read_bytes())
            for role in (ROOT / "harness/roles").glob("*.md"):
                profile = tomllib.loads((project / ".codex/agents" / f"{role.stem}.toml").read_text(encoding="utf-8"))
                self.assertEqual(profile["name"], role.stem)
                self.assertTrue(profile["description"])
                self.assertEqual(profile["developer_instructions"], role.read_text(encoding="utf-8"))
            self.assertFalse((project / ".agents/skills/project-from-harness").exists())
            self.assertIn("already configured", self.run_command(*command, "--apply"))

    def test_project_can_commit_harness_changes_and_advance_its_pin(self):
        with tempfile.TemporaryDirectory() as path:
            parent = Path(path)
            source = parent / "Harness source"
            project = parent / "Product repository"
            shutil.copytree(ROOT, source, ignore=shutil.ignore_patterns(".git", "__pycache__", ".codex", ".agents"))
            project.mkdir()
            git = ("git", "-c", "user.name=Harness Test", "-c", "user.email=harness-test@example.invalid")
            self.run_command(*git, "-C", str(source), "init", "-q", "-b", "main")
            self.run_command(*git, "-C", str(source), "add", ".")
            self.run_command(*git, "-C", str(source), "commit", "-qm", "Harness snapshot")
            self.run_command(*git, "-C", str(project), "init", "-q", "-b", "main")

            attach = (sys.executable, str(source / ADAPTER), "attach-project", str(project))
            self.run_command(*attach)
            self.assertFalse((project / ".harness").exists())
            self.run_command(*attach, "--apply")
            first_pin = self.run_command(*git, "-C", str(project), "ls-files", "--stage", "--", ".harness")
            self.assertTrue(first_pin.startswith("160000 "))
            self.assertFalse((project / "tools/harness_workflow.py").exists())
            self.assertEqual(sorted(file.name for file in (project / "tools").iterdir()), ["harness.py"])
            launcher = (sys.executable, str(project / "tools/harness.py"))
            self.run_command(*launcher, "check")
            self.assertIn(".harness/harness/skills/long-plan/SKILL.md",
                          (project / ".agents/skills/long-plan/SKILL.md").read_text(encoding="utf-8"))

            checkout = project / ".harness"
            template = Path("harness/templates/records/intent.md")
            with (checkout / template).open("a", encoding="utf-8") as handle:
                handle.write("\nSubmodule template change\n")
            self.run_command(*git, "-C", str(checkout), "switch", "-qc", "project-improvement")
            self.run_command(*git, "-C", str(checkout), "add", str(template))
            self.run_command(*git, "-C", str(checkout), "commit", "-qm", "Change intent template")
            self.run_command(*launcher, "intent", "pilot", "--title", "Pilot", "--what", "A pilot", "--why", "Test")
            intent = project / "docs/idea/intents/INT-1-pilot.md"
            self.assertIn("Submodule template change", intent.read_text(encoding="utf-8"))
            self.run_command(*launcher, "new", "pilot", "--title", "Pilot", "--intent", "INT-1")
            self.assertEqual(first_pin, self.run_command(*git, "-C", str(project), "ls-files", "--stage", "--", ".harness"))

            self.run_command(*git, "-C", str(checkout), "push", "origin", "HEAD:refs/heads/project-improvement")
            self.run_command(*git, "-C", str(project), "add", ".")
            self.assertNotEqual(first_pin, self.run_command(*git, "-C", str(project), "ls-files", "--stage", "--", ".harness"))
            self.run_command(*git, "-C", str(project), "commit", "-qm", "Advance harness pin")
            clone = parent / "Product clone"
            self.run_command(*git, "-c", "protocol.file.allow=always", "clone", "-q", "--recurse-submodules",
                             str(project), str(clone))
            self.run_command(sys.executable, str(clone / "tools/harness.py"), "check")
