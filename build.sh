#!/usr/bin/env bash
# Builds out/: the latest Zigbee2MQTT windfront release + windfront-pending-state.patch, plus the files from dist-files/.
# Usage: ./build.sh [tag]   (default: newest release tag)
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
repo=https://github.com/Nerivec/zigbee2mqtt-windfront.git
tag="${1:-$(git ls-remote --tags --refs "$repo" 'v*' | awk -F/ '{print $3}' | grep -E '^v[0-9.]+$' | sort -V | tail -1)}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

echo "windfront $tag"
# blob:none keeps the clone small; git apply --3way fetches the blobs it needs
git clone -q --filter=blob:none --branch "$tag" "$repo" "$work/src"
cd "$work/src"

if ! git apply --3way "$here/windfront-pending-state.patch"; then
    echo "Patch does not apply to $tag: fix the conflicts and refresh windfront-pending-state.patch" >&2
    exit 1
fi

npm ci --no-audit --no-fund --loglevel=error
npx tsc --noEmit
npx vitest run --reporter=dot
npx vite build --logLevel warn

rm -rf "$here/out"
cp -r "$here/dist-files" "$here/out"
cp -r dist "$here/out/windfront-custom"
echo "windfront $tag + custom $(cat "$here/windfront-pending-state.patch" "$here"/dist-files/* | sha1sum | cut -c1-8)" > "$here/out/BUILD"
echo "Built $here/out: $(cat "$here/out/BUILD")"
