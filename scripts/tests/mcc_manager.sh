#!/usr/bin/env bash
set -euo pipefail

# Runs the production manager against a minimal Foundation-only SDK boundary.
# This checks callback/lifecycle behavior; the app build checks actual SDK APIs.
task_root="$(cd "$(dirname "$0")/../.." && pwd)"
task_stubs="$task_root/scripts/tests/mcc_manager_stubs"
task_output="$(mktemp -d "${TMPDIR:-/tmp}/mcc-manager.XXXXXX")"
trap 'rm -r "$task_output"' EXIT

for task_module in AgoraRtcKit RTMTokenBuilder; do
  xcrun swiftc -swift-version 5 -module-cache-path "$task_output/cache" \
    -emit-library -emit-module -module-name "$task_module" \
    "$task_stubs/$task_module.swift" \
    -o "$task_output/lib$task_module.dylib" \
    -emit-module-path "$task_output/$task_module.swiftmodule"
done

xcrun swiftc -swift-version 5 -module-cache-path "$task_output/cache" \
  -I "$task_output" -L "$task_output" -lAgoraRtcKit -lRTMTokenBuilder \
  -Xlinker -rpath -Xlinker "$task_output" \
  "$task_stubs/Support.swift" \
  "$task_root/Demo/Demo/Other/Utils/MccManager.swift" \
  "$task_root/scripts/tests/MccManagerTests.swift" \
  -o "$task_output/MccManagerTests"
"$task_output/MccManagerTests"
