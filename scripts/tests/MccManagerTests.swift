import Foundation
import AgoraRtcKit

final class Recorder: NSObject, MccManagerDelegate {
    var preloads = [Int]()
    var lyrics = [String]()
    var pitches = [Double]()
    var opens = 0
    var failures = [String]()
    var playback = [(Bool, Bool)]()
    func onJoinedChannel(_ manager: MccManager) { precondition(Thread.isMainThread) }
    func onPreloadMusic(_ manager: MccManager, songId: Int, errorMsg: String?) {
        precondition(Thread.isMainThread)
        preloads.append(songId)
    }
    func onOpenMusic(_ manager: MccManager) { precondition(Thread.isMainThread); opens += 1 }
    func onPitch(_ manager: MccManager, pitch: Double) { precondition(Thread.isMainThread); pitches.append(pitch) }
    func onLyricResult(url: String) { precondition(Thread.isMainThread); lyrics.append(url) }
    func onPlaybackChanged(_ manager: MccManager, playing: Bool, completed: Bool) {
        precondition(Thread.isMainThread)
        playback.append((playing, completed))
    }
    func onFailure(_ manager: MccManager, message: String) { precondition(Thread.isMainThread); failures.append(message) }
}

@main struct Tests {
    static func drain() { RunLoop.main.run(until: Date().addingTimeInterval(0.02)) }
    static func manager() -> (MccManager, Recorder) {
        let manager = MccManager()
        let recorder = Recorder()
        manager.delegate = recorder
        manager.initEngine()
        precondition(manager.initMCC())
        return (manager, recorder)
    }
    static func main() {
        stalePreload()
        stopCancelsPreload()
        controlsAndPitch()
        lyricsAndTimeouts()
        stalePlayerAndShutdown()
        backgroundCallbacksAndQueuedShutdown()
        print("MccManager behavioral tests passed")
    }
    static func stalePreload() {
        let (manager, recorder) = manager()
        defer { manager.shutdown() }
        manager.preload(songCode: 1)
        let oldId = manager.mcc.preloadId
        manager.preload(songCode: 2)
        manager.onPreLoadEvent(oldId, songCode: 1, percent: 100, lyricUrl: nil, state: .OK, reason: .OK)
        drain()
        precondition(recorder.preloads.isEmpty, "old preload must not open the current selection")
    }
    static func stopCancelsPreload() {
        let (manager, recorder) = manager()
        defer { manager.shutdown() }
        precondition(manager.preload(songCode: 1))
        let requestId = manager.mcc.preloadId
        let oldPlayer = MockSDK.players.last!
        let destroyedBefore = MockSDK.events.filter { $0 == "mcc.destroyPlayer" }.count
        manager.stopMusic()
        precondition(MockSDK.events.filter { $0 == "mcc.destroyPlayer" }.count == destroyedBefore + 1,
                     "stop must destroy the player even if a later preload never occurs")
        manager.onPreLoadEvent(requestId, songCode: 1, percent: 100, lyricUrl: nil, state: .OK, reason: .OK)
        drain()
        precondition(recorder.preloads.isEmpty, "stop must cancel pending preparation callbacks")
        precondition(manager.preload(songCode: 2))
        precondition(MockSDK.players.last! !== oldPlayer, "the next selection must create a fresh player")
    }
    static func ready(_ manager: MccManager, song: Int = 1) -> MockMusicPlayer {
        precondition(manager.preload(songCode: song))
        manager.onPreLoadEvent(manager.mcc.preloadId, songCode: song, percent: 100, lyricUrl: nil, state: .OK, reason: .OK)
        drain()
        precondition(manager.openMusic())
        let player = MockSDK.players.last!
        manager.AgoraRtcMediaPlayer(player, didChangedTo: .openCompleted, reason: .none)
        drain()
        precondition(manager.canTogglePlayback && !manager.playing)
        return player
    }
    static func controlsAndPitch() {
        let (manager, recorder) = manager()
        defer { manager.shutdown() }
        precondition(!manager.playMusic() && !manager.pauseMusic() && !manager.resumeMusic())
        let player = ready(manager)
        precondition(manager.isOriginal)
        precondition(manager.playMusic() && manager.playing)
        let engine = AgoraRtcEngineKit.current!
        manager.rtcEngine(engine, reportAudioVolumeIndicationOfSpeakers: [.init(uid: 9, pitch: 99)], totalVolume: 10)
        manager.rtcEngine(engine, reportAudioVolumeIndicationOfSpeakers: [.init(uid: 0, pitch: 54), .init(uid: 9, pitch: 99)], totalVolume: 10)
        drain()
        precondition(recorder.pitches == [54], "only the local microphone contributes pitch")
        player.result = -1
        precondition(!manager.pauseMusic() && manager.playing)
        precondition(!manager.resversePlayMode() && manager.isOriginal)
        precondition(!manager.seek(position: 100) && player.position == 0)
        player.result = 0
        precondition(manager.pauseMusic() && !manager.playing)
        manager.rtcEngine(engine, reportAudioVolumeIndicationOfSpeakers: [.init(uid: 0, pitch: 55)], totalVolume: 10)
        drain()
        precondition(recorder.pitches == [54], "paused playback must suppress pitch")
        player.result = -1
        precondition(!manager.resumeMusic() && !manager.playing)
        player.result = 0
        precondition(manager.resumeMusic() && manager.playing)
        precondition(manager.resversePlayMode() && !manager.isOriginal)
        precondition(manager.seek(position: 100) && manager.getMPKCurrentPosition() == 100)
        manager.AgoraRtcMediaPlayer(player, didChangedTo: .playBackCompleted, reason: .none)
        drain()
        precondition(!manager.playing && !manager.canTogglePlayback)
        precondition(recorder.playback.last?.1 == true)
        precondition(recorder.failures.count == 4)
    }
    static func lyricsAndTimeouts() {
        let (manager, recorder) = manager()
        defer { manager.shutdown() }
        precondition(manager.preload(songCode: 3))
        precondition(manager.getLrc(songCode: 3, lyricType: .lrc))
        let oldRequest = manager.mcc.lyricId
        precondition(manager.getLrc(songCode: 3, lyricType: .lrc))
        let currentRequest = manager.mcc.lyricId
        manager.onLyricResult(oldRequest, songCode: 3, lyricUrl: "stale", reason: .OK)
        manager.onLyricResult(currentRequest, songCode: 3, lyricUrl: nil, reason: .error)
        drain()
        precondition(recorder.lyrics == [""])
        manager.lyricTimeout = 0.01
        precondition(manager.getLrc(songCode: 3, lyricType: .lrc))
        let timeoutRequest = manager.mcc.lyricId
        drain()
        manager.onLyricResult(timeoutRequest, songCode: 3, lyricUrl: "late", reason: .OK)
        drain()
        precondition(recorder.lyrics == ["", ""], "lyric failure and timeout each report one audio-only result")
        manager.preloadTimeout = 0.01
        precondition(manager.preload(songCode: 4))
        drain()
        precondition(recorder.preloads == [4])
        precondition(!manager.canTogglePlayback && !manager.playing)
    }
    static func stalePlayerAndShutdown() {
        var manager: MccManager? = MccManager()
        let recorder = Recorder()
        manager!.delegate = recorder
        manager!.initEngine()
        precondition(manager!.initMCC())
        let oldPlayer = ready(manager!)
        precondition(manager!.preload(songCode: 2))
        manager!.AgoraRtcMediaPlayer(oldPlayer, didChangedTo: .openCompleted, reason: .none)
        manager!.AgoraRtcMediaPlayer(oldPlayer, didChangedTo: .failed, reason: .invalidState)
        drain()
        precondition(recorder.opens == 1 && recorder.failures.isEmpty)
        MockSDK.events = []
        manager!.shutdown()
        let expected = ["player.stop", "mcc.destroyPlayer", "mcc.unregister", "mcc.destroy", "rtc.disable", "rtc.leave", "rtc.destroy"]
        precondition(MockSDK.events == expected, "destroy the MCC player and center before RTC")
        manager!.shutdown()
        precondition(MockSDK.events == expected, "shutdown must be idempotent")
        let (replacement, _) = self.manager()
        let count = MockSDK.events.count
        manager = nil
        precondition(MockSDK.events.count == count, "retired deinit must not destroy replacement singletons")
        replacement.shutdown()
    }
    static func backgroundCallbacksAndQueuedShutdown() {
        let (manager, recorder) = manager()
        precondition(manager.preload(songCode: 6))
        precondition(manager.getLrc(songCode: 6, lyricType: .lrc))
        let request = manager.mcc.lyricId
        DispatchQueue.global().async {
            manager.onLyricResult(request, songCode: 6, lyricUrl: "https://example.test/lyric", reason: .OK)
        }
        let deadline = Date().addingTimeInterval(2)
        while recorder.lyrics.isEmpty && Date() < deadline { drain() }
        precondition(recorder.lyrics == ["https://example.test/lyric"])
        manager.onPreLoadEvent(manager.mcc.preloadId, songCode: 6, percent: 100, lyricUrl: nil, state: .OK, reason: .OK)
        manager.shutdown()
        drain()
        precondition(recorder.preloads.isEmpty, "already queued callbacks must be discarded after shutdown")
    }
}
