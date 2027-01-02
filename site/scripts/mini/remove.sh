#!/bin/bash
# Explicit uninstall only, after worker.mjs leave. Reuse the same ownership checks.
set -euo pipefail
exec /bin/bash "$(dirname "$0")/setup.sh" remove "${1:-${SUDO_USER:-}}"
