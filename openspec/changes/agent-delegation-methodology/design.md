## Context

The main LLM in this workspace has access to a set of specialised subagents, an OpenSpec
workflow, and a set of tools. Nothing in the repository currently tells it how to use
them. The method below is a standing instruction, and the only enforcement available for
an instruction is to write it down and load it every session — hence `AGENTS.md` plus a
specification with observable scenarios.

This change describes a method, not a program. There is nothing to compile, nothing to
deploy, and no credential involved. The implementation of the requirement *is* the
behavioural change in how sessions are run.

## Goals / Non-Goals

**Goals:**
- Make delegation the default path for work in this repository
- Name the only two exceptions that permit direct execution, so the exception is never
  silently widened into "it was quicker"
- Require a real dependency check before parallelising, and require serialisation when
  state is shared
- Require task-driven tool selection rather than tools carried by habit
- Split OpenSpec roles: task/coordination management to the Senior Project Manager,
  implementation to the Senior Developer and applicable specialists
- Require verification of subagent output before integration

**Non-Goals:**
- Introduce a new subagent, tool, script, or runtime dependency
- Modify any source code, workflow, config, or existing capability spec
- Modify the `jira-confluence-integration` change
- Rank or mandate a specific agent for a specific task beyond the role split
- Define a quality metric for the "delegation would reduce quality" exception — the
  requirement is that the judgement is made and stated, not that it is measurable

## Decisions

1. **Delegation is the default; direct execution is an exception**
   - *Rationale*: The main LLM is a generalist. Specialised agents exist because they
     produce better output for their domain. Making delegation the default means quality
     does not depend on whether the orchestrator noticed a specialist.
   - *Alternative considered*: Leaving it to judgement each time — rejected, because
     judgement applied per-task is what produced the current inconsistency.

2. **Exceptions are enumerated exhaustively and there are only two**
   - *Rationale*: A closed list is auditable. "No appropriate agent or tool exists" is
     factual. "Delegating would reduce quality" is a judgement, so it must be stated when
     it is used rather than assumed.
   - *Alternative considered*: Adding "the task is trivial" — rejected; triviality is not
     a quality argument and it erodes the closed list.

3. **Who executes the work is irrelevant; what is used is not**
   - *Rationale*: The same underlying model may act as any specialised agent. The rule is
     therefore about selection of the right agent or tool, never about identity.

4. **Parallelisation is conditional on a dependency check, not on optimism**
   - *Rationale*: Independent tasks over disjoint files are genuinely parallel; anything
     sharing state is not, and running it concurrently produces nondeterministic results.
     The check comes first, because deciding afterwards that they were dependent is too
     late.

5. **Tool activation and deactivation are both part of selection**
   - *Rationale*: A tool that does not contribute to the concrete task is context cost and
     a chance for a misdirected call. Carrying tools by habit is the failure mode.

6. **OpenSpec roles are split by phase of the workflow**
   - *Rationale*: Evaluating a proposal, choosing the next pending task, and implementing
     it are different skills. The Senior Project Manager owns task and coordination
     management; the Senior Developer owns implementation, bringing in specialists (tests,
     security review, documentation, integration) as the work requires. The main LLM
     coordinates and integrates.

7. **Nothing is integrated unverified**
   - *Rationale*: A subagent result is a proposal, not a fact. Delegation moves the work,
     it does not move the responsibility for checking it.

8. **Recorded in `AGENTS.md` and in a specification, not one or the other**
   - *Rationale*: `AGENTS.md` guarantees the rule is loaded every session; the
     specification gives it checkable scenarios. Either alone is weaker.

## Risks / Trade-offs

| Risk | Mitigation |
|------|------------|
| The exceptions widen into a habit of direct execution | Closed list of two; the quality exception requires the judgement to be stated |
| Delegation overhead exceeds the value on very small tasks | Accept it; overhead is the cost of the default, and the two exceptions exist for genuine cases |
| Parallelisation races on shared state | Dependency check precedes dispatch; shared state forces serialisation |
| Verification becomes a rubber stamp | Verification is a distinct required step between subagent output and integration |
| The rule drifts from practice | Scenarios are written as observable behaviour so drift is detectable |

## Migration Plan

1. Add the standing methodology section to `AGENTS.md` (additive; no existing content changed)
2. Add this change with the `agent-delegation-workflow` capability spec
3. Apply the method from the next session onward; no backfill of past work

## Open Questions

- None blocking. Over time: whether the "delegation would reduce quality" exception is
  being claimed often enough to indicate mis-selected agents.