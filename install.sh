#!/bin/sh
# Builds the extension and sets it up for Chrome and/or Firefox.
# Usage: ./install.sh [chrome|firefox|all]
set -eu
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js 20 or later is required: https://nodejs.org" >&2; exit 1; }
exec node scripts/install.mjs "$@"
