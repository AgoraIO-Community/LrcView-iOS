# iOS K歌融合接入指南：MCC（音集协）与 TME

本文面向在自己的 iOS 工程中接入 RTC SDK 与 `AgoraLyricsScore` 的开发者，分别说明两条曲库如何查询 songs、解析 response、获取歌曲信息、入会并下载歌词／pitch、播放和内部评分。

接口基线：本仓库 `dev/6.0` 截至 **2026-11-03** 的代码，以及 `Demo/Vendor/AgoraRtcEngine_iOS` 中实际交付的 SDK 头文件。本文参照 [Android 指南](../../LyricsView/K歌融合接入指南-MCC与TME.md) 的流程组织，Swift 接口以本地 [AgoraMusicContentCenter.h](../Demo/Vendor/AgoraRtcEngine_iOS/libs/AgoraRtcKit.xcframework/ios-arm64_armv7/AgoraRtcKit.framework/Headers/AgoraMusicContentCenter.h) 为准。

本地 RTC podspec 的 `4.5.0` 是包装版本，歌词组件 podspec 标注为 `2.1.7-beta-3`；同名远端版本不一定包含本仓库新增接口。使用完整配套的 SDK framework，运行时用 `AgoraRtcEngineKit.getSdkVersion()` 记录实际 SDK 版本。

当前集成使用 RTC 原生 MCC／播放器和歌词组件内部评分。无需引入 MCCEx，不调用旧的 `addVendor`、`startScore` 或 `scoreEventHandler`。

## 1. 先区分两条接入链路

本文的“MCC（音集协）”指音集协曲库；`AgoraMusicContentCenter` 是两条链路共用的 SDK 音乐内容中心。

| 环节 | MCC／音集协 | TME |
| --- | --- | --- |
| SDK vendor ID | YJX：`1` | TME：`2` |
| songs 查询 | `getMusicCharts()` → `getMusicCollection(...)`；或 `searchMusic(...)` | `sendExtRequest(jsonOption:)`，`actionType: "songs"` |
| 列表 response | SDK 已解析为 `[AgoraMusicChartInfo]`／`AgoraMusicCollection` | `onExtResponse` 返回原始 JSON；交给 `TMEParser` |
| 歌曲信息 | 列表里的 `AgoraMusic`；可补查 `getSongSimpleInfo(songCode:)` | `sendExtRequest`，`actionType: "song-info"` |
| 原始歌曲编号 | `AgoraMusic.songCode: Int` | `TMESongDetail.songId: String`，保留前导零 |
| 媒体播放编号 | 直接使用上述 `Int` | `getInternalSongCode(songCode:jsonOption:)` 返回的内部 `Int` |
| 歌词／参考音高 | `getLyric(songCode: code, lyricType: 0)` 返回 XML URL；XML 可以包含参考音高 | `song-info` 返回 LRC URL 与独立 `pitchUrl` |
| 解析为歌词模型 | `KaraokeView.parseLyricData(lyricFileData:)` | `KaraokeView.parseTMEToneData(pitchPath, lrcPath)` |
| 媒体 | `preload` → `openMedia` → `play` | 编号转换 → `preload` → `openMedia` → `play` |
| 内部评分 | 安装可计分模型，持续输入播放器进度和 RTC 本地 `voicePitch` | 同左；使用 TME 专用解析器合并的模型 |

当前 iOS SDK 将音集协曲榜、列表、搜索、`getSongSimpleInfo`、`getLyric` 标为 deprecated，但仍提供可调用接口，Demo 的 XML 流程也使用它们。这些接口仅支持音集协，不能用于 TME。仓库没有完整的音集协扩展 action 协议；不要把 TME JSON 的 `vendorId` 改成 `1` 来推测协议。需要改用未废弃的音集协扩展链路时，应先取得配套服务协议。

Demo 设置项的音集协存储值是 `0`，它不是 SDK 的音集协 vendor ID `1`。本文示例使用 SDK 参数。

## 2. 依赖、凭据与权限

### 2.1 依赖

在本仓库 `Demo` 目录的 Podfile 中，核心配置为：

```ruby
target 'Demo' do
  use_frameworks!
  pod 'AgoraRtcEngine_iOS', :path => 'Vendor/AgoraRtcEngine_iOS'
  pod 'AgoraLyricsScore', :path => '../AgoraLyricsScore.podspec'
  pod 'ScoreEffectUI', '1.0.3' # 可选：展示分数与激励动画
end
```

```bash
cd Demo
pod install
open Demo.xcworkspace
```

自有工程修改 target 和本地路径。`AgoraLyricsScore` 自身依赖 `AgoraComponetLog`、`Zip`，由 CocoaPods 解析；Demo 的 `RTMTokenBuilder` 仅用于本地调试生成 token。`ScoreEffectUI` 只展示分数，不计算分数。当前工程已移除 MCCEx 专用代码与 `SVProgressHUD`。

Demo 使用 UIKit、Swift 5，最低运行版本 iOS 13。组件 podspec 的最低版本为 iOS 10；应用实际最低版本还应满足 RTC SDK 和其他依赖要求。本文以 Demo 可构建配置为基准。

确认所用歌词组件提供 `TMEParser`、`TMEResponseTracker`、`TMEScoringPreparation`、`KaraokeView.parseTMEToneData`。确认 RTC SDK 提供绑定 `rtcEngine` 的 MCC 配置、扩展请求／响应、新版返回 requestId 的预加载接口。

### 2.2 凭据和权限

| 配置 | 用途 |
| --- | --- |
| RTC App ID、RTC token、channel、RTC uid | 创建 RTC、入会、采集和发布麦克风／歌曲音轨；token 需与对应参数匹配 |
| MCC App ID、MCC token、mccUid | 初始化音乐内容中心；账号需具有目标曲库权限，token 与 mccUid 匹配 |
| 可选 MCC domain | 使用账号获配的服务环境；不填写时使用 SDK 默认环境 |
| `NSMicrophoneUsageDescription` | Info.plist 中声明录音用途，采集前请求麦克风授权 |

业务 token 从自己的服务端获取。Demo 使用 `TokenBuilder.rtcToken2(...)` 与 `TokenBuilder.buildRtmToken2(...)`，以及 [本地配置模板](../Demo/Demo/localConfig.example.swift)；这是调试路径，App Certificate 应留在服务端。RTC 和 MCC 分别更新 token：`rtc.renewToken(newToken)`、`mcc.renewToken(newToken)`，检查返回码。

