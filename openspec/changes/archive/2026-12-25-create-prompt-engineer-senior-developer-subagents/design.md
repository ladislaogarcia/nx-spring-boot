## Context

`.claude/agents/` now holds three definitions: `engineering-prompt-engineer.md`
(frontmatter name `Prompt Engineer`, 207 lines — a generic specialist in
crafting, testing, and optimizing LLM prompts; recently added and already
resolving as a subagent type), `engineering-senior-developer.md`
(frontmatter name `Senior Developer`, a Laravel/Livewire/Three.js persona
mirrored in `.github/agents/`), and `senior-developer.md`
(`nx-senior-developer`, created by the preceding change and guardrailed to
Nx validation/migration). The Prompt Engineer is highly relevant to prompt
authorship, but its definition encodes no code-optimization planning
workflow, no read-only planning contract, and no advisor protocol; a
similar generic copy also exists under `.github/agents/`.

The existing `agent-delegation-workflow` capability already requires
delegating work to the suitable specialist and verifying subagent output
before integration, and assigns OpenSpec implementation to the Senior
Developer. This change fits inside that rule: planning is delegated to the
Prompt Engineer, technical advice to a Senior Developer acting as advisor,
and neither replaces the implementer role. No specific optimization target
is named by this change; the pair is a reusable capability the orchestrator
invokes per task with a scope.

## Goals / Non-Goals

**Goals:**

- A Senior Developer advisor subagent that answers the Prompt Engineer's
  technical questions and reviews draft plans/prompts read-only.
- A defined planning protocol binding the existing Prompt Engineer to that
  advisor: exclusive prompt authorship, bounded mediated rounds, and a
  clear plan + prompt-set output contract.
- Verification (smoke run) that the generic Prompt Engineer, driven by the
  orchestrator's delegation prompt carrying this protocol, actually plans
  and authors prompts within it.

**Non-Goals:**

- Creating or specializing the Prompt Engineer definition — it is used
  as-is; specialization is a possible follow-up change if the smoke run
  shows the generic definition insufficient (see Decision 1).
- Executing the cleanup-first step or any code optimization, or editing
  the code being cleaned or optimized.
- Modifying any existing agent definition, or mirroring new definitions to
  other harnesses.
- Direct subagent-to-subagent invocation (see Decision 3).

## Decisions

### 1. Reuse the existing Prompt Engineer as-is; create only the advisor

The sole new file is `.claude/agents/senior-developer-advisor.md`
(`name: senior-developer-advisor`, a unique slug, so Agent invocation is
unambiguous alongside the generic `Senior Developer` and
`nx-senior-developer` — the same naming precedent). The Prompt Engineer's
definition is not modified or specialized by this change. Consequence: the
planning contract (read-only analysis, exclusive prompt authorship, bounded
loop, plan/prompt output format) is carried by the
`code-optimization-planning` capability and by the orchestrator's
delegation prompt on each invocation, and the smoke run in `tasks.md`
verifies the generic Prompt Engineer performs under it.

Alternatives considered: create a specialized planning Prompt Engineer
(rejected for now — the generic Prompt Engineer was just provided for this
role, and editing a shared persona risks its other uses; if the smoke run
fails, a follow-up change should specialize it explicitly rather than
editing inline); reuse `nx-senior-developer` as advisor (rejected — its
guardrails confine it to Nx validation/migration and would mis-scope every
advisory answer); overwrite the generic Senior Developer (rejected — it
serves other workflows).

### 2. The Prompt Engineer authors every prompt, exclusively

