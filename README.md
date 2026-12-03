# Stagecrew

Stagecrew is a Codex skill for Director Driven Development. Use `$stagecrew Fix bug #1254` to make the current chat the director for that task. An ordinary request such as `Fix bug #1254` uses your usual Codex workflow. The director talks to the user, assigns bounded work to specialists, and verifies the result. See the [glossary](CONTEXT.md) for role definitions.

## Running a task

| Built-in specialist | When the director assigns it |
| --- | --- |
| `stagecrew-product-analyst` | The intended behavior or acceptance criteria need clarification. |
| `stagecrew-software-architect` | Implementation depends on a design decision or a shared contract. |
| `stagecrew-software-engineer` | A change needs implementation, even a one-line fix. The engineer can add tests. |
| `stagecrew-quality-engineer` | Risk or available evidence warrants independent QA. QA can write a failing regression test to define a bug before the engineer fixes it. |

Each specialist gets a self-contained brief with the objective, scope, relevant decisions, and acceptance criteria. The director includes chat excerpts when exact wording matters. Specialists bring questions back to the director, who owns further delegation. Multiple engineers may work in parallel once shared contracts are settled and their edits are independent with separate ownership.

Each handoff reports changes and their locations, checks run and their results, and anything blocked or unverified against the acceptance criteria. For a bug, it says whether the same check failed before the fix and passed afterward. If the engineer disputes QA’s expected behavior, the director checks the acceptance criteria and asks the user if the intent is unclear. QA revises the test if the expectation changes.

The director owns final verification. Evidence tied to the final change is sufficient when it covers the acceptance criteria. Missing, stale, or incomplete evidence requires a fresh check. When blocked, the director explicitly marks the invocation **paused** and names the input needed. At completion, the director explicitly marks the invocation **ended** and names the task. A follow-up correction resumes the same invocation. A new task needs a fresh invocation.

## Choosing a model and reasoning effort

For every brief, the director selects the lightest available model and reasoning effort adequate for the work. A specialist may use more effort than the director. Each dispatch gets one visible line naming the role, model, effort, and assignment, for example “Software engineer · Sol / low · reproduce and fix #1254.” A retry with a stronger model or higher effort requires evidence that the change addresses the blocker. The director states that reason.

An optional personal policy and an optional repository `stagecrew.json` each list permitted models and the maximum effort for each. Both apply regardless of installation scope. A model must be allowed by every policy present, and the lowest applicable effort cap wins. With no policy, the director chooses from the options available in Codex. An unreadable or invalid policy pauses dispatch and identifies the file. If no permitted choice is adequate, the director pauses and explains the limiting restriction.

Put personal limits in `$CODEX_HOME/stagecrew.json` (default `~/.codex/stagecrew.json`) and team limits in `stagecrew.json` at the Git worktree root. Use exact model identifiers available in your Codex session. For example:

```json
{
  "models": {
    "gpt-6.2-sol": "high",
    "gpt-6.2-astra": "medium"
  }
}
```

The director applies these rules when using the Codex dispatch tool. An empty `models` object permits no dispatch. The installer leaves policy files under their owners' control.

## Installing and updating

The CLI requires Node.js 20 or newer. Local installation also requires Git. The CLI version supplies the workflow version. After publication the public package commands are:

```sh
npx @moondancer83/stagecrew install --local
npx @moondancer83/stagecrew update --global
```

Both commands require exactly one scope flag and act only on that installation. `--global` serves one developer. `--local` targets the current Git worktree root from any subdirectory and stops outside a worktree. A local installation takes precedence as a whole. A missing local agent blocks invocation and is reported by path. Edited local instructions remain runnable.

A local installation contains seven files. The skill and its Codex explicit-invocation setting live under `.agents/skills/stagecrew/`, four role definitions under `.codex/agents/`, and the version and expected SHA-256 hashes in `.codex/stagecrew-manifest.json`. Stage and commit them together. A teammate can invoke and update the committed installation from a fresh clone. A global installation uses `~/.agents/skills/stagecrew/` and the personal Codex home. Use a trusted project with custom agents enabled in Codex.

| Operation | Required outcome |
| --- | --- |
| First install | If any destination exists, including an identical file, report every conflicting path before writing anything. |
| Update preflight | If any installed file is edited or missing, stop before writing and report all affected paths together. Treat LF and CRLF as equivalent when checking hashes. |
| Downgrade | Stop before writing and report the installed and requested versions. |
| Update write failure | Restore the previous installation where possible. Advance the manifest only after every file is in place. Report the blocking path and any paths still needing repair. |

## Run from source or install a local package

Run `npm ci` and `npm test` in this checkout. Run `npm pack` to build the distributable tarball. From the target Git repository, run the following command using the actual archive path:

```sh
npx --package=/path/to/moondancer83-stagecrew-1.0.0.tgz stagecrew install --local
```

The same tests exercise install, update, conflicts, rollback, and fresh-clone behavior on Windows, macOS, and Linux.
