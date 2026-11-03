import UIKit
import AVFoundation
import AgoraRtcKit
import AgoraLyricsScore
import ScoreEffectUI

extension MainTestVC {
    struct Item { let code: Int; let isXML: Bool }
}

/// Both music services feed the same controls, lyrics and internal score engine.
final class MainTestVC: UIViewController {
    let mainView = MainView(frame: .zero)
    private var service = DemoSingingService.load()
    private var native: MccManager?
    private var tme: TmeManager?
    private let nativeSongs = SongSourceProvider(sourceType: .useForMcc).songs
    private var tmeSongs: [TmeSong] = []
    private var selection = DemoSongSelection()
    private var playback = DemoPlaybackState()
    private let progress = ProgressProvider()
    private var lyricModel: LyricModel?
    private var lyricTask: URLSessionDataTask?
    private var lyricTimeout: DispatchWorkItem?
    private var generation = 0
    private var nativeReady = false
    private var wantsPlayback = false
    private var nativeStarted = false
    private var lyricsVisible = true
    private var scoringVisible = true
    private var status = "请选择歌曲"
    private weak var songSheet: SingingSongSheetVC?

    private var songTitles: [String] {
        service == .mcc ? nativeSongs.map(\.name) : tmeSongs.map { "\($0.name) · \($0.artist)" }
    }
    private var playing: Bool { service == .mcc ? native?.playing == true : tme?.playing == true }
    private var ready: Bool { service == .mcc ? native?.canTogglePlayback == true : tme?.canTogglePlayback == true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let appearance = UINavigationBarAppearance()
        appearance.configureWithOpaqueBackground()
        appearance.backgroundColor = .black
        appearance.titleTextAttributes = [.foregroundColor: UIColor.white]
        navigationItem.standardAppearance = appearance
        navigationItem.scrollEdgeAppearance = appearance
        mainView.frame = view.bounds
        mainView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(mainView)
        navigationItem.leftBarButtonItem = UIBarButtonItem(title: "选歌", style: .plain, target: self, action: #selector(showSongs))
        navigationItem.rightBarButtonItem = UIBarButtonItem(title: "设置", style: .plain, target: self, action: #selector(showSettings))
        mainView.delegate = self
        mainView.karaokeView.delegate = self
        progress.delegate = self
        Param.default.lyric.draggable = true
        mainView.updateView(param: Param.default)
        mainView.onToggleLyrics = { [weak self] value in self?.lyricsVisible = value; self?.applyVisibility() }
        mainView.onToggleScoring = { [weak self] value in
            Param.default.karaoke.scoringEnabled = value
            self?.scoringVisible = value
            self?.applyVisibility()
        }
        NotificationCenter.default.addObserver(self, selector: #selector(interrupted), name: UIApplication.willResignActiveNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(audioInterrupted(_:)), name: AVAudioSession.interruptionNotification, object: nil)
        install(nil)
        initializeService()
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
        lyricTask?.cancel()
        lyricTimeout?.cancel()
        progress.stop()
        native?.shutdown()
        tme?.stop()
    }

    private func initializeService() {
        service.save()
        nativeReady = false
        render()
        if service == .tme {
            let manager = TmeManager()
            tme = manager
            manager.delegate = self
            manager.start()
        } else {
            let token = generation
            let initialize: (Bool) -> Void = { [weak self] allowed in
                DispatchQueue.main.async {
                    guard let self = self, self.service == .mcc, self.generation == token else { return }
                    guard allowed else { self.setStatus("请在系统设置中允许麦克风权限"); return }
                    let manager = MccManager()
                    self.native = manager
                    manager.delegate = self
                    manager.initEngine()
                    guard manager.joinChannel(), manager.initMCC() else {
                        self.setStatus("初始化失败，请检查本地 RTC / MCC 配置后重试")
                        manager.shutdown()
                        self.native = nil
                        return
                    }
                    self.nativeReady = true
                    self.setStatus("请选择歌曲")
                }
            }
            switch AVAudioSession.sharedInstance().recordPermission {
            case .granted: initialize(true)
            case .denied: initialize(false)
            case .undetermined: AVAudioSession.sharedInstance().requestRecordPermission(initialize)
            @unknown default: initialize(false)
            }
        }
    }

    private func render() {
        title = "\(service.title) · 演唱"
        let name = selection.index.flatMap { songTitles.indices.contains($0) ? songTitles[$0] : nil } ?? "未选择歌曲"
        mainView.render(title: name, status: status, playing: playing, ready: ready,
                        selected: selection.index != nil, original: service == .mcc ? native?.isOriginal ?? true : tme?.isOriginal ?? true,
                        preparing: playback.phase == .preparing)
        mainView.setToggles(lyrics: lyricsVisible, scoring: scoringVisible)
        songSheet?.titles = songTitles
        songSheet?.selectedIndex = selection.index
        songSheet?.status = status
        songSheet?.refresh()
    }

    private func setStatus(_ value: String) { status = value; render() }

    private func install(_ model: LyricModel?) {
        lyricModel = model
        mainView.karaokeView.reset()
        mainView.gradeView.reset()
        mainView.incentiveView.reset()
        mainView.karaokeView.setLyricData(data: model, usingInternalScoring: true)
        if let model = model { mainView.gradeView.setTitle(title: "\(model.name) - \(model.singer)") }
        applyVisibility()
    }

    private func applyVisibility() {
        mainView.karaokeView.lyricsView.isHidden = !lyricsVisible
        mainView.karaokeView.scoringEnabled = scoringVisible && lyricModel?.hasPitch == true
        mainView.gradeView.isHidden = !scoringVisible || lyricModel?.hasPitch != true
        mainView.setToggles(lyrics: lyricsVisible, scoring: scoringVisible)
    }

    private func stopSong() {
        wantsPlayback = false
        nativeStarted = false
        generation += 1
        lyricTask?.cancel(); lyricTask = nil
        lyricTimeout?.cancel(); lyricTimeout = nil
        progress.stop()
        native?.stopMusic()
        tme?.stopSong()
        playback.stop()
        mainView.setPlaybackPosition(0)
        install(nil)
        mainView.setResource("尚未准备歌词和音高")
        setStatus("已停止，可重新播放")
    }

    private func select(_ index: Int) {
        guard songTitles.indices.contains(index) else { return }
        guard service != .mcc || nativeReady else { setStatus("服务未就绪，请在选歌面板重试"); return }
        stopSong()
        _ = selection.select(index, count: songTitles.count)
        playback.phase = .preparing
        wantsPlayback = true
        setStatus("正在准备 \(songTitles[index])")
        if service == .mcc { native?.preload(songCode: nativeSongs[index].id) }
        else { tme?.select(tmeSongs[index]) }
    }

    @objc private func showSongs() {
        let sheet = SingingSongSheetVC()
        sheet.title = "\(service.title) · 选歌"
        sheet.titles = songTitles
        sheet.selectedIndex = selection.index
        sheet.status = status
        sheet.onSelect = { [weak self] index in self?.select(index) }
        sheet.onRetry = { [weak self] in
            guard let self = self else { return }
            if self.service == .tme { self.tme?.requestSongs() }
            else if !self.nativeReady { self.initializeService() }
        }
        songSheet = sheet
        present(sheet, animated: true)
    }

    @objc private func showSettings() {
        interrupted()
        let settings = ParamSetVC()
        settings.singingService = service
        settings.delegate = self
        settings.modalPresentationStyle = .pageSheet
        present(settings, animated: true)
        settings.presentationController?.delegate = self
    }

    @objc private func interrupted() {
        wantsPlayback = false
        tme?.allowsAutomaticStart = false
        if playback.phase == .preparing {
            setStatus("正在准备，完成后点击继续播放")
            return
        }
        if playing {
            if service == .mcc { _ = native?.pauseMusic() }
            else { tme?.pauseForInterruption() }
            if playing {
                stopSong()
                setStatus("暂停失败，已停止，可重新播放")
                return
            }
            progress.pause()
            playback.phase = .paused
            setStatus("已暂停，点击继续恢复")
        }
    }

    @objc private func audioInterrupted(_ notification: Notification) {
        guard (notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue else { return }
        interrupted()
    }

    private func applySettings() {
        scoringVisible = Param.default.karaoke.scoringEnabled
        mainView.updateView(param: Param.default)
        let next = DemoSingingService.load()
        if next != service {
            stopSong()
            // Agora owns global singletons: finish teardown before creating the next service.
            native?.shutdown(); native = nil
            tme?.stop(); tme = nil
            service = next
            selection = DemoSongSelection()
            tmeSongs = []
            setStatus("请选择歌曲")
            initializeService()
        }
        applyVisibility()
        mainView.karaokeView.refreshScoringConfiguration()
        render()
    }
}

extension MainTestVC: MainViewDelegate, KaraokeDelegate {
    func mainView(_ mainView: MainView, onAction action: MainView.Action) {
        switch action {
        case .quick:
            if ready || playback.phase == .preparing { stopSong() }
            else if let index = selection.index { select(index) }
            else { showSongs() }
        case .pause:
            guard ready else { return }
            wantsPlayback = true
            let accepted: Bool
            if service == .mcc {
                if playing { accepted = native?.pauseMusic() == true }
                else if nativeStarted { accepted = native?.resumeMusic() == true }
                else {
                    accepted = native?.playMusic() == true
                    if accepted { nativeStarted = true; progress.start() }
                }
            }
            else { accepted = tme?.togglePlayback() == true }
            guard accepted else { render(); return }
            playback.phase = playing ? .playing : .paused
            if playing { progress.resume() } else { progress.pause() }
            setStatus(playing ? "正在播放" : "已暂停")
        case .change:
            let next = ((selection.index ?? -1) + 1) % max(1, songTitles.count)
            if songTitles.isEmpty { showSongs() } else { select(next) }
        case .skip:
            guard let model = lyricModel else { return }
            let target = model.preludeEndPosition > 1000 ? model.preludeEndPosition - 1000 : 0
            _ = mainView.karaokeView.seek(to: target)
        case .changePlayMode:
            if service == .mcc { _ = native?.resversePlayMode() } else { _ = tme?.toggleOriginal() }
            render()
        case .set: showSettings()
        }
    }

    func onKaraokeView(view: KaraokeView, shouldSeekTo position: UInt) -> Bool {
        playback.phase = playing ? .playing : (ready ? .paused : playback.phase)
        let accepted = playback.seek(to: position) {
            service == .mcc ? native?.seek(position: position) == true : tme?.seek(to: position) == true
        }
        if accepted {
            progress.seek(position: position)
            mainView.setPlaybackPosition(position)
            if !playing { progress.pause() }
        }
        return accepted
    }

    func onKaraokeView(view: KaraokeView, didDragTo position: UInt) {
        mainView.gradeView.setScore(cumulativeScore: view.scoringView.getCumulativeScore(), totalScore: (lyricModel?.lines.count ?? 0) * 100)
    }

    func onKaraokeView(view: KaraokeView, didFinishLineWith model: LyricLineModel, score: Int, cumulativeScore: Int, lineIndex: Int, lineCount: Int) {
        guard playing, scoringVisible else { return }
        mainView.lineScoreView.showScoreView(score: score)
        mainView.gradeView.setScore(cumulativeScore: cumulativeScore, totalScore: lineCount * 100)
        mainView.incentiveView.show(score: score)
    }
}

extension MainTestVC: MccManagerDelegate {
    func onJoinedChannel(_ manager: MccManager) {}
    func onPreloadMusic(_ manager: MccManager, songId: Int, errorMsg: String?) {
        guard native === manager, service == .mcc, playback.phase == .preparing else { return }
        if let error = errorMsg {
            playback.stop()
            mainView.setResource("歌曲不可播放，未请求歌词与音高")
            setStatus(error)
            return
        }
        mainView.setResource("正在获取 XML 歌词和音高")
        manager.getLrc(songCode: songId, lyricType: .xml)
    }
    func onLyricResult(url: String) {
        guard service == .mcc, playback.phase == .preparing else { return }
        let token = generation
        guard let url = URL(string: url), ["https", "http"].contains(url.scheme ?? "") else {
            nativeResourcesReady(nil, token: token); return
        }
        var request = URLRequest(url: url)
        request.timeoutInterval = 30
        lyricTask = URLSession.shared.dataTask(with: request) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard let self = self, self.generation == token, self.service == .mcc, self.lyricTask != nil else { return }
                let valid = (response as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
                let model = error == nil && valid ? data.flatMap { KaraokeView.parseLyricData(lyricFileData: $0) } : nil
                self.nativeResourcesReady(model, token: token)
            }
        }
        let timeout = DispatchWorkItem { [weak self] in
            guard let self = self, self.generation == token, self.lyricTask != nil else { return }
            self.nativeResourcesReady(nil, token: token)
        }
        lyricTimeout = timeout
        DispatchQueue.main.asyncAfter(deadline: .now() + 30, execute: timeout)
        lyricTask?.resume()
    }
    private func nativeResourcesReady(_ model: LyricModel?, token: Int) {
        guard generation == token, playback.phase == .preparing else { return }
        lyricTask?.cancel(); lyricTask = nil
        lyricTimeout?.cancel(); lyricTimeout = nil
        install(model)
        mainView.setResource(model == nil ? "歌词与音高不可用，继续音频播放" : (model?.hasPitch == true ? "歌词与音高已就绪" : "仅歌词，音高不可用"))
        if native?.openMusic() != true { playback.stop(); setStatus("打开歌曲失败，请重新播放") }
    }
    func onOpenMusic(_ manager: MccManager) {
        guard manager === native, playback.phase == .preparing else { return }
        guard wantsPlayback else { playback.phase = .paused; setStatus("已就绪，点击继续开始播放"); return }
        guard manager.playMusic() else { playback.stop(); setStatus("播放失败，请重试"); return }
        nativeStarted = true
        playback.phase = .playing
        progress.start()
        setStatus("正在播放")
    }
    func onPitch(_ manager: MccManager, pitch: Double) {
        guard manager === native, playing, scoringVisible, lyricModel?.hasPitch == true else { return }
        mainView.karaokeView.setPitch(speakerPitch: pitch, progressInMs: 0)
    }
    func onPlaybackChanged(_ manager: MccManager, playing: Bool, completed: Bool) {
        guard manager === native else { return }
        if completed { progress.stop(); playback.stop(); setStatus("播放结束，可重新播放") }
        else { render() }
    }
    func onFailure(_ manager: MccManager, message: String) {
        guard manager === native else { return }
        if !manager.canTogglePlayback {
            playback.stop(); progress.stop()
            mainView.setResource("资料准备或播放已结束，可重新播放")
        }
        else if !manager.playing { progress.pause(); playback.phase = .paused }
        setStatus(message)
    }
}

extension MainTestVC: TmeManagerDelegate {
    func tmeManager(_ manager: TmeManager, didLoad songs: [TmeSong]) {
        guard manager === tme else { return }
        let selected = selection.index.flatMap { tmeSongs.indices.contains($0) ? tmeSongs[$0] : nil }
        tmeSongs = songs
        if let selected = selected {
            if !tmeSongs.contains(where: { $0.id == selected.id }) { tmeSongs.append(selected) }
            if let index = tmeSongs.firstIndex(where: { $0.id == selected.id }) { _ = selection.select(index, count: tmeSongs.count) }
        }
        render()
    }
    func tmeManager(_ manager: TmeManager, didUpdate status: String) { guard manager === tme else { return }; setStatus(status) }
    func tmeManager(_ manager: TmeManager, didFail message: String) {
        guard manager === tme else { return }
        if !ready {
            playback.stop(); progress.stop()
            mainView.setResource("资料准备或播放已结束，可重新播放")
        }
        setStatus(message)
    }
    func tmeManager(_ manager: TmeManager, didChangePlayback isPlaying: Bool) {
        guard manager === tme else { return }
        if isPlaying { playback.phase = .playing; progress.resume(); progress.start() }
        else { progress.pause(); if ready { playback.phase = .paused } }
        render()
    }
    func tmeManager(_ manager: TmeManager, didPrepare model: LyricModel?) {
        guard manager === tme else { return }
        install(model)
        mainView.setResource(model?.hasPitch == true ? "歌词与音高已就绪" : (model == nil ? "歌词与音高不可用，继续音频播放" : "仅歌词，音高不可用"))
    }
    func tmeManager(_ manager: TmeManager, didUpdateResource state: TMEScoringPreparation<LyricModel>.Status) {
        guard manager === tme else { return }
        let text: String
        switch state {
        case .requestingSongInfo: text = "正在获取歌曲资料"
        case .downloadingLyrics: text = "正在下载歌词"
        case .lyricsDownloaded: text = "歌词下载完成，正在准备音高"
        case .downloadingPitch: text = "正在下载音高"
        case .pitchDownloaded: text = "音高下载完成"
        case .parsing: text = "正在解析歌词资料"
        }
        mainView.setResource(text)
    }
    func tmeManager(_ manager: TmeManager, didFailPreparation error: TMEScoringPreparation<LyricModel>.PreparationError) {
        guard manager === tme else { return }
        let reason: String
        switch error {
        case .requestFailed: reason = "资料请求失败"
        case .invalidSongInfo: reason = "歌曲资料缺失"
        case .invalidURL: reason = "资料地址无效"
        case .downloadFailed: reason = "资料下载失败"
        case .invalidFiles: reason = "资料解析失败"
        case .timeout: reason = "资料准备超时"
        }
        mainView.setResource(lyricModel == nil ? "歌词与音高不可用，继续音频播放（\(reason)）" : "仅歌词，音高不可用（\(reason)）")
    }
    func tmeManager(_ manager: TmeManager, didReceivePitch pitch: Double) {
        guard manager === tme, playing, scoringVisible, lyricModel?.hasPitch == true else { return }
        mainView.karaokeView.setPitch(speakerPitch: pitch, progressInMs: 0)
    }
}

extension MainTestVC: ProgressProviderDelegate {
    func progressProviderGetPlayerPosition(_ provider: ProgressProvider) -> UInt? {
        if service == .tme { return tme?.playerPosition() }
        guard let value = native?.getMPKCurrentPosition(), value >= 0 else { return nil }
        return UInt(value)
    }
    func progressProvider(_ provider: ProgressProvider, didUpdate progressInMs: UInt) {
        mainView.setPlaybackPosition(progressInMs)
        guard lyricModel != nil else { return }
        mainView.karaokeView.setProgress(progress: progressInMs > 250 ? progressInMs - 250 : 0)
    }
    func progressProvider(_ provider: ProgressProvider, shouldSend postion: UInt) {}
}

extension MainTestVC: ParamSetVCDelegate, UIAdaptivePresentationControllerDelegate {
    func didSetParam(param: Param, noLyric: Bool, noPitchFile: Bool) {
        lyricsVisible = !noLyric
        scoringVisible = param.karaoke.scoringEnabled
        applySettings()
    }
    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) { applySettings() }
}
