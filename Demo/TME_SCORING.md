# 在已有 RTC/MCC/播放器中接入 TME 计分

完整开发接入参考见 [iOS TME 歌曲播放、歌词与内置打分接入参考](../docs/tme-ios-integration-guide.md)，包含初始化、选歌请求、预加载、资料准备、播放门控、实时计分、UI、清理及错误处理。本文保留已有 RTC/MCC/player 场景下的简版接线。

本示例假定业务已经持有入会后的 RTC 引擎、以该 RTC 引擎初始化的 MCC、音乐播放器和 `KaraokeView`。最新 Demo 接线由 `MainTestVC`、`MainView` 和 `TmeManager` 组成；`TmeTestVC` / `TmeSingingVC` 保留为旧入口兼容示例。不需要复制账号配置、歌曲列表或导航代码。

Demo 启动直达共用演唱页，默认音集协原生 MCC/XML，在设置切换 TME。两种服务共用 `KaraokePanelView`、播放控制与 80% 高度选歌面板，保留 KTV 背景、歌词高亮、音高、累计分和激励动画。TME 的有效歌词在音高失败时仍然显示；无歌词时保留音频控制、进度与原因提示。歌词拖动和跳过前奏均先确认播放器接受跳转，再重置受影响的计分。

打开设置保留当前歌曲并暂停，完成资料准备后也需手动继续。设置更新直接同步当前评分器，不清空已有得分；切换服务先销毁旧播放器、MCC、RTC 再初始化新服务。

TME 解析和资料准备已经随 `AgoraLyricsScore` 公共组件提供，直接导入即可：

```swift
import AgoraLyricsScore
```

`TMEParser` 与响应模型、`TMEResponseTracker`、`TMEScoringPreparation` 的源码位于 `AgoraLyricsScore/Class/TME`，会由 podspec 包含并随组件发布，无需从 Demo 复制。资料准备器负责请求原始 songId 对应的 `pitchUrl`、LRC URL，下载到临时文件并解析模型；使用说明见 [组件 TME 接入](../AgoraLyricsScore/TME.md)。

`Demo/Other/Utils/TMEPlaybackGate.swift` 是业务播放门控示例，负责等待播放器 `openCompleted` 与模型准备成功/失败。根据业务需要参考该文件接线，RTC/MCC 初始化、权限申请和播放控制仍由业务侧负责。

业务侧保留选歌时的原始字符串 `songId`（不要以 MCC 的内部数值 `songCode` 代替）。MCC 预加载 `.OK` 后，通过绑定当前 RTC 的 MCC 通道发送 `song-info`，并打开播放器：

```swift
let preparation = TMEScoringPreparation<LyricModel> { pitchFile, lyricFile in
    KaraokeView.parseTMEToneData(pitchFile, lyricFile)
}
let gate = TMEPlaybackGate()

// 选歌后按该首歌创建 gate；重复选歌时先 stop/cancel 旧的 gate/preparation。
gate.onStart = { mode in
    // mode == .playWithScoring 时开启计分；仅歌词降级时仍保留歌词。
    // 这里调用现有播放器 play()，并处理其返回值。
}

// Demo 显式选择仅歌词降级；准备器默认仍严格要求两个文件。
preparation.allowLyricsOnly = true
preparation.parseLyrics = { path in
    guard let data = try? Data(contentsOf: URL(fileURLWithPath: path)) else { return nil }
    return KaraokeView.parseLyricData(lyricFileData: data)
}
preparation.onLyricsOnly = { model, reason in
    karaokeView.setLyricData(data: model, usingInternalScoring: true)
    karaokeView.scoringEnabled = false
    // 显示 reason，保留歌词并解除播放门控。
    gate.resourcesFailed()
}
preparation.onStatus = { status in
    // .downloadingLyrics / .lyricsDownloaded、.downloadingPitch / .pitchDownloaded
}
preparation.onCompletion = { result in
    switch result {
    case .success(let model):
        karaokeView.setLyricData(data: model, usingInternalScoring: true)
        gate.resourcesReady()
    case .failure:
        gate.resourcesFailed()  // 播放继续，但不显示歌词与计分组件。
    }
}

// MCC 的 onPreLoadEvent 收到当前请求的 .OK 时：
preparation.prepare(songId: currentTMESongId) { option in
    mcc.sendExtRequest(jsonOption: option)  // MCC 必须绑定已加入频道的 RTC。
}
player.openMedia(songCode: internalSongCode, startPos: 0)

// MCC 的 onExtResponse 中：只把当前 song-info 响应交给 preparation。
if !preparation.handleResponse(requestId: requestId, jsonOption: jsonOption,
                               httpCode: httpCode, response: response) {
    // 其他请求（例如歌曲列表）仍交给原有解析器。
}
// 播放器 openCompleted：gate.mediaOpened()
// 返回、切歌或停止：preparation.cancel(); gate.stop(); player.stop()
```

以上 `prepare`、`handleResponse` 和 `cancel` 从主线程调用；SDK 的 `onExtResponse` 若不在主线程，请先派发到主线程。切歌时同时隔离旧播放器回调（Demo 为每首歌重新创建播放器，并核对委托回调的播放器对象），否则旧歌曲的异步 `openCompleted` 可能打开新歌曲的门控。播放器异步 `.failed` 必须单独提示播放失败，不能按计分资料失败降级。准备器用独立的临时目录保存下载结果，调用 `cancel()` 会取消尚在运行的两个下载并清理该目录。请求失败、缺少资源、下载/解析失败都会让门控进入无计分播放。

在计分播放中，从 RTC 本地音量回调读取 `voicePitch`，主线程调用 `karaokeView.setPitch(speakerPitch: pitch, progressInMs: 0)`。用播放器 `getPosition()` 校准进度，并持续调用 `setProgress(progress:)`；Demo 使用 `ProgressProvider` 的 20ms 更新和已有 250ms 对齐。暂停时暂停进度，歌曲播放结束或退出时停止进度、重置 `KaraokeView`。句子分数由 `KaraokeDelegate.onKaraokeView(view:didFinishLineWith:score:cumulativeScore:lineIndex:lineCount:)` 接收；跳过的句子不触发计分回调。
