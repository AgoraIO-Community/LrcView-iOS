# Remove MCCEx from the iOS Demo

The user approved the removal scope on 2026-11-03 and requested reference to the Android implementation. Work in the user-selected dev/6.0 checkout.

Delete MccManagerEx.swift, MainTestVCEx.swift, MainTestVCEx+Debug.swift, SelectedLyricVC.swift and the plugin-only AccessProvider.swift. Remove their Xcode file/build/group references, the plugin song catalog and service case, Config's plugin-only accessUrl/pid/pKey/token/userId properties and corresponding configuration-template fields. Remove SVProgressHUD, whose only caller is a deleted page, and regenerate CocoaPods integration using installed dependency versions.

Like Android, retain native MCC/TME managers, the RTC SDK's original/accompaniment controls and the lyric component's internal scoring. Preserve the common singing UI, ScoreEffectUI, KRC support, ScoringMachineEx and generic lyric utilities. Stop reading obsolete plugin credentials; leave the user's ignored localConfig.swift untouched, as Android leaves local.properties untouched. Preserve historical documents and generated architecture-analysis records as history; scan current runtime sources and project/dependency configuration for residual plugin references.

Adjust existing configuration checks to the current credential contract. Verify the existing state, playback gate, MCC/TME manager, parser, response tracking and preparation suites; run SDK/config wiring checks, plutil and git diff --check. Build the Demo workspace for generic iOS without signing. Inspect resolved dependencies, generated linkage and app bundle contents for the removed packages. No live playback claim follows from host tests or build success. Do not commit or push unless requested.
