# Remove MCCEx Implementation Plan

Execute inline in the existing user-selected dev/6.0 workspace. The user has approved the scope and Android reference; no additional design or execution-choice approval is needed.

**Goal:** Remove plugin-specific code and dependencies while retaining native MCC/TME playback and internal scoring.

**Architecture:** Native MccManager and TmeManager continue owning RTC/MCC/player interaction. KaraokeView continues computing scores; ScoreEffectUI only presents them. The obsolete plugin branch and its authentication/UI adapters are deleted.

**Tech Stack:** Swift 5, UIKit, local AgoraRtcKit, CocoaPods 1.15.2, Foundation host tests and Xcode.

## Tasks

- [x] Inspect current references, Xcode compile membership and Android's approved removal design. Confirm five obsolete source files and SVProgressHUD are plugin-specific.
- [x] Delete the five plugin source files and their Xcode references, including the empty MainVCEx group and AccessProvider's build entry.
- [x] Remove useForMccEx and its catalog from SongSourceProvider; keep the existing native MCC call contract and three songs.
- [x] Remove plugin-only properties from Config.swift and localConfig.example.swift; remove obsolete assertions from scripts/tests/local_mcc_config.sh. Preserve ignored local credentials.
- [x] Remove SVProgressHUD from Demo/Podfile and run pod install --no-repo-update with cached dependencies. Inspect lockfile, generated linker flags and framework embedding lists.
- [x] Update current README and iOS integration guide to state the native integration and remaining credentials.
- [x] Run bash scripts/tests/shared_singing.sh, mcc_manager.sh, tme_manager.sh, tme_public_component.sh, tme_sdk_flow.sh, internal_scoring_rtc_token.sh and local_mcc_config.sh.
- [x] Run plutil -lint Demo/Demo.xcodeproj/project.pbxproj, git diff --check and a current-source/reference scan.
- [x] Build with xcodebuild -workspace Demo/Demo.xcworkspace -scheme Demo -configuration Debug -destination generic/platform=iOS -derivedDataPath /tmp/lrcview-ios-remove-mccex-20261103 CODE_SIGNING_ALLOWED=NO build. Inspect app framework names and imports.
- [x] Review the final diff and report verification evidence and device limits. Keep the result uncommitted for user review.

This change deletes unused runtime paths and updates dependency/configuration files; existing behavior regressions and build checks cover the retained functionality. No new implementation-mirroring tests are added.

## Verification results — 2026-11-03

All seven scripts exited successfully. Behavioral suites covered singing state, playback gates, MCC/TME managers, parsing, response tracking, scoring preparation and song catalogs; the other scripts checked SDK/config wiring. Xcode project lint and diff whitespace checks passed.

CocoaPods removed SVProgressHUD successfully. Current runtime sources, the Xcode project, resolved dependencies and generated linker/embed configuration have no MCCEx or SVProgressHUD references. The fresh unsigned iOS build succeeded; its embedded frameworks and executable imports contain neither package. Build log: /tmp/lrcview-ios-remove-mccex-20261103-build.log.

Independent review found no critical or important issues. Its minor finding about the README's obsolete MCCEx entry was fixed. Native managers, lyric/scoring code, ignored local credentials and historical documents remain preserved. No live device playback was tested, and no commit or push was performed.
