#!/usr/bin/env bash
# Fails unless every vendored Swiss Ephemeris file is byte-identical to tag v2.10.04.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git clone --quiet --depth 1 --branch v2.10.04 https://github.com/aloistr/swisseph.git "$work/swisseph"
test "$(git -C "$work/swisseph" rev-parse HEAD)" = "06678c788c5e944fae05c808113d55b88ece3733"
for file in "$here"/swisseph/*; do
  cmp "$file" "$work/swisseph/$(basename "$file")"
done
echo "vendored sources match v2.10.04"
