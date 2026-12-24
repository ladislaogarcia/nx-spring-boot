# Code Optimization Planning

## Purpose

TBD - specification derived from change create-prompt-engineer-senior-developer-subagents.

## Requirements

### Requirement: Planning is delegated to the existing Prompt Engineer

Code-optimization planning SHALL be delegated to the existing Prompt
Engineer subagent (`.claude/agents/engineering-prompt-engineer.md`, type
`Prompt Engineer`), which this workflow SHALL use unmodified — its file
SHALL show no diff after this capability is defined. Driven by the
orchestrator's delegation prompt carrying this protocol, the Prompt
Engineer SHALL analyze the scoped code read-only, SHALL identify
optimization targets each backed by concrete code evidence
(files/symbols), and SHALL issue the final plan plus prompt set containing:
scope, evidence, problems found, options considered, recommendation, risks
and trade-offs, sequenced steps (each mapped to a self-contained execution
prompt, with a bounded, behaviour-preserving code-cleanup step first
and optimization steps only after it), validation criteria, and explicit open questions. Unknowns SHALL
be stated, never invented. The Prompt Engineer SHALL NOT edit the code
being cleaned or optimized and SHALL NOT commit.

#### Scenario: Plan issued for a scoped target

- **WHEN** the orchestrator delegates an optimization goal and code scope
  to the Prompt Engineer
- **THEN** it returns a plan whose every target cites code evidence, with
  each plan step mapped to a self-contained execution prompt it authored

#### Scenario: Cleanup step comes first

- **WHEN** the Prompt Engineer issues a plan with execution prompts
- **THEN** the first execution prompt is the bounded code-cleanup step,
  and optimization prompts follow it rather than being combined with it

#### Scenario: Existing Prompt Engineer definition untouched

- **WHEN** this planning capability is defined and exercised
- **THEN** `.claude/agents/engineering-prompt-engineer.md` shows no diff
  from its state before the change

#### Scenario: Unknowns reported instead of invented

- **WHEN** analysis or advisor answers leave a technical fact unresolved
- **THEN** the final plan lists it under explicit open questions rather
  than asserting it

### Requirement: The Prompt Engineer authors every prompt

The Prompt Engineer SHALL author every prompt in the optimization-planning
workflow: the consultation prompts addressed to the Senior Developer
advisor and the execution prompts embedded in the final plan. The
orchestrator SHALL present consultation prompts verbatim and SHALL NOT
rewrite them; the advisor MAY propose corrections, but the Prompt Engineer
SHALL decide on them and SHALL author the final wording of every prompt.

#### Scenario: Consultation prompt passed verbatim

- **WHEN** the Prompt Engineer emits a consultation prompt for the advisor
- **THEN** the orchestrator invokes the advisor with that exact text and
  the prompt text is recorded as evidence

#### Scenario: Advisor correction returns to the author

- **WHEN** the advisor proposes a wording or technical correction to a
  draft prompt
- **THEN** the correction goes back to the Prompt Engineer, who decides
  whether to incorporate it and authors the revised prompt

### Requirement: Advisor loop is orchestrator-mediated and bounded

Interaction with the Senior Developer advisor SHALL be mediated by the
orchestrator — the Prompt Engineer SHALL NOT invoke the advisor directly.
The default budget SHALL be one consultation round plus one final review
of the draft plan/prompts; additional rounds SHALL occur only with the
reason recorded. Items still unresolved after the budget SHALL be reported
as open questions in the final plan.

#### Scenario: Loop terminates with open questions

- **WHEN** the advisor rounds are exhausted with a technical question
  still unresolved
- **THEN** the Prompt Engineer stops consulting and lists the question in
  the plan's open questions section