---
name: long-plan
description: Decide where a new or existing project should go next and turn that direction into a detailed feature roadmap with the owner or under delegated judgment.
---

Use this when the direction, audience, or product priorities are open. The deliverable is an updated `docs/idea/roadmap.md` with a direction, a sequence of small features, and a clear next move. For routine updates within an agreed direction, use the `plan-roadmap` skill.

## Assess the starting point

Read `docs/idea/README.md`, the product idea and roadmap, relevant `INT` records, and `python tools/harness.py status` when the harness is initialized. Inspect representative product entry points, tests, or release evidence when they affect a recommendation. Use relevant architecture and debt records to check constraints. Summarize what is usable now, work underway, the biggest gaps, and what remains uncertain. Separate verified delivery from plans and local implementation. For a new project, start with the initial idea and constraints that are actually known.

## Decide direction together

Use the owner's stated goals and the findings to propose a direction. Describe who benefits, what useful outcome the project should reach next, how to recognize success, and what can wait. Explain the main tradeoff. When a meaningful choice remains, ask one focused question with a recommendation and explain how the alternatives would change the roadmap. Bring a proposal the owner can react to.

When the owner delegates the choice or has already given enough direction, select the most credible path and state the assumptions behind it. Prefer a first outcome that is useful on its own and tests a major uncertainty early. While a consequential owner decision is pending, keep the agreed roadmap intact and label any new proposal as tentative. Record new owner intent only after it is actually expressed or agreed.

## Fill the roadmap

Save the file in the target project. For a new target, use the harness `init` command to generate the project scaffold if needed.

Write the direction, scope, and prioritization rationale in `docs/idea/roadmap.md`. Preserve agreed commitments or explain an agreed change. Use Now, Next, and Later to sequence outcomes. Break the near-term work into small features that can be built and checked independently once their prerequisites are in place. Give each a concrete behavior, an observable success check, dependencies where relevant, and links to any existing `INT`, `WI`, or `ADR` records. Use stable `RM` IDs for new entries when the roadmap has no established identifiers. Give Later items a reason to revisit them. Leave implementation tasks to the eventual work-item plans.

For example, split “Export account data” into “Download a CSV of your own records” and “Download a CSV with headers when no records exist.” The second feature can depend on the first and has a concrete success check. Keep features this precise where it affects sequencing or what the owner will get.

Before handing back, check that the first feature can start, the order reflects dependencies, and the file distinguishes agreed direction from open choices. Summarize what changed in the roadmap and name the first feature and any decision still needed.
