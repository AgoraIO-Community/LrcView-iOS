//
//  MccManager.swift
//  Demo
//
//  Created by ZYP on 2024/6/5.
//

import Foundation
import AgoraRtcKit
import RTMTokenBuilder

protocol MccManagerDelegate: NSObjectProtocol {
    func onJoinedChannel(_ manager: MccManager)
    func onPreloadMusic(_ manager: MccManager, songId: Int, errorMsg: String?)
    func onOpenMusic(_ manager: MccManager)
    func onPitch(_ manager: MccManager, pitch: Double)
    func onLyricResult(url: String)
    func onPlaybackChanged(_ manager: MccManager, playing: Bool, completed: Bool)
    func onFailure(_ manager: MccManager, message: String)
}

extension MccManagerDelegate {
    func onPlaybackChanged(_ manager: MccManager, playing: Bool, completed: Bool) {}
    func onFailure(_ manager: MccManager, message: String) {}
}

class MccManager: NSObject {
    fileprivate let logTag = "MccManager"
    private var agoraKit: AgoraRtcEngineKit?
    private var mpk: AgoraMusicPlayerProtocol?
    weak var delegate: MccManagerDelegate?
    private(set) var mcc: AgoraMusicContentCenter!
    fileprivate var songId = 0
    fileprivate var isPause = false
    /// 1 is original vocals; 0 is accompaniment.
    fileprivate var audioTrackIndex: Int32 = 1
    private(set) var playing = false
    private(set) var canTogglePlayback = false
    var isOriginal: Bool { audioTrackIndex == 1 }

    var preloadTimeout: TimeInterval = 30
    var lyricTimeout: TimeInterval = 15
    var openTimeout: TimeInterval = 30
    private var active = true
    private var generation = 0
    private var preloaded = false
    private var opening = false
    private var completed = false
    private var preloadRequestId: String?
    private var lyricRequestId: String?
    private var lyricSongCode: Int?
    private var preloadTimer: DispatchWorkItem?
    private var lyricTimer: DispatchWorkItem?
    private var openTimer: DispatchWorkItem?
    private var lastPitchTime: CFAbsoluteTime = 0
    private var enableLogPitchTime = false
    private var enableAudioDump = false
    var streamId = 0

    deinit { shutdown() }

    /// Call before constructing the next manager: both SDK services are singletons.
    /// Clearing active first makes delayed callbacks and a later deinit harmless.
    func shutdown() {
        guard active else { return }
        active = false
        generation += 1
        cancelRequests()
        opening = false
        preloaded = false
        canTogglePlayback = false
        playing = false
        isPause = false
        delegate = nil
        destroyPlayer()
        if let center = mcc {
            _ = center.register(nil)
            mcc = nil
            AgoraMusicContentCenter.destroy()
        }
        if let engine = agoraKit {
            _ = engine.disableAudio()
            _ = engine.leaveChannel()
            agoraKit = nil
            AgoraRtcEngineKit.destroy()
        }
    }

    func initEngine() {
        guard active, agoraKit == nil else { return }
        let config = AgoraRtcEngineConfig()
        config.appId = Config.rtcAppId
        config.audioScenario = .chorus
        config.channelProfile = .liveBroadcasting
        let engine = AgoraRtcEngineKit.sharedEngine(with: config, delegate: self)
        agoraKit = engine
        if enableAudioDump {
            _ = engine.setParameters("{\"rtc.debug.enable\": true}")
            _ = engine.setParameters("{\"che.audio.apm_dump\": true}")
        }
    }

    func joinChannel() -> Bool {
        guard active, let engine = agoraKit,
              !Config.rtcAppId.isEmpty, !Config.rtcCertificate.isEmpty else { return false }
        let token = TokenBuilder.rtcToken2(Config.rtcAppId,
                                          appCertificate: Config.rtcCertificate,
                                          uid: Int32(Config.hostUid),
                                          channelName: Config.channelId)
        guard !token.isEmpty else { return false }
        _ = engine.enableAudioVolumeIndication(50, smooth: 3, reportVad: true)
        let option = AgoraRtcChannelMediaOptions()
        option.clientRoleType = .broadcaster
        _ = engine.enableAudio()
        _ = engine.setClientRole(.broadcaster)
        return engine.joinChannel(byToken: token, channelId: Config.channelId,
                                  uid: Config.hostUid, mediaOptions: option) == 0
    }

    func leaveChannel() {
        guard active else { return }
        _ = agoraKit?.leaveChannel()
    }