不要固定复制测试域名。HTTP 404、无曲库权限等问题先核对账号、token 与服务环境是否一致。模板的 `mccDomain` 为空时，Demo 不设置该值。歌词／pitch 使用应用临时目录，不申请相册或共享存储权限；下载仍受 iOS ATS 配置约束。

## 3. 公共初始化、入会和回调入口

后续 Swift 片段是按功能拆分的接线示例，不是一份完整 ViewController。业务负责持有 RTC、MCC、player、delegate、解析器、准备器和当前歌曲状态。示例里的 `self` 应实现相应 delegate，已有的 SDK 回调应合并到同一个入口。UI 和准备器操作统一在主线程；耗时下载、可自行调度的文件解析在工作线程完成。

示例使用 `guard` 展示失败分支；实际业务应显示错误、提供重试并清理已创建的本轮资源。

### 3.1 申请麦克风权限

```swift
import UIKit
import AVFoundation
import AgoraRtcKit
import AgoraLyricsScore

func ensureMicrophone(_ completion: @escaping (Bool) -> Void) {
    switch AVAudioSession.sharedInstance().recordPermission {
    case .granted: completion(true)
    case .denied: completion(false)
    case .undetermined:
        AVAudioSession.sharedInstance().requestRecordPermission { allowed in
            DispatchQueue.main.async { completion(allowed) }
        }
    @unknown default: completion(false)
    }
}
```

从主线程调用，授权后再启动下述采集流程。拒绝时提示设置授权。Demo 的 [TMEMicrophonePermissionGate](../Demo/Demo/Other/Utils/TMEMicrophonePermissionGate.swift) 还处理重复申请和退出后迟到的授权结果；它属于 Demo 辅助源码。

### 3.2 创建 RTC 并入会

```swift
let rtcConfig = AgoraRtcEngineConfig()
rtcConfig.appId = rtcAppId
rtcConfig.channelProfile = .liveBroadcasting
rtcConfig.audioScenario = .chorus
let engine = AgoraRtcEngineKit.sharedEngine(with: rtcConfig, delegate: self)
rtc = engine

guard engine.enableAudio() == 0,
      engine.enableAudioVolumeIndication(200, smooth: 3, reportVad: true) == 0,
      engine.setClientRole(.broadcaster) == 0 else { return }
let options = AgoraRtcChannelMediaOptions()
options.clientRoleType = .broadcaster
options.publishMicrophoneTrack = true
options.autoSubscribeAudio = true
let result = engine.joinChannel(byToken: rtcToken, channelId: channelId,
                                uid: rtcUid, mediaOptions: options)
guard result == 0 else { return }
```

`200` 是音量／音高回调间隔，单位毫秒；Demo 的 TME 使用它，音集协管理器使用 `50`。这是采样配置，与歌词 UI 的 20ms 更新间隔不同。

`joinChannel` 返回 `0` 只是提交成功。真正入会由以下 RTC 回调确认，转到主线程并核对 engine 与初始化会话仍有效，再创建 MCC：

```swift
func rtcEngine(_ engine: AgoraRtcEngineKit, didJoinChannel channel: String,
               withUid uid: UInt, elapsed: Int) {
    DispatchQueue.main.async { [weak self] in
        guard let self = self, self.rtc === engine,
              self.mcc == nil else { return }
        // 核对本轮初始化代次未退出，再执行下面的 MCC 初始化。
    }
}
```

当前 `TmeManager` 在入会回调初始化 MCC；音集协共用页在入会提交成功后立即调用 `initMCC()`。接入方可以统一等待入会成功，播放和采集状态仍以回调确认。

### 3.3 用同一个 RTC 创建 MCC

```swift
let config = AgoraMusicContentCenterConfig()
config.rtcEngine = rtc
config.appId = mccAppId
config.token = mccToken
config.mccUid = mccUid
if let domain = mccDomain, !domain.isEmpty { config.mccDomain = domain }
guard let center = AgoraMusicContentCenter.sharedContentCenter(config: config) else {
    return
}
mcc = center
guard center.register(self) == 0 else { return }
```

实现 `AgoraMusicContentCenterEventDelegate`。`register` 只使最后注册的 delegate 生效；已有 MCC delegate 的应用在同一入口分发响应，避免两个对象互相覆盖。MCC 的默认回调线程不是主线程，本文统一 `DispatchQueue.main.async` 后访问业务状态、转交 TME preparation 和更新 UI。

主线程异步转交还可以避免请求回调先于 requestId 保存。各请求独立保存 ID，并用单曲代次／player 身份隔离切歌后迟到的回调；主线程分发本身不等于完成了会话隔离。

## 4. MCC（音集协）：获取 songs 和解析 response

### 4.1 曲榜、列表和搜索接口

| 当前 Swift API | 返回值 | 结果回调 |
| --- | --- | --- |
| `getMusicCharts()` | `String requestId` | `onMusicChartsResult` |
| `getMusicCollection(musicChartId:page:pageSize:jsonOption:)` | `String requestId` | `onMusicCollectionResult` |
| `searchMusic(keyWord:page:pageSize:jsonOption:)` | `String requestId` | `onMusicCollectionResult` |
| `getSongSimpleInfo(songCode:)` | `String requestId` | `onSongSimpleInfoResult` |

分页从 `1` 开始，pageSize 最大 `50`。榜单编号使用 `AgoraMusicChartInfo.identify`，不是 Android 的 `type`。

```swift
// 业务属性：分别保存当前曲榜／列表／详情请求的 String? ID。
chartsRequestId = mcc.getMusicCharts()

// 在收到曲榜并选中 chart 后调用，不是在上一行后立即调用。
collectionRequestId = mcc.getMusicCollection(
    musicChartId: chart.identify, page: 1, pageSize: 20, jsonOption: nil
)
// 搜索可替代曲榜查询，二者使用同一列表回调。
collectionRequestId = mcc.searchMusic(
    keyWord: keyword, page: 1, pageSize: 20, jsonOption: nil
)
```

每次发送前使被替换的旧请求失效，发送后检查 ID 非空，并设置业务超时。不要在界面只允许一个列表请求时同时发送曲榜列表和搜索，导致请求 ID 互相覆盖。

### 4.2 如何读取 response

SDK 已完成音集协响应解码，业务读取对象，不走 TME JSON 解析器。以下是 delegate 的真实 Swift 签名；`chartsRequestId`、`collectionRequestId` 是业务持有的请求状态：