All prompts in this workflow are written by the Prompt Engineer: the
consultation prompts addressed to the advisor and the execution prompts
embedded in the final plan (each self-contained — context, scope/files,
constraints, steps, validation, done criteria — for whoever later
implements). The orchestrator presents consultation prompts verbatim; the
advisor may propose corrections, but the Prompt Engineer decides and
authors the revision. Rationale: the request is explicit ("Los prompts que
los haga el Prompt Engineer"), and single authorship keeps the prompt set
coherent and attributable — doubly important when the author's own
definition is generic and the contract arrives via the delegation prompt.

Alternative considered: the orchestrator drafts the advisor questions
(rejected — it splits authorship away from the agent that holds the
planning context, and invites silent paraphrase drift).

### 3. Orchestrator-mediated loop, bounded rounds

The Prompt Engineer never invokes the advisor directly. The loop is:
Prompt Engineer emits a consultation prompt → orchestrator invokes the
advisor with that text → advisor's answer returns to the Prompt Engineer →
Prompt Engineer revises. Default budget: one consultation round plus one
final plan/prompt review; further rounds only with the reason recorded.
Rationale: direct nesting is session-dependent and removes the verification
point that `agent-delegation-workflow` mandates; mediation keeps every
prompt and answer inspectable evidence.

### 4. Both agents are read-only toward the target code

The Prompt Engineer reads/searches code and emits plan + prompt artifacts
(in its report, or files the orchestrator designates) — instructed via the
delegation prompt, since its definition is unchanged; the advisor is
read-only by its own definition. Neither edits the code being optimized and
neither commits. Implementation stays a separate, later delegation — per
the existing capability, to the Senior Developer executor armed with the
Prompt Engineer's execution prompts.

### 5. Output contracts are specified in the protocol and the advisor definition

Prompt Engineer output (per `code-optimization-planning`): optimization
plan (scope and targets with code evidence, problems found, options
considered, recommendation, risks and trade-offs, sequenced steps each
mapped to an execution prompt — beginning with a bounded,
behaviour-preserving code-cleanup step as its own first prompt, before
any optimization step — validation criteria) plus the prompt set,
with unknowns stated rather than invented. Advisor output (in its own
definition): direct answer first, then evidence (code/API facts),
feasibility verdict when asked, risks, whether any cleanup-first step
is bounded and behaviour-preserving, alternatives, proposed prompt
corrections, and explicit unknowns with how to verify them.

## Risks / Trade-offs

- [Generic Prompt Engineer lacks the planning contract in its own definition]
  → The contract is carried by the orchestrator's delegation prompt and
  verified by the smoke run; if the Prompt Engineer drifts (e.g. implements
  instead of planning), stop and propose a specialization change instead of
  editing its definition inline.
- [Authorship drift — orchestrator paraphrases a prompt when delegating] →
  The specs require verbatim presentation; the orchestrator records the
  prompt text as evidence so drift is visible.
- [Advisor persona creep — an existing Senior Developer habit (implementing,
  Nx-only guardrails) leaks into advice] → The advisor has its own file,
  read-only guardrails, and a response contract; the orchestrator verifies
  answers against it before returning them to the Prompt Engineer.
- [Ungrounded plan — optimization targets asserted without code evidence] →
  Every target requires file/symbol evidence, and the advisor's feasibility
  review is the gate before the plan is final.
- [Cleanup becomes an unbounded refactor] → The cleanup-first step is
  bounded to evidence-backed dead code/duplication/deprecated leftovers,
  behaviour-preserving, and separately prompted and validated before
  optimization prompts.
- [Unbounded consultation loops] → Default two advisor touches (consult,
  then final review); unresolved items become explicit open questions in
  the plan instead of more rounds.
- [Three "Senior Developer" agents confuse selection] → Unique slugs
  (`Senior Developer` generic, `nx-senior-developer`,
  `senior-developer-advisor`) with descriptions stating each mission.

## Migration Plan

1. Verify the existing Prompt Engineer (`engineering-prompt-engineer.md` in
   `.claude/agents/`): present, frontmatter name `Prompt Engineer`, type
   resolvable; record its untouched baseline.
2. Create `.claude/agents/senior-developer-advisor.md` per Decision 1.
3. Verify all existing agent files show no diff (Prompt Engineer in both
   `.claude/` and `.github/`, generic Senior Developer in both,
   `nx-senior-developer`).
4. Smoke-run the pair plan-only (see `tasks.md`), verifying that the
   resulting plan sequences a bounded cleanup prompt first while
   performing no cleanup edits in this change; new types may only
   resolve after a session restart — if so, record it and run in a fresh
   session rather than executing inline.

Rollback: delete `.claude/agents/senior-developer-advisor.md`. Nothing else
changes, so rollback is complete by deletion alone.

## Open Questions

- None blocking. The concrete optimization target (which code, which
  goal) is supplied per invocation by the orchestrator/user; this change
  creates the advisor and the protocol, not a specific plan. Whether the
  Prompt Engineer definition needs specialization is decided by the smoke
  run, not assumed here.
