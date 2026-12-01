#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./lib.sh
source "$SCRIPT_DIR/lib.sh"

walk_in_load_version "${1:-}"
e2e_require_command curl
e2e_require_command docker
e2e_require_command jq
docker compose version >/dev/null

# Only `dhis2` counts as "running": the database can outlive a stopped app.
if e2e_compose ps --status running --quiet dhis2 2>/dev/null | grep -q .; then
    echo "Walk-in Clinic DHIS2 is already running at $E2E_DHIS2_URL"
    exit 0
fi

e2e_assert_port_free "$DHIS2_HTTP_PORT"

echo "Starting Walk-in Clinic DHIS2 $E2E_VERSION_SLUG on $E2E_DHIS2_URL"
e2e_compose up --detach database dhis2
"$E2E_REPO_ROOT/scripts/e2e/wait-for-dhis2.sh" "$E2E_VERSION_SLUG"