```swift
func onMusicChartsResult(_ requestId: String, result: [AgoraMusicChartInfo],
                         reason: AgoraMusicContentCenterStateReason) {
    DispatchQueue.main.async { [weak self] in
        guard let self = self, self.chartsRequestId == requestId else { return }
        self.chartsRequestId = nil
        guard reason == .OK else { return } // 展示错误并允许重试
        // result 中读取 chartName、identify，展示可选榜单。
    }
}

func onMusicCollectionResult(_ requestId: String, result: AgoraMusicCollection,
                             reason: AgoraMusicContentCenterStateReason) {
    DispatchQueue.main.async { [weak self] in
        guard let self = self, self.collectionRequestId == requestId else { return }
        self.collectionRequestId = nil
        guard reason == .OK else { return }
        let songs: [AgoraMusic] = result.musicList
        // 用 songs 更新列表；分页信息为 result.page/pageSize/count/total。
        _ = songs
    }
}
```

| `AgoraMusic` 字段 | 用途 |
| --- | --- |
| `songCode: Int` | 歌词、详情、预加载和打开媒体的编号 |
| `name`、`singer`、`poster`、`releaseTime` | 列表与详情展示 |
| `durationS: Int` | 时长，单位秒；播放器进度另用毫秒 |
| `lyricList: [NSNumber]` | 可用歌词类型：`0` XML，`1` LRC |
| `pitchType` | SDK 定义 `1` 为 XML 含 pitch，`2` 为无 pitch；仍以实际解析模型为准 |
| `type`、`mvPropertyList`、`climaxSegmentList` | 媒体类型、MV 和高潮片段信息 |

当前 iOS Demo 的音集协页面使用 [SongSourceProvider](../Demo/Demo/Other/Utils/SongSourceProvider.swift) 中三首固定歌曲，没有实现在线曲榜 UI。自有应用按本节从 SDK 获取真正的 songs；固定列表不是 SDK 返回结果。

### 4.3 获取更多歌曲信息

调用 `infoRequestId = mcc.getSongSimpleInfo(songCode: selectedCode)`，回调匹配 requestId 和 songCode，并检查 `reason == .OK`：

```swift
func onSongSimpleInfoResult(_ requestId: String, songCode: Int,
                            simpleInfo: String?,
                            reason: AgoraMusicContentCenterStateReason) {
    // 先切到主线程，核对本轮 infoRequestId、songCode，再消费一次。
    guard reason == .OK, let json = simpleInfo,
          let object = try? JSONSerialization.jsonObject(with: Data(json.utf8)),
          let fields = object as? [String: Any] else { return }
    // 按配套服务协议使用 fields。SDK 未在此头文件声明固定字段模型。
    _ = fields
}
```

不要把旧 MCCEx payload 的 `lyricPath`／`pitchPath` 当成本接口的必返字段。已确认的基础信息从 `AgoraMusic` 读取，XML URL 使用下一节专用歌词接口获取。

## 5. MCC（音集协）：预加载、下载 XML 和解析参考音高

顺序为：选定 `songCode` → 预加载媒体 → 获取 XML URL → 下载／解析 XML → 主线程安装模型 → 打开媒体 → 确认打开后播放。

```swift
let id = mcc.preload(songCode: selectedCode)
guard !id.isEmpty else { return }
preloadRequestId = id
```

`preload(songCode:)` 返回字符串 requestId。旧重载 `preload(songCode:jsonOption:)` 返回 `Int` 且已废弃，不要混用。可先查 `mcc.isPreloaded(songCode:)`，返回 `0` 表示已预加载，不是 Boolean。

预加载完成后再请求 XML：

```swift
func onPreLoadEvent(_ requestId: String, songCode: Int, percent: Int,
                    lyricUrl: String?, state: AgoraMusicContentCenterPreloadState,
                    reason: AgoraMusicContentCenterStateReason) {
    DispatchQueue.main.async { [weak self] in
        guard let self = self, self.preloadRequestId == requestId,
              self.selectedSongCode == songCode else { return }
        if state == .preloading { return } // percent 仅用于进度展示
        guard state == .OK || state == .error else { return }
        self.preloadRequestId = nil
        guard state == .OK, reason == .OK else { return }
        // 0 是 SDK 的 XML 类型，不是歌词组件 LyricsType.xml 的 rawValue。
        let id = self.mcc.getLyric(songCode: songCode, lyricType: 0)
        guard !id.isEmpty else { return }
        self.lyricRequestId = id
    }
}
```

成功以终态 `state == .OK && reason == .OK` 判断，`percent` 用于进度展示。`.removeCache` 不是本轮下载成功；终态只处理一次。TME 共用此回调签名，但其成功后应启动 TME 资料准备和打开媒体，不能执行这里的 `getLyric`。

`onLyricResult` 返回 URL，不是本地文件或已解析模型：

```swift
func onLyricResult(_ requestId: String, songCode: Int, lyricUrl: String?,
                   reason: AgoraMusicContentCenterStateReason) {
    // 主线程：匹配 lyricRequestId、当前 songCode 和歌曲代次，消费请求。
    guard reason == .OK, let text = lyricUrl, let url = URL(string: text),
          ["https", "http"].contains(url.scheme?.lowercased() ?? ""),
          url.host != nil else { return }
    downloadMccXML(url) { model in
        // 已回到主线程：再次核对下载开始时捕获的歌曲代次。
        // 成功时安装 model；失败时按业务策略停止或明确无评分播放。
    }
}

@discardableResult
func downloadMccXML(_ url: URL, completion: @escaping (LyricModel?) -> Void)
    -> URLSessionDataTask {
    var request = URLRequest(url: url)
    request.timeoutInterval = 30
    let task = URLSession.shared.dataTask(with: request) { data, response, error in
        let ok = (response as? HTTPURLResponse).map {
            (200..<300).contains($0.statusCode)
        } ?? false
        let model: LyricModel?
        if error == nil, ok, let data = data, !data.isEmpty {
            model = KaraokeView.parseLyricData(lyricFileData: data)
        } else { model = nil }
        DispatchQueue.main.async { completion(model) }
    }
    task.resume()
    return task // 业务持有它，切歌／退出时 cancel()。
}
```

XML 可以直接包含参考音高，不需要另一份 pitch 文件。解析结果为 nil 表示失败；`model.hasPitch == false` 只能作为歌词展示，不启用评分。本条音集协链路没有通用的独立 `pitchUrl` 回调。

