#!/usr/bin/env bash
# Snapshot committed source into the private builder. Never push to the website.
set -euo pipefail
cd "$(dirname "$0")/../.."
repo=joshfrenette22-stack/prayer-warrior-builds
remote="https://github.com/$repo.git"
[[ "$(git branch --show-current)" == codex/store-prep && -z "$(git status --porcelain)" ]] || {
  echo "Commit your changes on a clean codex/store-prep checkout before building." >&2; exit 1;
}
[[ "$(gh repo view "$repo" --json visibility --jq .visibility)" == PRIVATE ]] || {
  echo "Build repository must be private." >&2; exit 1;
}
# Standalone snapshot history avoids sending unrelated branches or past credentials.
prev=$(git ls-remote "$remote" refs/heads/main | cut -f1)
tree=$(git rev-parse 'HEAD^{tree}')
parents=()
if [[ -n "$prev" ]]; then
  git fetch --no-tags "$remote" refs/heads/main
  parents=(-p "$prev")
fi
if [[ -n "$prev" && "$(git rev-parse "$prev^{tree}")" == "$tree" ]]; then
  rev="$prev"
else
  rev=$(git commit-tree "$tree" ${parents[@]+"${parents[@]}"} -m "Prayer Warrior test snapshot from $(git rev-parse --short HEAD)")
  git push "$remote" "$rev:refs/heads/main"
fi
echo "Private build source: https://github.com/$repo/commit/$rev"
if [[ "${1:-}" == "--sync-only" ]]; then exit 0; fi
# Only one dispatch, even when the API takes time to show the run.
last=$(gh run list --repo "$repo" --limit 1 --json databaseId --jq '.[0].databaseId // 0')
gh workflow run mobile-check.yml --repo "$repo" --ref main
for i in {1..30}; do
  id=$(gh run list --repo "$repo" --commit "$rev" --branch main --event workflow_dispatch --json databaseId,workflowName --jq '[.[]|select(.workflowName=="Prayer Warrior test builds")][0].databaseId // empty')
  if [[ -n "$id" && "$id" != "$last" ]]; then
    echo "https://github.com/$repo/actions/runs/$id"
    result=0
    gh run watch "$id" --repo "$repo" --exit-status --interval 20 || result=$?
    dest="mobile/artifacts/runs/$id"
    gh run download "$id" --repo "$repo" --dir "$dest" || result=1
    echo "Inspect available builds and screenshots in $dest"
    exit "$result"
  fi
  sleep 4
done
echo "Check https://github.com/$repo/actions before dispatching again." >&2
exit 1
