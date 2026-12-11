## 1. Project Setup & Configuration

- [x] 1.1 Resolve the JIRA/Confluence/GitLab client dependencies
      - _Superseded: the design uses MCP servers plus `curl`-style HTTP, not client
        libraries. `package.json` gains no forge or Atlassian SDK. The HTTP calls live
        in `tools/scripts/confluence-publish.ts`, which uses global `fetch`._
- [x] 1.2 Create .env.example with required JIRA/Confluence environment variables
      - _Evidence: `.env.example` is tracked and documents `GITLAB_TOKEN`,
        `ATLASSIAN_API_TOKEN`, `ATLASSIAN_EMAIL`, the JIRA block (`JIRA_BASE_URL`,
        `JIRA_PROJECT_KEY=NSB`, `JIRA_TARGET_STATUS=Done`, `JIRA_TRANSITION_ID`),
        the Confluence block (`CONFLUENCE_SPACE_KEY=nxspring`,
        `CONFLUENCE_PARENT_PAGE_ID=55410857`) and `DRY_RUN=true`. Placeholders only._
- [x] 1.3 Configure the JIRA/Confluence MCP servers
      - Both servers (GitLab via Docker at `ghcr.io/jmrplens/gitlab-mcp-server`,
        Atlassian via remote HTTP MCP at `https://mcp.atlassian.com/v2/mcp`)
        reference credentials through `${...}` interpolation, so no secret is stored.
        They are configured in OpenCode's **global** config, not in this repository —
        there is no tracked `.mcp.json`. Recorded in `AGENTS.md`, "MCP Servers".
- [x] 1.4 Add .env to .gitignore (if not already present)
      - _Evidence: `.gitignore` lines 44-45 ignore `.env` and `.env.*`._
- [x] 1.5 Create config/jira-confluence.ts for centralized configuration
      - _Evidence: `config/jira-confluence.ts` is tracked. Reads `process.env` only;
        secrets have no fallback; `DRY_RUN` defaults on unless explicitly `false`._

## 2. Git-JIRA Workflow (specs/git-jira-workflow)

- [ ] 2.1 Add the `jira-transition` job to .gitlab-ci.yml
      - _**Not done.** `.gitlab-ci.yml` carries only GitLab's SAST and
        secret-detection templates plus the `sast` and `secret_detection` jobs. No
        JIRA job is defined, so nothing runs on merge. The job's design — merge-pipeline
        `rules`, checkout, Node 24, `npm ci`, config check, plan build, artifact upload —
        is recorded in `docs/pr-workflow.md`._
      - _No CI job for this exists yet, so the plan scripts are run by hand. Tracked as
        GitLab issue **#3**._
- [x] 2.2 Implement JIRA key extraction from MR title, description, and commits
      - _Evidence: `libs/jira-workflow/src/lib/jira-keys.ts` → `extractJiraKeys`,
        with `jira-keys.test.ts`._
- [x] 2.3 Implement deduplication of extracted JIRA keys
      - _Evidence: same module and test; first-seen order preserved, each key once.
        Covered by the `Keys are gathered across all three sources` and `Duplicate keys
        deduplicated` scenarios in the delta spec._
- [x] 2.4 Implement JIRA transition logic (To Do → In Progress → Done)
      - _Evidence: `libs/jira-workflow/src/lib/transition.ts` → `resolveTransition`
        returning `transition` / `skip` / `fallback`, with `transition.test.ts`.
        `DEFAULT_TARGET_STATUS = 'Done'`._
- [x] 2.5 Implement fallback transitions when primary transition unavailable
      - _Evidence: the `fallback` branch of `resolveTransition`, with sorted candidates
        and non-string entries discarded. Covered by `transition.test.ts`._
- [x] 2.6 Build the MR link comment added to JIRA issues on transition
      - _The comment builder in `libs/jira-workflow/src/lib/mr-comment.ts`
        (`buildMrComment`, with `mr-comment.test.ts`) is implemented and tested. Posting
        it to a live issue is deferred to 4.4 / 2.10 — nothing calls the JIRA comments
        API yet._
- [x] 2.7 Create .gitlab/merge_request_templates/Default.md with a JIRA issue field
      - _Evidence: `.gitlab/merge_request_templates/Default.md` is tracked and carries a
        `## Related JIRA Issues:` field plus a checklist item requiring at least one key.
        This is the GitLab MR template location; there is no
        `.github/PULL_REQUEST_TEMPLATE.md`._
