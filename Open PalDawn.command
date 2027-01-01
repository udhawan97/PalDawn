#!/bin/sh
cd "$(dirname "$0")/app" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v npm >/dev/null; then
  echo 'PalDawn needs Node.js 22.12+ and npm. Install Node.js from https://nodejs.org/ and try again.' >&2
  exit 1
fi
exec npm run lab
