# spring-boot-project-generator

## Purpose

TBD - specification derived from archived change.

## Requirements

### Requirement: Generator exposed as public Nx generator
The `project` generator SHALL be registered in `generators.json` with factory, schema, and description.

#### Scenario: Generator appears in Nx generator list
- **WHEN** user runs `nx list @ladislaogarcia/nx-spring-boot`
- **THEN** output includes `project` generator with description

#### Scenario: Generator does not expose preset publicly
- **WHEN** user runs `nx list @ladislaogarcia/nx-spring-boot`
- **THEN** output does NOT include `preset` generator

### Requirement: Interactive mode prompts for all configuration options
The generator SHALL present interactive prompts in the exact order: Application path, Project Type, Language, Spring Boot version, Group ID, Artifact ID, Packaging, Properties file extension, Java version, Dependencies.

#### Scenario: Default path is apps/demo when omitted
- **WHEN** user runs generator without path argument
- **THEN** first prompt defaults to `apps/demo`

#### Scenario: Prompt order matches SPEC §4
- **WHEN** user runs generator interactively
- **THEN** prompts appear in order: path → projectType → language → bootVersion → groupId → artifactId → packaging → propertiesFormat → javaVersion → dependencies

#### Scenario: Friendly labels shown instead of internal IDs
- **WHEN** user selects Project Type or Language
- **THEN** labels display metadata `name` values (e.g., "Gradle - Groovy" not "gradle-project")

#### Scenario: Dependency selector supports multiselect with filtering
- **WHEN** user reaches Dependencies prompt
- **THEN** typing filters list; Up/Down moves cursor; Space toggles; Enter confirms

### Requirement: Non-interactive mode uses Initializr defaults for unspecified options
The generator SHALL accept all options as CLI flags and use Initializr defaults for any not explicitly provided.

#### Scenario: Explicit flags override defaults
- **WHEN** user runs `nx g ...:project apps/api --groupId=com.acme --artifactId=orders`
- **THEN** groupId=com.acme, artifactId=orders used; other options use Initializr defaults

#### Scenario: Required path argument works non-interactively
- **WHEN** user runs `nx g ...:project apps/api --groupId=com.acme --artifactId=orders`
- **THEN** generator executes without prompting for path

### Requirement: Atomic generation with validation before workspace writes
The generator SHALL perform all validations (input, conflicts, metadata, ZIP) before writing any files to the Nx Tree.

#### Scenario: No workspace writes before validation completes
- **WHEN** generator runs with invalid input
- **THEN** no files are created in workspace; error is reported

#### Scenario: Existing path conflict detected
- **WHEN** target path already exists in workspace
- **THEN** controlled error before any writes

#### Scenario: Existing Nx project name conflict detected
- **WHEN** logical project name already exists in workspace
- **THEN** controlled error before any writes

### Requirement: Generated project structure matches SPEC §3
The generator SHALL create the application at the specified path with: build file (pom.xml or build.gradle), wrapper scripts, project.json, and src/ layout.

#### Scenario: Maven project structure
- **WHEN** Maven + JAR selected
- **THEN** creates: pom.xml, mvnw, mvnw.cmd, project.json, src/main/java, src/main/resources, src/test

#### Scenario: Gradle project structure
- **WHEN** Gradle + Kotlin selected
- **THEN** creates: build.gradle.kts, gradlew, gradlew.bat, project.json, src/main/kotlin, src/main/resources, src/test

### Requirement: Nx project configuration declares application with correct targets
The generated `project.json` SHALL declare projectType=application and expose all targets per SPEC §8.

#### Scenario: Maven targets generated
- **WHEN** Maven project generated
- **THEN** project.json includes run, serve, start, stop, build, test, clean, install-dependencies

#### Scenario: Gradle targets generated
- **WHEN** Gradle project generated
- **THEN** project.json includes run, serve, build, test, clean (no start/stop/install-dependencies)

#### Scenario: serve delegates to run via self-dependency
- **WHEN** any project generated
- **THEN** serve target has dependency on run target (not duplicate command)