下载 URL 原样使用，保留签名参数和编码，不拼接成自己的 HTTP 接口。示例直接将 XML 下载为 Data 再解析，业务有缓存时可以先读本地 Data；不需要为了这个解析接口强制落盘。补充下载取消、整体等待上限和文件大小限制。

## 6. TME：获取 songs 并解析 response

### 6.1 发送请求

```swift
func jsonString(_ object: [String: Any]) -> String? {
    guard let data = try? JSONSerialization.data(withJSONObject: object),
          let value = String(data: data, encoding: .utf8) else { return nil }
    return value
}

let request: [String: Any] = [
    "vendorId": 2,
    "actionType": "songs",
    "actionParameter": ["queryInfo": "", "limit": 20]
]
songsRequest.clear()
guard let option = jsonString(request),
      let id = mcc.sendExtRequest(jsonOption: option), !id.isEmpty else { return }
songsRequest.set(id)
```

`songsRequest` 是业务持有的 `TMEResponseTracker()`，后面还要持有 `TMEParser()` 并设置 delegate。非空 ID 仅表示提交成功，不能据此显示已获取歌曲。

### 6.2 response 结构与解析顺序

以下仅示意字段结构，不包含真实歌曲或可用资源：

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "songList": [
      {
        "songId": "00123456",
        "songName": "示例歌曲",
        "status": 1,
        "grantStatus": 1,
        "artistList": [{ "artistId": "a1", "artistName": "示例歌手" }]
      }
    ],
    "nextQueryInfo": "next-page-cursor"
  }
}
```

处理时检查本轮请求 → 请求 `vendorId/actionType` → HTTP 2xx → 整数 `code == 0` → `data.songList` → 字段类型。`songId` 必须是字符串，不将数字静默转换；`"00123456"` 不能变成 `"123456"`。`nextQueryInfo` 是可选游标，按服务分页契约作为下一次 `queryInfo` 发送，不当作整数页码。

当前 iOS `TmeManager` 显示全部非空 ID 的返回条目；状态和授权字段由 `TMESongDetail` 保留，业务按服务协议决定筛选。兼容测试页可能只展示部分歌曲，不是 SDK 的列表上限。

### 6.3 接入歌词组件解析器

以下对象由同一控制器持有，并在初始化时设置 `responseParser.delegate = self`：

```swift
private let songsRequest = TMEResponseTracker()
private let responseParser = TMEParser()
```

SDK 的回调入口先给第 7 节的资料准备器消费，其余回包再交给列表／详情解析器：

```swift
func onExtResponse(_ requestId: String, jsonOption: String,
                   httpCode: Int, response: String) {
    DispatchQueue.main.async { [weak self] in
        guard let self = self else { return }
        if !self.scoringPreparation.handleResponse(
            requestId: requestId, jsonOption: jsonOption,
            httpCode: httpCode, response: response
        ) {
            self.responseParser.parse(requestId: requestId, jsonOption: jsonOption,
                                      httpCode: httpCode, responseBody: response)
        }
    }
}
```

`jsonOption` 是此次请求参数，`response` 才是返回体；四参数原样转交，不重建请求 JSON。`TMEParser` 在后台解析，delegate 回到主线程；delegate 是弱引用，业务需持有接收对象。

实现 `TMEParserDelegate`：

```swift
func onSongs(_ requestId: String, result: TMESongsResult) {
    songsRequest.deliverIfCurrent(requestId) { isStillCurrent in
        let songs = result.songList.filter { !$0.songId.isEmpty }
        // 用 songId/songName/artistList 更新业务列表。
        _ = songs
        guard isStillCurrent() else { return }
        // 若 UI 回调重入发起了新请求，不继续写旧请求的页面状态。
    }
}

func onParseError(_ requestId: String, jsonOption: String,
                  responseBody: String, error: TMEParseError) {
    songsRequest.deliverIfCurrent(requestId) { _ in
        // 展示分类错误并允许重试；不要记录完整响应、token 或签名 URL。
    }
}
```

`TMEParser` 是歌词组件 API，不是 RTC SDK 的 JSON 模型。解析错误有 `invalidRequest`、`unsupportedAction(String)`、`httpStatus(Int)`、`apiError(Int, String?)`、`invalidResponse`。`httpCode == 0` 表示 SDK 未收到 HTTP 响应，不是成功。

Tracker 只过滤迟到／重复回调，不取消 SDK 请求；重试／退出时 `clear()`，新请求保存新 ID。并行的列表、手动详情查询和资料准备各自保存请求，不共用一个“当前 requestId”。

## 7. TME：歌曲信息、歌词／pitch 下载和模型准备

### 7.1 查询 song-info

扩展请求为：

```json
{
  "vendorId": 2,
  "actionType": "song-info",
  "actionParameter": { "songIdListStr": "00123456" }
}
```

同样用 `mcc.sendExtRequest(jsonOption:)` 发送；手动查询持有单独的详情 requestId／Tracker，回包交给 `TMEParser`，在 `onSongInfo(_ requestId: String, result: TMESongInfoResult)` 消费。`onParseError` 也按该详情 ID 路由。

结构示例：

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "songList": [
      {
        "songId": "00123456",
        "songName": "示例歌曲",
        "pitchUrl": "https://example.test/song_pitch.json?signature=original",
        "lrcList": [
          { "type": "lrc", "url": "https://example.test/song_lyric.lrc?signature=original" }
        ]
      }
    ]
  }
}
```

按 `songId == selectedOriginalId` 精确查找条目，不默认取第一首；从匹配条目取第一个 `type == "lrc"` 且 URL 非空的歌词项，以及独立的非空 `pitchUrl`。两份 URL 原样使用，不能选别的歌曲或用 KRC 代替本流程的 LRC。

列表和 song-info 的条目均为 `TMESongDetail`，有 `songName`、`artistList`、`album`、`pitchUrl`、`lrcList` 等字段。选歌列表已有基础信息不等于当前播放已准备好有效资源。

### 7.2 推荐：用准备器完成查询与下载

`TMEScoringPreparation<LyricModel>` 通过注入的 `sendExtRequest` 发请求，不创建 RTC／MCC，不直接播放。业务强持有一个准备器，主线程配置和调用：