- [x] 2.8 Create commit-msg hook for commit message validation
      - _Evidence: `.husky/commit-msg` runs `npx --no -- commitlint --edit "$1"`._
- [x] 2.9 Add commitlint configuration for JIRA key format enforcement
      - _Evidence: `commitlint.config.cjs` registers a local `scope-pattern` rule
        (`[2, 'always']`) matching `/^[A-Z][A-Z0-9]*-\d+$/` in the Conventional Commits
        scope, with an error message naming the expected format._
- [ ] 2.10 Test the job with sample MR merges
      - _**Not done.** Blocked by 2.1 (no CI job exists yet). The CI/CD variables it
        needs do exist (see 4.1). Cannot be closed until the job exists to test.
        Tracked as GitLab issue **#8**._

## 3. Documentation Publishing (specs/docs-publishing)

- [ ] 3.5 Add the `docs-publish` job to .gitlab-ci.yml
      - _**Not done**, for the same reason as 2.1: there is no Confluence job in
        `.gitlab-ci.yml`. Publishing is run by hand via
        `npx tsx tools/scripts/confluence-publish.ts`._ Tracked as GitLab issue **#4**.
- [ ] 3.6 Configure the job to trigger on spec file changes
      - _Depends on 3.5. The path filter is `openspec/**/specs/**/*.md` (recorded in
        the delta spec); the `changes:` key does not exist until the job does._
- [ ] 3.7 Add a manual trigger for full publish
      - _Depends on 3.5. The design gates the write path on an explicit manual run,
        never on an automatic publish on push to `main`._
- [x] 3.8 Create Confluence page templates (architecture, API, runbook)
      - Three templates plus a usage guide under `docs/templates/` (all four tracked).
      Each carries a status/owner block, JIRA key, last-updated field and
      revision-history table, with guidance lines suppressed via HTML comments so they
      do not render. Publishing them into Confluence is verified under 3.9 / 6.6.
- [x] 3.9 Test publishing with sample specs
      - Verified live against space `nxspring` on 2026-10-11, run by hand. Both
        capability pages publish from the real spec markdown, and a second run
        **updates to v2 instead of duplicating** — the publisher is idempotent,
        matching on title.
      - Two real bugs found and fixed while testing:
        1. `confluenceSpaceKey` defaulted to `NXSPR`, but the live space key is
           `nxspring`. Publishing would have targeted a nonexistent space.
        2. Basic auth was built as `base64("<token>:")`, treating the token as the
           username. Atlassian requires `base64("<email>:<api-token>")`; the wrong
           shape returns **401**. Added `CONFLUENCE_EMAIL` (aliasing `JIRA_EMAIL`).
      - Root cause of an earlier 400 was `ancestors` being an object instead of an
        array, not HTML escaping. Confluence's parser tolerates unescaped markup;
        escaping is still applied because it is required for correct rendering.
- [x] 3.10 Implement the markdown → Confluence storage-format library
      - `design.md` Decision 7 commits to a publisher library for markdown-to-Confluence
        conversion. It previously had **no task and no implementation**; that gap is now
        closed.
      - _Evidence: `libs/confluence-publisher/` is tracked and exports `toConfluenceStorage`,
        `parseBlocks`, `renderBlock`, `convertInline`, `escapeHtml` (`storage.ts`) and
        `buildPagePayload` (`payload.ts`). `npx nx test confluence-publisher` → **59 tests
        passing** across `storage.spec.ts` and `payload.spec.ts`. `payload.ts` pins the
        two expensive mistakes as tests: `ancestors` must be an array, and
        `body.storage.value` must be storage XHTML with `representation: 'storage'`._
- [x] 3.11 Implement the live Confluence publishing script
      - _Evidence: `tools/scripts/confluence-publish.ts` (tracked) calls the real REST
        API — `findPage` by `spaceKey`+`title` for idempotency, `POST` to create,
        `PUT` with an incremented version to update. It honours `DRY_RUN`, which
        defaults on, and reports the pages it would publish without mutating when
        enabled. Covered by `libs/workflow-scripts/src/lib/confluence-publish.test.ts`._
