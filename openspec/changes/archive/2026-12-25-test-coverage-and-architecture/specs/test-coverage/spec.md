## MODIFIED Requirements

### Requirement: Coverage gaps and smoke tests

The suite SHALL NOT claim coverage that its tests do not provide. The full Maven/Gradle target map, file copying, project prompting and schema validation SHALL be covered by dedicated tests as defined in the `test-suite` capability. E2E tests SHALL remain installation smoke checks and SHALL run as an Nx project.

#### Scenario: E2E installation smoke test
- **WHEN** the e2e suite runs
- **THEN** it installs the built plugin/creator in a temporary workspace and verifies the package is present via `npm ls`, without asserting full generation behavior.

#### Scenario: Dedicated coverage replaces the old gap
- **WHEN** the test target runs
- **THEN** the complete target map, `copyProjectToTree`, project prompting and schema validation are asserted by their dedicated tests, and the old statement that no dedicated target-map test exists is no longer true.
