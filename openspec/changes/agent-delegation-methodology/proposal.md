## Why

Agent sessions in this repository have no standing rule about who performs work. In
practice the main LLM frequently performs tasks inline that a more specialised agent or
a dedicated tool would handle better, and independent tasks are often run one after the
other because nobody asked whether they actually depend on each other. Tool selection
drifts toward habit rather than toward the concrete task, and subagent output is
sometimes integrated without verification.

The cost is uneven quality and wasted wall-clock time. The rule needs to be recorded
permanently, in two places, so it is loaded every session and has a specification
behind it: a standing section in `AGENTS.md`, and this change.

## What Changes

- Record a delegation methodology as a standing rule in the repository root `AGENTS.md`
- Define a new capability, `agent-delegation-workflow`, specifying delegation,
  the two direct-execution exceptions, parallelisation, tool activation, the
  Senior Project Manager / Senior Developer role split, and verification of subagent output
- Explicitly narrow the two existing capabilities (`git-jira-workflow`,
  `docs-publishing`) — neither is modified

## Capabilities

### New Capabilities

- `agent-delegation-workflow`: How work is dispatched — delegation as the default,
  two named exceptions permitting direct execution, dependency-aware parallelisation,
  task-driven tool selection, the OpenSpec role split, and verification of subagent
  results before integration

### Modified Capabilities

- None

## Impact

- **Documentation**: one new section appended to `AGENTS.md`; no existing content changed
- **Specifications**: one new capability spec under this change
- **Code, configuration, workflows, CI, credentials**: untouched — this change records a
  working method, it implements no software
- **Existing changes**: `jira-confluence-integration` is untouched; this is a distinct domain