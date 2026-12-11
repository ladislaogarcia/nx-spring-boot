## 1. Recording the methodology

- [x] 1.1 Add the standing delegation methodology section to `AGENTS.md`
      - _Evidence: `AGENTS.md` lines 3-27 carry the section
        "Working methodology — delegate, do not perform work synchronously", placed
        first in the file ahead of "Workspace structure". It states the central rule, the
        two exceptions, the parallelise/serialise rule, tool activation, the OpenSpec
        role split and the verification rule, and closes by naming this change as the
        governing capability. It was added by commit `e890e0b` as an insertion ahead of
        the existing "Workspace structure" section; the section added no deletions, so
        it is additive. (The only deletions anywhere in `AGENTS.md` are in the unrelated
        "Remote & CI" section, from the GitHub purge.) LF line endings, matching the file._
- [x] 1.2 Confirm `AGENTS.md` still loads in every session and sits at repo root
      - _Evidence: `AGENTS.md` is tracked at the repository root and is loaded as
        standing project instruction — its text is delivered into session context
        verbatim, with the delegation section reproduced above. No other file in the
        repo claims to supersede it for this rule._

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

- [ ] 3.1 Observe that work in a session was delegated rather than performed inline
- [ ] 3.2 Observe at least one case where a direct-execution exception was legitimately
      claimed, and that the reason was stated
- [ ] 3.3 Observe that no direct-execution claim fell outside the two permitted exceptions
- [ ] 3.4 Observe independent tasks running concurrently over disjoint files
- [ ] 3.5 Observe tasks sharing state running serially, with no interleaved-write damage
- [ ] 3.6 Observe that only task-relevant tools were active for a given task
- [ ] 3.7 Observe the Senior Project Manager determining the next pending OpenSpec task
- [ ] 3.8 Observe implementation reaching the Senior Developer and the relevant specialists
- [ ] 3.9 Observe every subagent result verified before it was integrated
- [ ] 3.10 Review the method after a period of use and amend it where practice shows the
      rule is wrong, mis-scoped, or routinely overridden

---

## Notes

- This change is a distinct domain from `jira-confluence-integration`, which is left
  untouched. `agent-delegation-workflow` is a new capability and deliberately reuses
  neither `git-jira-workflow` nor `docs-publishing`.
- No source code, workflow, CI configuration, or credential is touched. There is nothing
  to build or deploy: the deliverable is a recorded working method.
- Sections 1 and 2 are closed on repository evidence — a file that exists and says what
  the task asks it to say. Section 3 is not, and cannot be, because it describes observed
  behaviour rather than a file. That is the whole distinction this task list draws.
- `AGENTS.md` is unmodified by this reconciliation. The section it records was added
  earlier; this change only corrects the task list that failed to acknowledge it.
- Nothing here is tracked as a GitLab issue. There is no defect or unfinished engineering
  work here to file — section 3 is an ongoing practice, not a backlog.