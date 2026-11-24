import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))

from harness import main  # noqa: E402
from harness_records import PROJECT_FILES  # noqa: E402


class HarnessTests(unittest.TestCase):
    def setUp(self):
        storage = tempfile.TemporaryDirectory(prefix="harness-test-")
        self.addCleanup(storage.cleanup)
        self.project = Path(storage.name) / "project with spaces"
        self.project.mkdir()
        clean = {name: value for name, value in os.environ.items() if not name.startswith("GIT_")}
        environment = patch.dict(os.environ, clean, clear=True)
        environment.start()
        self.addCleanup(environment.stop)
        self.git("init", "-b", "main")
        self.git("config", "user.name", "Harness Test")
        self.git("config", "user.email", "harness-test@example.invalid")
        self.git("config", "core.autocrlf", "false")
        self.git("config", "core.hooksPath", ".fixture-no-hooks")
        self.item = self.project / "docs/work-items/WI-1-account-export"

    def git(self, *args, succeeds=True):
        result = subprocess.run(["git", *args], cwd=self.project, capture_output=True, text=True,
                                encoding="utf-8", errors="replace")
        self.assertEqual(result.returncode == 0, succeeds, result.stdout + result.stderr)
        return result.stdout + result.stderr

    def cli(self, *args, source=False, fails=None):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            result = main(args, root=ROOT if source else self.project)
        if fails:
            self.assertEqual(result, 1, out.getvalue())
            self.assertIn(fails, err.getvalue())
        else:
            self.assertEqual(result, 0, err.getvalue())
        return out.getvalue()

    def initialize(self):
        self.cli("init", str(self.project), "--apply", source=True)

    def new_item(self):
        self.initialize()
        self.cli("intent", "account-export", "--title", "Export account data", "--what", "Download data",
                 "--why", "Keep a portable copy")
        self.cli("new", "account-export", "--title", "Export account data", "--intent", "INT-1")

    def edit(self, name, text):
        (self.item / name).write_text(text, encoding="utf-8", newline="\n")

    def advance(self, phase, fails=None):
        self.cli("advance", "WI-1", phase, "--note", f"Record {phase}", fails=fails)

    def add_plan(self, count=1):
        tasks = []
        for i in range(1, count + 1):
            tasks.append(f"## TASK-{i} — Deliver unit {i}\n\n### Outcome\n\nAC-1 and unit-{i}-outcome\n\n"
                         f"### Scope and context\n\nUse unit-{i}.py.\n\n### Checks and return\n\nRun unit-{i} check.\n")
        self.edit("plan.md", "# WI-1 — Plan\n\nPrivate coordination note.\n\n" + "\n".join(tasks))

    def log(self, number, label, action):
        entry = (f"\n## LOG-{number} — {label}\n\n- When — 2026-11-25T10:00:00Z\n"
                 f"- Actor — lead-developer (run export-lead-1)\n- Action — {action}\n"
                 "- Rationale — AC-1 needs a working export\n- Evidence — export test passed\n")
        with (self.item / "log.md").open("a", encoding="utf-8", newline="\n") as handle:
            handle.write(entry)

    def test_preview_bootstrap_and_retrofit(self):
        self.cli("new", "bad", "--title", "Bad", "--intent", "INT-1", fails="Initialize the project")
        self.assertFalse((self.project / "docs").exists())
        (self.project / "AGENTS.md").write_text("Existing policy\n", encoding="utf-8")
        (self.project / "README.md").write_text("Existing product\n", encoding="utf-8")
        preview = self.cli("init", str(self.project), source=True)
        self.assertIn("Would add docs/idea/README.md", preview)
        self.assertFalse((self.project / "docs").exists())
        self.initialize()
        self.assertEqual((self.project / "AGENTS.md").read_text(encoding="utf-8"), "Existing policy\n")
        self.assertEqual((self.project / "README.md").read_text(encoding="utf-8"), "Existing product\n")
        for name in PROJECT_FILES:
            self.assertTrue((self.project / "docs" / name).is_file(), name)
        self.assertFalse((self.project / ".agents").exists())
        self.assertNotIn("Add ", self.cli("init", str(self.project), "--apply", source=True))
        result = subprocess.run([sys.executable, str(self.project / "tools/harness.py"), "check"], cwd=ROOT,
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.git("add", ".")
        self.cli("check", "--staged")

    def test_typed_ids_and_layout(self):
        self.new_item()
        self.cli("adr", "file-store", "--title", "Store files separately", "--decision", "Use file storage",
                 "--why", "Bound database size")
        self.cli("adr", "expiry", "--title", "Expire download links", "--decision", "Expire after an hour",
                 "--why", "Limit exposure")
        self.cli("debt", "cleanup", "--title", "Cleanup retries", "--impact", "Temporary files accumulate",
                 "--revisit", "A failed cleanup remains for a day")
        self.cli("standard", "migrations", "--title", "Plan data changes", "--rule", "Exercise rollback",
                 "--scope", "Persisted schema changes")
        self.assertIn("ADR-2 | Expire download links | docs/arch/ADR-2-expiry.md", self.cli("index", "ADR"))
        self.assertIn("STD-2 | Plan data changes | docs/standards/STD-2-migrations.md", self.cli("index", "STD"))
        self.assertIn("DEBT-1", self.cli("index", "DEBT"))
        self.assertIn("INT-1", (self.item / "spec.md").read_text(encoding="utf-8"))
        self.cli("check", fails="STD-2-migrations.md")
        with (self.project / "docs/standards/README.md").open("a", encoding="utf-8") as handle:
            handle.write("\n- [STD-2 — Plan data changes](STD-2-migrations.md)\n")
        (self.project / "docs/arch/002-ambiguous.md").touch()
        self.cli("check", fails="Expected a name like ADR-1")
        (self.project / "docs/arch/002-ambiguous.md").unlink()
        (self.project / "docs/arch/ADR-2-duplicate.md").touch()
        self.cli("check", fails="Duplicate ADR-2")

    def test_complete_flow_and_brief_context(self):
        self.new_item()
        self.advance("specified", fails="acceptance criteria")
        with (self.item / "spec.md").open("a", encoding="utf-8") as handle:
            handle.write("\n- AC-1 — Download a valid export.\n- AC-2 — Require owner access.\n")
        self.advance("specified")
        self.add_plan(5)
        self.advance("planned")
        brief = self.cli("brief", "WI-1", "TASK-3")
        self.assertIn("unit-3-outcome", brief)
        for hidden in ("Private coordination note", "TASK-1", "TASK-2", "TASK-4", "TASK-5", "INT-1"):
            self.assertNotIn(hidden, brief)
        self.log(1, "Implementation", "Made account exports available")
        self.cli("block", "WI-1", "--note", "Awaiting a test account")
        self.advance("implemented", fails="Cannot advance")
        self.cli("unblock", "WI-1", "--note", "Test account was provisioned")
        self.advance("implemented")
        self.advance("reviewed", fails="Review passed")
        self.edit("review.md", "# WI-1 — Review\n\n- [x] Review passed\n\nReviewer checked revision abc123.\n")
        self.advance("reviewed")
        self.edit("verify.md", "# WI-1 — Verification\n\n- [x] Verification passed\n\n- AC-1 — Export parsed.\n")
        self.advance("verified", fails="AC-2")
        self.cli("rework", "WI-1", "planned", "--note", "Fix owner access in implementation")
        self.advance("implemented", fails="Refresh")
        self.log(2, "Implementation", "Restricted export access to the owner")
        self.advance("implemented")
        self.advance("reviewed", fails="Refresh")
        self.edit("review.md", "# WI-1 — Review\n\n- [x] Review passed\n\nReviewer checked revision def456.\n")
        self.advance("reviewed")
        self.edit("verify.md", "# WI-1 — Verification\n\n- [x] Verification passed\n\n"
                              "Preview env, revision def456.\n- AC-1 — Export parsed.\n- AC-2 — Nonowner denied.\n")
        self.advance("verified")
        self.log(3, "Handoff", "Owner can download from Settings in preview")
        self.advance("done")
        self.cli("check")
        self.assertEqual(json.loads(self.cli("status", "WI-1", "--json"))["phase"], "done")

    def test_committed_records_and_git_index(self):
        self.new_item()
        self.log(1, "Decision", "Use a separate file store")
        self.git("add", ".")
        self.git("commit", "-m", "Initial work item")
        spec = self.item / "spec.md"
        original = spec.read_text(encoding="utf-8")
        spec.write_text(original.replace("[INT-1]", "[1]"), encoding="utf-8")
        self.cli("check", fails="needs a link to INT-1")
        self.cli("check", "--staged")
        self.git("add", spec.relative_to(self.project).as_posix())
        spec.write_text(original, encoding="utf-8")
        self.cli("check", "--staged", fails="needs a link to INT-1")
        self.git("add", ".")
        log = self.item / "log.md"
        log.write_text(log.read_text(encoding="utf-8").replace("file store", "database"), encoding="utf-8")
        self.cli("check", "--base", "HEAD", fails="activity log is append-only")
        self.git("restore", "--", log.relative_to(self.project).as_posix())
        state = self.item / "state.json"
        state.write_text(state.read_text(encoding="utf-8").replace("Linked INT-1", "Rewrote the original event"),
                         encoding="utf-8")
        self.cli("check", "--base", "HEAD", fails="Lifecycle history is append-only")

    def test_git_hook_rejects_an_invalid_commit(self):
        self.new_item()
        self.git("config", "core.hooksPath", ".githooks")
        self.git("add", ".")
        self.git("add", "--chmod=+x", ".githooks/pre-commit")
        self.git("rm", "--cached", "docs/idea/idea.md")
        with patch.dict(os.environ, {"HARNESS_PYTHON": sys.executable}):
            error = self.git("commit", "-m", "Should fail", succeeds=False)
        if os.name == "nt" and "NtCreateDirectoryObject" in error:
            self.skipTest("The Windows sandbox blocked the Git for Windows shell.")
        self.assertIn("Missing required project files", error)
        self.assertIn("docs/idea/idea.md", error)

    def test_usage_is_idempotent_and_preserves_unknowns(self):
        self.new_item()
        measured = ("usage", "record", "WI-1", "--run", "run-1", "--role", "backend-engineer",
                    "--source", "measured", "--input", "30", "--cached-input", "10")
        self.cli(*measured)
        self.assertIn("already recorded", self.cli(*measured))
        self.cli(*measured, "--output", "20", fails="already exists with different usage")
        self.cli("usage", "record", "WI-1", "--run", "run-2", "--role", "qa-engineer", "--source", "unavailable")
        report = json.loads(self.cli("usage", "report", "WI-1", "--json"))
        self.assertEqual(report["measured"]["input"], 30)
        self.assertIsNone(report["measured"]["output"])
        self.assertEqual(report["unavailable"]["runs"], 1)
        self.cli("check")


if __name__ == "__main__":
    unittest.main()