```swift
let preparation = TMEScoringPreparation<LyricModel> { pitchPath, lrcPath in
    KaraokeView.parseTMEToneData(pitchPath, lrcPath)
}
preparation.onStatus = { status in
    // 分别展示歌曲资料、歌词下载、pitch 下载与解析状态。
}
preparation.onCompletion = { result in
    switch result {
    case .success(let model):
        // 同步在主线程安装模型，之后通知播放门控 resourcesReady()。
        // 再次确认 model.hasPitch；自定义解析器也必须保证可计分性。
        _ = model
    case .failure(let error):
        // 停止，或先清空歌词／关闭评分，再确认无评分播放。
        _ = error
    }
}
preparation.prepare(songId: originalSongId) { option in
    mcc.sendExtRequest(jsonOption: option)
}
```

上面的 `preparation` 就是前节回调路由里的 `scoringPreparation`。采用准备器时，不必先手动查询 song-info；它自行构造请求并只消费自己的响应。仅展示详情时才单独发一次查询。

准备器完成这些步骤：

1. 保存请求 ID，通过 `TMEParser` 解码 song-info，按原始 songId 匹配条目。
2. 校验资源 URL 为带 host 的 HTTP／HTTPS 地址。
3. 在 `FileManager.default.temporaryDirectory/tme-scoring-<UUID>/` 创建本轮目录，并行下载 `song_lyric.lrc` 与 `song_pitch.json`。
4. 检查 HTTP 2xx、非空数据和文件写入结果，两份文件就绪后调用解析闭包。
5. 返回内存 `LyricModel`；切歌／退出由业务调用 `cancel()`，取消任务并删除本轮目录。

成功后目录保留至下一次 `prepare`、`cancel` 或销毁。不要把临时路径当成永久缓存；持有返回的模型。失败通常会取消其余任务并清理本轮目录。

状态为 `requestingSongInfo`、`downloadingLyrics`、`lyricsDownloaded`、`downloadingPitch`、`pitchDownloaded`、`parsing`；它们不是百分比，两份下载的完成顺序不固定。默认 song-info 等待 `15` 秒，每份下载 `30` 秒，分别通过 `requestTimeout`／`downloadTimeout` 调整。当前 iOS API 没有 Android 的整体准备超时参数；业务可另外增加当前歌曲的总等待上限。

当前 iOS 实现会在主线程执行注入的解析闭包及完成回调，不要照搬 Android 的“准备器后台解析”描述。上节 XML 示例可以在 URLSession 回调中解析；自行实现 TME 下载与解析时也可以安排工作线程，再将模型交到主线程。

### 7.3 可选：pitch 失败时保留歌词

在 `prepare` 前开启并实现：

```swift
preparation.allowLyricsOnly = true
preparation.parseLyrics = { path in
    guard let data = try? Data(contentsOf: URL(fileURLWithPath: path)) else { return nil }
    return KaraokeView.parseLyricData(lyricFileData: data)
}
preparation.onLyricsOnly = { model, pitchError in
    // 安装仅歌词模型，明确关闭评分，然后按无评分模式放行播放。
    // 此分支不会再调用 onCompletion。
    _ = model
    _ = pitchError
}
```

默认 `allowLyricsOnly == false`，缺失／失败资源会报错。当前 Demo 开启仅歌词降级；歌词也不可用时继续纯音频并显示原因。自有业务决定是否允许这些降级，不能在资料失败后显示正常评分或旧歌曲分数。

### 7.4 自行下载时调用什么解析接口

```swift
// 两个参数是本地文件路径；先 pitch JSON，后 LRC。
let model = KaraokeView.parseTMEToneData(pitchFile.path, lrcFile.path)
```

返回 nil 表示文件／内容无法形成可计分模型。不要把 TME pitch 传给普通 XML/KRC 的解析流程，也不要只解析 LRC 就认为具备参考音高。

pitch 文件是音符 JSON 数组，例如：

```json
[
  { "st": 1000, "d": 500, "p": 60 },
  { "st": 1500, "d": 500, "p": 62 }
]
```

`st`／`d` 单位为毫秒，`p` 为资源音高编码，由解析器转换为参考频率。RTC 的 `voicePitch` 是演唱输入，不能用资源里的 `p` 代替。TME 解析器会保留显示行，另外筛选有有效音符的计分行，排除空行和识别出的标题／署名。

## 8. TME：转换媒体编号并预加载

song-info 和准备器始终使用原始字符串 ID，媒体预加载／打开使用内部 `Int`：

```swift
let mapping: [String: Any] = [
    "vendorId": 2,
    "actionParameter": ["songCode": originalSongId, "fileType": "mkv"]
]
guard let json = jsonString(mapping) else { return }
let code = mcc.getInternalSongCode(songCode: 0, jsonOption: json)
guard code >= 0 else { return } // SDK 定义负数为失败
selectedSongCode = code
let id = mcc.preload(songCode: code)
guard !id.isEmpty else { return }
preloadRequestId = id
```

映射 JSON 中 `actionParameter.songCode` 装的是原始字符串 ID；它没有 `actionType`，不是可交给 `TMEParser` 的扩展响应请求。不要先 `Int(originalSongId)`。

匹配预加载 requestId、内部 songCode 和本轮会话，成功终态检查 `.OK`／`.OK` 后，消费一次，随后并行：

```mermaid
flowchart TD
    A[选中原始字符串 songId] --> B[getInternalSongCode → 内部 Int]
    B --> C[preload → 成功终态]
    C --> D[openMedia 内部编号]
    C --> E[song-info → 下载 LRC 和 pitch → 解析]
    D --> F[openCompleted]
    E --> G[主线程安装模型或确认无评分降级]
    F --> H{媒体、资料和前台页面均就绪}
    G --> H
    H --> I[首次 play 仅一次]
    I --> J[播放期间输入真实进度和本地音高]
```

TME 不使用预加载回调的 `lyricUrl` 代替 song-info。媒体下载／缓存由 SDK 的 `preload/openMedia` 管理，不需要另外查 song-url 再自行下载歌曲；LRC／pitch 是应用侧独立下载任务。

## 9. 共用播放：打开、发布音轨、原唱／伴奏

### 9.1 创建音乐播放器并打开

```swift
guard let musicPlayer = mcc.createMusicPlayer(delegate: self) else { return }
player = musicPlayer
guard musicPlayer.openMedia(songCode: selectedSongCode, startPos: 0) == 0 else {
    return
}
```

`player` 类型为 `AgoraMusicPlayerProtocol`，来自 MCC，不是 AVPlayer。业务按单曲持有，创建时传入 `AgoraRtcMediaPlayerDelegate`。打开返回 `0` 后仍等待 `.openCompleted`，不要立即播放。

