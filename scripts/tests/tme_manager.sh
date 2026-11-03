#!/usr/bin/env bash
set -euo pipefail

task_root="$(cd "$(dirname "$0")/../.." && pwd)"
task_stubs="$task_root/scripts/tests/mcc_manager_stubs"
task_output="$(mktemp -d "${TMPDIR:-/tmp}/tme-manager.XXXXXX")"
task_sources="$task_root/AgoraLyricsScore/Class"
trap 'rm -r "$task_output"' EXIT

for task_module in AgoraRtcKit RTMTokenBuilder AVFoundation; do
  xcrun swiftc -swift-version 5 -module-cache-path "$task_output/cache" \
    -emit-library -emit-module -module-name "$task_module" \
    "$task_stubs/$task_module.swift" \
    -o "$task_output/lib$task_module.dylib" \
    -emit-module-path "$task_output/$task_module.swiftmodule"
done

xcrun swiftc -swift-version 5 -module-cache-path "$task_output/cache" \
  -emit-library -emit-module -module-name AgoraLyricsScore \
  "$task_sources/Model.swift" \
  "$task_sources/Other/TMEToneParser.swift" "$task_sources/Other/LrcParser.swift" \
  "$task_stubs/LyricsHostBridge.swift" \
  "$task_sources/TME/TMEParserModels.swift" "$task_sources/TME/TMEParser.swift" \
  "$task_sources/TME/TMEResponseTracker.swift" "$task_sources/TME/TMEScoringPreparation.swift" \
  -o "$task_output/libAgoraLyricsScore.dylib" \
  -emit-module-path "$task_output/AgoraLyricsScore.swiftmodule"

xcrun swiftc -swift-version 5 -module-cache-path "$task_output/cache" \
  -I "$task_output" -L "$task_output" \
  -lAgoraRtcKit -lRTMTokenBuilder -lAVFoundation -lAgoraLyricsScore \
  -Xlinker -rpath -Xlinker "$task_output" \
  "$task_stubs/Support.swift" \
  "$task_root/Demo/Demo/Other/Utils/TMEMicrophonePermissionGate.swift" \
  "$task_root/Demo/Demo/Other/Utils/TMEPlaybackGate.swift" \
  "$task_root/Demo/Demo/Other/Utils/TmeSongCatalog.swift" \
  "$task_root/Demo/Demo/Other/Utils/TmeManager.swift" \
  "$task_root/scripts/tests/TmeManagerTests.swift" \
  -o "$task_output/TmeManagerTests"
"$task_output/TmeManagerTests"
