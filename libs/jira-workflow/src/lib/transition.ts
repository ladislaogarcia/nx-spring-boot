/**
 * What the planner decided to do about an issue. The three values are the
 * whole contract of `resolveTransition`: a caller can never be handed a
 * half-decided plan.
 */
export type TransitionAction = 'transition' | 'skip' | 'fallback';

/**
 * The plan for one issue. It is a plain data record (not a class) because it is
 * serialised straight into the `jira-plan.json` CI artifact, and it is built
 * without performing any JIRA call, so it must never hold a live handle.
 */
export interface TransitionPlanBase {
  /** Status the plan was computed against, after trimming. */
  readonly targetStatus: string;
  /** Human-readable justification, routed to the CI log for every action. */
  readonly reason: string;
  /** Available transitions, deterministically sorted. Empty when none exist. */
  readonly candidates: string[];
  /** Issue the plan is for, when the caller knows it. */
  readonly issueKey?: string;
}

/**
 * Discriminated by `action`: a `transition` plan always names the transition
 * JIRA must be given, and `skip`/`fallback` plans never carry one. The old
 * flat interface allowed the contradictory combinations (a `skip` with a
 * transition name, a `transition` without one).
 */
export type TransitionPlan = TransitionPlanBase &
  (
    | {
        readonly action: 'transition';
        /** The transition name JIRA must be given. */
        readonly transition: string;
      }
    | {
        readonly action: 'skip' | 'fallback';
        readonly transition?: undefined;
      }
  );

/** Input to `resolveTransition`. */
export interface ResolveTransitionInput {
  /** Status the issue is in right now. */
  readonly currentStatus: string;
  /**
   * Transitions JIRA reported. Typed as `unknown` because the list arrives
   * over HTTP and is untrusted input, not a value we constructed.
   */
  readonly availableTransitions?: ReadonlyArray<unknown>;
  /** Configured target; defaults to `DEFAULT_TARGET_STATUS`. */
  readonly targetStatus?: string;
  /** Issue key, used to make the reason readable in the CI log. */
  readonly issueKey?: string;
}

/**
 * `Done` is the default because it is the terminal status on the standard
 * JIRA "To Do / In Progress / Done" workflow; a deployment on another workflow
 * overrides it with `JIRA_TARGET_STATUS`.
 */
export const DEFAULT_TARGET_STATUS = 'Done';

/**
 * Case-folding plus trimming is what makes the comparison tolerant of the two
 * ways JIRA data realistically drifts: HTTP padding on transition names, and a
 * status displayed in a different case than the one that was configured.
 */
function normalizeStatus(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Deterministic ordering without `localeCompare` or the default `Array.sort`
 * comparator. Both are locale/environment dependent, so the same transition
 * list could produce a different CI artifact on a different runner — and an
 * artifact that reorders itself between runs destroys the reviewer's ability
 * to diff two plans. Comparing by code unit with `<`/`>` is fixed by the
 * language, not by the machine's locale settings.
 */
function compareByCodeUnit(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

function sortCandidates(names: string[]): string[] {
  return [...names].sort((a, b) => {
    // Compare the folded forms first so `done` and `Done` land next to each
    // other rather than at opposite ends of the list, then break ties on the
    // original spelling to keep the order total and stable.
    const byFolded = compareByCodeUnit(normalizeStatus(a), normalizeStatus(b));
    return byFolded !== 0 ? byFolded : compareByCodeUnit(a, b);
  });
}

function reasonFor(issueKey: string | undefined, message: string): string {
  return issueKey ? `${issueKey}: ${message}` : message;
}

/**
 * Decide which JIRA transition would be applied to an issue, without making any
 * JIRA call. Planning is kept pure because the transition POST is a mutation on
 * a shared tracker: the CI job publishes this plan for review first, and the
 * live path will execute only an already-reviewed plan.
 *
 * The three outcomes are mutually exclusive by construction: the target is
 * checked against the current status first (skip), then against the offered
 * transitions (transition), and only what is left over becomes a fallback. The
 * skip check has to come first because an issue already in the target status
 * frequently still lists a same-named transition, and transitioning it again
 * would be a pointless write to the tracker.
 */
export function resolveTransition(input: ResolveTransitionInput): TransitionPlan {
  const { currentStatus, availableTransitions, issueKey } = input;

  const configuredTarget = typeof input.targetStatus === 'string' ? input.targetStatus.trim() : '';
  const targetStatus = configuredTarget !== '' ? configuredTarget : DEFAULT_TARGET_STATUS;

  // Untrusted HTTP payload: keep only real strings, and drop empty ones too,
  // since an empty name can never be resolved by JIRA and would only produce a
  // misleading candidate in the plan.
  const offered: string[] = [];
  if (Array.isArray(availableTransitions)) {
    for (const candidate of availableTransitions) {
      if (typeof candidate !== 'string') {
        continue;
      }
      const trimmed = candidate.trim();
      if (trimmed !== '') {
        offered.push(trimmed);
      }
    }
  }

  const normalizedTarget = normalizeStatus(targetStatus);

  if (normalizeStatus(currentStatus) === normalizedTarget) {
    return {
      action: 'skip',
      targetStatus,
      reason: reasonFor(
        issueKey,
        `already in status "${targetStatus}"; no transition needed`,
      ),
      candidates: sortCandidates(offered),
      ...(issueKey ? { issueKey } : {}),
    };
  }

  const isAvailable = offered.some((name) => normalizeStatus(name) === normalizedTarget);

  if (isAvailable) {
    return {
      action: 'transition',
      targetStatus,
      // The configured target spelling, not the raw offered string: JIRA
      // resolves a transition by the name it published, and when the offered
      // name only matches after case-folding (JIRA offered "  done  "), the
      // canonical configured spelling is the one a human means by the status.
      // Anything that matches exactly already carries that same spelling.
      transition: targetStatus,
      reason: reasonFor(
        issueKey,
        `transition to "${targetStatus}" is available`,
      ),
      candidates: sortCandidates(offered),
      ...(issueKey ? { issueKey } : {}),
    };
  }

  return {
    action: 'fallback',
    targetStatus,
    reason: offered.length
      ? reasonFor(
          issueKey,
          `status "${targetStatus}" is not available; pick one of the offered transitions`,
        )
      : reasonFor(
          issueKey,
          `status "${targetStatus}" is not available and the issue offers no transitions`,
        ),
    candidates: sortCandidates(offered),
    ...(issueKey ? { issueKey } : {}),
  };
}