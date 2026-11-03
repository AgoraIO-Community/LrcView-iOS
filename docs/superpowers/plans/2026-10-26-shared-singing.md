# iOS Shared Singing Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development for bounded component work and independent reviews. Work in the user-selected iOS checkout, preserving existing changes. No unsolicited commits or dependency upgrades.

**Goal:** Align the iOS demo with the authorized Android shared singing design and retain iOS presentation.

**Architecture:** MainTestVC owns one MainView/KaraokeView and only one service manager at a time. Demo singing state stores service and song selection. Existing native MCC and TME managers expose accepted controls, session-safe events and model preparation. Public preparation supports opt-in lyrics-only fallback.

**Tech Stack:** Swift 5, UIKit/iOS 13, AgoraLyricsScore, local AgoraRtcKit, cached CocoaPods, Foundation host behavior tests, Xcode.

## Task 1: Resource preparation

- [x] Extend `scripts/tests/TMEScoringPreparationTests.swift` with missing/invalid pitch, failed pitch download and timeout preserving valid LRC, strict mode, cancellation and late completions. Run `bash scripts/tests/tme_public_component.sh` and observe new failing behavior before implementation.
- [x] Extend `AgoraLyricsScore/Class/TME/TMEScoringPreparation.swift`: `allowLyricsOnly = false`, optional `parseLyrics: ((String) -> Model?)`, `onLyricsOnly: ((Model, PreparationError) -> Void)?`, configurable bounded request/download waits. Preserve existing initializer trailing closure and strict `onCompletion` behavior. Demo explicitly supplies an LRC parser and enables fallback.
- [x] Run public component tests and independently review contract, cancellation, temporary-file lifecycle and callback ordering.

## Task 2: Session state and SDK controls

- [x] Add Foundation-only `DemoSingingState.swift` and host tests for default/invalid service preferences, selected row and circular next, pause/stop/restart, and rejected seek preserving state. Run the new host runner before implementation, then implement and re-run.
- [x] Update `TmeManager.swift`: retain current song/catalog, accepted `seek`, `pause`/resume and original mode; expose ready/playing/scored state; preserve gate ordering and attach models before play. Add generation/player identity and bounded pending operations. Use the Task 1 fallback API.
- [x] Update `MccManager.swift`: accepted SDK control results and playback/failed callbacks, request/player identity for late events, explicit teardown before service changes. Native three-song selection uses MCC/XML without plugin initialization.
- [x] Add optional `KaraokeDelegate` seek-acceptance method; preserve legacy didDragTo and protect scores on rejection. Add meaningful component regression coverage.

## Task 3: Shared navigation, controls and settings

- [x] Make `SceneDelegate.swift` install a navigation controller with `MainTestVC` as root. Retain legacy module source and compatibility routes without using them as the launch flow.
- [x] Update `MainView.swift` to expose shared play/stop, pause/resume, next, intro, original/accompaniment, lyric/scoring toggles, readable status/resources/progress, preserving `updateView(param:)` and old delegate actions used by compatibility code.
- [x] Add a reusable `SingingSongSheetVC.swift` with custom 80% presentation on iOS 13, service-specific title/list, TME retry and selection closures. Host owns playback; closing the sheet leaves the session intact.
- [x] Rework `MainTestVC.swift` to delegate SDK actions to the active manager, install models before first play, apply common preferences, handle lyrics-only playback, and update controls by session state. Selected song survives stop and restarts from zero; next wraps the current list.
- [x] Extend `ParamSetVC.swift` with the two-service selector and immediate save, including swipe/back dismissal. Keep current session for same-service settings; switch service by teardown then initialize. Hide/restrict service-irrelevant lyric type choices.

## Task 4: Verification and documentation

- [x] Update `scripts/tests/tme_sdk_flow.sh` for shared-page integration, without treating source-pattern checks as live service validation.
- [x] Run the public component, playback/state, SDK wiring and existing relevant token/config host suites; inspect `git diff --check` and `plutil -lint Demo/Demo.xcodeproj/project.pbxproj`.
- [x] Build `Demo/Demo.xcworkspace`, scheme Demo, Debug, generic iOS destination, `CODE_SIGNING_ALLOWED=NO`, dedicated derived data under `/tmp`.
- [x] Discover available simulators/devices and perform feasible UI verification; record SDK architecture/signing/device limits precisely.
- [x] Independently review spec compliance followed by code quality; resolve findings, re-run affected checks, and update README/TME integration documentation with delivered behavior and limitations.
