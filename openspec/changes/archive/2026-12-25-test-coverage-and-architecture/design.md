## Context

The workspace is an Nx 24.1.1 plugin monorepo with five Nx projects: the plugin, the creator, and the `naming`, `initializr` and `zip` libraries. Unit tests pass, but coverage is uneven: `targets.ts` is only checked through the generator's `targets` being defined, `copy-to-tree.ts` and `project-prompter.ts` are only exercised indirectly, `schema.json` has no validation test, and the creator has no tests. The E2E specs exist but the package has no `project.json`, Jest config or test target, and its `@e2e` distribution setup is not documented in the repo. The plugin also has duplicate schema/declaration files, and `tsconfig.lib.json` excludes `src/lib/**/*.ts`, which hides the target implementation from the library build/type-check.

## Goals / Non-Goals

**Goals:**

- Add focused tests for the previously untested behavior without changing generator behavior.
- Make the E2E suite a first-class Nx project with a reproducible run and CI coverage.
- Establish one source of truth for the plugin schema and public declarations, and include all runtime source in type-check.
- Keep public entry points and published package paths stable.

**Non-Goals:**

- Changing generated project structure, prompts, Initializr/ZIP behavior, or public runtime APIs.
- Adding broad end-to-end generation assertions beyond the existing installation smoke checks.
- Replacing the test runner or introducing a new component/framework.
- Rewriting the architecture beyond the plugin's internal modules and package entry points.

## Decisions

1. **Add focused unit tests with typed fakes and real temporary filesystem.** Test the target map, `copyProjectToTree`, `promptForSelectionRequest`, schema validation and creator helpers directly. Use the existing `GeneratorDependencies` fakes for generator flows and a real temp directory for file copying/E2E. Rationale: these boundaries are pure enough for fast, deterministic tests; full generation E2E is slow and already limited to install smoke. Alternative: everything through the public generator/E2E—rejected because it would be slower and would still not isolate the target map or prompt validation.

2. **Add `ajv` as an explicit devDependency and validate the generator schema in a unit test.** Ajv is already present transitively, but tests should not depend on a transitive package. Use the installed Ajv major compatible with the workspace; assert missing `name`, additional properties, and valid/numeric payloads. Alternative: hand-roll a validator—rejected because it duplicates schema semantics and can drift.

3. **Use `src/lib/` for internal helpers.** Move `copy-to-tree.ts` to `src/lib/copy-to-tree.ts`, keep `targets.ts` there, and update imports/tests. Keep `generator.ts`, `project-prompter.ts`, `inquirer-prompter.ts`, `interfaces.ts` and the public entry at `src/` top level. Root `generator.ts` remains a thin re-export because `generators.json` references `./generator`; root `schema.json` becomes the authoritative schema because it is the entry referenced by `generators.json`. Remove `src/schema.json` and copy the root schema in the build. Alternative: move `targets.ts` to `src/targets.ts`—rejected because it would leave helpers split across two conventions.

4. **Generate the public declaration surface instead of maintaining a duplicate hand-written `index.d.ts`.** Replace `types/index.d.ts` and `src/schema.d.ts` with a `schema.ts` type module and add a declaration build (for example `tsc --emitDeclarationOnly` or the equivalent Nx declaration target) that emits `dist/index.d.ts` from `src/index.ts`. Remove the manual declaration asset and add a completeness test comparing runtime exports with declarations. Rationale: the current `types/index.d.ts` omits the lib/target re-exports that `src/index.ts` performs, so it is not a complete public surface. Alternative: keep a maintained declaration and add an export-parity test—acceptable fallback if generated declarations prove too invasive, but it preserves the duplication risk.

5. **Wire E2E with a reproducible local publication path.** Add `packages/nx-spring-boot-e2e/project.json`, a Jest config/tsconfig and a `test` target. Establish how `@e2e` is produced: either a local Verdaccio registry (already a devDependency) publishing both packages with an `e2e` tag, or deterministic `npm pack`/file installations. Run E2E in a separate CI job with a generous timeout. Rationale: the specs currently assume a dist-tag/registry that is not configured in the repo; wiring without a reproducible publish path would recreate the current gap. Alternative: keep E2E manual—rejected because the proposal requires CI coverage.

6. **Consolidate CI verification without duplicating installs.** Keep separate lint/build/test jobs for clear signals, but make the test/build jobs run all Nx projects (`nx run-many -t test --all`, `nx run-many -t build --all`) and add an E2E job. Use `npm ci` and dependency caching where appropriate. Rationale: the current CI only runs the root plugin's lint/test/build, leaving libraries and the creator unverified. Alternative: one monolithic job—rejected because E2E is slow and should fail with its own signal.

7. **Fix type-check inclusion and add a guard.** Remove the `src/lib/**/*.ts` exclude from `tsconfig.lib.json`, add a `typecheck` target or CI step using `tsc --noEmit`, and assert `src/lib/targets.ts` appears in the program. If pre-existing errors surface, fix them or document a narrowly scoped exception; do not reintroduce a broad exclude. Rationale: the current exclude means the plugin build can bundle code that type-check never validated.

## Risks / Trade-offs

- [E2E is slow/flaky and depends on publishing] → separate job, explicit timeouts, dependency caching, deterministic registry/tarball setup, and keep assertions limited to installation/smoke.
- [Generated declarations may expose internals or fail for the bundled plugin] → start with a declaration build and an export-parity test; if the toolchain cannot express the public surface, keep a maintained declaration but generate/verify it and remove exact duplicates.
- [Moving files/changing schema sources can break generator resolution or published package contents] → keep `generators.json`/build entry paths stable during the migration, update assets and factory paths together, and run build, package contents check and E2E.
- [Adding Ajv or a declaration build increases dependency/build complexity] → add it as an explicit devDependency with a pinned version and keep the declaration build incremental; fall back to a maintained declaration plus parity test only if needed.
- [Type-check inclusion may reveal pre-existing errors] → fix them or document a narrow exception; a broad exclude would defeat the purpose.

## Migration Plan

1. Add the new tests and run them against the current code; fix only test/utility issues, not behavior.
2. Extract creator helpers, add unit tests and a creator test target; run the creator build/test.
3. Add the E2E project and a reproducible publication/install path; run both E2E specs; add the E2E CI job.
4. Consolidate schema/declaration sources and move `copy-to-tree.ts`; update `generators.json`, build assets, imports and tests; run build/test/lint and inspect package contents.
5. Remove the `src/lib` exclude, add type-check/CI guard, and verify `src/lib/targets.ts` is in the program.
6. Update the main `test-coverage` and `code-quality` specs from this change's deltas when the work is implemented.

Rollback: keep the current entry points and build outputs until each step is verified; revert layout/declaration changes as a cohesive commit if package contents or E2E regress. Tests can be reverted independently because they do not change runtime behavior.

## Open Questions

- What is the intended `@e2e` publication mechanism (Verdaccio, dist-tag, or tarballs), and is there a missing global setup that should be restored?
- Should generated declarations be produced by `tsc` or by the esbuild/Nx declaration pipeline, and should `dist/generator.d.ts` be published as well?
- Confirm the layout choice: move `copy-to-tree.ts` into `src/lib/` (recommended) or move `targets.ts` to `src/`.
- Should the creator integration test live in the E2E suite only, or also as a faster unit/CLI test with `create-nx-workspace` mocked?
