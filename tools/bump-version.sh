#!/bin/sh
# Bump the game version so every phone and TV loads fresh code after a deploy (see the check at the top of index.html).
# Usage: tools/bump-version.sh   (run from the repo root before committing a deploy)
set -e
V=$(date +%Y%m%d-%H%M%S)
sed -i '' -E "s/window\.PTD_V = '[^']*'/window.PTD_V = '$V'/; s/\?v=[0-9]{8}-[0-9]+\"/?v=$V\"/g" index.html
printf '%s\n' "$V" > version.txt
echo "version $V"