```swift
func AgoraRtcMediaPlayer(_ playerKit: AgoraRtcMediaPlayerProtocol,
                         didChangedTo state: AgoraMediaPlayerState,
                         reason: AgoraMediaPlayerReason) {
    DispatchQueue.main.async { [weak self] in
        guard let self = self, let current = self.player,
              (playerKit as AnyObject) === (current as AnyObject) else { return }
        switch state {
        case .openCompleted:
            // 明确设置首次模式，成功后标记媒体已打开，检查播放门控。
            guard current.setPlayMode(mode: .original) == 0 else { return }
        case .playing:
            // 确认播放，开放当前会话的进度／音高输入。
            break
        case .paused:
            // 暂停输入，保留当前模型和分数。
            break
        case .playBackCompleted, .playBackAllLoopsCompleted:
            // 停止时间及音高输入，保留最终已结算分数。
            break
        case .failed:
            // 终止当前歌曲，取消资料准备并释放播放器。
            break
        default: break
        }
    }
}
```

SDK 状态回调转主线程并匹配当前 player；每次重新播放／切歌使用新会话，忽略旧对象回调。为打开操作和播放状态确认增加超时。

### 9.2 首次播放门控

媒体已打开、资料结束且模型／降级 UI 已同步安装、页面允许播放后，才首次 `play()`。不要先异步排队安装模型，随即标记资料已就绪。

Demo 的 [TMEPlaybackGate](../Demo/Demo/Other/Utils/TMEPlaybackGate.swift) 提供 `mediaOpened()`、`resourcesReady()`、`resourcesFailed()`、`stop()` 与单次 `onStart`，属于 Demo 业务源码，不能仅靠 `import AgoraLyricsScore` 获得。

| 条件 | 动作 |
| --- | --- |
| 仅媒体打开，资料未结束 | 等待 |
| 仅模型安装完成，媒体未打开 | 等待 |
| 媒体打开且模型已安装 | `play()` 一次，允许评分 |
| 媒体打开且资料失败／仅歌词，页面已关闭评分 | 业务允许时 `play()` 一次，不启用评分 |
| 媒体失败／预加载失败 | 终止歌曲，不按资料失败放行 |
| 后台／中断／退出 | 不自动首播；恢复前由业务确认继续 |

当前 TME Demo 还用 `allowsAutomaticStart`／`pendingMode` 处理准备期间进入后台、设置页等情况。门控不负责请求超时和页面前台状态，接入方需补充这些条件。

`play()` 返回 `0` 表示操作接受。当前 Demo 部分状态在同步返回成功后更新；业务若需要以实际播放为准，应等 `.playing` 后启用进度／音高输入。

### 9.3 向频道发布歌曲音轨

本机能听见歌曲不代表远端能收到。需要远端听到伴奏时，在 player 创建后更新频道选项：

```swift
let publish = AgoraRtcChannelMediaOptions()
publish.publishMicrophoneTrack = true
publish.publishMediaPlayerAudioTrack = true
publish.publishMediaPlayerId = Int(player.getMediaPlayerId())
guard rtc.updateChannel(with: publish) == 0 else { return }
```

麦克风音轨与播放器音轨分别控制。当前共用演唱页主要验证本地播放和评分，远端合唱／歌曲同步需要业务显式接线；可参考 [HostVC](../Demo/Demo/VC/HostVC.swift) 的发布字段。其余旧播放调用不作为本文接口基线。

### 9.4 播放控制和原唱／伴奏

| 操作 | 当前 Swift API |
| --- | --- |
| 原唱 | `player.setPlayMode(mode: .original)`，SDK 枚举值 `0` |
| 伴奏 | `player.setPlayMode(mode: .accompany)`，SDK 枚举值 `1` |
| 导唱 | `AgoraMusicPlayMode.leadsing`，SDK 枚举值 `2`；Demo 未暴露该按钮 |
| 暂停／继续 | `player.pause()`／`player.resume()` |
| 跳转 | `player.seek(toPosition: positionMs)` |
| 当前进度 | `player.getPosition()`，毫秒；负数表示无有效位置 |
| 停止 | `player.stop()` |

SDK 默认伴奏，首播需要原唱时显式设置 `.original`。手动切换调用 `setPlayMode`，成功返回 `0` 才更新按钮状态；暂停后 `resume()` 保留用户当前选择，不重复设置原唱。

Demo 的 `audioTrackIndex/audioTrack == 1` 表示业务 UI 的原唱状态，它不是 `AgoraMusicPlayMode` 的 rawValue。不要把它直接转成 SDK 枚举，也不再用左右声道／音轨索引替代 `setPlayMode`。

## 10. 共用内部评分：模型、真实进度、本地音高与结果

### 10.1 创建组件并安装模型

```swift
let karaokeView = KaraokeView(frame: container.bounds)
karaokeView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
container.addSubview(karaokeView)
karaokeView.delegate = self
container.layoutIfNeeded()

karaokeView.reset()
karaokeView.setLyricData(data: model, usingInternalScoring: true)
karaokeView.scoringEnabled = model.hasPitch
```

`container` 是业务已完成布局的 UIView，`model` 来自 MCC XML 或 TME 合并解析。主线程安装，确保组件有有效尺寸。`usingInternalScoring: true` 启用歌词组件内部算法，不是 RTC 自动启动评分。

无歌词时 `setLyricData(data: nil, usingInternalScoring: true)` 并关闭评分；仅歌词模型设 `scoringEnabled = false`。一首歌只安装一次模型，切歌时先 reset；不要每次时间更新都安装模型或重置分数。

### 10.2 持续输入毫秒进度

业务定时器在前台、当前 player 实际播放、模型已安装时执行：

```swift
let position = player.getPosition()
if position >= 0 {
    let raw = UInt(position)
    karaokeView.setProgress(progress: raw)
}
```

可以每 20ms 更新一次，以真实播放器时间为基准。当前 Demo 的 [ProgressProvider](../Demo/Demo/Other/Utils/ProgressProvider.swift) 每 20ms 递增、每约 1 秒读取播放器校准，配套 [GCDTimer](../Demo/Demo/VC/GCDTimer.swift) 使用。暂停 `pause()`、恢复 `resume()`、结束／切歌 `stop()`；使用前持有 provider 并设置 delegate。

当前共用页在传给组件前还执行 `raw > 250 ? raw - 250 : 0`，是 Demo 的 250ms 延迟对齐策略，不是 SDK 的时间单位或固定要求。上例先传真实位置；业务测量自己的采集／播放链路后再决定补偿，避免重复偏移。

