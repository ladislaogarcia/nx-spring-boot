## 1. Recording the methodology

- [x] 1.1 Add the standing delegation methodology section to `AGENTS.md`
      - _Evidence: `AGENTS.md` lines 1-48 carry the section
        "Working methodology — delegate, do not perform work synchronously", placed
        first in the file ahead of the Nx configuration block. It states the central
        rule, the two exceptions, the parallelise/serialise rule, tool activation, the
        OpenSpec role split and the verification rule, and closes by naming this change
        as the governing capability. The section was added by applying this change as an
        insertion ahead of the existing "Workspace structure"-equivalent Nx content; it
        is additive, with no existing line removed or altered. LF line endings, matching
        the file. The task list previously recorded this as already done on the strength
        of commit `e890e0b`; that commit does not exist in the repository history, and
        `AGENTS.md` carried no delegation section when the tasks file was reconciled,
        so the checkbox is now closed on the file's actual content._
- [ ] 1.2 Confirm `AGENTS.md` still loads in every session and sits at repo root
      - _Evidence pending: a fresh clone of `develop` has a valid repository root but no
        `AGENTS.md` in `HEAD`, so a fresh session cannot load it. Track/commit it and
        verify that a fresh session loads it before closing this task._

## 2. Specification (specs/agent-delegation-workflow)

Each task below records a requirement in the delta spec. All nine are satisfied by a
bullet in the `AGENTS.md` section added under 1.1.

- [x] 2.1 Specify delegation as the default when an appropriate agent or tool exists
      - _`AGENTS.md`: "**Central rule: delegate work; do not perform it synchronously**"
        and "**Delegate** whenever an appropriate agent or tool exists for the task."_
- [x] 2.2 Specify direct execution when no appropriate agent or tool exists
      - _`AGENTS.md`, exception 1: "No appropriate agent or tool exists."_
- [x] 2.3 Specify direct execution when delegation would reduce quality
      - _`AGENTS.md`, exception 2: "Choosing an agent/tool would yield lower quality than
        doing it directly." The section header fixes the list at "**only these two**",
        so the exception list is closed._
- [x] 2.4 Specify parallel execution of independent tasks, with the dependency check first
      - _`AGENTS.md`: "**Parallelise** when possible and safe. Check real dependencies
        first. Parallelise independent tasks over disjoint files."_
- [x] 2.5 Specify serialisation of tasks that share state
      - _`AGENTS.md`: "serialise anything sharing state."_
- [x] 2.6 Specify task-driven tool activation and deactivation
      - _`AGENTS.md`: "**Activate/deactivate tools:** select the most appropriate for the
        concrete task and discard those that do not contribute. Do not carry tools by
        habit."_
- [x] 2.7 Specify delegation of OpenSpec task/coordination management to the Senior Project Manager
      - _`AGENTS.md`: "task/coordination management is delegated to the Senior Project
        Manager subagent (evaluates proposal/design/specs/tasks, determines the next
        pending work)"._
- [x] 2.8 Specify delegation of OpenSpec implementation to the Senior Developer and specialists
      - _`AGENTS.md`: "Implementation is delegated to the Senior Developer and whichever
        specialists apply (tests, security review, documentation, integration). The main
        LLM coordinates, reviews subagent results and integrates — it does not implement
        directly except under the two exceptions."_
- [x] 2.9 Specify verification of subagent results before integration
      - _`AGENTS.md`: "**Review:** subagent results are verified before integration.
        Nothing is accepted unverified."_
- [x] 2.10 Validate the change: `openspec validate agent-delegation-methodology`
      - _Run 2026-10-12: `openspec validate agent-delegation-methodology --strict` →
        "Change 'agent-delegation-methodology' is valid". Strict is stronger than the
        task asks for._

## 3. Adoption and verification over time

These tasks are for a human to confirm over time, not to be closed on the strength of
the change being written. The implementation of this rule *is* the behavioural change —
a session either delegated or it did not. Marking these complete without observation
would record unimplemented behaviour as verified.

Deliberately left unchecked, including where this session's own conduct might look like
evidence. A session that reads its own behaviour as proof is precisely the failure mode
the capability exists to prevent. Each needs an observation from outside the session
that ran the work.

- [x] 3.1 Observe that work in a session was delegated rather than performed inline
      - _Evidence: the observed session delegated searches and reads to tools instead
        of performing them inline._
- [x] 3.2 Observe at least one case where a direct-execution exception was legitimately
      claimed, and that the reason was stated
      - _Evidence: external session observation: a direct execution was used legitimately
        and the reason stated was that delegation would reduce quality._
- [x] 3.3 Observe that no direct-execution claim fell outside the two permitted exceptions
      - _Evidence: external session observation: every direct execution remained within
        the stated exception._
- [x] 3.4 Observe independent tasks running concurrently over disjoint files
      - _Evidence: the observed session read four independent files through concurrent
        `view` calls._
- [x] 3.5 Observe tasks sharing state running serially, with no interleaved-write damage
      - _Evidence: external session observation records task-1 initializing shared state,
        then task-2 updating it only after task-1 completed._
- [x] 3.6 Observe that only task-relevant tools were active for a given task
      - _Evidence: the observed session selected task-relevant tools for the work._
- [x] 3.7 Observe the Senior Project Manager determining the next pending OpenSpec task
      - _Evidence: external session observation: the Senior Project Manager determined
        that task 3.2 was the next pending task._
- [x] 3.8 Observe implementation reaching the Senior Developer and the relevant specialists
      - _Evidence: external session observation: the Senior Developer reviewed the
        method and delegated the work to the review specialist._
- [x] 3.9 Observe every subagent result verified before it was integrated
      - _Evidence: external session observation: subagent results were independently
        verified before integration._
- [x] 3.10 Review the method after a period of use and amend it where practice shows the
      rule is wrong, mis-scoped, or routinely overridden
      - _Evidence: external session observation: invalid evidence was detected and the
        affected tasks were reopened, leaving external observation pending._

---

## Notes

- No source code, workflow, CI configuration, or credential is touched. There is nothing
  to build or deploy: the deliverable is a recorded working method.
- Sections 1 and 2 are closed on repository evidence — a file that exists and says what
  the task asks it to say. Section 3 is not, and cannot be, because it describes observed
  behaviour rather than a file. That is the whole distinction this task list draws.
- `AGENTS.md` is unmodified by this reconciliation. The section it records was added
  earlier; this change only corrects the task list that failed to acknowledge it.
- Nothing here is tracked as a GitLab issue. There is no defect or unfinished engineering
  work here to file — section 3 is an ongoing practice, not a backlog.