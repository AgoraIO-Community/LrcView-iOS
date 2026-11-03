import Foundation
import AgoraRtcKit
import AgoraLyricsScore

private final class TmeResourceProtocol: URLProtocol {
    override class func canInit(with request: URLRequest) -> Bool {
        request.url?.host == "tme-manager.test"
    }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        guard let url = request.url else { return }
        let text: String
        switch url.path {
        case "/pitch": text = #"[{"st":"1000","d":"500","p":"54"}]"#
        case "/lyric": text = "[ti:Fixture]\n[ar:Artist]\n[00:01.00]Hello\n[00:02.00]World"
        default:
            client?.urlProtocol(self, didFailWithError: URLError(.fileDoesNotExist))
            return
        }
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: nil)!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(text.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}

private final class TmeRecorder: TmeManagerDelegate {
    var songs = [TmeSong]()
    var statuses = [String]()
    var failures = [String]()
    var playback = [Bool]()
    var models = [LyricModel?]()
    var preparationErrors = [TMEScoringPreparation<LyricModel>.PreparationError]()
    var pitches = [Double]()

    func tmeManager(_ manager: TmeManager, didLoad songs: [TmeSong]) {
        precondition(Thread.isMainThread)
        self.songs = songs
    }
    func tmeManager(_ manager: TmeManager, didUpdate status: String) {
        precondition(Thread.isMainThread)
        statuses.append(status)
    }
    func tmeManager(_ manager: TmeManager, didFail message: String) {
        precondition(Thread.isMainThread)
        failures.append(message)
    }
    func tmeManager(_ manager: TmeManager, didChangePlayback isPlaying: Bool) {
        precondition(Thread.isMainThread)
        playback.append(isPlaying)
    }
    func tmeManager(_ manager: TmeManager, didPrepare model: LyricModel?) {
        precondition(Thread.isMainThread)
        models.append(model)
        MockSDK.events.append(model?.hasPitch == true ? "delegate.prepare.scored" : "delegate.prepare.unscored")
    }
    func tmeManager(_ manager: TmeManager,
                    didFailPreparation error: TMEScoringPreparation<LyricModel>.PreparationError) {
        precondition(Thread.isMainThread)
        preparationErrors.append(error)
    }
    func tmeManager(_ manager: TmeManager, didReceivePitch pitch: Double) {
        precondition(Thread.isMainThread)
        pitches.append(pitch)
    }
}

@main
struct TmeManagerTests {
    static func main() {
        URLCache.shared = URLCache(memoryCapacity: 0, diskCapacity: 0, diskPath: nil)
        precondition(URLProtocol.registerClass(TmeResourceProtocol.self))
        defer { URLProtocol.unregisterClass(TmeResourceProtocol.self) }
        testPreparationBeforePlayInBothOrders()
        testLyricsOnlyPlaysWithoutScoring()
        testSeekPreservesPlayingAndPausedState()
        testStopInvalidatesOldRequestsAndPlayer()
        testDeferredStartRequiresManualPlayback()
        testStopAndRetiredDeinitPreserveReplacement()
        print("TmeManager behavioral tests passed")
    }

    private static func drain() { RunLoop.main.run(until: Date().addingTimeInterval(0.02)) }

    private static func waitUntil(_ done: () -> Bool) {
        let deadline = Date().addingTimeInterval(3)
        while !done() && Date() < deadline { drain() }
        precondition(done(), "TME manager test timed out")
    }

    private static func startedManager() -> (TmeManager, TmeRecorder) {
        let manager = TmeManager()
        let recorder = TmeRecorder()
        manager.delegate = recorder
        manager.start()
        let engine = AgoraRtcEngineKit.current!
        manager.rtcEngine(engine, didJoinChannel: Config.channelId, withUid: Config.hostUid, elapsed: 0)
        waitUntil { AgoraMusicContentCenter.current != nil }
        let center = AgoraMusicContentCenter.current!
        let requestId = center.lastExtRequestId
        let response = #"{"code":0,"data":{"songList":[{"songId":"song-a","songName":"Fixture","artistList":[{"artistName":"Artist"}]}]}}"#
        manager.onExtResponse(requestId, jsonOption: center.extRequests[requestId]!, httpCode: 200, response: response)
        waitUntil { recorder.songs.count == 1 }
        return (manager, recorder)
    }

