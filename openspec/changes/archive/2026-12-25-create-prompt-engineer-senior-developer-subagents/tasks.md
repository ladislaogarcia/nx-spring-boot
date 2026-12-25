## 1. Confirm the existing Prompt Engineer (no creation)

- [x] 1.1 Verify `.claude/agents/engineering-prompt-engineer.md` is present
      (user-provided), its frontmatter name is `Prompt Engineer`, and the
      `Prompt Engineer` subagent type resolves. Record its untouched
      baseline (`git status`/`git diff` for the file, in both
      `.claude/agents/` and `.github/agents/`). This change SHALL NOT
      modify, specialize, or replace that definition.
- [x] 1.2 Record the delivery mechanism for the Prompt Engineer side of
      the protocol: since its definition stays unchanged, the planning
      contract (read-only analysis, exclusive prompt authorship, cleanup-first
      sequencing, bounded mediated loop, plan + prompt-set output format,
      explicit unknowns)
      is carried by the orchestrator's delegation prompt per the
      `code-optimization-planning` capability. The smoke run in group 3
      verifies the generic Prompt Engineer performs under that contract;
      if it does not, stop and propose a specialization change instead of
      editing the file inline.
      - _Evidence: `.claude/agents/engineering-prompt-engineer.md` present;
        frontmatter `name: Prompt Engineer`; type `Prompt Engineer`
        resolves in this session. Untouched baseline recorded by SHA-256
        (`.claude` Prompt Engineer `b60ea095…`, `.github` Prompt Engineer
        `e94ccdc6…`, generic Senior Developer `63b8da6c…` in both trees,
        `nx-senior-developer` `4aa7e753…`); `git diff` empty for tracked
        copies, `.claude` Prompt Engineer untracked as provided. (1.2)
        The protocol contract is carried by the orchestrator's delegation
        prompt (read-only analysis, Prompt Engineer exclusive prompt
        authorship, cleanup-first sequencing, bounded mediated loop,
        plan + prompt-set output format, explicit unknowns); the group 3
        smoke run verifies the generic Prompt Engineer under it. No
        specialization edit made._

## 2. Create the Senior Developer advisor subagent

- [x] 2.1 Create `.claude/agents/senior-developer-advisor.md` with
      frontmatter `name: senior-developer-advisor` (unique slug — distinct
      from the generic `Senior Developer` and from `nx-senior-developer`)
      and a description stating its advisory mission to the Prompt
      Engineer. The prompt body SHALL encode: read-only technical support
      (feasibility, API/framework constraints, risks/trade-offs,
      alternatives, review of draft plans/prompts); the response contract
      (direct answer first, cited evidence, feasibility verdict when
      asked, explicit unknowns with how to verify them — never guess); and
      guardrails (never implement the optimization, never edit the code
      under discussion, never commit, propose prompt corrections to the
      Prompt Engineer instead of authoring final prompt wording).
- [x] 2.2 Verify every existing agent file is untouched: `git diff` on
      `.claude/agents/engineering-prompt-engineer.md`,
      `.github/agents/engineering-prompt-engineer.md`,
      `.claude/agents/engineering-senior-developer.md`,
      `.github/agents/engineering-senior-developer.md`, and
      `.claude/agents/senior-developer.md` (`nx-senior-developer`) is empty,
      and no other agent file declares `senior-developer-advisor`.
      - _Evidence: created `.claude/agents/senior-developer-advisor.md`
        (`name: senior-developer-advisor`) encoding read-only advisory
        scope (feasibility, API/framework constraints, risks/trade-offs,
        alternatives, draft plan/prompt review including the
        cleanup-first bounded/behaviour-preserving check), the evidence
        response contract (direct answer first, cited evidence,
        feasibility verdict, explicit unknowns with how to verify —
        never guess), and guardrails (never implement/edit/commit,
        propose prompt corrections only, orchestrator-mediated rounds).
        (2.2) SHA-256 of all five pre-existing agent files identical to
        the group 1 baseline; tracked `git diff` empty; grep shows
        `senior-developer-advisor` declared only in the new file._

## 3. Verify the pair works (smoke run, plan-only)

- [x] 3.1 Confirm both subagent types resolve for Agent invocation
      (`Prompt Engineer` already resolves; `senior-developer-advisor` is
      new). If the running session registered agents at startup and cannot
      resolve the advisor yet, record that and run the smoke test in a
      fresh session; do not fall back to inline execution without
      recording why.
      - _Evidence: `Prompt Engineer` resolves. `senior-developer-advisor`
        initially returned "Agent type 'senior-developer-advisor' not
        found" in the running session (types register at startup); it
        then became available and the consultation invocation launched
        successfully with `subagent_type: senior-developer-advisor`. No
        inline fallback was needed._
- [x] 3.2 Smoke run with a minimal plan-only exercise (the orchestrator
      picks one small, low-risk file/module scope and delegates to the
      Prompt Engineer with the protocol contract from 1.2; implementing
      anything is explicitly out of scope, and the resulting plan must
      sequence a bounded, behaviour-preserving code-cleanup execution
      prompt first, before any optimization prompt): capture its
      consultation
      prompt text, present it **verbatim** to the advisor, return the
      advisor's answer to the Prompt Engineer, and obtain a final plan +
      execution prompt set. Verify and record as evidence: consultation
      prompt presented verbatim, advisor response follows the evidence
      contract, final prompts are authored by the Prompt Engineer (advisor
      corrections, if any, were proposed — not imposed), the loop stayed
      within the bounded rounds, unknowns are explicit, the plan is cleanup-first with the cleanup
      prompt separate and first, and `git status` shows no edits to the
      target code (no cleanup performed in this change).
      - _Evidence: scope `packages/nx-spring-boot/src/generators/preset/generator.ts`.
        The Prompt Engineer's consultation prompt was presented verbatim
        to `senior-developer-advisor` (exact fenced text, unrewritten);
        the advisor answered verdict-first (SAFE-WITH-CONSTRAINTS) with
        Nx/@nx/devkit 24.1.1 evidence (CJS/`__dirname`, `files/` assets,
        `async`/`await formatFiles`, persisted config, preset
        non-registration) and explicit unknowns. The Prompt Engineer
        authored the final cleanup-first plan (Prompt 1: bounded cleanup
        alone; Prompt 2: gated optimisation or justified no-op)
        incorporating those constraints. One consultation round only.
        Orchestrator verified `git status`/`git diff` empty for the
        target file — no cleanup or optimisation executed._

## 4. Verification and wrap-up

- [x] 4.1 Run `rtk openspec validate` (strict) for this change and resolve
      any artifact errors.
- [x] 4.2 Re-confirm the untouched-agent diffs from 1.1 and 2.2 are still
      empty (Prompt Engineer included), confirm every task carries its
      evidence — including cleanup-first sequencing verified plan-only
      in 3.2 — and leave the commit/PR decision to the user — the advisor
      may not commit or push anything.
      - _Evidence: (4.1) `rtk openspec validate
        "create-prompt-engineer-senior-developer-subagents" --strict
        --no-interactive` → valid (exit 0). (4.2) SHA-256 of the five
        pre-existing agent files re-confirmed identical to the group 1
        baseline (`b60ea095…`, `e94ccdc6…`, `63b8da6c…` ×2, `4aa7e753…`),
        Prompt Engineer included; new advisor hash `8d7259a8…`; HEAD
        still `c37784c` (no commits by any subagent); every task above
        carries evidence, including cleanup-first sequencing verified
        plan-only in 3.2. Commit/PR decision left to the user._
