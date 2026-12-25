## Why

The unit suite is green but leaves important behavior untested: the full Maven/Gradle target map is only checked for existence, `copy-to-tree`, `project-prompter` and the JSON schema are not directly covered, and the creator package has no tests at all. The E2E suite is also not wired as an Nx project, so it does not run through the normal test/build pipeline. At the same time, the plugin source has duplicate schema/declaration files and an inconsistent `lib/` placement, while `tsconfig.lib.json` excludes `src/lib/**/*.ts`, so internal modules can be bundled without being type-checked.

## What Changes

- Add unit tests for the complete Maven/Gradle target map, `copy-to-tree` (POSIX paths, nested directories, recursive traversal), `project-prompter` (defaults, validation and build-tool/language derivation), the generator JSON schema (required fields and additional properties), and the creator package (workspace-name validation and version reading).
- Add a creator integration test and wire the existing E2E suite into Nx with a `test` target; add CI coverage for the creator and E2E projects instead of only the root plugin.
- Establish one source of truth for the plugin schema and declarations, remove duplicated root/type copies, and place related modules under a consistent `lib/` or top-level structure.
- Fix `tsconfig.lib.json` so internal modules under `src/lib` are included and type-checked, and add a build/type-check assertion that catches exclusion regressions.
- Add CI jobs that run all Nx projects' tests/builds, including the creator and E2E suites.

No public API or generator behavior is intended to change. **BREAKING** only if removing the duplicate root `generator.ts`/`schema.json` requires updating `generators.json` or published entry points; the design will preserve the public paths.

## Capabilities

### New Capabilities

- `test-suite`: defines the required unit, integration and E2E coverage for the target map, file copying, prompting, schema validation, creator package and installer smoke tests.
- `repository-structure`: defines the plugin source layout, a single source of truth for schema/declarations, and build/type-check inclusion of internal modules.

### Modified Capabilities

- `test-coverage`: replaces the explicit "no dedicated unit test for the target map" gap with requirements for the missing suites and removes the stale gap claim.

## Impact

- `packages/nx-spring-boot`: `src/lib/targets.ts`, `src/copy-to-tree.ts`, `src/project-prompter.ts`, schema/declaration files, `tsconfig.lib.json`, `project.json`, CI scripts.
- `packages/create-nx-spring-boot`: `bin/index.ts`, test setup, `project.json`, `tsconfig.spec.json`.
- `packages/nx-spring-boot-e2e`: `project.json`/Nx test target, CI workflow, existing specs/helpers.
- Root `package.json`/CI and OpenSpec specs; no changes to generated Spring Boot projects or the Initializr/ZIP/naming libraries unless a shared test helper is needed.