    private static func select(_ manager: TmeManager, id: String = "song-a") -> MockMusicPlayer {
        manager.select(TmeSong(id: id, name: "Fixture", artist: "Artist"))
        return MockSDK.players.last!
    }

    private static func finishPreload(_ manager: TmeManager) -> (String, String) {
        let center = AgoraMusicContentCenter.current!
        let previous = center.lastExtRequestId
        manager.onPreLoadEvent(center.preloadId, songCode: center.internalSongCode,
                               percent: 100, lyricUrl: nil, state: .OK, reason: .OK)
        waitUntil { center.lastExtRequestId != previous }
        return (center.lastExtRequestId, center.extRequests[center.lastExtRequestId]!)
    }

    private static func respond(_ manager: TmeManager, context: (String, String),
                                songId: String = "song-a", hasPitch: Bool = true) {
        var detail: [String: Any] = ["songId": songId, "songName": "Fixture",
                                    "lrcList": [["type": "lrc", "url": "https://tme-manager.test/lyric?token=l"]]]
        if hasPitch { detail["pitchUrl"] = "https://tme-manager.test/pitch?token=p" }
        let body = try! JSONSerialization.data(withJSONObject: ["code": 0, "data": ["songList": [detail]]])
        manager.onExtResponse(context.0, jsonOption: context.1, httpCode: 200,
                              response: String(data: body, encoding: .utf8)!)
    }

    private static func opened(_ manager: TmeManager, player: MockMusicPlayer) {
        manager.AgoraRtcMediaPlayer(player, didChangedTo: .openCompleted, reason: .none)
        drain()
    }

    private static func ready(_ manager: TmeManager) -> MockMusicPlayer {
        let player = select(manager)
        let context = finishPreload(manager)
        opened(manager, player: player)
        respond(manager, context: context)
        waitUntil { manager.playing }
        return player
    }

    private static func testPreparationBeforePlayInBothOrders() {
        for resourcesFirst in [false, true] {
            let (manager, recorder) = startedManager()
            defer { manager.stop() }
            MockSDK.events = []
            let player = select(manager)
            let context = finishPreload(manager)
            if resourcesFirst {
                respond(manager, context: context)
                waitUntil { recorder.models.count == 1 }
                precondition(!manager.playing && player.playCalls == 0, "model readiness must wait for media open")
                opened(manager, player: player)
            } else {
                opened(manager, player: player)
                precondition(!manager.playing && player.playCalls == 0, "media open must wait for model readiness")
                respond(manager, context: context)
            }
            waitUntil { manager.playing }
            precondition(player.playCalls == 1 && recorder.models.count == 1)
            precondition(recorder.models[0]?.hasPitch == true && recorder.preparationErrors.isEmpty)
            let prepared = MockSDK.events.firstIndex(of: "delegate.prepare.scored")!
            let played = MockSDK.events.firstIndex(of: "player.play")!
            precondition(prepared < played, "install the scoring model before SDK playback starts")
            manager.rtcEngine(AgoraRtcEngineKit.current!,
                              reportAudioVolumeIndicationOfSpeakers: [.init(uid: 0, pitch: 54)], totalVolume: 10)
            waitUntil { recorder.pitches == [54] }
        }
    }

    private static func testLyricsOnlyPlaysWithoutScoring() {
        let (manager, recorder) = startedManager()
        defer { manager.stop() }
        MockSDK.events = []
        let player = select(manager)
        let context = finishPreload(manager)
        opened(manager, player: player)
        respond(manager, context: context, hasPitch: false)
        waitUntil { manager.playing }
        precondition(recorder.models.count == 1 && recorder.models[0]?.hasPitch == false)
        precondition(recorder.preparationErrors == [.invalidSongInfo])
        precondition(MockSDK.events.firstIndex(of: "delegate.prepare.unscored")! < MockSDK.events.firstIndex(of: "player.play")!)
        manager.rtcEngine(AgoraRtcEngineKit.current!,
                          reportAudioVolumeIndicationOfSpeakers: [.init(uid: 0, pitch: 54)], totalVolume: 10)
        drain()
        precondition(recorder.pitches.isEmpty, "lyrics-only playback must suppress scoring pitch")
    }