### 10.3 从 RTC 提供本地演唱音高

在已有 RTC delegate 中合并：

```swift
func rtcEngine(_ engine: AgoraRtcEngineKit,
               reportAudioVolumeIndicationOfSpeakers speakers: [AgoraRtcAudioVolumeInfo],
               totalVolume: Int) {
    guard let pitch = speakers.first(where: { $0.uid == 0 })?.voicePitch else { return }
    DispatchQueue.main.async { [weak self] in
        guard let self = self, self.rtc === engine else { return }
        // 再校验捕获的歌曲代次仍有效、前台、正在播放、模型可计分。
        // 可先按当前 player 的有效位置更新 setProgress，再输入此帧音高。
        self.karaokeView.setPitch(speakerPitch: pitch, progressInMs: 0)
    }
}
```

`uid == 0` 是本地音量指示项，取 `voicePitch`，不是 `volume`、远端音高或资源 `p`。内部模式依赖 `setProgress` 的时间，因此这里 `progressInMs` 传 `0`。RTC 真实的零音高可交给组件处理；不要在缺少采样时伪造数据。暂停／后台／无评分时停止这路输入。

### 10.4 句分、累计分和满分

实现 `KaraokeDelegate`：

```swift
func onKaraokeView(view: KaraokeView, didFinishLineWith model: LyricLineModel,
                   score: Int, cumulativeScore: Int,
                   lineIndex: Int, lineCount: Int) {
    // score 是本句 0...100 分；cumulativeScore 已经累计，不要再次相加。
    let maximum = lineCount * 100
    // 用 cumulativeScore/maximum 更新累计成绩，用 score 展示句分。
    _ = maximum
}
```

`lineIndex` 从 0 开始。TME 显示行与计分行不同，满分使用回调里的 `lineCount * 100`，不要用所有 LRC 行的 `model.lines.count` 计算分母。内部 `scoringLines` 不是公开属性；iOS preparation 也不返回 Android 的 `scorableLineCount` 字段。

`ScoreEffectUI` 的 `LineScoreView`／`GradeView`／`IncentiveView` 可选，用来显示这些回调。当前内部评分使用 `ScoringMachine`；名称带 Ex 的 `ScoringMachineEx` 是组件另一条实现，不代表需要 MCCEx 依赖。

当前内部算法由持续进度及音高输入驱动结算。媒体完成回调本身不会调用一个 RTC 的“结算评分”接口；不要补造末帧音高或手算一份累计分。难度和补偿属于组件：`setScoreLevel(level:)`、`setScoreCompensationOffset(offset:)`，不是 MCC 接口。

### 10.5 拖动／跳过前奏先确认 seek

```swift
func onKaraokeView(view: KaraokeView, shouldSeekTo position: UInt) -> Bool {
    guard position <= UInt(Int.max) else { return false }
    // 业务先确认状态允许跳转；失败返回 false，保留歌词和已有分数。
    return player.seek(toPosition: Int(position)) == 0
}
```

按钮调用 `karaokeView.seek(to:)`，拖动启用 `karaokeView.lyricsView.draggable = true`。接受 seek 后，组件才同步调整歌词并重置跳转位置之后的分数，随后通知 `didDragTo`；此时校准业务进度提供器并保持原来的暂停／播放状态。

## 11. 两条业务流程怎样串起来

### MCC／音集协

1. 获得 token／权限，创建 RTC 并入会，用同一 RTC 初始化 MCC，注册唯一 delegate。
2. 查曲榜、榜单列表或搜索，从 `AgoraMusicCollection.musicList` 选出 `songCode`；需要时补查 simpleInfo。
3. 开始新歌曲会话，创建 MCC player，预加载并匹配本轮终态。
4. `getLyric(..., lyricType: 0)` → 下载 XML → 解析模型，确认 `hasPitch`。
5. 主线程安装模型或无评分状态，`openMedia`；收到当前 player 的 `.openCompleted` 后通过门控首次播放。
6. 实际播放期间输入真实进度和本地音高，使用 `KaraokeDelegate` 的句分／累计分更新页面。

### TME

1. 同样初始化 RTC／MCC，持有 parser、请求 Tracker 和 preparation。
2. `sendExtRequest(songs JSON)` → `onExtResponse` → `TMEParser.onSongs`，展示列表。
3. 保留选中的原始字符串 songId；详情页可手动查 song-info。
4. 转内部 songCode → 创建 player／预加载，匹配本轮请求和终态。
5. 并行打开内部编号和 `preparation.prepare(songId:)`；扩展回包先路由到 preparation，再交列表／手动详情解析器。
6. LRC/pitch 完成后同步安装模型，再标记资料就绪；与媒体打开和前台确认共同放行首播。
7. 同样输入进度／音高并展示内部评分；pitch 失败时只在明确降级后关闭评分继续。

当前启动页 [MainTestVC](../Demo/Demo/VC/MainVC/MainTestVC.swift) 在设置中切换音集协／TME，复用同一演唱面板和评分组件。兼容的 `TmeTestVC/TmeSingingVC` 可作额外参考；独立接入不需要照搬页面跳转或固定歌单。

## 12. 切歌、退出和错误处理

### 12.1 生命周期和释放顺序

单曲停止：先使会话代次失效 → 停止时间／音高输入和首播门控 → 取消 XML 下载／TME preparation 及超时 → 关闭歌曲音轨发布 → stop／destroy player → reset 歌词与评分。

```swift
// 仅当本业务之前启用了歌曲音轨发布时关闭。
let options = AgoraRtcChannelMediaOptions()
options.publishMediaPlayerAudioTrack = false
options.publishMediaPlayerId = Int(player.getMediaPlayerId())
_ = rtc.updateChannel(with: options)
_ = player.stop()
_ = mcc.destroyMusicPlayer(player)
```

退出整个 K 歌功能，且这些单例由当前功能独占时，再执行：

```swift
scoringPreparation.cancel()
songsRequest.clear()
_ = mcc.register(nil)
AgoraMusicContentCenter.destroy() // 必须先于 RTC destroy
_ = rtc.leaveChannel()
AgoraRtcEngineKit.destroy()
```

清理 player 后再销毁 MCC；业务持有的属性同时清空。已有 RTC／MCC 的应用按所有权释放，单纯返回列表或换歌曲不销毁共享单例。音集协／TME 切换先完整退出旧 manager，再创建新 manager，避免两个对象相互销毁全局服务。

