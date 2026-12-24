## 1. Baseline and test harness

- [x] 1.1 Run the current build, tests and lint for all Nx projects and record the baseline; confirm the known 9 lint warnings are pre-existing and unrelated.
- [x] 1.2 Add `packages/nx-spring-boot/src/lib/targets.test.ts` asserting the exact Maven and Gradle maps, target shapes and absence of Maven-only Gradle targets; run `nx test @ladislaogarcia/nx-spring-boot`.
- [x] 1.3 Add `packages/nx-spring-boot/src/lib/copy-to-tree.test.ts` using a real temp directory and an in-memory Nx `Tree`; cover nested files, root files, POSIX paths, contents and an empty source directory; run the plugin tests.
- [x] 1.4 Add `packages/nx-spring-boot/src/project-prompter.test.ts` with a typed fake `Prompter`; cover prompt order, defaults, groupId/artifactId/packageName validation, empty packageName fallback and flattened dependency choices; run the plugin tests.
- [x] 1.5 Add `ajv` as an explicit devDependency and a schema test for `packages/nx-spring-boot/schema.json`; cover missing `name`, additional properties, and valid/numeric payloads; run the plugin tests and install/update the lockfile.

## 2. Creator testability

- [x] 2.1 Extract workspace-name validation and manifest-version reading into testable functions (or a small helper module) and export them for tests; add unit tests for blank/whitespace/separator rejection, valid names and malformed manifest versions.
- [x] 2.2 Add a test target and Jest/tsconfig coverage for `packages/create-nx-spring-boot` that includes `bin/**/*.test.ts`; run the creator build and tests.
- [x] 2.3 Confirm the creator E2E installation smoke path is covered by the E2E suite after wiring (see 3.1), or add a deterministic CLI test if the E2E harness is not ready.

## 3. E2E project and CI

- [x] 3.1 Determine and document the intended `@e2e` publication mechanism; add `packages/nx-spring-boot-e2e/project.json`, a Jest config, a `tsconfig.spec.json` and a `test` target; establish a reproducible local registry/tarball setup (for example Verdaccio with an `e2e` tag or deterministic `npm pack` installs) so the existing specs can run without undocumented manual steps.
- [x] 3.2 Run `nx test @ladislaogarcia/nx-spring-boot-e2e` and both E2E specs; fix harness issues without weakening the installation smoke assertions.
- [x] 3.3 Add an E2E job to `.github/workflows/ci.yml` with a generous timeout and dependency caching; update the existing test/build jobs to run all Nx projects with `nx run-many -t test --all` and `nx run-many -t build --all` (or add equivalent jobs for every project).
- [x] 3.4 Add a type-check step/target and run it in CI; include the creator and plugin source paths.

## 4. Plugin architecture and single sources of truth

- [x] 4.1 Move `packages/nx-spring-boot/src/copy-to-tree.ts` to `src/lib/copy-to-tree.ts`, update the generator import and any tests, and keep internal helpers under `src/lib/`; verify the plugin build and tests.
- [x] 4.2 Make root `packages/nx-spring-boot/schema.json` the authoritative schema, remove `src/schema.json`, update the build asset to copy the root schema, and keep `generators.json` pointing at the published `./schema.json`; build and inspect `dist/schema.json`.
- [x] 4.3 Replace `src/schema.d.ts` with a `schema.ts` type module, add a declaration build (for example `tsc --emitDeclarationOnly` or the equivalent Nx target) that emits `dist/index.d.ts` from `src/index.ts`, remove the manual `types/index.d.ts` asset, and ensure the public surface includes the Initializr/naming/ZIP re-exports and target types.
- [x] 4.4 Remove the `src/lib/**/*.ts` exclude from `packages/nx-spring-boot/tsconfig.lib.json`, add a `typecheck` target or CI step using `tsc --noEmit`, and verify `src/lib/targets.ts` is listed in the TypeScript program; fix any surfaced type errors without reintroducing a broad exclude.
- [x] 4.5 Add a declaration/export-completeness test and a schema-copy parity test; fail when a runtime export lacks a declaration, a declaration is stale, or the root/built schema copies diverge.
- [x] 4.6 Run the plugin build, tests, lint and a package contents check; confirm no `src/` under `dist`, no duplicate schema/declaration copies, and stable `generators.json`/factory/schema paths.

## 5. Verification and specs

- [x] 5.1 Run `nx run-many -t lint,test,build --all` (including the creator and, after 3.1, the E2E project) with a clean build where practical; fix regressions.
- [x] 5.2 Run the E2E suite and the creator tests in the same CI-equivalent command set; verify the E2E project appears in `nx show projects` and `nx run-many -t test`.
- [x] 5.3 Apply the change's deltas to the main `test-coverage` and `repository-structure`/`test-suite` specs as appropriate, then run `openspec validate` on the change and affected main specs with `--strict --no-interactive`.
- [x] 5.4 Summarize the remaining known gaps (for example any E2E generation assertions intentionally left out) and report the exact commands/results; do not commit unless the user asks.
