# Agent Delegation Workflow

## Purpose

Defines the workflow principles for delegating computational work to specialized subagents and tools, and specifying when direct execution is the proper approach.

## Requirements

### Requirement: Work is delegated when an appropriate agent or tool exists
The system SHALL delegate any task for which an appropriate agent or tool exists. Execution SHALL be performed by the selected agent or tool rather than inline by the orchestrating LLM.

Selection SHALL be on the basis of the concrete task, and SHALL be indifferent to which underlying model the agent runs on. The identity of the executor SHALL NOT be a factor in the decision; only the suitability of the agent or tool for the task SHALL be.

#### Scenario: Matching subagent exists
- **WHEN** a task falls within the documented remit of an available subagent
- **THEN** the task is dispatched to that subagent
- **AND** the orchestrating LLM does not perform the task inline

#### Scenario: Matching tool exists
- **WHEN** a task can be completed by an available tool
- **THEN** the task is performed through that tool

#### Scenario: Two agents appear equally suitable
- **WHEN** more than one agent could perform a task
- **THEN** the task is delegated to one of them rather than performed inline
- **AND** the choice is made on suitability for the concrete task

#### Scenario: Executor identity differs from the specialist
- **WHEN** the delegating LLM and the selected subagent are the same underlying model
- **THEN** delegation still occurs, because suitability decides and identity does not

### Requirement: Work is performed directly when no appropriate agent or tool exists
The system SHALL perform a task directly when no available agent or tool is appropriate for it. This is the first of exactly two permitted exceptions to delegation.

#### Scenario: No agent or tool covers the task
- **WHEN** no available agent or tool is appropriate for a task
- **THEN** the orchestrating LLM performs the task directly

#### Scenario: Similar task exists but does not match
- **WHEN** an agent exists for a neighbouring task but not for this one
- **THEN** the task is performed directly rather than forced onto the neighbouring agent

### Requirement: Work is performed directly when delegation would reduce quality
The system SHALL perform a task directly when choosing an agent or tool would yield lower quality than executing it directly. This is the second of exactly two permitted exceptions to delegation, and the judgement SHALL be stated when it is used.

No other reason permits direct execution.

#### Scenario: Delegation would reduce quality
- **WHEN** an agent or tool exists for a task but delegating would produce lower quality
- **THEN** the task is performed directly
- **AND** the reason is stated

#### Scenario: Direct execution claimed without a stated reason
- **WHEN** a task is performed directly while an appropriate agent or tool was available and no exception applies
- **THEN** the execution is a violation of this capability

#### Scenario: The exception list is closed
- **WHEN** a justification for direct execution is offered that is not "no appropriate agent or tool exists" and not "delegation would reduce quality"
- **THEN** the task SHALL be delegated

### Requirement: Independent tasks are executed in parallel after a dependency check
The system SHALL check the real dependencies between tasks before scheduling them, and SHALL execute independent tasks in parallel where doing so is safe.

Tasks that are independent and operate over disjoint files SHALL be eligible to run in parallel. The dependency check SHALL precede scheduling; a decision to serialise SHALL be made from the check, not after.

#### Scenario: Independent tasks over disjoint files
- **WHEN** two or more tasks are independent and write to disjoint files
- **THEN** they are dispatched concurrently rather than one after the other

#### Scenario: Dependency check precedes dispatch
- **WHEN** a set of tasks is about to be scheduled
- **THEN** the dependencies between them are established before any of them is dispatched

#### Scenario: Parallelism is unsafe
- **WHEN** running tasks concurrently would not be safe
- **THEN** they are executed serially

### Requirement: Tasks sharing state are serialised
The system SHALL execute tasks serially whenever they share mutable state, even if they would otherwise qualify as independent.

#### Scenario: Two tasks write the same file
- **WHEN** two tasks would both modify the same file
- **THEN** they are executed one after the other

#### Scenario: A later task consumes an earlier task's output
- **WHEN** a task depends on a result produced by another task
- **THEN** the producing task completes before the consuming task starts

### Requirement: Tools are activated and deactivated per task
The system SHALL activate the tools most appropriate for the concrete task and SHALL deactivate those that do not contribute to it. Tools SHALL NOT be carried by habit.

#### Scenario: Task needs a subset of available tools
- **WHEN** a task requires only some of the available tools
- **THEN** only those tools are active for the duration of the task

#### Scenario: A tool does not contribute
- **WHEN** an active tool plays no part in the task at hand
- **THEN** it is deactivated rather than left in place

### Requirement: OpenSpec task management is delegated to the Senior Project Manager
Task and coordination management within the OpenSpec workflow SHALL be delegated to the Senior Project Manager subagent. That agent SHALL evaluate the proposal, design, specifications and tasks, and SHALL determine the next pending work.

The orchestrating LLM SHALL NOT determine the next pending work itself while the Senior Project Manager is available.

#### Scenario: Next pending work must be determined
- **WHEN** the next pending task under an OpenSpec change has to be identified
- **THEN** that determination is delegated to the Senior Project Manager

#### Scenario: Artifacts under evaluation
- **WHEN** a proposal, design, specification or task list is to be assessed
- **THEN** the assessment is performed by the Senior Project Manager

#### Scenario: Orchestrator self-selects work
- **WHEN** the orchestrating LLM picks the next task to work on while the Senior Project Manager is available
- **THEN** the selection is a violation of this capability

### Requirement: OpenSpec implementation is delegated to the Senior Developer and applicable specialists
Implementation within the OpenSpec workflow SHALL be delegated to the Senior Developer subagent, which SHALL additionally delegate to whichever specialists apply to the work: tests, security review, documentation, or integration.

The orchestrating LLM SHALL coordinate, review subagent results and integrate them. It SHALL NOT implement directly, except under the two exceptions defined above.

#### Scenario: Implementation task is ready
- **WHEN** an OpenSpec implementation task is ready to be executed
- **THEN** it is delegated to the Senior Developer rather than implemented inline

#### Scenario: Task needs a specialist
- **WHEN** implementation work requires testing, security review, documentation, or integration
- **THEN** that specialism is delegated to the corresponding specialist

#### Scenario: Orchestrator implements directly
- **WHEN** the orchestrating LLM implements an OpenSpec task itself while an appropriate agent exists and neither exception applies
- **THEN** the implementation is a violation of this capability

### Requirement: Subagent results are verified before integration
The system SHALL verify every subagent result before integrating it. No subagent output SHALL be accepted unverified.

Verification SHALL be a distinct step between the subagent's return and integration, and integration SHALL NOT occur on the strength of the subagent's own report alone.

#### Scenario: Subagent returns a result
- **WHEN** a subagent returns work
- **THEN** the result is verified before it is integrated

#### Scenario: Subagent reports success
- **WHEN** a subagent reports that its work succeeded
- **THEN** the claim is independently checked rather than taken at face value

#### Scenario: Verification fails
- **WHEN** verification finds the subagent result incorrect or incomplete
- **THEN** the result is not integrated as-is; it is corrected or the work is re-delegated

#### Scenario: Unverified integration
- **WHEN** subagent output is integrated without a prior verification step
- **THEN** the integration is a violation of this capability