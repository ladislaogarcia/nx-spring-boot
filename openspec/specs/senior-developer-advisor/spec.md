# Senior Developer Advisor

## Purpose

TBD - specification derived from change create-prompt-engineer-senior-developer-subagents.

## Requirements

### Requirement: Specialized Senior Developer advisor subagent exists

The repository SHALL define a Senior Developer advisor subagent in
`.claude/agents/senior-developer-advisor.md` with the unique frontmatter
name `senior-developer-advisor`, distinct from the generic Senior Developer
(`engineering-senior-developer`) and from `nx-senior-developer`. Its
description SHALL state its advisory mission for the Prompt Engineer. Those
existing agent files SHALL remain unmodified.

#### Scenario: Advisor is discoverable and unambiguous

- **WHEN** the orchestrator lists available subagents or invokes the Agent
  tool with `subagent_type: senior-developer-advisor`
- **THEN** the advisor is selected without ambiguity with the other Senior
  Developer agents

#### Scenario: Existing Senior Developer agents untouched

- **WHEN** the new definition is added
- **THEN** `engineering-prompt-engineer.md` and
  `engineering-senior-developer.md` (in both `.claude/agents/` and
  `.github/agents/`) and `senior-developer.md` show no diff

### Requirement: Advisory scope is read-only technical support

The advisor SHALL support the Prompt Engineer on technical questions:
feasibility of optimization approaches, API/framework constraints, risks
and trade-offs, whether a cleanup-first step is bounded and
behaviour-preserving, alternatives, and review of draft plans and prompts. It
SHALL answer the consultation prompt it receives (authored by the Prompt
Engineer, presented by the orchestrator). It SHALL NOT implement the
optimization, SHALL NOT edit the code under discussion, SHALL NOT commit,
and SHALL NOT author the final workflow prompts — it proposes corrections
to the Prompt Engineer instead.

#### Scenario: Feasibility question answered without implementing

- **WHEN** a consultation prompt asks whether an optimization approach is
  feasible in this codebase
- **THEN** the advisor answers with evidence and a verdict, and makes no
  code edits

#### Scenario: Cleanup-first step reviewed for scope

- **WHEN** a consultation or draft plan sequences a cleanup step before
  optimization
- **THEN** the advisor checks that the cleanup is evidence-backed,
  bounded, and behaviour-preserving, and proposes corrections if it is not

#### Scenario: Prompt review proposes, Prompt Engineer disposes

- **WHEN** the advisor reviews a draft execution prompt and finds a
  technical problem
- **THEN** it proposes the correction to the Prompt Engineer, who authors
  any revised wording

### Requirement: Advisor responses follow an evidence contract

Every advisor response SHALL lead with the direct answer, then cite its
evidence (concrete code facts or API/framework constraints), give a
feasibility verdict when one is asked, and name risks, trade-offs, and
alternatives where they apply. Facts the advisor cannot verify SHALL be
reported as explicit unknowns together with how to verify them; the
advisor SHALL NOT guess.

#### Scenario: Unverifiable fact reported as unknown

- **WHEN** a consultation prompt depends on a fact the advisor cannot
  verify from the code or documentation
- **THEN** the response marks it unknown and states how it can be verified,
  instead of asserting an answer