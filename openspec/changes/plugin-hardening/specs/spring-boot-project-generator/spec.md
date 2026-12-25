## MODIFIED Requirements

### Requirement: Public Nx generator

The plugin package SHALL expose the `project` and `preset` generators through `generators.json`, and SHALL NOT expose an `ng-add` generator. The `project` generator SHALL require a `name`, SHALL reject additional properties not declared in its schema, and SHALL create a Spring Boot application from Spring Initializr using the supplied project type, build tool, language and dependencies. The `preset` generator SHALL be the workspace-creation entry point that reuses the `project` generator with defaults or explicit options, as described by the `preset-options` capability. `nx add` SHALL install the plugin and register it before any generator runs, so no separate add-time work is required.

#### Scenario: No preset generator is hidden

- **WHEN** a user lists the plugin generators
- **THEN** the output includes `project` and `preset`, and does not include an `ng-add` generator

#### Scenario: Project schema rejects unknown properties

- **WHEN** the project generator is invoked with a property not declared in `schema.json`
- **THEN** the generator fails because additional properties are rejected

#### Scenario: Preset is the workspace entry point

- **WHEN** a workspace is created with the Spring Boot preset
- **THEN** the preset applies defaults (Maven/Java, `apps/demo`) or the supplied options and creates the application without separate add-time configuration

### Requirement: Generator configuration is valid

The plugin SHALL pass plugin configuration checks: every generator entry in `generators.json` SHALL have a factory and schema pointing to existing files, and the published package SHALL include the schemas, `generators.json` and build outputs referenced by them. The preset schema SHALL be a standalone JSON Schema for the preset options.

#### Scenario: Plugin configuration checks

- **WHEN** plugin lint or `nx-plugin-checks` runs
- **THEN** there are no unresolved factory/schema paths and no missing required properties

#### Scenario: Published schema files exist

- **WHEN** the plugin package is inspected
- **THEN** `schema.json`, `preset-schema.json` and `generators.json` are present in the build output and `files` list, and every factory path resolves to a build output