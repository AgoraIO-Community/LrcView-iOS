#!/usr/bin/env bash
set -euo pipefail
task_root="$(cd "$(dirname "$0")/../.." && pwd)"
task_output="$(mktemp -d "${TMPDIR:-/tmp}/ios-shared-singing.XXXXXX")"
trap 'rm -r "$task_output"' EXIT
xcrun swiftc -swift-version 5 -module-cache-path "$task_output/cache" -parse-as-library \
  "$task_root/Demo/Demo/Other/Utils/DemoSingingState.swift" \
  "$task_root/scripts/tests/DemoSingingStateTests.swift" -o "$task_output/state-tests"
"$task_output/state-tests"
xcrun swiftc -swift-version 5 -module-cache-path "$task_output/cache" -parse-as-library \
  "$task_root/Demo/Demo/Other/Utils/TMEPlaybackGate.swift" \
  "$task_root/scripts/tests/TMEPlaybackGateTests.swift" -o "$task_output/gate-tests"
"$task_output/gate-tests"
