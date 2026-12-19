#!/bin/sh
# Installs or updates the custom Zigbee2MQTT frontend from the dist branch, then restart the Z2M add-on.
# Usage: sh update.sh [z2m data dir]   (default: /config/zigbee2mqtt)
# Works from HA's shell_command and from the Terminal & SSH add-on; needs no git.
set -eu
data="${1:-/config/zigbee2mqtt}"
url="https://github.com/${REPO:-stelsoft/z2m-custom-frontend}/archive/refs/heads/dist.tar.gz"
dir="$data/custom-frontend"

rm -rf "$dir.tmp"
mkdir -p "$dir.tmp" "$data/external_extensions"
{ curl -fsSL "$url" 2>/dev/null || wget -qO- "$url"; } | tar -xz -C "$dir.tmp" --strip-components=1
rm -rf "$dir"
mv "$dir.tmp" "$dir"
cp "$dir/custom-frontend.mjs" "$data/external_extensions/"
echo "Custom frontend: $(cat "$dir/BUILD")"

if command -v ha >/dev/null 2>&1; then
    # installed Z2M app (stable or edge), unless Z2M_SLUG is set
    slug="${Z2M_SLUG:-$(ha apps | grep -o 'slug: [^ ]*zigbee2mqtt[^ ]*' | head -1 | cut -d' ' -f2)}"
    echo "Restarting $slug"
    ha apps restart "$slug"
fi
