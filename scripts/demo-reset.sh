#!/usr/bin/env bash
# Puts the demo back where a session starts: main at the tag demo-start, demo/blank at demo-blank-start,
# no test results, no environment, and demo/blank checked out (scene 1 starts there).
#   scripts/demo-reset.sh                ask first, end on demo/blank
#   scripts/demo-reset.sh --yes          no question (the recording skill)
#   scripts/demo-reset.sh --yes --main   end on main instead (to rehearse from scene 2)
# SonarQube (bfast-sonar-*) is left running on purpose: its first start takes about four minutes.
set -euo pipefail

REPO="$(git -C "$(dirname "$0")/.." rev-parse --show-toplevel)"
SLUG="$(basename "$REPO" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+|-+$//g')"
HOME_DIR="$(sed -nE 's/.*"worktreesFolder": *"([^"]+)".*/\1/p' "$REPO/.vscode/bfast.json" 2>/dev/null || true)"
HOME_DIR="${HOME_DIR:-~/bfast-worktrees}"
WORKTREES="${HOME_DIR/#\~/$HOME}/$SLUG"

YES=0 END=demo/blank
for arg in "$@"; do
  case "$arg" in
    --yes) YES=1 ;;
    --main) END=main ;;
    *) sed -n '2,6p' "$0"; exit 1 ;;
  esac
done

if (( ! YES )); then
  echo "This discards every change in $REPO (tickets, code, test results),"
  echo "deletes the environments under $WORKTREES with their data, and resets main to demo-start."
  read -rp "Continue? [y/N] " answer
  [[ "$answer" == [yY] ]] || exit 1
fi

cd "$REPO"
for tag in demo-start demo-blank-start; do
  git rev-parse -q --verify "refs/tags/$tag" >/dev/null || { echo "no tag $tag"; exit 1; }
done

echo "== Stacks"
docker compose ls --all --format json | python3 -c '
import json, sys
repo, worktrees = sys.argv[1], sys.argv[2]
for p in json.load(sys.stdin):
    files = p.get("ConfigFiles", "")
    if p["Name"].startswith("bfast-sonar-"):
        continue
    if any(f.startswith((repo + "/", worktrees + "/")) for f in files.split(",")):
        print(p["Name"])
' "$REPO" "$WORKTREES" | while read -r project; do
  echo "down $project"
  docker compose -p "$project" down --volumes --remove-orphans >/dev/null 2>&1 || true
done

echo "== Worktrees"
git worktree list --porcelain | sed -n 's/^worktree //p' | while read -r tree; do
  [[ "$tree" == "$WORKTREES"/* ]] || continue
  echo "remove $tree"
  git worktree remove --force "$tree" 2>/dev/null || rm -rf "$tree"
done
git worktree prune
rm -f "$WORKTREES/master.json"
for branch in $(git for-each-ref --format='%(refname:short)' refs/heads/story refs/heads/epic); do
  echo "branch -D $branch"
  git branch -D "$branch" >/dev/null
done

echo "== Repository"
git checkout -q -f main
git reset -q --hard demo-start
git checkout -q -f demo/blank
git reset -q --hard demo-blank-start
git checkout -q -f "$END"
# Untracked files only (.vscode/bfast.json, .bfast/, .tracker/ left by scene 1); node_modules stay.
git clean -q -fd
rm -rf .bfast/test-results e2e/evidence e2e/test-results

echo "Ready: on $END; main at demo-start, demo/blank at demo-blank-start; no environment; SonarQube untouched."