    func createDataStream() {
        guard active, let engine = agoraKit else { return }
        let config = AgoraDataStreamConfig()
        config.syncWithAudio = false
        config.ordered = false
        _ = engine.createDataStream(&streamId, config: config)
    }

    func initMCC() -> Bool {
        guard active, let engine = agoraKit else { return false }
        if mcc != nil { return true }
        guard !Config.mccAppId.isEmpty, !Config.mccCertificate.isEmpty else { return false }
        let token = TokenBuilder.buildRtmToken2(Config.mccAppId,
                                               appCertificate: Config.mccCertificate,
                                               userUuid: "\(Config.mccUid)")
        guard !token.isEmpty else { return false }
        let config = AgoraMusicContentCenterConfig()
        config.rtcEngine = engine
        config.mccUid = Config.mccUid
        config.token = token
        config.appId = Config.mccAppId
        if let domain = Config.mccDomain { config.mccDomain = domain }
        guard let center = AgoraMusicContentCenter.sharedContentCenter(config: config) else { return false }
        mcc = center
        _ = center.register(self)
        return true
    }

    @discardableResult
    func preload(songCode: Int) -> Bool {
        guard active, let center = mcc, songCode > 0 else { return false }
        generation += 1
        let current = generation
        cancelRequests()
        preloaded = false
        opening = false
        canTogglePlayback = false
        updatePlayback(playing: false)
        guard active, generation == current else { return false }
        isPause = false
        completed = false
        audioTrackIndex = 1
        songId = songCode
        destroyPlayer()
        guard let player = center.createMusicPlayer(delegate: self) else {
            fail("播放器创建失败，请重试")
            return false
        }
        mpk = player
        let requestId = center.preload(songCode: songCode)
        guard !requestId.isEmpty else {
            fail("歌曲预加载请求失败，请重试")
            return false
        }
        preloadRequestId = requestId
        let timer = DispatchWorkItem { [weak self] in
            guard let self = self, self.active, self.generation == current,
                  self.preloadRequestId == requestId else { return }
            self.preloadRequestId = nil
            self.preloadTimer = nil
            self.delegate?.onPreloadMusic(self, songId: songCode, errorMsg: "歌曲预加载超时，请重试")
        }
        preloadTimer = timer
        DispatchQueue.main.asyncAfter(deadline: .now() + max(0, preloadTimeout), execute: timer)
        return true
    }

    @discardableResult
    func getLrc(songCode: Int, lyricType: AgoraMusicContentCenter.LyricFileType) -> Bool {
        guard active, let center = mcc, songCode == songId else { return false }
        lyricTimer?.cancel()
        lyricRequestId = nil
        lyricSongCode = songCode
        let requestId = center.getLyric(songCode: songCode, lyricType: lyricType.rawValue)
        guard !requestId.isEmpty else {
            lyricSongCode = nil
            delegate?.onLyricResult(url: "")
            return false
        }
        lyricRequestId = requestId
        let current = generation
        let timer = DispatchWorkItem { [weak self] in
            guard let self = self, self.active, self.generation == current,
                  self.lyricRequestId == requestId, self.lyricSongCode == songCode else { return }
            self.lyricRequestId = nil
            self.lyricSongCode = nil
            self.lyricTimer = nil
            self.delegate?.onLyricResult(url: "")
        }
        lyricTimer = timer
        DispatchQueue.main.asyncAfter(deadline: .now() + max(0, lyricTimeout), execute: timer)
        return true
    }

    @discardableResult
    func openMusic() -> Bool {
        guard active, preloaded, !opening, !canTogglePlayback, let player = mpk else { return false }
        opening = true
        let result = player.openMedia(songCode: songId, startPos: 0)
        guard result == 0 else {
            opening = false
            fail("歌曲打开失败（\(result)），请重试")
            return false
        }
        let current = generation
        let timer = DispatchWorkItem { [weak self] in
            guard let self = self, self.active, self.generation == current,
                  self.opening, let currentPlayer = self.mpk, currentPlayer === player else { return }
            self.opening = false
            self.openTimer = nil
            self.preloaded = false
            _ = player.stop()
            self.fail("歌曲打开超时，请重试")
        }
        openTimer = timer
        DispatchQueue.main.asyncAfter(deadline: .now() + max(0, openTimeout), execute: timer)
        return true
    }

    @discardableResult
    func playMusic() -> Bool {
        guard active, canTogglePlayback, !playing, !isPause, let player = mpk else { return false }
        let result = player.play()
        guard result == 0 else { fail("播放失败（\(result)）"); return false }
        updatePlayback(playing: true)
        return true
    }

