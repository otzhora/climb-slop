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

    def specify(self, *criteria):
        with (self.item / "spec.md").open("a", encoding="utf-8") as handle:
            handle.write("\n" + "\n".join(f"- AC-{number} — {value}" for number, value in enumerate(criteria, 1)) + "\n")
        self.advance("specified")

    def add_plan(self, count=1, round_number=1):
        tasks = []
        for i in range(1, count + 1):
            tasks.append(f"## TASK-{i} — Deliver unit {i}\n\n### Outcome\n\nAC-1 and unit-{i}-outcome\n\n"
                         f"### Scope and context\n\nUse unit-{i}.py.\n\n### Checks and return\n\nRun unit-{i} check.\n")
        self.edit("plan.md", f"# WI-1 — Plan\n\nPrivate coordination note {round_number}.\n\n"
                  + "\n".join(tasks) + "\n## Integration\n\nPrivate integration note.\n")

    def plan_review(self, verdict, note="Plan findings recorded", fails=None):
        return self.cli("plan-review", "WI-1", "--verdict", verdict, "--by", "plan-reviewer",
                        "--note", note, fails=fails)

    def approve(self, *extra, fails=None):
        self.cli("approve-plan", "WI-1", "--by", "owner", "--note", "Approved this revision", *extra, fails=fails)

    def log(self, number, label, action, tests=""):
        entry = (f"\n## LOG-{number} — {label}\n\n- When — 2026-11-25T10:00:00Z\n"
                 f"- Actor — lead-developer (run export-lead-1)\n- Action — {action}\n"
                 "- Rationale — AC-1 needs a working export\n- Evidence — export test passed\n" + tests)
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
        self.specify("Download a valid export.", "Require owner access.")
        self.add_plan(5)
        self.advance("planned")
        self.cli("brief", "WI-1", "TASK-3", fails="require an approved")
        self.advance("implemented", fails="Cannot advance")
        self.approve(fails="requires a passed plan review")
        self.plan_review("changes-requested", "Specify owner access checks")
        self.assertEqual(json.loads(self.cli("status", "WI-1", "--json"))["phase"], "specified")
        self.advance("planned", fails="Refresh")
        self.add_plan(5, round_number=2)
        self.advance("planned")
        self.plan_review("pass")
        self.advance("approved", fails="Use plan-review or approve-plan")
        self.approve()
        brief = self.cli("brief", "WI-1", "TASK-3")
        self.assertIn("unit-3-outcome", brief)
        for hidden in ("Private coordination note", "TASK-1", "TASK-2", "TASK-4", "TASK-5", "INT-1"):
            self.assertNotIn(hidden, brief)
        self.assertNotIn("Private integration note", self.cli("brief", "WI-1", "TASK-5"))
        self.log(1, "Implementation", "Made account exports available")
        self.advance("implemented", fails="needs Red or Tests-first exception")
        tests = "- Red — test_export failed because export was unavailable\n- Green — test_export passed\n"
        self.log(2, "Implementation", "Integrated tests-first change", tests)
        self.cli("block", "WI-1", "--note", "Awaiting a test account")
        self.advance("implemented", fails="Cannot advance")
        self.cli("unblock", "WI-1", "--note", "Test account was provisioned")
        self.advance("implemented")
        self.advance("reviewed", fails="Review passed")
        self.edit("review.md", "# WI-1 — Review\n\n- [x] Review passed\n\nReviewer checked revision abc123.\n")
        self.advance("reviewed")
        self.advance("verified", fails="Cannot advance")
        self.edit("verify.md", "# WI-1 — Verification\n\n## QA\n\n- [x] QA passed\n\n- AC-1 — Export parsed.\n")
        self.advance("qa-passed", fails="AC-2")
        self.cli("rework", "WI-1", "approved", "--note", "Fix owner access in implementation")
        self.advance("implemented", fails="Refresh")
        self.log(3, "Implementation", "Restricted export access to the owner", tests)
        self.advance("implemented")
        self.advance("reviewed", fails="Refresh")
        self.edit("review.md", "# WI-1 — Review\n\n- [x] Review passed\n\nReviewer checked revision def456.\n")
        self.advance("reviewed")
        qa = ("# WI-1 — Verification\n\n## QA\n\n- [x] QA passed\n\n"
              "Preview env, revision def456.\n- AC-1 — Export parsed.\n- AC-2 — Nonowner denied.\n")
        self.edit("verify.md", qa)
        self.advance("qa-passed")
        self.advance("verified", fails="needs exactly one Final verification section")
        self.edit("verify.md", qa + "\n## Final verification\n\n- [x] Verification passed\n\nAll checks passed on def456.\n")
        self.advance("verified")
        self.log(4, "Handoff", "Owner can download from Settings in preview")
        self.advance("done")
        self.cli("check")
        self.assertEqual(json.loads(self.cli("status", "WI-1", "--json"))["phase"], "done")

    def test_three_plan_reviews_require_an_owner_decision(self):
        self.new_item()
        self.specify("Export a readable file.")
        for turn in range(1, 4):
            self.add_plan(round_number=turn)
            self.advance("planned")
            outcome = self.plan_review("changes-requested", f"Open plan finding {turn}")
        self.assertIn("review limit reached (3)", outcome)
        result = json.loads(self.cli("status", "WI-1", "--json"))
        self.assertEqual(result["plan_reviews"], 3)
        self.assertEqual(result["next"], "owner decision")
        self.assertTrue(result["plan_review_limit_reached"])
        self.plan_review("pass", fails="Plan review is closed")
        self.cli("rework", "WI-1", "specified", "--note", "Try again", fails="owner's decision")
        self.approve(fails="--accept-open-findings")
        self.approve("--accept-open-findings")
        self.assertIn("[approved]", self.cli("status", "WI-1"))
        self.cli("check")

    def test_owner_feedback_reopens_plan_and_requires_fresh_approval(self):
        self.new_item()
        self.specify("Export a readable file.")
        self.add_plan()
        self.advance("planned")
        self.plan_review("pass")
        self.add_plan(round_number=8)
        self.approve(fails="Accepted evidence for planned changed")
        self.add_plan()
        self.cli("owner-plan-changes", "WI-1", "--by", "owner", "--note", "Prefer built-in CSV writer")
        self.assertEqual(json.loads(self.cli("status", "WI-1", "--json"))["plan_reviews"], 0)
        self.add_plan(round_number=2)
        self.advance("planned")
        self.plan_review("pass")
        self.approve()
        self.cli("rework", "WI-1", "specified", "--note", "New requirements affect the approved plan")
        self.add_plan(round_number=3)
        self.advance("planned")
        self.approve(fails="requires a passed plan review")
        self.cli("check")

    def test_original_work_item_remains_usable(self):
        self.new_item()
        state = json.loads((self.item / "state.json").read_text(encoding="utf-8"))
        state["schema"] = 1  # Emulate a record created by the previous harness version.
        self.edit("state.json", json.dumps(state))
        self.specify("Export a readable file.")
        self.add_plan()
        self.advance("planned")
        self.log(1, "Implementation", "Verified the legacy implementation")
        self.advance("implemented")
        self.edit("review.md", "# WI-1 — Review\n\n- [x] Review passed\n\nReviewer checked revision legacy1.\n")
        self.advance("reviewed")
        self.edit("verify.md", "# WI-1 — Verification\n\n- [x] Verification passed\n\n- AC-1 — Export parsed.\n")
        self.advance("verified")
        self.cli("check")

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

    def test_work_item_rename_retains_history_by_id(self):
        self.new_item()
        self.log(1, "Decision", "Use a separate file store")
        self.cli("usage", "record", "WI-1", "--run", "old-run", "--role", "lead", "--source", "unavailable")
        self.git("add", ".")
        self.git("commit", "-m", "Initial work item")

        renamed = self.item.with_name("WI-1-export-discovery")
        self.git("mv", self.item.relative_to(self.project).as_posix(), renamed.relative_to(self.project).as_posix())
        self.item = renamed
        self.cli("check", "--staged")
        self.cli("check", "--base", "HEAD")
        self.assertIn(renamed.name, self.cli("index", "WI"))

        for name, original, replacement, error in (
            ("log.md", "file store", "database", "activity log is append-only"),
            ("state.json", "Linked INT-1", "Rewrote the original event", "Lifecycle history is append-only"),
            ("usage.json", "old-run", "rewritten-run", "Usage history is append-only"),
        ):
            with self.subTest(name=name):
                original_text = (self.item / name).read_text(encoding="utf-8")
                self.assertIn(original, original_text)
                self.edit(name, original_text.replace(original, replacement))
                self.cli("check", "--base", "HEAD", fails=error)
                self.edit(name, original_text)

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
