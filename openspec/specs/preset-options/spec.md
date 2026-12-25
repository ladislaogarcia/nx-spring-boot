# preset-options

## Purpose

Defines the preset generator's options, defaults and resolution across the six supported build-tool/language combinations, including incoherent project-type normalization, and its reuse of the project generator and its generated targets.

## Requirements

### Requirement: Preset options and defaults

The `preset` generator SHALL accept `appPath`, `buildTool`, `language` and `projectType` options, with defaults `apps/demo`, `maven-build`, `java` and `maven-project` respectively. It SHALL resolve those values and pass them to the project generator, creating the application at the workspace-relative `appPath`.

#### Scenario: Default preset

- **WHEN** the preset is run without options (or with only the default `appPath`)
- **THEN** it resolves to `maven-project`, `maven-build` and `java` and creates the application at `apps/demo`

#### Scenario: Explicit app path

- **WHEN** the preset is run with `--appPath services/demo`
- **THEN** it creates the application at `services/demo` while keeping the default build tool and language

#### Scenario: Schema declares the options

- **WHEN** `preset-schema.json` is inspected
- **THEN** it declares `appPath`, `buildTool`, `language` and `projectType` with their types, defaults and descriptions, and restricts build tools and languages to the supported values

### Requirement: Resolution of the six combinations

The preset SHALL resolve every supported combination of build tool and language to the project type and values used by the project generator: Maven/Java, Maven/Groovy and Maven/Kotlin to `maven-project` with `maven-build`; Gradle/Java and Gradle/Groovy to `gradle-project` with `gradle-build`; and Gradle/Kotlin to `gradle-project-kotlin` with `gradle-build`.

#### Scenario: Maven combinations

- **WHEN** the preset is run with Maven and Java, Groovy or Kotlin
- **THEN** it resolves to `maven-project` and `maven-build`, passing the requested language through

#### Scenario: Gradle combinations

- **WHEN** the preset is run with Gradle and Java or Groovy
- **THEN** it resolves to `gradle-project` and `gradle-build`

- **WHEN** the preset is run with Gradle and Kotlin
- **THEN** it resolves to `gradle-project-kotlin` and `gradle-build`

#### Scenario: Invalid build tool or language

- **WHEN** the preset receives a build tool or language outside the supported values
- **THEN** it fails with a clear error listing the supported options instead of generating an inconsistent project

### Requirement: Coherent and incoherent project types

When `projectType` is provided and coherent with `buildTool` and `language`, the preset SHALL use it. When it is incoherent, the preset SHALL derive `projectType` from `buildTool` and `language` using the documented matrix, and SHALL NOT pass an inconsistent combination to the project generator.

#### Scenario: Coherent explicit project type

- **WHEN** the preset is run with `gradle-project-kotlin`, `gradle-build` and `kotlin`
- **THEN** it uses those values without derivation

#### Scenario: Incoherent project type is normalized

- **WHEN** the preset is run with `maven-project`, `gradle-build` and `kotlin`
- **THEN** it derives `gradle-project-kotlin` and `gradle-build` instead of generating a Maven project type with Gradle

#### Scenario: Maven with Kotlin falls back to the build default type

- **WHEN** the preset is run with `maven-build`, `kotlin` and no explicit project type
- **THEN** it resolves to `maven-project` with `kotlin`, matching the documented fallback for Maven+Kotlin

### Requirement: Reuse of the project generator and generated targets

The preset SHALL reuse the project generator, including Initializr resolution, ZIP validation/copy, project registration and the Maven root aggregator when applicable. The generated project SHALL expose the targets for its build tool: Maven projects expose `run`, `serve`, `start`, `stop`, `build`, `test`, `clean` and `install-dependencies`; Gradle projects expose `run`, `serve`, `build`, `test` and `clean`, and MUST NOT expose `start`, `stop` or `install-dependencies`.

#### Scenario: Generated Maven targets

- **WHEN** the preset generates a Maven application
- **THEN** the registered project targets are the Maven set, including `install-dependencies`

#### Scenario: Generated Gradle targets

- **WHEN** the preset generates a Gradle application
- **THEN** the registered project targets are the Gradle set and do not include `start`, `stop` or `install-dependencies`

#### Scenario: Unit coverage of the resolver

- **WHEN** the preset option resolver is tested
- **THEN** it covers the defaults, all six combinations, coherent explicit project types and incoherent normalization cases