XML URLSession task、播放器、请求 ID、初始化回调、音高回调都要隔离旧会话；只检查当前 songCode 不足以隔离“同一首歌重新播放”的旧回调。只删除本轮创建的临时目录，不清空整个应用缓存。

### 12.2 分阶段处理错误

| 阶段 | 检查与动作 |
| --- | --- |
| 权限／RTC／MCC | 权限结果、同步返回码、入会回调、账号和 token；失败停止初始化并重试 |
| 音集协列表／XML | requestId、songCode、`reason`、非空 URL、HTTP／解析结果和阶段超时 |
| TME 列表／详情 | 空 requestId、HTTP 状态、业务 code、字段类型、当前请求关联 |
| 编号转换／预加载 | 非负内部编号、requestId／内部 code、成功终态、业务超时 |
| 媒体 | open/play 返回码和状态回调；预加载／打开失败终止，不伪装资料降级 |
| 准备器 | `requestFailed`、`invalidSongInfo`、`invalidURL`、`downloadFailed`、`invalidFiles`、`timeout` |
| 评分／页面 | 模型可计分、正确布局、真实播放进度、本地 voicePitch、前台且会话有效 |

iOS preparation 的解析错误会归为 `invalidSongInfo`，其 `PreparationError` 没有 Android 的资源／HTTP 结构化附加字段。需要诊断细节时在 SDK 入口记录动作、HTTP 状态和阶段，不记录 token、证书、完整响应或带签名 URL。

Demo 的 TME 列表等待 20 秒、预加载和打开各 30 秒；音集协 manager 默认预加载 30 秒、歌词 URL 15 秒、打开 30 秒，共用页 XML 下载另有 30 秒等待。自有接入层为每阶段建立超时，并在完成、切歌／退出时取消，避免旧超时打断新播放。

## 13. 验证与源码索引

### 13.1 接入验收

真机确认两条曲库各自的歌曲列表／分页、歌曲信息、入会和授权、MCC XML 或 TME LRC/pitch 下载、实际音频播放、原唱／伴奏、歌词进度、本地音高、句分／累计分、暂停／继续／seek 均可用。需要远端伴奏时再单独验证播放器音轨发布。

覆盖媒体先打开／资料先完成、pitch 缺失／下载失败、快速切歌、同曲重播、后台中断和退出后的迟到回包。资料失败明确关闭评分；媒体失败终止；每首歌首次只播放一次。

仓库根目录可执行现有本地检查：

```bash
bash scripts/tests/shared_singing.sh
bash scripts/tests/mcc_manager.sh
bash scripts/tests/tme_manager.sh
bash scripts/tests/tme_public_component.sh
bash scripts/tests/tme_sdk_flow.sh
bash scripts/tests/internal_scoring_rtc_token.sh
bash scripts/tests/local_mcc_config.sh
```

无签名构建检查编译：

```bash
xcodebuild -workspace Demo/Demo.xcworkspace -scheme Demo -configuration Debug \
  -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
```

这些检查不替代线上账号、真机演唱和远端音轨验收。真机安装还需有效开发签名、包含设备的描述文件，以及手机上的开发者信任。本文不把编译／安装成功视作曲库或评分实测成功。

本文 28 个 Swift 代码块已补齐业务属性和方法作用域，用本地交付 SDK 及当前歌词组件完成类型检查；JSON 示例与本地链接也已检查。这只确认文中接口与模型衔接，不代表这些分步片段构成了完整业务页面。

### 13.2 API 与实现定位

| 来源 | 阅读入口 |
| --- | --- |
| 当前 RTC MCC／音乐播放器接口 | [AgoraMusicContentCenter.h](../Demo/Vendor/AgoraRtcEngine_iOS/libs/AgoraRtcKit.xcframework/ios-arm64_armv7/AgoraRtcKit.framework/Headers/AgoraMusicContentCenter.h) |
| 媒体播放器基础接口和状态回调 | [AgoraRtcMediaPlayerProtocol.h](../Demo/Vendor/AgoraRtcEngine_iOS/libs/AgoraRtcKit.xcframework/ios-arm64_armv7/AgoraRtcKit.framework/Headers/AgoraRtcMediaPlayerProtocol.h)、[AgoraRtcMediaPlayerDelegate.h](../Demo/Vendor/AgoraRtcEngine_iOS/libs/AgoraRtcKit.xcframework/ios-arm64_armv7/AgoraRtcKit.framework/Headers/AgoraRtcMediaPlayerDelegate.h) |
| 音集协预加载／歌词／播放 | [MccManager.swift](../Demo/Demo/Other/Utils/MccManager.swift) |
| TME 初始化／songs／映射／回包路由／播放 | [TmeManager.swift](../Demo/Demo/Other/Utils/TmeManager.swift) |
| 当前两曲库共用页／进度／评分接线 | [MainTestVC.swift](../Demo/Demo/VC/MainVC/MainTestVC.swift)、[MainView.swift](../Demo/Demo/View/MainView.swift) |
| TME 请求解析和返回模型 | [TMEParser.swift](../AgoraLyricsScore/Class/TME/TMEParser.swift)、[TMEParserModels.swift](../AgoraLyricsScore/Class/TME/TMEParserModels.swift) |
| 当前请求隔离／资料准备 | [TMEResponseTracker.swift](../AgoraLyricsScore/Class/TME/TMEResponseTracker.swift)、[TMEScoringPreparation.swift](../AgoraLyricsScore/Class/TME/TMEScoringPreparation.swift) |
| 歌词解析／组件接口／评分回调 | [KaraokeView.swift](../AgoraLyricsScore/Class/KaraokeView.swift)、[Events.swift](../AgoraLyricsScore/Class/Events.swift) |
| TME 资源合并及计分行 | [TMEToneParser.swift](../AgoraLyricsScore/Class/Other/TMEToneParser.swift) |
| TME 专项说明 | [TME iOS 接入参考](tme-ios-integration-guide.md)、[组件 TME 公共接口](../AgoraLyricsScore/TME.md) |

`MccManager`、`TmeManager`、`TMEPlaybackGate`、`ProgressProvider` 和 Demo 页面属于业务封装，不是 RTC SDK 或歌词 Pod 的公开符号。已有 RTC 的应用参考接线，复用自己的对象和 token 服务；需要复制辅助代码时，把文件及其依赖加入自己的 target。
