#!/usr/bin/env bash
# Builds out/: the windfront release that the latest stable Zigbee2MQTT ships, + windfront-pending-state.patch, plus dist-files/.
# Usage: ./build.sh [tag]   (default: the windfront version pinned by Zigbee2MQTT's master branch, i.e. the latest stable release)
# With CURRENT_BUILD set to the BUILD line of the published dist, nothing is built when it would be the same.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
repo=https://github.com/Nerivec/zigbee2mqtt-windfront.git
tag="${1:-v$(curl -fsSL https://raw.githubusercontent.com/Koenkk/zigbee2mqtt/master/package.json | grep '"zigbee2mqtt-windfront"' | grep -oE '[0-9]+\.[0-9]+\.[0-9]+')}"
build="windfront $tag + custom $(cat "$here/windfront-pending-state.patch" "$here"/dist-files/* | sha1sum | cut -c1-8)"
rm -rf "$here/out"

if [ "${CURRENT_BUILD:-}" = "$build" ]; then
    echo "Up to date: $build"
    exit 0
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

echo "Building $build"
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

cp -r "$here/dist-files" "$here/out"
cp -r dist "$here/out/windfront-custom"
echo "$build" > "$here/out/BUILD"
echo "Built $here/out: $build"
