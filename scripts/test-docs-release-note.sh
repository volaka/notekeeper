#!/usr/bin/env bash
# Tests docs-release-note.sh in a throwaway git repository.
set -euo pipefail
script="$(cd "$(dirname "$0")" && pwd)/docs-release-note.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work"
git init -q
commit() { git -c user.name=t -c user.email=t@example.com -c commit.gpgsign=false commit -q --allow-empty -m "$1"; }
note() { bash "$script" Notekeeper volaka/notekeeper 1.2.3; }
expect() { case "$1" in *"$2"*) ;; *) echo "FAIL: expected '$2' in: $1" >&2; exit 1 ;; esac; }

commit one
out="$(note)"; expect "$out" "Published between releases"; expect "$out" "after Notekeeper 1.2.3"
git -c tag.gpgsign=false tag v1.2.3
out="$(note)"; expect "$out" "These pages describe"; expect "$out" "releases/tag/v1.2.3"
commit two
expect "$(note)" "Published between releases"
echo "docs-release-note: ok"