    @discardableResult
    func pauseMusic() -> Bool {
        guard active, canTogglePlayback, playing, let player = mpk else { return false }
        let result = player.pause()
        guard result == 0 else { fail("暂停失败（\(result)）"); return false }
        isPause = true
        updatePlayback(playing: false)
        return true
    }

    @discardableResult
    func resumeMusic() -> Bool {
        guard active, canTogglePlayback, isPause, let player = mpk else { return false }
        let result = player.resume()
        guard result == 0 else { fail("继续播放失败（\(result)）"); return false }
        isPause = false
        updatePlayback(playing: true)
        return true
    }

    func stopMusic() {
        guard active else { return }
        generation += 1
        cancelRequests()
        opening = false
        preloaded = false
        canTogglePlayback = false
        isPause = false
        destroyPlayer()
        updatePlayback(playing: false)
    }

    @discardableResult
    func seek(position: UInt) -> Bool {
        guard active, canTogglePlayback, position <= UInt(Int.max), let player = mpk else { return false }
        let result = player.seek(toPosition: Int(position))
        guard result == 0 else { fail("定位播放进度失败（\(result)）"); return false }
        return true
    }

    func getMPKCurrentPosition() -> Int {
        guard active, canTogglePlayback, let player = mpk else { return -1 }
        return player.getPosition()
    }

    @discardableResult
    func resversePlayMode() -> Bool {
        guard active, canTogglePlayback, let player = mpk else { return false }
        let original = !isOriginal
        let result = player.setPlayMode(mode: original ? .original : .accompany)
        guard result == 0 else { fail("原唱伴奏切换失败（\(result)）"); return false }
        audioTrackIndex = original ? 1 : 0
        return true
    }

    private func cancelRequests() {
        preloadTimer?.cancel()
        lyricTimer?.cancel()
        openTimer?.cancel()
        preloadTimer = nil
        lyricTimer = nil
        openTimer = nil
        preloadRequestId = nil
        lyricRequestId = nil
        lyricSongCode = nil
    }

    private func destroyPlayer() {
        let player = mpk
        mpk = nil
        if let player = player {
            _ = player.stop()
            _ = mcc?.destroyMusicPlayer(player)
        }
    }

    private func updatePlayback(playing: Bool, completed: Bool = false) {
        let changed = self.playing != playing || self.completed != completed
        self.playing = playing
        self.completed = completed
        if changed { delegate?.onPlaybackChanged(self, playing: playing, completed: completed) }
    }

    private func fail(_ message: String) {
        Log.errorText(text: message, tag: logTag)
        delegate?.onFailure(self, message: message)
    }

    private func enqueue(_ callback: @escaping (MccManager) -> Void) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.active else { return }
            callback(self)
        }
    }

    private func logPitchTime(pitch: CFAbsoluteTime) {
        let currentTime = CFAbsoluteTimeGetCurrent()
        let gap = currentTime - lastPitchTime
        lastPitchTime = currentTime
        if gap > 50 { Log.errorText(text: "gap:[\(gap.keep3)] \(pitch)") }
    }
}

extension MccManager: AgoraRtcEngineDelegate {
    func rtcEngine(_ engine: AgoraRtcEngineKit, didJoinChannel channel: String, withUid uid: UInt, elapsed: Int) {
        enqueue { manager in
            guard manager.agoraKit === engine else { return }
            manager.delegate?.onJoinedChannel(manager)
        }
    }

    func rtcEngine(_ engine: AgoraRtcEngineKit, didOccurError errorCode: AgoraErrorCode) {
        enqueue { manager in
            guard manager.agoraKit === engine else { return }
            manager.fail("RTC 错误（\(errorCode.rawValue)）")
        }
    }

    func rtcEngine(_ engine: AgoraRtcEngineKit, didJoinedOfUid uid: UInt, elapsed: Int) {
        enqueue { manager in
            guard manager.agoraKit === engine else { return }
            manager.createDataStream()
        }
    }

    func rtcEngine(_ engine: AgoraRtcEngineKit,
                   reportAudioVolumeIndicationOfSpeakers speakers: [AgoraRtcAudioVolumeInfo], totalVolume: Int) {
        guard let pitch = speakers.first(where: { $0.uid == 0 })?.voicePitch else { return }
        enqueue { manager in
            guard manager.agoraKit === engine, manager.playing else { return }
            if manager.enableLogPitchTime { manager.logPitchTime(pitch: pitch) }
            manager.delegate?.onPitch(manager, pitch: pitch)
        }
    }
}