- [x] 3.12 Create the live Confluence space and its initial page structure
      - _Evidence: space `nxspring` (id `55410691`) holds one page per capability, both
        parented under `@ladislaogarcia/nx-spring-boot Home` (id `55410857`). The values
        are recorded in `.env.example`. See 6.6 for the structural verification._

## 4. CI/CD & Automation
- [x] 4.1 Add CI/CD variables for JIRA/Confluence
      - _Verified 2026-10-12 in the **current** GitLab project (`87509471`): the 10
        variables were recreated via the API after the project was rebuilt —
        `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN` (masked), `JIRA_PROJECT_KEY=NSB`,
        `JIRA_TARGET_STATUS=Done`, `JIRA_TRANSITION_ID=31` (the real `Done` transition of
        NSB-1), `CONFLUENCE_BASE_URL`, `CONFLUENCE_SPACE_KEY=nxspring`,
        `CONFLUENCE_PARENT_PAGE_ID=55410857`, `CONFLUENCE_EMAIL` (masked). No secret is
        stored in the repository; the values live only in GitLab._
- [ ] 4.2 Configure least-privilege job permissions
      - _Not done, because no job exists (2.1 / 3.5). The decision itself is settled
        and recorded in the specs: the jobs hold only a read-only `GITLAB_TOKEN`.
        Write scopes are deliberately withheld until a job actually mutates
        (tasks 2.10 / 4.4)._
- [ ] 4.3 Add pipeline status badges to README.md
      - _Not done: `README.md` has no pipeline badge. Add a GitLab pipeline badge when
        the project has a stable public URL, or once visibility changes — the project is
        private (id `87509471`), which is why this is not a drop-in._
- [ ] 4.4 Create integration test for end-to-end MR→JIRA→Confluence flow
      - _Not done. The script layer is already covered (6.2); what is untested is the
        seam from a live merge event through a real transition to a real page update.
        Requires live credentials and must clean up the JIRA issue and Confluence page
        it creates. Tracked as GitLab issue **#7**._

## 5. Documentation & Developer Experience

- [x] 5.1 Create docs/jira-confluence-setup.md with setup instructions
- [x] 5.2 Create docs/commit-conventions.md with commit message guidelines
- [x] 5.3 Create docs/pr-workflow.md explaining MR→JIRA automation
- [x] 5.4 Create docs/confluence-structure.md documenting space organization
- [x] 5.5 Add JIRA/Confluence troubleshooting guide
      - _Evidence: `docs/troubleshooting.md` is tracked._
- [x] 5.6 Update CONTRIBUTING.md with new workflow requirements
- [x] 5.7 Create docs/confluence-publishing.md
      - _Evidence: `docs/confluence-publishing.md` is tracked. It had no task; it
        documents the storage-format conversion, the create-or-update-by-title
        idempotency and the space-key/auth pitfalls._

## 6. Validation & Testing

- [x] 6.1 Run unit tests for all libraries
      - _Evidence: `npx nx test` passes for `initializr`, `naming`, `zip`, `nx`,
        `jira-workflow`, `confluence-publisher` and `workflow-scripts`; each has a
        committed test file alongside its source._
- [x] 6.2 Run integration tests for the workflow scripts
      - **79 tests** in `libs/workflow-scripts` (5 suites) exercising the workflow scripts
        as real subprocesses under `tsx`: stdout/stderr separation, malformed-input
        fail-safe, secret redaction, and capability derivation. The `jq` payload filter
        lives in `tools/scripts/mr-payload.jq` so the tests exercise the same
        transformation CI would run instead of a restatement of it. These tests cover
        the scripts themselves; they are not a substitute for running the jobs (2.10).
- [x] 6.3 Validate commit message enforcement works correctly
      - _Evidence: `commitlint.config.cjs` + `.husky/commit-msg` wired together; the
        `scope-pattern` rule is registered at error level._
- [x] 6.4 Validate the MR template renders correctly
      - _Evidence: `.gitlab/merge_request_templates/Default.md` is in GitLab's template
        location and contains the `## Related JIRA Issues:` field._
- [ ] 6.5 Test full flow: commit → MR → merge → JIRA transition → Confluence update
      - _Not done. The commit-hook and Confluence-publish legs are proven (6.3, 3.9);
      the merge → JIRA transition leg cannot run because there is no job (2.1) and no
      live transition (4.4). Tracked as GitLab issue **#8**._
