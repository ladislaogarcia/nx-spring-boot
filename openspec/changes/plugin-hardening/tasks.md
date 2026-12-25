## 1. Plugin generator surface and lint

- [x] 1.1 Remove the `ng-add` generator and `src/ng-add.ts`; remove its `generators.json` entry and the build `additionalEntryPoints` entry
- [x] 1.2 Remove `ng-add.js` from the plugin `package.json` `files` list and from the build outputs/assets as needed
- [x] 1.3 Add a root `preset.ts` shim re-exporting `./src/preset` and update `generators.json` so the preset factory points to it
- [x] 1.4 Add `ts-jest` (and `jest` if required by dependency-checks) to the plugin devDependencies
- [x] 1.5 Add `@nx/maven` and `@nx/gradle` to the plugin ESLint `ignoredDependencies` with a documented comment
- [x] 1.6 Update `generators.spec.ts` for the two-generator surface, the preset shim and the preset schema
- [x] 1.7 Run plugin lint, build, tests and contract; fix any regressions

## 2. Preset options

- [x] 2.1 Extend `preset-schema.json` with `buildTool`, `language` and `projectType`, enums and defaults
- [x] 2.2 Implement a pure option resolution helper with defaults (`apps/demo`, `maven-build`, `java`, `maven-project`) and the six-combination matrix, including incoherent `projectType` normalization and Maven+Kotlin fallback
- [x] 2.3 Update `src/preset.ts` to accept the options and pass resolved values to the project generator
- [x] 2.4 Add unit tests for the resolver: defaults, six combinations, coherent explicit project types, incoherent normalization and invalid inputs
- [x] 2.5 Add a CI smoke matrix of the six combinations that packs the plugin, creates a workspace, generates the preset and builds the application

## 3. Commitlint enforcement

- [x] 3.1 Add an ESM commitlint config (root is `type: module`) extending `@commitlint/config-conventional`
- [x] 3.2 Add `.husky/commit-msg` running commitlint on the commit message and keep the husky prepare install
- [x] 3.3 Add a CI job that validates `base..head` commits on pull requests with commitlint
- [x] 3.4 Verify the hook and the PR check with valid and invalid commit messages

## 4. CI and publication hardening

- [x] 4.1 Update `ci.yml` jobs to use `npm ci`, explicit Node 20 with npm caching, and the six-combination smoke matrix
- [x] 4.2 Update `npm-publish.yml` so the build job runs lint, typecheck and contract, and the publish job verifies tarball contents and version equality before publishing
- [x] 4.3 Add `id-token: write` and `npm publish --provenance` with OIDC/trusted publishing support, keeping the manual release trigger
- [x] 4.4 Validate both workflow YAML files and confirm the release trigger still works

## 5. Target parity documentation and coverage

- [x] 5.1 Update the plugin README targets section to document the common, Maven-only and Gradle target sets and the Maven/Gradle matrix
- [x] 5.2 Add tests asserting the Maven eight-target and Gradle five-target maps, the absence of Maven-only targets in Gradle, and generated project targets from the preset/project generators
- [x] 5.3 Update the `nx-target-generator` spec delta and the README matrix to match the generated targets

## 6. Specs, docs and verification

- [x] 6.1 Sync the three delta specs into the main specs (`spring-boot-project-generator`, `nx-target-generator`, `npm-publish-readiness`) after implementation
- [x] 6.2 Run the full verification: plugin lint, build, unit tests, contract tests, creator tests, smoke install/build for the default combination, and commitlint on a sample valid/invalid message