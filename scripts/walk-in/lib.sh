#!/usr/bin/env bash

# Shared setup for the Walk-in Clinic demo DHIS2 stack: an empty DHIS2 (no Sierra
# Leone dump) in its own Compose project and port, filled by packages/walk-in.

WALK_IN_REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
readonly WALK_IN_REPO_ROOT

# shellcheck source=../e2e/lib.sh
source "$WALK_IN_REPO_ROOT/scripts/e2e/lib.sh"

walk_in_load_version() {
    local requested_version="${1:-42}"

    # Export before loading so versions.sh keeps them (it only fills unset values).
    export E2E_COMPOSE_PROJECT="dhis2-blocks-walk-in-${requested_version}"
    export DHIS2_HTTP_PORT="58095"

    e2e_load_version "$requested_version"
}

e2e_compose() {
    docker compose \
        --project-name "$E2E_COMPOSE_PROJECT" \
        --file "$WALK_IN_REPO_ROOT/docker/walk-in/compose.yml" \
        "$@"
}