    private static func testSeekPreservesPlayingAndPausedState() {
        let (manager, recorder) = startedManager()
        defer { manager.stop() }
        let player = ready(manager)
        player.result = -1
        precondition(!manager.seek(to: 100) && manager.playing && player.position == 0)
        player.result = 0
        precondition(manager.seek(to: 100) && manager.playing && player.position == 100)
        manager.togglePlayback()
        precondition(!manager.playing)
        player.result = -1
        precondition(!manager.seek(to: 200) && !manager.playing && player.position == 100)
        player.result = 0
        precondition(manager.seek(to: 200) && !manager.playing && player.position == 200)
        manager.togglePlayback()
        precondition(manager.playing, "seek while paused must preserve the ability to resume")
        precondition(recorder.failures.count == 2)
    }

    private static func testStopInvalidatesOldRequestsAndPlayer() {
        let (manager, recorder) = startedManager()
        defer { manager.stop() }
        let oldPlayer = select(manager, id: "old")
        let center = AgoraMusicContentCenter.current!
        let oldRequest = center.preloadId
        let oldCode = center.internalSongCode
        let oldContext = finishPreload(manager)
        manager.stopSong()
        precondition(!manager.playing && !manager.canTogglePlayback && manager.currentTMESongId == nil)
        let newPlayer = select(manager, id: "new")
        precondition(newPlayer !== oldPlayer)
        manager.onPreLoadEvent(oldRequest, songCode: oldCode, percent: 100, lyricUrl: nil, state: .OK, reason: .OK)
        manager.AgoraRtcMediaPlayer(oldPlayer, didChangedTo: .openCompleted, reason: .none)
        manager.AgoraRtcMediaPlayer(oldPlayer, didChangedTo: .failed, reason: .invalidState)
        respond(manager, context: oldContext, songId: "old")
        drain()
        precondition(oldPlayer.playCalls == 0 && newPlayer.openCalls == 0)
        precondition(recorder.models.isEmpty && recorder.failures.isEmpty && manager.currentTMESongId == "new")
        let context = finishPreload(manager)
        opened(manager, player: newPlayer)
        respond(manager, context: context, songId: "new")
        waitUntil { manager.playing }
        precondition(newPlayer.playCalls == 1)
    }

    private static func testDeferredStartRequiresManualPlayback() {
        let (manager, recorder) = startedManager()
        defer { manager.stop() }
        let player = select(manager)
        manager.allowsAutomaticStart = false
        let context = finishPreload(manager)
        opened(manager, player: player)
        respond(manager, context: context)
        waitUntil { manager.canTogglePlayback && recorder.models.count == 1 }
        precondition(!manager.playing && player.playCalls == 0, "settings interruption must defer automatic startup")
        manager.togglePlayback()
        precondition(manager.playing && player.playCalls == 1)
        manager.rtcEngine(AgoraRtcEngineKit.current!,
                          reportAudioVolumeIndicationOfSpeakers: [.init(uid: 0, pitch: 54)], totalVolume: 10)
        waitUntil { recorder.pitches == [54] }
    }

    private static func testStopAndRetiredDeinitPreserveReplacement() {
        var manager: TmeManager?
        let recorder: TmeRecorder
        (manager, recorder) = startedManager()
        _ = ready(manager!)
        MockSDK.events = []
        manager!.stop()
        precondition(MockSDK.events == ["player.stop", "mcc.destroyPlayer", "mcc.unregister", "mcc.destroy", "rtc.leave", "rtc.disable", "rtc.destroy"])
        manager!.stop()
        precondition(MockSDK.events.filter { $0 == "mcc.destroy" }.count == 1)
        let (replacement, replacementRecorder) = startedManager()
        let before = MockSDK.events.count
        manager = nil
        precondition(MockSDK.events.count == before, "old deinit must not destroy the replacement singletons")
        precondition(!recorder.playback.isEmpty && replacementRecorder.songs.count == 1)
        replacement.stop()
    }
}
