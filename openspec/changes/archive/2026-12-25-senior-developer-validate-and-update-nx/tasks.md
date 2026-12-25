## 1. Create the Senior Developer subagent

- [x] 1.1 Create `.claude/agents/senior-developer.md` with frontmatter
      `name: nx-senior-developer` (unique — the generic
      `engineering-senior-developer` agent already claims the display name
      "Senior Developer") and a description stating the Nx validation /
      upgrade mission. The prompt body SHALL encode: the mandatory ordered
      three-phase workflow (validate → upgrade Nx → re-validate and
      compare), the validation protocol from the
      `plugin-behavior-validation` capability, the scope guardrails
      (migration-compatibility edits only, no behaviour/schema changes, no
      pre-existing-failure fixes, no commits), the stop-and-report rule,
      and the evidence-reporting format. No `tools:` restriction (inherits
      the executor's tools so it can run `nx migrate` and the checks).
- [x] 1.2 Verify the generic agent is untouched: `git diff` on
      `.claude/agents/engineering-senior-developer.md` and
      `.github/agents/engineering-senior-developer.md` is empty, and no
      other agent file declares the `nx-senior-developer` name.
- [x] 1.3 Verify discoverability: confirm the new subagent type resolves
      for an Agent invocation (if the running session needs a restart to
      pick up new agent files, record that and invoke it in a fresh session;
      do not fall back to inline execution without recording why).
      - _Evidence: `nx-senior-developer` was NOT resolvable in the running
        session ("Agent type 'nx-senior-developer' not found" — subagent
        types register at session start; the file from 1.1 will resolve in
        future sessions after a restart). Recorded fallback: the mission
        is delegated (not executed inline) to the available
        `Senior Developer` subagent type, with the specialized
        instructions from `.claude/agents/senior-developer.md` embedded in
        its prompt. No inline execution by the orchestrator for groups
        2–4. The first delegated run was stopped by the user mid-migration
        and delivered no baseline evidence; on the clean restart the
        `nx-senior-developer` type resolved and executed groups 2–4
        (documented in the evidence of groups 2–4 below)._

## 2. Phase 1 — Baseline validation (delegated to `nx-senior-developer`)

- [x] 2.1 Record the pre-upgrade context as evidence: `git status
      --porcelain`; `npx nx --version` (expected local `23.2.1` — if it
      reports anything else, e.g. a globally cached Nx, stop, record it,
      and resolve the workspace-local binary via
      `./node_modules/.bin/nx --version` before proceeding); and
      `npx nx show projects`, confirming the three `QUICKSTART.md` packages
      are present (`@ladislaogarcia/nx-spring-boot`,
      `@ladislaogarcia/create-nx-spring-boot`,
      `@ladislaogarcia/nx-spring-boot-e2e`). The validation scope is the
      QUICKSTART set, not every project in the graph. Also record that the
      root `package.json` declares npm workspaces (`"workspaces":
      ["packages"]`), which the upgrade must preserve.
- [x] 2.2 Run the canonical QUICKSTART validation command verbatim on Nx
      23.2.1 and record its exit status (plus any per-project
      missing-target notes):
      `npx nx run-many --targets=build,test,lint --projects=@ladislaogarcia/nx-spring-boot,@ladislaogarcia/create-nx-spring-boot,@ladislaogarcia/nx-spring-boot-e2e --parallel=1`
      The plugin's `generators.spec.ts` suite runs within
      `@ladislaogarcia/nx-spring-boot` tests. Confirm any Nx flag via
      `--help` before first use; never guess flags.
- [x] 2.3 Verify generator integrity: `generators.json` parses, the
      `project` generator is registered, and the factory/schema paths it
      points to exist (`schema.json` parses as JSON).
- [x] 2.4 Run `npx nx e2e @ladislaogarcia/nx-spring-boot-e2e` and record
      its exit status as evidence (per QUICKSTART it uses a local registry
      and temporary workspaces, with Spring Initializr-contacting tests
      isolated and not dependent on `@latest`; still not a gate).
- [x] 2.5 Fill the baseline evidence table under this group (command,
      exit status, one-line outcome per check). Phase 3 must not start
      until this table is complete.
      - _Evidence: clean-restart rollback first (path-scoped restore of
        `nx.json` + 6 `libs/*/project.json` from checkpoint `cc58b31`,
        root Nx pins lowered 24.1.1 → 23.2.1 keeping `"workspaces":
        ["packages"]`, prior `migrations.json` removed; `npm install`
        exit 0; local Nx v23.2.1; QUICKSTART.md and `.claude/agents/`
        intact; commits `cc58b31`/`c37784c` left in history, no new
        commits). (2.1) `npx nx --version` = 23.2.1 local, coinciding
        binary; 3 QUICKSTART packages confirmed; workspaces present.
        (2.2) Canonical run-many **exit 0, 11/11 tasks OK (35 s)**.
        (2.3) Integrity **exit 0** (`project` registered, factory
        `generator.ts` exists, schema parses). (2.4) e2e **exit 1**
        (`WORKSPACE_CREATION_FAILED` in both specs). (2.5) Baseline table
        delivered in the subagent report and summarized here and in
        group 4._

## 3. Phase 2 — Nx upgrade (delegated to `nx-senior-developer`)

- [x] 3.1 Re-check the latest published Nx with `npm view nx version` and
      record the exact target version (expected `24.1.1`, within
      QUICKSTART's "Nx 23 or newer" requirement).
- [x] 3.2 Snapshot `git diff --stat` and `git status --porcelain` before
      migrating, so migration-touched files stay isolable from the
      branch's pre-existing dirty state.
- [x] 3.3 Generate the migration with `npx nx migrate <target>` (flags
      confirmed via `--help` first) and review the generated
      `migrations.json` before applying anything.
- [x] 3.4 Apply the migration (`npx nx migrate --run-migrations`), then
      `npm install`, and record any interactive or manual migration steps
      that were required.
- [x] 3.5 Verify alignment: `npx nx --version` reports the target version
      locally; every Nx-family pin in the root `package.json` (`nx`,
      `@nx/*`, `create-nx-workspace`) resolves to that single version; the
      plugin packages' `@nx/devkit` ranges are compatible; and the
      `"workspaces": ["packages"]` declaration survived the migration and
      install untouched.
- [x] 3.6 If build or tests now break on Nx 24 API changes, apply only the
      minimal compatibility fixes in generator/plugin source, recording
      each one. No behaviour, schema, or public-API changes; if a fix
      would require a behaviour decision, stop and report instead.
      - _Evidence: (3.1) Target `24.1.1`. (3.2) Pre-migration snapshots
        taken in-run; resulting migration diff: 9 files, +130/−69
        (`nx.json` plugin includes for the 6 libs, inferred targets,
        `affected.legacy: true`; libs `project.json` executors replaced
        by inferred targets). (3.3) `npx nx migrate 24.1.1` exit 0,
        `migrations.json` with 14 entries. (3.4) The orphaned partial run
        from the stopped agent (3 applied / 12 remaining) was replaced
        with `--start-fresh --run-id=20261210T015147-2b01ef9c
        --agentic=false`: **exit 0, 11 migrations applied, 0 commits,
        3 deferred prompts, 1 AI step not needed**; `npm install` exit 0.
        Deferred manual prompts left in `.claude/ai-migrations/`
        (eslint/jest `finish-inferred-conversion`, eslint-v10
        preparation); `targetDefaults.ci` Jest configuration reviewed and
        preserved unmodified, pending as manual review with its prompt.
        (3.5) Single aligned version 24.1.1 in root pins (re-verified by
        the orchestrator); workspaces intact. (3.6) Only compatibility
        fix: dependency specifiers in
        `packages/nx-spring-boot/package.json` (`@nx/devkit`) and
        `packages/create-nx-spring-boot/package.json`
        (`create-nx-workspace`) raised 23.2.1 → 24.1.1 after lint
        dependency-checks failed post-upgrade. No behaviour/schema/API
        changes._

## 4. Phase 3 — Re-validation and comparison (delegated to `nx-senior-developer`)

- [x] 4.1 Re-run the identical checklist from 2.2–2.4 on the upgraded Nx
      (same QUICKSTART command verbatim, same e2e invocation) and record
      the exit status per check — no additions or removals.
- [x] 4.2 Produce the comparison table (baseline vs post-upgrade per
      check) classifying each delta as unchanged, improved, regressed, or
      pre-existing, with the gated verdict: pass only if every gated check
      that passed in the baseline still passes.
- [x] 4.3 Deliver the final evidence report: Nx version before / target /
      after, per-check exit statuses for both phases, `git diff --stat` of
      migration-touched files, the list of compatibility fixes (or "none"),
      and any pre-existing failures left unfixed.
      - _Evidence: (4.1) Canonical run-many 1st post run exit 1 (9/11;
        lint ×2 from the stale 23.2.1 specifiers diagnosed in 3.6), single
        retry after the fix **exit 0, 11/11**; integrity exit 0; e2e exit
        1 (same task). (4.2) Comparison: canonical **unchanged** (0 → 0
        after the minimal pin fix), integrity **unchanged**, pin alignment
        **unchanged**, e2e **pre-existing** (1 → 1,
        `WORKSPACE_CREATION_FAILED`). **Gated verdict: PASS** — everything
        green in the baseline is green on 24.1.1; e2e is not a gate.
        (4.3) Final report delivered by the subagent and recorded across
        the evidence of groups 2–4; the pre-existing e2e failure was not
        touched._

## 5. Verification and wrap-up (orchestrator)

- [x] 5.1 Verify the subagent's evidence is complete per the
      `senior-developer-subagent` capability (missing command, exit status,
      or version evidence means the task stays incomplete), and spot-check
      independently by re-running at least the plugin build and test
      targets.
- [x] 5.2 Run `rtk openspec validate` for this change and resolve any
      artifact errors.
- [x] 5.3 Confirm every task above carries its evidence, then leave the
      commit/PR decision to the user — the subagent must not have committed
      or pushed anything.
      - _Evidence: (5.1) Independent spot-check by the orchestrator:
        `npx nx build @ladislaogarcia/nx-spring-boot` exit 0,
        `npx nx test @ladislaogarcia/nx-spring-boot` exit 0; root pins
        re-verified (`nx`/`@nx/devkit`/`create-nx-workspace` = 24.1.1,
        `"workspaces": ["packages"]` present); `git log` shows no new
        commits from the clean-restart run (HEAD still `c37784c`);
        migration changes remain unstaged (`nx.json`, 6
        `libs/*/project.json`, 2 `packages/*/package.json`) plus untracked
        `migrations.json` and `.claude/ai-migrations/` (3 deferred manual
        prompts + `targetDefaults.ci` review pending user decision).
        (5.2) `rtk openspec validate
        "senior-developer-validate-and-update-nx" --strict
        --no-interactive` → valid (exit 0), before and after recording
        this evidence. (5.3) All evidence recorded above; committing the
        migration changes (and resolving the deferred prompts) is left to
        the user — the subagent made no commits or pushes in this run._
