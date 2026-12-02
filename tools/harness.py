"""Run the pinned harness against this project."""

import sys
from pathlib import Path


project = Path(__file__).resolve().parents[1]
tools = project / ".harness" / "tools"
if not (tools / "harness.py").is_file():
    sys.exit("Initialize the harness with `git submodule update --init -- .harness`.")

sys.path.insert(0, str(tools))
from harness import main  # noqa: E402

sys.exit(main(root=project))
