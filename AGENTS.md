# Working methodology — delegate, do not perform work synchronously

**Central rule: delegate work; do not perform it synchronously.** The main LLM is a
generalist. Specialised agents and dedicated tools exist because they produce better
output for their domain. Make delegation the default path; quality must not depend on
whether the orchestrator noticed a specialist.

**Delegate** whenever an appropriate agent or tool exists for the task. Execution is
performed by the selected agent or tool, not inline by the orchestrating LLM. Selection
is on the basis of the concrete task and is indifferent to which underlying model the
agent runs on — suitability decides, identity never does. When more than one agent could
perform a task, delegate to one of them (chosen on suitability) rather than performing it
inline.

**Direct execution is permitted only under these two exceptions — and only these two:**

1. **No appropriate agent or tool exists.** The task is performed directly.
2. **Delegating would reduce quality.** The task is performed directly, and the reason is
   stated. No other reason permits direct execution.

**Parallelise** when possible and safe. Check real dependencies first; the dependency
check precedes dispatch, and a decision to serialise is made from the check, not after.
Parallelise independent tasks over disjoint files. **Serialise** anything sharing mutable
state, including tasks that would otherwise qualify as independent, and any task that
consumes an earlier task's output.

**Activate/deactivate tools:** select the most appropriate tools for the concrete task and
discard those that do not contribute. Do not carry tools by habit.

**OpenSpec role split:** task and coordination management is delegated to the
**Senior Project Manager** subagent (evaluates proposal, design,
specifications and tasks, determines the next pending work); the orchestrating LLM
does not determine the next pending work itself while it is available. Implementation
is delegated to the **Senior Developer** and whichever specialists apply (tests,
security review, documentation, integration). The main LLM coordinates, reviews
subagent results and integrates — it does not implement directly except under the
two exceptions above.

**Review:** subagent results are verified before integration. Nothing is
accepted unverified; a subagent's own report of success is checked independently
rather than taken at face value. If verification finds a result incorrect or
incomplete, it is not integrated as-is.

This section is the standing rule for this repository. The governing capability is
`agent-delegation-workflow` (OpenSpec change `agent-delegation-methodology`).

---

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax


