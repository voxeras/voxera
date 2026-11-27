#!/bin/sh
# Runs the Maestro flows with the test account from .maestro/test-account.local.env.
set -e
cd "$(dirname "$0")"
if [ ! -f test-account.local.env ]; then
  echo "Copy test-account.example.env to test-account.local.env and fill in a test account." >&2
  exit 1
fi
set -a
. ./test-account.local.env
set +a
exec maestro test -e VOXERA_EMAIL="$VOXERA_EMAIL" -e VOXERA_PASSWORD="$VOXERA_PASSWORD" "${@:-.}"
