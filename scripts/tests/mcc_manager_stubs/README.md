# Native manager regression tests

Run from the repository root on macOS with Xcode command-line tools:

```sh
bash scripts/tests/mcc_manager.sh
bash scripts/tests/tme_manager.sh
```

The runner compiles the actual `MccManager.swift` against small SDK boundary
stubs. Tests call its real delegate methods and inspect its public state and
delegate results. They cover stale requests and players, command failures,
local microphone pitch, completion, bounded waits, and singleton teardown.

These stubs contain no manager state machine. They supply SDK return values and
record resource lifecycle calls. All generated modules and executables live in
a unique temporary directory removed by the runner. App compilation with the
vendored Agora SDK remains necessary to verify SDK compatibility; live playback
and licensing behavior require configured credentials and a device session.

The TME runner additionally compiles the actual preparation, response parser,
response tracker, models, tone/LRC parsers, permission gate, playback gate, and
song catalog. `LyricsHostBridge.swift` supplies the UIKit view's parser entry
points and small Foundation extension dependencies. Resource downloads use a
registered URL protocol with fixed local fixture bodies. The AVAudioSession
boundary grants microphone permission without requesting host audio access.