- [x] 6.6 Verify Confluence space structure matches spec organization
      - **Verified live 2026-10-11 and it now PASSES.** Space `nxspring`
        (id 55410691) contains exactly one page per capability:
        `Documentation Publishing` and `Git-JIRA Workflow`, both parented under
        `@ladislaogarcia/nx-spring-boot Home` (id 55410857).
      - Markdown headings, lists, bold, inline code and HTML escaping all render
        (spot-checked in the stored storage format).
- [x] 6.7 Run lint and typecheck on all new code
      - _Evidence: `npx nx run-many -t lint` passes for `confluence-publisher`,
        `workflow-scripts` and `jira-workflow` among others._

## 7. GitLab setup (landed without a task)

The repository lives on GitLab (`https://gitlab.com/ladislaogarcia/nx-spring-boot`,
project id `87509471`, private, default branch `main`). This work is real and committed
but had no task of its own. (The previous instance of the project, id `87502576`, was
deleted on 2026-10-12; every "GitLab issue #N" reference below belongs to that dead
instance and survives only as history — tracking now lives in Jira `NSB` and in this
file.)

- [x] 7.1 Consolidate the plan scripts under `tools/scripts/`
      - _Evidence: `tools/scripts/` holds `mr-payload.jq`, `jira-transition-plan.ts`,
        `confluence-publish.ts`, `docs-publish-plan.ts`, `jira-config-check.ts` and
        `check-workflow-injection.cjs`. Commits `62d2344`, `bfc75bf`, `a650eef`._
- [x] 7.2 Align artifacts with GitLab terminology
      - `mr-payload.jq` builds a merge-request payload; `mr-comment.ts` produces
        merge-request comment text; the MR template is
        `.gitlab/merge_request_templates/Default.md`.
      - _Evidence: `git status` shows these as tracked renames (`RM`)._
- [x] 7.3 Remove non-GitLab hosting references from code, docs and specs
      - _Evidence: `AGENTS.md` "Remote & CI" and "MCP Servers" describe GitLab;
        `docs/*.md`, `config/jira-confluence.ts`, `libs/**` and both delta specs use
        GitLab CI concepts. `.gitlab-ci.yml` has no JIRA or Confluence job._
- [ ] 7.4 Decide and record the fate of the remaining automation
      - _Not done, and not a decision this task list can make: the JIRA half is
        questionable now that issue tracking lives in GitLab Issues rather than JIRA.
        Tracked as GitLab issue **#2** (the decision), **#3** and **#4** (port-or-delete),
        with **#5**, **#6**, **#7**, **#8**, **#9** downstream._

## 8. Repository reorganization (2026-10-12)

The GitLab project was deleted and rebuilt (new id `87509471`); its `main` carried only
the GitLab scaffold (README + `.gitlab-ci.yml`). The whole project was re-published on
top of that scaffold as an organized history:

- [x] 8.1 Rebuild the history as 10 organized commits
      - `chore(NSB-1)` workspace tooling → `docs(NSB-8)` documentation → `docs(NSB-9)`
        OpenSpec → `ci(NSB-1)` pipeline/SAST/MR template → `feat(NSB-2)`..`feat(NSB-7)`,
        one commit per component. Verified content-preserving: `git diff 59f2d25 <tip>`
        is empty.
- [x] 8.2 Publish the branches and merge requests
      - `main` = the full chain; `develop` = `development` = shared base; each
        `features/NSB-*` = base + its single component commit. MRs !1..!6 were
        retargeted from the stale `development` branch to `develop`; all six report
        **mergeable**. The temporary `bootstrap` branch and MR !7 were removed.
- [x] 8.3 Recreate the Jira issues in project `NSB` (id 10100)
      - `NSB-1` umbrella + `NSB-2`..`NSB-9`, one per component, each with its scope, the
        MR link (NSB-2..7 → !1..!6) and its base-commit note.
- [x] 8.4 Recreate the CI/CD variables in GitLab project `87509471`
      - 10 variables including the real `JIRA_TRANSITION_ID=31`; secrets masked, values
        platform-side only (see 4.1).
- [x] 8.5 Refresh the Confluence space
      - Home page replaced (it was still the default template), Project index updated
        with the branch/MR layout, `NXSPR` → `NSB` across the space, verification
        statements re-anchored to the organized `main`.

