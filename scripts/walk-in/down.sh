#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./lib.sh
source "$SCRIPT_DIR/lib.sh"

e2e_require_command docker
docker compose version >/dev/null

# Stop and remove containers but keep the database volume. Without an argument
# every version's project is torn down.
walk_in_down() {
    walk_in_load_version "$1"
    e2e_compose down
    echo "Walk-in Clinic DHIS2 $E2E_VERSION_SLUG stopped. Database volume kept."
}

if (($# > 0)); then
    walk_in_down "$1"
else
    for version in 41 42 43; do
        ( walk_in_down "$version" )
    done
fi
