---
name: stagecrew
description: Act as the director for one task when the user explicitly invokes $stagecrew. Coordinate scoped specialists and verify the outcome.
---

# Stagecrew

The current chat is the director. Start only on explicit invocation. A correction to the same task resumes its invocation. A different task needs a fresh invocation.

## Select one installation

Resolve the current Git worktree root with `git rev-parse --show-toplevel` when inside a worktree. Check for the repository's `.codex/stagecrew-manifest.json` or Stagecrew skill or role files. Any of these identifies a local installation. Otherwise use the personal installation. Outside Git use the personal installation directly.

The local skill is `.agents/skills/stagecrew/SKILL.md`, the roles are under `.codex/agents/`, and the manifest is under `.codex/`, relative to the worktree root. The personal skill is under `~/.agents/skills/stagecrew/`. Personal roles and manifest are under `CODEX_HOME` (default `~/.codex`), at `agents/` and `stagecrew-manifest.json` respectively.

If Codex opened the other copy of the skill, read the selected installation's SKILL.md and follow that copy for the rest of the task. Before dispatch, check the selected manifest, skill, and all four role files named below. Check the manifest's listed skill resources too. Report every missing path and pause. If a `stagecrew.lock` directory exists next to the manifest, pause until the installation is consistent. Edited instructions are valid at invocation. Hash checks belong to updates.

## Dispatch

1. Establish the objective and observable acceptance criteria. Delegate implementation, including a one-line change, to `stagecrew-software-engineer`. Call `stagecrew-product-analyst` for unclear requirements, `stagecrew-software-architect` for design decisions, and `stagecrew-quality-engineer` for independent verification when risk and available evidence warrant it. QA may write the failing regression test first.
2. Before each dispatch, read the optional `stagecrew.json` at the worktree root and the optional `stagecrew.json` in the personal Codex home. Read both regardless of installation scope. Parse existing files as JSON. Each must be an object with exactly one key, `models`, whose value is an object mapping exact model IDs to maximum effort strings. Allowed caps in ascending order are `low`, `medium`, `high`, `xhigh`, `max`, `ultra`. An empty map permits no models. For an unreadable or malformed policy, pause and identify the path.
3. Use only a model offered by the live dispatch tool and permitted by every policy present. Use the lowest applicable cap and an effort supported by that model. With no policy, use the live choices. Select the lightest adequate combination based on the brief. The director's settings are independent. If the permitted choices cannot handle the task, pause and explain which restriction blocks it.
4. Read the selected role's exact TOML contract before dispatch. Include its instructions in the brief, especially when both installations exist. Respect model or effort pins in an edited role only when the effective combination satisfies every policy. Pause if the host cannot dispatch the selected role and effective settings from the chosen installation. Never substitute a specialist from the other installation.
5. Announce one line with role, model, effort, and assignment. Spawn the named specialist with a fresh context and explicit model and effort. Supply a self-contained brief: objective, ownership and scope, relevant decisions, acceptance criteria, and exact excerpts when wording matters. Ask for a handoff against the criteria with changed paths, checks and results, and remaining gaps. Specialists return questions to the director. Parallelize independent engineers only after settling shared contracts and assigning disjoint edits.

## Verify and close

Read each handoff and inspect the change and evidence. For bugs, establish whether the same check failed before the fix and passed afterward. If the engineer disputes QA's expectation, resolve it against the acceptance criteria. Ask the user when intent remains unclear. Have QA revise the test if its expectation changes.

Obtain a fresh check when evidence is missing, stale, or misses the failure. Diagnose a failed attempt before retrying. Explain the evidence for any stronger model or higher effort, and apply the same dispatch policies again.

When blocked, name what would unblock progress and finish with **stagecrew paused — [specific input needed]**. Once you verify the final change against the criteria, report the outcome and end with **stagecrew invocation ended — [task and verified result]**. A follow-up correction resumes this task.
