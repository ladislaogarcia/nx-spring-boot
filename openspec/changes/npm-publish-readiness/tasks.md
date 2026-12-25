## 1. Package metadata audit

- [x] 1.1 Audit `packages/nx-spring-boot/package.json`: verify `name`, `version`, `description`, `main`, `types`, `license`, `files`, `generators`, `publishConfig.access`; add missing fields (`repository`, `keywords`, `author`, `engines.node`, `homepage`, `bugs`) as appropriate.
- [x] 1.2 Audit `packages/create-nx-spring-boot/package.json`: verify `name`, `version`, `description`, `main`, `bin`, `files`, `license`, `publishConfig.access`; add missing fields (`repository`, `keywords`, `author`, `engines.node`, `homepage`, `bugs`).
- [x] 1.3 Verify the `bin` entry of the creator resolves to an executable file with a shebang in the built output.
- [x] 1.4 Add `engines.node` to both packages if not present, consistent with the Nx/Node version used.

## 2. Build output and tarball validation

- [x] 2.1 Run `npm pack --dry-run` in `dist/` (plugin) and `dist/create-nx-spring-boot/` (creator); inspect the file list and size.
- [x] 2.2 Verify no `src/`, `*.test.*`, `*.spec.*`, `jest.config.*`, or `tsconfig.*` appears in the tarball.
- [x] 2.3 Verify every entry in `files` exists in the built `dist/` and that `dist/` contains no unlisted development files.
- [x] 2.4 Add a test that fails if the tarball contains forbidden files or is missing required ones.

## 3. Package.json schema validation

- [x] 3.1 Add a test that validates required `package.json` fields for both packages (plugin and creator).
- [x] 3.2 Add a test that validates `files` array matches the actual `dist/` contents.
- [x] 3.3 Add a test that validates the `bin` entry points to an existing file with a shebang.

## 4. Installation verification (Verdaccio)

- [x] 4.1 Publish both packages to the local Verdaccio registry with tag `e2e`.
- [x] 4.2 Create a clean Nx workspace and install the plugin with `npm i @ladislaogarcia/nx-spring-boot`.
- [x] 4.3 Verify `npm add @ladislaogarcia/nx-spring-boot` works in an existing workspace (plugin 0.1.2 declared/installed; `nx list` shows the plugin generators).
- [x] 4.4 Verify `nx add @ladislaogarcia/nx-spring-boot` registers the plugin (workspace declares `^0.1.2`, installs 0.1.2, `nx list` shows the plugin generators).
- [x] 4.5 Verify the plugin's generator is listed in `nx list` and runnable.

## 5. Creator command end-to-end

- [x] 5.1 Run `npx @ladislaogarcia/create-nx-spring-boot <workspace-name>` in a temp directory.
- [x] 5.2 Verify the created workspace builds and the Spring Boot app compiles.
- [x] 5.3 Document the exact command in both READMEs (including the preset/creator flow, the six build-tool/language combinations, the Maven root aggregator and the default Boot version).

## 6. CI integration

- [x] 6.1 Add a CI step/job that runs `npm pack --dry-run` for both packages.
- [x] 6.2 Add a CI step that validates `package.json` fields (the npm-publish-readiness test via `--testPathPatterns`).
- [x] 6.3 Add a CI job that installs the packed plugin tarball in a clean workspace, runs the preset and builds the app (optional, may be slow). The creator-against-registry E2E is covered by 5.1/5.2 with the local Verdaccio.

## 7. Documentation

- [x] 7.1 Update `packages/nx-spring-boot/README.md` with installation and usage instructions.
- [x] 7.2 Update `packages/create-nx-spring-boot/README.md` with the creation command.
- [x] 7.3 Document the npmjs publication process (versioning, build, publish).