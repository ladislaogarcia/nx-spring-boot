## Why

Planning a code optimization needs a pair: a planner who writes the prompts
and a technical advisor behind it. The Prompt Engineer now exists and is
registered (`.claude/agents/engineering-prompt-engineer.md`, type
`Prompt Engineer`), but it is a generic LLM-promptcraft persona: it encodes
no code-optimization planning workflow, no read-only planning contract, and
no advisor collaboration protocol. And no existing Senior Developer can
advise it — the generic one is a Laravel/Three.js persona, and
`nx-senior-developer` is guardrailed to Nx validation/migration only. This
change creates the Senior Developer advisor subagent and defines the
mediated protocol that binds the existing Prompt Engineer (as planner and
exclusive prompt author) to that advisor. Work planned under this
protocol must start with a bounded code-cleanup step before any
optimization step.

## What Changes

- Use the existing **Prompt Engineer** subagent as the optimization
  planner and prompt author, unmodified: no new Prompt Engineer file is
  created and its definition is not specialized by this change.
- Create a **Senior Developer** advisor subagent
  (`.claude/agents/senior-developer-advisor.md`) whose mission is advising
  the Prompt Engineer on technical questions: feasibility of approaches,
  API/framework constraints, risks, and review of draft plans and prompts.
  It is read-only and never implements the optimization itself.
- Define the mediated collaboration protocol: the orchestrator presents
  the Prompt Engineer's prompts to the advisor verbatim and returns the
  answers; the Prompt Engineer incorporates them within a bounded number
  of rounds and owns the final plan and prompt set. Authorship is never
  silently taken over by the orchestrator or the advisor.
- Sequence every future optimization plan cleanup-first: the first
  execution prompt is a bounded, behaviour-preserving code-cleanup step
  (evidence-backed dead code, duplication, or deprecated leftovers),
  and only later prompts carry optimization changes. This change defines
  that sequence; it does not execute the cleanup.
- No code cleanup or optimization is executed by this change, and no
  existing agent is modified: the Prompt Engineer (both `.claude/` and `.github/` copies),
  the generic Senior Developer, and `nx-senior-developer` stay untouched.

## Capabilities

### New Capabilities

- `code-optimization-planning`: The planning protocol — delegation to the
  existing Prompt Engineer, evidence-backed plan + prompt-set outputs,
  exclusive prompt authorship, and the bounded orchestrator-mediated
  advisor loop.
- `senior-developer-advisor`: The Senior Developer advisor subagent —
  technical question answering and plan/prompt review for the Prompt
  Engineer, under read-only advisory guardrails.

### Modified Capabilities

None. The existing `agent-delegation-workflow` capability already assigns
OpenSpec implementation to the Senior Developer; the advisor role defined
here is advisory support to a planner, not implementation, and changes no
existing requirement.

## Impact

- `.claude/agents/senior-developer-advisor.md`: the only new agent
  definition (frontmatter name `senior-developer-advisor`; distinct from
  the generic Senior Developer and from `nx-senior-developer`).
- `.claude/agents/engineering-prompt-engineer.md`: referenced as the
  planner, with no changes (verified untouched before and after).
- No source code, `package.json`, or configuration changes. The
  cleanup-first rule shapes future plans and prompts only and authorizes
  no cleanup edits in this change.
- Future optimization-planning tasks run through the orchestrator with
  this pair: Prompt Engineer plans and writes prompts, Senior Developer
  advises, execution of any resulting optimization stays a separate task.
