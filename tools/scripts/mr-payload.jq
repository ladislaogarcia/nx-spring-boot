# Builds the payload piped into `tools/scripts/jira-transition-plan.ts`.
#
# Extracted from the CI job so it can be unit-tested: the tests in
# `libs/workflow-scripts` feed this exact filter to `jq` and assert the
# resulting shape. If the job's inline copy drifts from this file, the tests
# stop exercising what CI actually runs — so the job must read this file rather
# than restating the filter.
#
# Input: a single GitLab merge request object, i.e. one entry of
# `glab api "projects/:id/merge_requests/<iid>"` or the `object_attributes`
# of the `merge_request` webhook payload.
#
# NOTE: `commits` is a list of *lines*, not of *commits*. The commit messages
# are emitted one commit message per record, but a message with a body contains
# embedded newlines, so `split("\n")` yields several entries per commit. This
# is harmless for JIRA key extraction (every entry is scanned) but
# `commits.length` is NOT a commit count. Do not use it as one.
#
# Usage:
#   jq -c --rawfile commits <commit-messages-file> -f tools/scripts/mr-payload.jq <mr.json>

{
  iid,
  title,
  description,
  # GitLab has no boolean `merged`: the merge request `state` is the enum
  # `opened` | `closed` | `merged`, and only the last one means merged.
  merged: (.state == "merged"),
  target_branch,
  web_url,
  commits: ($commits | split("\n") | map(select(length > 0)))
}