Still open from the earlier sections: 2.1, 2.10, 3.5, 3.6, 3.7, 4.2, 4.3, 4.4, 6.5 and
7.4 — the CI jobs do not exist yet. The runway is now clean: variables are in place
(4.1), Jira `NSB` holds the issues, and the merge-request flow runs against `develop`.

---

## Notes

- The `specs/jira-integration/` and `specs/confluence-integration/` directories were empty
  and referenced no capability; they have been removed. This change defines exactly two
  capabilities: `git-jira-workflow` and `docs-publishing`.

### Task numbering

Section 3 begins at **3.5**. Tasks 3.1–3.4 have never existed in any committed version of
this file. The numbering is left alone deliberately: `tasks.md` cross-references 3.5, 3.8,
3.9, 2.10 and 4.4 throughout, and GitLab issues #3–#9 cite the same numbers. Renumbering
would silently break every external reference for no gain. Add new tasks from 3.13 onward.

### JIRA and Confluence state

- **Jira project `NSB` ("nx-spring-boot", id 10100) was (re)created on 2026-10-12 and
  holds 9 issues: `NSB-1` (umbrella Task) plus `NSB-2`..`NSB-9`, one per component.
  It is a *team-managed* project: `Task` is the only work-item type available, so the
  component issues are standalone Tasks whose descriptions link them back to `NSB-1`
  instead of using a sub-task hierarchy. Each of `NSB-2`..`NSB-7` carries the URL of its
  merge request (!1..!6); `NSB-8` and `NSB-9` carry their commit messages. The CI/CD
  variables point at this project (`JIRA_PROJECT_KEY=NSB`); the `Done` transition is id
  `31`.
- **Confluence space** `nxspring` (id `55410691`) is live and populated, with one page per
  capability under `@ladislaogarcia/nx-spring-boot Home` (id `55410857`). Refreshed
  2026-10-12: the Home page replaced the default template, Project index gained the
  branch/MR layout, and every `NXSPR` reference in the space became `NSB`.

### Known pre-existing CI issue (not from this change)

`nx run-many -t lint test build` reports `@ladislaogarcia/nx-spring-boot/plugin:test`
as failed, while the same target passes when run on its own. That target shells out
to a nested `nx run-many`, which Nx's recursion guard aborts under `run-many`.
Reproduced with the project's `project.json` removed entirely, so it predates this
change. Left alone as out of scope. Tracked as GitLab issue **#10**.

### Known gaps for the follow-up change

These are deliberately NOT in the synced specs, because they describe unimplemented
behaviour. Each needs live credentials and lands with task 2.10 / 3.5 / 4.4:

- **No CI jobs.** Neither the JIRA transition job (2.1) nor the docs publish job
  (3.5) exists in `.gitlab-ci.yml`. The scripts are implemented and tested; the jobs
  that would call them are not. This is the blocking gap for everything else here.
- **Live JIRA transition.** The plan script never calls
  `POST /rest/api/3/issue/{key}/transitions`. It hardcodes `availableTransitions: []`,
  which makes `resolveTransition` always yield an honest `fallback` plan.
  `tools/scripts/jira-transition-plan.ts` states this in a code comment. Needs a lookup
  of the issue's available transitions first, then the transition POST and the MR-link
  comment. GitLab issue **#5**.
- **Live Confluence publishing from CI.** The publisher creates and updates pages
  correctly when run by hand, but no CI job invokes it. GitLab issue **#4**.
- **A manual run bypasses the merge guards.** A manual job run can plan any merge
  request IID, including one merged into a feature branch. Harmless while plan-only;
  it must re-assert that the MR merged into `main` before any live mutation.

### Delta specs are target-state, not current-state

The delta specs describe the **intended end state**, including requirements for CI jobs
that do not exist yet (`GitLab CI job triggers on merge request merge`, `Job triggers on
merged specification changes`, and the least-privilege and dry-run job requirements in
`Documentation publishing fails safe and honours dry-run`). Tasks 2.1, 3.5, 3.6 and 3.7
are the unchecked work that closes those requirements.

An earlier revision of this file claimed the synced specs "describe only behaviour that
is implemented and verified". That was wrong — the wording has been corrected. The
specs are written as target state, and the task checkboxes are what track reality.