extension MccManager: AgoraMusicContentCenterEventDelegate {
    func onExtResponse(_ requestId: String, jsonOption: String, httpCode: Int, response: String) {}

    func onPreLoadEvent(_ requestId: String, songCode: Int, percent: Int, lyricUrl: String?,
                        state status: AgoraMusicContentCenterPreloadStatus,
                        reason errorCode: AgoraMusicContentCenterStatusCode) {
        enqueue { manager in
            guard manager.preloadRequestId == requestId, manager.songId == songCode else { return }
            guard status == .OK || status == .error else { return }
            manager.preloadRequestId = nil
            manager.preloadTimer?.cancel()
            manager.preloadTimer = nil
            manager.preloaded = status == .OK && errorCode == .OK
            let message: String?
            if manager.preloaded { message = nil }
            else if errorCode == .errorPermissionAndResource {
                message = "当前账号无歌曲权限或歌曲资源不可用（\(errorCode.rawValue)）"
            } else { message = "歌曲预加载失败（\(errorCode.rawValue)），请重试" }
            manager.delegate?.onPreloadMusic(manager, songId: songCode, errorMsg: message)
        }
    }

    func onMusicChartsResult(_ requestId: String, result: [AgoraMusicChartInfo],
                             reason errorCode: AgoraMusicContentCenterStatusCode) {}
    func onMusicCollectionResult(_ requestId: String, result: AgoraMusicCollection,
                                 reason errorCode: AgoraMusicContentCenterStatusCode) {}
    func onSongSimpleInfoResult(_ requestId: String, songCode: Int, simpleInfo: String?,
                                reason errorCode: AgoraMusicContentCenterStatusCode) {}

    func onLyricResult(_ requestId: String, songCode: Int, lyricUrl: String?,
                       reason errorCode: AgoraMusicContentCenterStatusCode) {
        enqueue { manager in
            guard manager.lyricRequestId == requestId, manager.lyricSongCode == songCode,
                  manager.songId == songCode else { return }
            manager.lyricRequestId = nil
            manager.lyricSongCode = nil
            manager.lyricTimer?.cancel()
            manager.lyricTimer = nil
            manager.delegate?.onLyricResult(url: errorCode == .OK ? (lyricUrl ?? "") : "")
        }
    }
}

extension MccManager: AgoraRtcMediaPlayerDelegate {
    func AgoraRtcMediaPlayer(_ playerKit: AgoraRtcMediaPlayerProtocol,
                             didChangedTo state: AgoraMediaPlayerState, reason error: AgoraMediaPlayerReason) {
        enqueue { manager in
            guard let player = manager.mpk, player === playerKit else { return }
            switch state {
            case .openCompleted:
                guard manager.opening else { return }
                manager.openTimer?.cancel()
                manager.openTimer = nil
                manager.opening = false
                manager.canTogglePlayback = true
                manager.isPause = false
                // The SDK defaults to accompaniment; reflect the actual accepted mode.
                manager.audioTrackIndex = player.setPlayMode(mode: .original) == 0 ? 1 : 0
                manager.delegate?.onOpenMusic(manager)
            case .playing:
                guard manager.canTogglePlayback else { return }
                manager.isPause = false
                manager.updatePlayback(playing: true)
            case .paused:
                guard manager.canTogglePlayback else { return }
                manager.isPause = true
                manager.updatePlayback(playing: false)
            case .playBackCompleted, .playBackAllLoopsCompleted:
                guard manager.canTogglePlayback else { return }
                manager.canTogglePlayback = false
                manager.isPause = false
                manager.updatePlayback(playing: false, completed: true)
            case .stopped:
                manager.canTogglePlayback = false
                manager.isPause = false
                manager.updatePlayback(playing: false)
            case .failed:
                guard manager.opening || manager.canTogglePlayback || manager.preloaded else { return }
                manager.openTimer?.cancel()
                manager.openTimer = nil
                manager.opening = false
                manager.preloaded = false
                manager.canTogglePlayback = false
                manager.isPause = false
                manager.updatePlayback(playing: false)
                manager.fail("播放器错误（\(error.rawValue)），请重试")
            default:
                break
            }
        }
    }

    func AgoraRtcMediaPlayer(_ playerKit: AgoraRtcMediaPlayerProtocol, didChangedTo position: Int) {}
}

extension MccManager {
    func invokeOnPreloadMusic(_ manager: MccManager, songId: Int, errorMsg: String?) {
        enqueue { current in
            guard current === manager, current.songId == songId else { return }
            current.delegate?.onPreloadMusic(current, songId: songId, errorMsg: errorMsg)
        }
    }
}
