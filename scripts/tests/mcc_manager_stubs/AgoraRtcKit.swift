import Foundation

public enum MockSDK {
    public static var events = [String]()
    public static var players = [MockMusicPlayer]()
}
public enum AgoraMediaPlayerState: Int {
    case idle, opening, openCompleted, playing, paused, playBackCompleted, playBackAllLoopsCompleted, stopped
    case failed = 100
}
public enum AgoraMediaPlayerReason: Int { case none = 0, invalidState = -9 }
public enum AgoraMusicContentCenterPreloadState: Int { case OK, error, preloading, removeCache }
public enum AgoraMusicContentCenterStateReason: Int { case OK, error, errorPermissionAndResource }
public enum AgoraErrorCode: Int { case failed = 1 }
public enum AgoraAudioScenario { case chorus }
public enum AgoraChannelProfile { case liveBroadcasting }
public enum AgoraClientRole { case broadcaster }
public enum AgoraMusicPlayMode { case original, accompany }
public protocol AgoraRtcEngineDelegate: AnyObject {}
public protocol AgoraMusicContentCenterEventDelegate: AnyObject {}
public protocol AgoraRtcMediaPlayerDelegate: AnyObject {}
public protocol AgoraRtcMediaPlayerProtocol: AnyObject {
    func play() -> Int32
    func pause() -> Int32
    func resume() -> Int32
    func stop() -> Int32
    func seek(toPosition: Int) -> Int32
    func getPosition() -> Int
    func selectAudioTrack(_ value: Int32) -> Int32
}
public protocol AgoraMusicPlayerProtocol: AgoraRtcMediaPlayerProtocol {
    func openMedia(songCode: Int, startPos: Int) -> Int
    func setPlayMode(mode: AgoraMusicPlayMode) -> Int
}
public final class MockMusicPlayer: NSObject, AgoraMusicPlayerProtocol {
    public var result: Int32 = 0
    public var position = 0
    public private(set) var playCalls = 0
    public private(set) var openCalls = 0
    public func play() -> Int32 { playCalls += 1; MockSDK.events.append("player.play"); return result }
    public func pause() -> Int32 { result }
    public func resume() -> Int32 { result }
    @discardableResult public func stop() -> Int32 { MockSDK.events.append("player.stop"); return result }
    public func seek(toPosition: Int) -> Int32 { if result == 0 { position = toPosition }; return result }
    public func getPosition() -> Int { position }
    public func selectAudioTrack(_ value: Int32) -> Int32 { result }
    public func openMedia(songCode: Int, startPos: Int) -> Int { openCalls += 1; return Int(result) }
    public func setPlayMode(mode: AgoraMusicPlayMode) -> Int { Int(result) }
}
public final class AgoraRtcEngineConfig {
    public init() {}
    public var appId = ""
    public var audioScenario = AgoraAudioScenario.chorus
    public var channelProfile = AgoraChannelProfile.liveBroadcasting
}
public final class AgoraRtcChannelMediaOptions {
    public init() {}
    public var clientRoleType = AgoraClientRole.broadcaster
}
public final class AgoraDataStreamConfig {
    public init() {}
    public var syncWithAudio = false
    public var ordered = false
}
public final class AgoraRtcAudioVolumeInfo {
    public var uid: UInt
    public var voicePitch: Double
    public init(uid: UInt, pitch: Double) { self.uid = uid; voicePitch = pitch }
}
public final class AgoraRtcEngineKit: NSObject {
    public static var current: AgoraRtcEngineKit?
    public static func sharedEngine(with config: AgoraRtcEngineConfig, delegate: AgoraRtcEngineDelegate?) -> AgoraRtcEngineKit {
        let engine = current ?? AgoraRtcEngineKit()
        current = engine
        return engine
    }
    public static func destroy() { MockSDK.events.append("rtc.destroy"); current = nil }
    @discardableResult public func setParameters(_ value: String) -> Int { 0 }
    @discardableResult public func enableAudioVolumeIndication(_ interval: Int, smooth: Int, reportVad: Bool) -> Int { 0 }
    @discardableResult public func enableAudio() -> Int { 0 }
    @discardableResult public func disableAudio() -> Int { MockSDK.events.append("rtc.disable"); return 0 }
    @discardableResult public func setClientRole(_ role: AgoraClientRole) -> Int { 0 }
    public func joinChannel(byToken token: String, channelId: String, uid: UInt, mediaOptions: AgoraRtcChannelMediaOptions) -> Int32 { 0 }
    @discardableResult public func leaveChannel() -> Int { MockSDK.events.append("rtc.leave"); return 0 }
    public func createDataStream(_ stream: inout Int, config: AgoraDataStreamConfig) -> Int32 { 0 }
    public func destroyMediaPlayer(_ player: AgoraRtcMediaPlayerProtocol) { MockSDK.events.append("rtc.destroyPlayer") }
}
public final class AgoraMusicContentCenterConfig {
    public init() {}
    public var rtcEngine: AgoraRtcEngineKit?
    public var mccUid: UInt = 0
    public var token = ""
    public var appId = ""
    public var mccDomain = ""
}
public final class AgoraMusicChartInfo {}
public final class AgoraMusicCollection {}
public final class AgoraMusicContentCenter: NSObject {
    public static var current: AgoraMusicContentCenter?
    public private(set) var preloadId = ""
    public private(set) var lyricId = ""
    public private(set) var lastExtRequestId = ""
    public private(set) var extRequests = [String: String]()
    public private(set) var internalSongCode = 700
    private var nextRequest = 0
    public static func sharedContentCenter(config: AgoraMusicContentCenterConfig) -> AgoraMusicContentCenter? {
        let center = current ?? AgoraMusicContentCenter()
        current = center
        return center
    }
    public static func destroy() { MockSDK.events.append("mcc.destroy"); current = nil }
    @discardableResult public func register(_ delegate: AgoraMusicContentCenterEventDelegate?) -> Int { MockSDK.events.append(delegate == nil ? "mcc.unregister" : "mcc.register"); return 0 }
    public func createMusicPlayer(delegate: AgoraRtcMediaPlayerDelegate?) -> AgoraMusicPlayerProtocol? {
        let player = MockMusicPlayer()
        MockSDK.players.append(player)
        return player
    }
    @discardableResult public func destroyMusicPlayer(_ player: AgoraMusicPlayerProtocol) -> Int { MockSDK.events.append("mcc.destroyPlayer"); return 0 }
    public func preload(songCode: Int) -> String { nextRequest += 1; preloadId = "preload-\(songCode)-\(nextRequest)"; return preloadId }
    public func getLyric(songCode: Int, lyricType: Int) -> String { nextRequest += 1; lyricId = "lyric-\(songCode)-\(nextRequest)"; return lyricId }
    public func sendExtRequest(jsonOption: String) -> String? {
        nextRequest += 1
        lastExtRequestId = "ext-\(nextRequest)"
        extRequests[lastExtRequestId] = jsonOption
        return lastExtRequestId
    }
    public func getInternalSongCode(songCode: Int, jsonOption: String) -> Int {
        internalSongCode += 1
        return internalSongCode
    }
}
