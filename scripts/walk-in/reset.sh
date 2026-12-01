#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./lib.sh
source "$SCRIPT_DIR/lib.sh"

walk_in_load_version "${1:-}"
e2e_require_command docker
docker compose version >/dev/null

# Destroy the volumes, then rebuild: empty DHIS2, metadata, seed data.
e2e_compose down --volumes --remove-orphans

"$SCRIPT_DIR/up.sh" "${1:-42}"
cd "$WALK_IN_REPO_ROOT"
pnpm --filter @dhis2-blocks/walk-in metadata
pnpm --filter @dhis2-blocks/walk-in seed
