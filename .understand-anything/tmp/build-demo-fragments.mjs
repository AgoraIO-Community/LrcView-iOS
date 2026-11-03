import fs from 'node:fs';
const base=JSON.parse(fs.readFileSync('.understand-anything/intermediate/batches.json'));
const allFiles=new Set(base.batches.flatMap(b=>b.files.map(f=>f.path)));
const summaries={
 'TestMockScoring.swift':'模拟音高命中与播放进度，验证内部评分机逐句和累计分数回调。',
 'TestMockScoringByLogFile.swift':'读取历史演唱日志并向评分机重放音高与进度，检查实际样本的逐句评分行为。',
 'TestScoringMachine.swift':'验证旧版评分机的行索引、累计分数、音高绘制坐标、倍频处理和音高命中。',
 'TestScoringMachineEx.swift':'验证扩展评分机的绘制坐标、音高归一化、分层评分与音符命中。',
 'TestTMEToneScoring.swift':'验证TME歌词只对可评分唱句回调、音符结束时间排他以及重叠音符行尾取最大值。',
 'project.pbxproj':'声明Demo构建目标、源文件、依赖框架、签名与编译设置，连接应用和歌词组件测试。',
 'Demo.xcscheme':'定义Demo的构建、运行、测试与性能分析方案。',
 'AppDelegate.swift':'应用启动时配置日志，并提供默认UIKit场景配置。',
 'Main.storyboard':'配置Demo主控制器与导航入口。',
 'LaunchScreen.storyboard':'声明应用启动画面的静态界面。',
 'Config.swift':'提供RTC/MCC配置包装和频道标识；账号字段委托给被排除的本地配置文件。',
 'localConfig.example.swift':'提供空值账号配置模板，说明RTC、MCC与扩展服务需要的字段。',
 'Demo-Bridging-Header.h':'通过导入OCVC.h向Swift Demo暴露Objective-C演示控制器。',
 'Info.plist':'配置应用身份、场景生命周期和麦克风访问提示。',
 'Extensions.swift':'扩展音频SDK状态描述、歌词文件类型和浮点保留位数，用于Demo显示与日志。',
 'Log.swift':'封装文件与控制台日志，统一Demo调试信息输出。',
 'AccessProvider.swift':'向配置的访问服务请求扩展音乐服务凭证，解析用户标识和令牌供MCCEx初始化。',
 'LyricsCutter.swift':'把副歌时间对齐到歌词行边界，并裁剪歌词与音高数据生成片段模型。',
 'MccManager.swift':'封装旧版RTC/MCC入会、预加载、歌词获取及音乐播放，通过委托传递本地音高和播放状态。',
 'MccManagerEx.swift':'封装MCCEx初始化、预加载与外部评分，向演唱界面转发原始音高与逐句分数。',
 'ProgressProvider.swift':'按20ms更新歌曲进度，每秒从播放器读数校准；支持暂停、恢复、定位与停止。',
 'SongSourceProvider.swift':'提供旧版MCC和MCCEx演示曲目，循环选择下一首歌曲。',
 'TmeManager.swift':'协调TME歌曲请求、原始字符串ID到内部歌码映射、预加载、资料准备与播放门控；授权麦克风后入会，筛选本地音高并隔离旧会话回调。',
 'TMEMicrophonePermissionGate.swift':'根据麦克风授权状态放行或请求权限，阻止重复弹窗并用代际编号忽略取消后的回调。',
 'TMEParser.swift':'在后台校验TME vendorId、动作、HTTP与业务状态并解码八类响应，主线程分发类型化委托。',
 'TMEParserModels.swift':'定义TME业务响应信封、歌曲详情、歌词地址、音高地址、分页列表和媒体结果的可解码模型。',
 'TMEPlaybackGate.swift':'等待媒体打开和资料成功或失败两个条件，只触发一次带评分或无评分播放；停止后禁止迟到事件启动。',
 'TMEResponseTracker.swift':'关联当前歌曲列表请求ID并消费一次，借助代际检查阻止回调重入后写入旧列表。',
 'TMEScoringPreparation.swift':'以原始songId发送song-info，匹配目标歌曲和LRC/pitch签名地址，下载到隔离临时目录后解析评分模型；取消任务并隔离旧代际回调。',
 'TmeSongCatalog.swift':'将歌曲响应映射为Demo曲目，保留原始字符串ID、名称与歌手，过滤空ID并限制前六首。',
 'lrc.lrc':'提供带时间戳的本地LRC歌词样本，供Demo歌词渲染和解析演示。',
 'SceneDelegate.swift':'连接UIKit窗口场景，保留应用进入前后台的生命周期扩展点。',
 'AudienceVC.swift':'观众端通过RTC数据流接收歌词URL、进度和演唱音高，下载歌词后同步KTV显示。',
 'AVPlayerTestVC.swift':'使用本地AVAudioPlayer播放音乐并以播放时间驱动歌词组件。',
 'CheckLyricVC.swift':'解析KRC与pitch文件并转换为绘制信息，检查歌词行和标准音高的时间对齐。',
 'SelectedLyricVC.swift':'输入MCCEx曲目编号并预加载，把下载的歌词与音高交给对齐检查界面。',
 'DownloadVC.swift':'演示歌词下载的添加、批量添加、取消与清空操作，展示每项进度和完成状态。',
 'EmitterVC.swift':'演示CoreAnimation粒子发射器的配置和启动停止效果。',
 'FirstToneHintViewTestVC.swift':'加载本地歌词并推进进度，演示第一音符等待提示。',
 'GCDTimer.swift':'按名称管理DispatchSource定时器，支持秒级和毫秒级倒计时与销毁。',
 'HostVC.swift':'主播端播放MCC歌曲并计算分数，通过RTC数据流向观众广播歌词URL、进度和音高。',
 'IncentiveVC.swift':'演示评分激励动画效果和触摸触发。',
 'LyricLabelVC.swift':'演示歌词文字填充与高亮标签效果。',
 'LyricsTestVC.swift':'连接旧版RTC/MCC，下载歌词并持续输入进度与音高，展示歌词和评分。',
 'MainTestVC.swift':'旧版MCC演唱入口，协调歌曲来源、歌词下载、播放、进度补偿与内部评分，支持切歌和参数设置。',
 'TmeSingingVC.swift':'显示TME歌词、资料状态和分数；将本地音高送入KaraokeView，用20ms进度及Demo的250ms对齐驱动内部评分。',
 'TmeTestVC.swift':'TME歌曲列表入口，启动管理器获取曲目，选歌后切换到演唱界面并绑定播放会话。',
 'MainTestVCEx.swift':'MCCEx演唱入口，使用外部评分回调与LineScoreRecorder汇总分数，协调播放、偏移、定位与参数设置。',
 'MainTestVCEx+Debug.swift':'记录MCCEx音高回调时间间隔、进度变化和非法音高，辅助排查同步问题。',
 'MiniSizeVC.swift':'演示紧凑布局下的歌词与评分，支持播放控制、参数设置和动态界面更新。',
 'NoLyricsTestVC.swift':'演示无歌词模型时KaraokeView的占位提示。',
 'OCVC.h':'声明Objective-C演示控制器，提供Swift组件的混合语言接入入口。',
 'OCVC.m':'从Objective-C使用KaraokeView与评分效果UI，验证跨语言展示和委托接口。',
 'ParamSetVC.swift':'提供歌词、评分和布局参数选择界面，将修改结果通过委托交回演唱页面。',
 'ParamSetVC+Info.swift':'定义歌词和评分界面的参数模型，以及十六进制颜色转换辅助方法。',
 'ProfileVC.swift':'持续输入本地样本歌词进度和随机音高，用于评估渲染性能。',
 'QiangChangVC.swift':'演示抢唱场景的歌曲切换、歌词拖动、进度广播和逐句评分显示。',
 'ScoreAniVC.swift':'保留分数动画演示控制器入口。',
 'SearchVC.swift':'展示MCC歌曲查询结果，通过列表选择委托返回内部歌码。',
 'SongListVC.swift':'展示歌曲名称、歌手与编号，选择后向业务委托返回曲目。',
 'ViewTestVC.swift':'逐项切换歌词与评分视图样式参数，重载样本模型检查渲染效果。',
 'DownloadView.swift':'展示下载任务列表与状态，向控制器转发添加、取消和清空操作。',
 'KTVView.swift':'组合KaraokeView、单句分数、累计分数与激励动画形成KTV界面。',
 'LyricsFileCheckView.swift':'绘制标准音高与歌词行时间轴，并通过滚动和选行回调协助检查对齐。',
 'MainView.swift':'组合演唱控件和评分组件，转发播放控制操作并应用歌词、评分与布局参数。',
 'ViewController.swift':'Demo总导航入口，按测试功能创建控制器，包含TME歌曲列表、旧版演唱和组件展示。',
 'Podfile':'声明Demo本地歌词组件、测试目标及音频SDK等CocoaPods依赖。',
 'TME_SCORING.md':'说明已有RTC/MCC/播放器中接入TME资料准备、播放门控和内部评分的最小步骤。',
 'README.md':'提供完整TME用法、八类业务响应解析、LRC/pitch模型转换、资料与播放协同、音高进度输入和逐句评分回调，以及旧版接口说明。',
 'DownloaderManagerBehavior.swift':'用同步失败下载器验证失败任务移除后可以立即重新下载。',
 'DownloadTemporaryFileBehavior.swift':'验证下载临时目录隔离、文件截断、名称安全、归档唯一文件选择和歌词缓存失败行为。',
 'TMEMicrophonePermissionGateTests.swift':'验证已授权与拒绝直接返回、请求去重、取消后的旧授权回调失效以及主线程完成。',
 'TMEParserTests.swift':'验证八类TME响应正确分发、主线程回调、HTTP/业务错误与不支持动作。',
 'TMEPlaybackGateTests.swift':'验证媒体与资料到达顺序独立、只启动一次、无评分降级和停止后的迟到事件隔离。',
 'TMEResponseTrackerTests.swift':'验证请求ID匹配、重复消费拒绝和回调重入后旧结果失效。',
 'TMEScoringPreparationTests.swift':'模拟网络资源验证原始ID请求、目标歌曲与LRC选择、签名查询保留、下载解析失败及取消隔离。',
 'TmeSongCatalogTests.swift':'验证歌曲目录保留字符串ID、限制六首、处理错误信封并解码歌曲版权与资源资料。'
};
const keyFunctions={
 'TmeManager.start':'检查配置并授权麦克风，已有MCC时刷新列表，否则启动RTC。',
 'TmeManager.startRtc':'创建RTC引擎并以生成的令牌入会，开启200ms音量和音高回调。',
 'TmeManager.initializeMcc':'生成MCC令牌、绑定当前RTC引擎并注册回调，然后请求TME歌曲。',
 'TmeManager.requestSongs':'发送vendorId为2的songs请求并记录当前请求ID，失败时通知界面。',
 'TmeManager.select':'停止旧会话并为新歌创建播放器和门控；保留原始ID，映射内部歌码并预加载。',
 'TmeManager.togglePlayback':'仅在播放器与门控就绪后暂停或恢复播放，并通知界面同步进度状态。',
 'TmeManager.stopSong':'递增播放会话编号，取消计分资料和门控，停止并销毁播放器，清除选歌状态。',
 'TmeManager.stop':'取消权限请求，停止歌曲并销毁MCC和RTC引擎。',
 'TmeManager.notify':'派发到主线程并核对会话代际与委托对象，阻止旧回调污染新页面。',
 'TmeManager.onExtResponse':'优先把当前song-info响应交给资料准备器，其余响应进入TME业务解析器。',
 'TmeManager.onPreLoadEvent':'核对请求与歌码；预加载成功后以原始ID准备资料并打开媒体，播放打开错误单独失败。',
 'TmeManager.onSongs':'消费当前请求后将前六首有效歌曲映射为TmeSong，委托回调期间再次检查代际。',
 'ProgressProvider.start':'启动20ms定时更新，每秒读取播放器位置校准并广播新进度。',
 'TMEMicrophonePermissionGate.authorize':'已授权或拒绝时直接完成，未确定时请求一次权限并忽略已取消代际的回调。',
 'TMEParser.parse':'在后台串行队列解码响应，并在主线程向对应类型委托或错误回调派发。',
 'TMEParser.body':'先检查业务状态code，再解码泛型响应信封，保留业务错误优先级。',
 'TMEParser.decode':'校验vendorId、八类actionType及HTTP状态，再选择对应可解码模型。',
 'TMEScoringPreparation.prepare':'取消旧准备任务后用原始字符串songId发送song-info并记录请求代际。',
 'TMEScoringPreparation.handleResponse':'匹配当前一次性请求，交给TMEParser解析song-info并拒绝陈旧响应。',
 'TMEScoringPreparation.cancel':'更换解析器并清除委托，递增代际、取消两个下载、删除本会话临时目录。',
 'TMEScoringPreparation.download':'下载资源并验证HTTP状态，保存临时文件；LRC与pitch齐备后按音高文件在前调用模型解析。',
 'TMEScoringPreparation.finish':'清除已完成任务状态或取消失败任务，然后统一返回模型或准备错误。',
 'TMEScoringPreparation.onSongInfo':'匹配原始songId与非空LRC和pitch地址，验证HTTP URL，创建隔离临时目录并启动下载。',
 'TmeSongCatalog.parse':'检查HTTP和业务错误后解码歌曲列表，过滤空ID并映射前六首曲目。',
 'TmeSingingVC.viewWillDisappear':'退出时停止进度、重置歌词和评分视图，并停止当前歌曲资源。',
 'TmeTestVC.viewDidLoad':'配置歌曲列表界面并绑定管理器，开始权限、入会和歌曲获取流程。',
 'TmeSingingVC.onKaraokeView':'接收逐句分数与累计分数，展示当前句得分和可评分句数乘100的总分。',
 'TMEPlaybackGate.mediaOpened':'记录媒体打开完成并尝试与计分资料结果汇合后启动。',
 'TMEPlaybackGate.resourcesReady':'锁定带评分播放结果并尝试启动，已有结果时保持原决定。',
 'TMEPlaybackGate.resourcesFailed':'锁定无评分播放结果并尝试启动，已有结果时保持原决定。',
 'TMEPlaybackGate.startIfReady':'媒体已打开且资料有结果时只触发一次播放；停止或已触发时拒绝重复启动。',
 'TMEPlaybackGate.stop':'关闭播放门控并清除启动闭包，忽略后续迟到事件。',
 'TMEResponseTracker.deliverIfCurrent':'消费当前请求并向业务提供代际核对闭包，回调重入后旧结果不可继续写入。',
 'TMEMicrophonePermissionGate.cancel':'递增授权代际并清除等待状态，后续旧权限回调无法启动RTC。',
 'LyricsCutter.handleFixTime':'检查副歌范围并寻找最接近的歌词起止边界，返回可裁剪区间。',
 'LyricsCutter.cut':'按起止行裁剪歌词和区间内音高，更新模型前奏与总时长。',
 'AccessProvider.fetchAccessData':'请求访问服务并校验JSON错误码，缓存扩展服务用户ID和令牌。',
 'GCDTimer.scheduledMillisecondsTimer':'按名称创建毫秒倒计时任务，递减剩余时间并按配置销毁。',
 'GCDTimer.scheduledSecondsTimer':'按名称创建秒级倒计时任务，每秒通知并在倒计时结束后销毁。'
};
const notes={
 start:'启动当前演示流程或资源调度。', setupUI:'创建并布局当前页面的展示控件。',setupViews:'创建歌曲列表与播放操作界面。',viewDidLoad:'初始化页面并连接演示数据和委托。',commonInit:'连接界面事件、组件委托与播放资源。',createData:'构建当前界面的选项和演示数据。',updateView:'将设置参数应用到歌词、评分与布局。',buttonTap:'处理按钮动作并更新演示状态或转交委托。',mainView:'处理播放、暂停、切歌、定位及参数设置。',setLyricToView:'将准备好的歌词模型设置到演唱视图。',onLyricsFileDownloadCompleted:'检查下载结果并解析模型，更新歌词显示和后续播放流程。',onPreloadMusic:'检查预加载资料并设置歌词或继续媒体准备。',onLineScore:'接收外部逐句分数并更新累计分数显示。',onPitch:'把音高输入转交歌词评分组件。',onLyricResult:'检查歌词资源地址并启动后续下载或解析。',rtcEngine:'处理RTC事件并向演示界面转发音高或频道状态。',AgoraRtcMediaPlayer:'处理媒体状态变化并更新播放就绪或结束状态。',onPreLoadEvent:'处理歌曲预加载状态并向当前业务委托报告成功或错误。',tableView:'根据列表索引呈现数据或处理选中项。',onKaraokeView:'处理歌词行结束或定位事件并更新分数和播放进度。',progressProvider:'接收平滑歌曲进度并驱动歌词与评分显示。',tmeManager:'接收TME状态、模型或音高并同步演唱界面。',genValue:'在可选参数值中循环选择下一项。',configCell:'按参数类型配置列表单元格文字和当前数值。',update:'按列表项循环更新歌词、评分或布局参数。',loadLyrics:'解析歌词和音高文件并显示对齐检查信息。',convertPitchDrawInfos:'把标准音高时间和时长转换成时间轴绘制矩形。',convertLyricDrawInfos:'把歌词行和音符转换成检查界面的时间轴绘制信息。',parsePitch:'解码音高JSON用于歌词与音高时间对齐检查。',downloadViewDidTapAction:'处理单个或批量歌词下载、取消和清空操作。',onLyricsFileDownloadProgress:'更新指定下载任务的进度显示。',mccPlay:'开始音乐播放并以定时器持续驱动歌词进度。',initMCC:'绑定RTC引擎初始化音乐内容中心并注册播放器回调。',joinChannel:'设置RTC角色并加入演示频道。',initEngine:'创建用于演示音频和音高输入的RTC引擎。',initMccEx:'配置扩展音乐供应商和评分服务并启动初始化。',initRtcEngine:'创建扩展音乐服务绑定的RTC音频引擎。',resversePlayMode:'在原唱与伴奏播放模式之间切换并检查返回值。',setDrawInfo:'渲染歌词行与标准音高的时间轴绘制信息。',initAudioPlayer:'打开本地音频文件并准备播放。',showAlertVC:'提示初始化或权限获取失败并提供返回操作。',showInitializationError:'主线程提示RTC或音乐中心初始化失败。',readFromFile:'解析历史日志中的播放进度与演唱音高形成重放样本。',goTest:'加载歌词并重放日志记录的音高和进度。',touchesBegan:'根据触摸操作推进样本进度或展示评分效果。',createEmitterCell:'配置粒子图像、数量、寿命与发射行为。',updateLayer:'配置粒子发射器层的样式和动画参数。',main:'执行本文件的行为断言和边界测试。',startLoading:'用受控资源数据模拟HTTP响应，记录下载URL用于断言。',requireThrows:'断言指定操作抛出错误。',logOnPitchInvokeGap_debug:'记录音高回调的时间间隔供同步问题排查。',colorWithHex:'将十六进制颜色和透明度转换为UIColor。',application:'配置应用启动日志或默认场景。',reset:'重置组件并加载演示样本歌词。'
};
function maskSource(s){return s.replace(/#*"""[\s\S]*?"""#*|#*"(?:\\.|[^"\\])*"#*|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,m=>m.replace(/[^\n]/g,' '));}
function supplemental(source){
 const s=maskSource(source);const defs=[];const re=/^[ \t]*(?:(?:@[\w.]+(?:\([^\n]*\))?|final|private|fileprivate|internal|public|open|static|class|override|required|convenience|mutating|nonmutating)\s+)*(class|struct|enum|protocol|extension|func)\s+([A-Za-z_][A-Za-z0-9_]*)([^\n]*)/gm;let m;
 while((m=re.exec(s))){const begin=m.index;let brace=s.indexOf('{',begin);if(brace<0)continue;const nl=s.slice(begin,brace);if(m[1]==='func'&&(/\n\s*(?:func|extension|class|struct|enum|protocol)\b/.test(nl)))continue;let depth=1,end=brace+1;for(;end<s.length&&depth;end++){if(s[end]==='{')depth++;else if(s[end]==='}')depth--;}
 if(depth)continue;const line=1+s.slice(0,begin).split('\n').length-1;const endLine=1+s.slice(0,end).split('\n').length-1;
 defs.push({kind:m[1],name:m[2],start:begin,end,line,endLine,signature:source.slice(begin,brace).trim(),body:source.slice(brace,end)});
 }
 for(const d of defs){d.owner=defs.filter(t=>['class','struct','enum','protocol','extension'].includes(t.kind)&&t.start<d.start&&t.end>=d.end).sort((a,b)=>b.start-a.start)[0];}
 return defs;
}
function fnSummary(d){
 const owner=d.owner?.name||''; const key=owner+'.'+d.name;
 if(keyFunctions[key])return keyFunctions[key];
 if(owner==='TmeManager'&&d.name==='rtcEngine'&&d.signature.includes('reportAudio'))return '仅选择uid为0的本地voicePitch，在主线程核对会话、评分和播放状态后转发。';
 if(owner==='TmeManager'&&d.name==='rtcEngine'&&d.signature.includes('didJoinChannel'))return 'RTC入会成功后在主线程初始化MCC，并避免重复初始化。';
 if(owner==='TmeManager'&&d.name==='AgoraRtcMediaPlayer')return '核对当前播放器对象；媒体打开后触发门控，异步失败取消准备并单独提示播放错误。';
 if(owner==='TmeSingingVC'&&d.name==='tmeManager'){
  if(d.signature.includes('didPrepare'))return '模型成功时启用KaraokeView内部评分；失败时停止进度并隐藏歌词与分数显示。';
  if(d.signature.includes('didChangePlayback'))return '播放时启动或恢复平滑进度，暂停时暂停进度，更新播放按钮。';
  if(d.signature.includes('didFailPreparation'))return '显示请求、资料、URL、下载或解析失败原因并标明无评分播放状态。';
  if(d.signature.includes('didUpdateResource'))return '按请求、歌词下载、音高下载与解析阶段更新界面状态。';
  if(d.signature.includes('didReceivePitch'))return '有模型且正在播放时，将本地演唱音高送入KaraokeView，progressInMs为0表示使用内部当前进度。';
 }
 if(owner==='TmeSingingVC'&&d.name==='progressProvider')return '仅在有模型且播放中输入歌词进度；Demo在大于250ms时减去250ms进行对齐。';
 if(owner==='TmeSingingVC'&&d.name==='progressProviderGetPlayerPosition')return '读取TME音乐播放器的毫秒位置，供进度提供器每秒校准。';
 if(owner==='TmeTestVC'&&d.name==='tableView'&&d.signature.includes('didSelectRowAt'))return '选择曲目后创建TmeSingingVC，转移管理器委托并按原始TME曲目开始预加载。';
 if(d.name.startsWith('test'))return '验证'+d.name.slice(4).replace(/([a-z])([A-Z])/g,'$1 $2')+'场景，断言模型、状态或回调结果符合预期。';
 return notes[d.name]||('执行'+d.name+'，服务于'+(summaries[currentName]||'当前演示流程'));
}
let currentName='';
const selected=Number(process.argv[2]);
for(const b of base.batches.filter(b=>b.batchIndex===selected)){
 const extract=JSON.parse(fs.readFileSync('.understand-anything/tmp/ua-file-extract-results-'+b.batchIndex+'.json'));
 if(!extract.scriptCompleted||extract.results.length!==b.files.length)throw Error('结构提取不完整');
 const nodes=[],edges=[];const addEdge=(source,target,type)=>{if(source===target)return;edges.push({source,target,type,direction:'forward',weight:({contains:1,imports:.7,calls:.8,implements:.9,depends_on:.6,tested_by:.5,configures:.6,documents:.5,related:.5})[type]});};
 const funcs=[];
 for(const f of b.files){
  const metric=extract.results.find(r=>r.path===f.path);currentName=f.path.split('/').pop();let type=f.fileCategory==='config'?'config':f.fileCategory==='docs'?'document':'file';
  let summary=summaries[currentName];if(!summary&&currentName==='contents.xcworkspacedata')summary='定义Xcode工作空间中的项目引用，供Demo与依赖一起构建。';
  if(!summary&&currentName==='Contents.json')summary='配置'+f.path.split('/').at(-2)+'资源的设备类型与显示倍率，供Demo界面加载颜色或图片。';
  if(!summary)throw Error('缺少摘要 '+f.path);
  const tags=f.path.includes('Tests/')||f.path.includes('scripts/tests/')?['测试','回归验证','评分'] : f.path.includes('TME')||f.path.includes('Tme')?['TME','演唱','评分'] :type==='config'?['配置','界面资源','iOS']:type==='document'?['文档','接入说明','TME']:['Demo','iOS','歌词'];
  nodes.push({id:type+':'+f.path,type,name:currentName,filePath:f.path,summary,tags,complexity:metric.nonEmptyLines>200?'complex':metric.nonEmptyLines>=50?'moderate':'simple'});
  for(const p of b.batchImportData[f.path]||[])addEdge(type+':'+f.path,'file:'+p,'imports');
  if(f.language!=='swift')continue;
  const source=fs.readFileSync(f.path,'utf8');const defs=supplemental(source);
  const classNames=new Set();const nameCount=new Map();
  for(const d of defs){
   if(d.kind==='extension')continue;
   if(d.kind==='func'){
    const critical=keyFunctions[(d.owner?.name||'')+'.'+d.name]||d.owner?.name==='TmeSingingVC'&&['progressProvider','progressProviderGetPlayerPosition','tmeManager'].includes(d.name)&&(/didReceivePitch|didUpdate progressInMs|GetPlayerPosition/.test(d.signature));
    if(d.owner?.kind==='protocol'||d.endLine-d.line+1<10&&!critical)continue;
    const root=(d.owner?.name||'')+'.'+d.name;const n=(nameCount.get(root)||0)+1;nameCount.set(root,n);
    const labels=[...d.signature.matchAll(/(?:\(|,)\s*([\w]+)\s+(?:[\w]+)\s*:/g)].map(m=>m[1]);
    const name=(d.owner?.name?d.owner.name+'.':'')+d.name+(labels.length?'('+labels.join(':')+':)':'')+(n>1?'@'+d.line:'');
    const node={id:'function:'+f.path+':'+name,type:'function',name,filePath:f.path,lineRange:[d.line,d.endLine],summary:fnSummary(d),tags:[tags[0],'函数',d.name.startsWith('test')?'回归验证':'业务流程'],complexity:d.endLine-d.line>80?'complex':d.endLine-d.line>30?'moderate':'simple'};nodes.push(node);addEdge('file:'+f.path,node.id,'contains');funcs.push({...d,filePath:f.path,node});
   }else if(d.endLine-d.line+1>=20||d.kind==='protocol'&&d.body.split('func ').length>2){
    const name=(d.owner&&d.owner.kind!=='extension'?d.owner.name+'.':'')+d.name;if(classNames.has(name))continue;classNames.add(name);
    const node={id:'class:'+f.path+':'+name,type:'class',name,filePath:f.path,lineRange:[d.line,d.endLine],summary:d.kind==='protocol'?'定义'+d.name+'的委托事件契约，连接相关业务组件。':summary,tags:[tags[0],d.kind==='protocol'?'协议':'类型定义','业务组件'],complexity:d.endLine-d.line>200?'complex':d.endLine-d.line>50?'moderate':'simple',languageNotes:'Swift '+d.kind+'定义；由源码补充结构，行号对应当前工作区。'};nodes.push(node);addEdge('file:'+f.path,node.id,'contains');
   }
  }
 }
 const pathBySymbol=new Map();
 for(const p of allFiles){if(!p.endsWith('.swift'))continue;const stem=p.split('/').pop().replace('.swift','');if(!pathBySymbol.has(stem))pathBySymbol.set(stem,p);}
 for(const f of b.files.filter(f=>f.language==='swift')){
  const source=fs.readFileSync(f.path,'utf8');const prod=f.path.startsWith('scripts/tests/')||f.path.includes('/Tests/');
  for(const [symbol,path] of pathBySymbol){if(path===f.path||path.includes('/Tests/')||path.startsWith('scripts/tests/'))continue;if(symbol==='Log'&&f.path.startsWith('Demo/'))continue;if(new RegExp('\\b'+symbol.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b').test(maskSource(source)))addEdge(prod?'file:'+path:'file:'+f.path,prod?'file:'+f.path:'file:'+path,prod?'tested_by':'depends_on');}
  if(f.path.startsWith('Demo/')&&/\bLog\s*\./.test(maskSource(source)))addEdge('file:'+f.path,'file:Demo/Demo/Other/Log/Log.swift','depends_on');
  if(/\bTmeSong\b/.test(maskSource(source)))addEdge('file:'+f.path,'file:Demo/Demo/Other/Utils/TmeSongCatalog.swift','depends_on');
  if(/\b(?:TMEAPIStatus|TMEAPIEnvelope|TMESongsResult|TMESongDetail|TMESongInfoResult)\b/.test(maskSource(source))&&f.path!=='Demo/Demo/Other/Utils/TMEParserModels.swift')addEdge('file:'+f.path,'file:Demo/Demo/Other/Utils/TMEParserModels.swift','depends_on');
  if(/\bKaraokeDelegate\b/.test(maskSource(source))&&allFiles.has('AgoraLyricsScore/Class/Events.swift'))addEdge('file:'+f.path,'file:AgoraLyricsScore/Class/Events.swift','depends_on');
 }
 for(const fn of funcs){
  for(const target of funcs.filter(t=>t.filePath===fn.filePath&&t.owner?.name===fn.owner?.name&&t.name!==fn.name))if(new RegExp('\\b'+target.name+'\\s*\\(').test(maskSource(fn.body)))addEdge(fn.node.id,target.node.id,'calls');
  for(const [symbol,path] of pathBySymbol){if(path===fn.filePath||path.includes('/Tests/')||path.startsWith('scripts/tests/')||symbol==='Log')continue;if(new RegExp('\\b'+symbol.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*\\.\\s*\\w+\\s*\\(').test(maskSource(fn.body)))addEdge(fn.node.id,'file:'+path,'calls');}
  const receivers={karaokeView:'AgoraLyricsScore/Class/KaraokeView.swift',progressProvider:'Demo/Demo/Other/Utils/ProgressProvider.swift',scoringPreparation:'Demo/Demo/Other/Utils/TMEScoringPreparation.swift',playbackGate:'Demo/Demo/Other/Utils/TMEPlaybackGate.swift',microphonePermission:'Demo/Demo/Other/Utils/TMEMicrophonePermissionGate.swift',responseParser:'Demo/Demo/Other/Utils/TMEParser.swift',songsRequest:'Demo/Demo/Other/Utils/TMEResponseTracker.swift',lyricsFileDownloader:'AgoraLyricsScore/Class/Downloader/LyricsFileDownloader.swift',mainView:'Demo/Demo/View/MainView.swift'};
  if(['TmeTestVC','TmeSingingVC'].includes(fn.owner?.name))receivers.manager='Demo/Demo/Other/Utils/TmeManager.swift';
  if(fn.owner?.name==='MainTestVC')receivers.mccManager='Demo/Demo/Other/Utils/MccManager.swift';
  if(['MainTestVCEx','SelectedLyricVC'].includes(fn.owner?.name))receivers.mccManager='Demo/Demo/Other/Utils/MccManagerEx.swift';
  if(fn.owner?.name==='TMEScoringPreparation')receivers.parser='Demo/Demo/Other/Utils/TMEParser.swift';
  for(const [receiver,path] of Object.entries(receivers))if(allFiles.has(path)&&path!==fn.filePath&&new RegExp('\\b'+receiver+'\\??\\.\\s*\\w+\\s*\\(').test(maskSource(fn.body)))addEdge(fn.node.id,'file:'+path,'calls');
 }
 const docTargets=['Demo/Demo/Other/Utils/TMEParser.swift','Demo/Demo/Other/Utils/TMEParserModels.swift','Demo/Demo/Other/Utils/TMEScoringPreparation.swift','Demo/Demo/Other/Utils/TMEPlaybackGate.swift','Demo/Demo/Other/Utils/TmeManager.swift','Demo/Demo/VC/MainVC/TmeSingingVC.swift','AgoraLyricsScore/Class/KaraokeView.swift','AgoraLyricsScore/Class/Parsers/TMEToneParser.swift'];
 for(const f of b.files.filter(f=>f.fileCategory==='docs'))for(const p of docTargets.filter(p=>allFiles.has(p)))addEdge('document:'+f.path,'file:'+p,'documents');
 if(selected===12){for(const p of ['Demo/Demo/Other/Utils/TmeManager.swift','Demo/Demo/Other/Utils/MccManager.swift','Demo/Demo/Other/Utils/MccManagerEx.swift','Demo/Demo/Other/Utils/AccessProvider.swift'])addEdge('file:Demo/Demo/Config.swift','file:'+p,'configures');addEdge('config:Demo/Demo/Info.plist','file:Demo/Demo/Other/Utils/TMEMicrophonePermissionGate.swift','configures');addEdge('file:Demo/Demo/Demo-Bridging-Header.h','file:Demo/Demo/VC/OCVC.h','depends_on');}
 const seen=new Set();const unique=edges.filter(e=>{const k=e.source+'|'+e.type+'|'+e.target;if(seen.has(k))return false;seen.add(k);return true;});
 let parts=Math.ceil(Math.max(nodes.length/60,unique.length/120));let chunks=[];
 for(;;parts++){
  const paths=b.files.map(f=>f.path).sort();const size=Math.ceil(paths.length/parts);chunks=[];
  for(let i=0;i<paths.length;i+=size){const pathSet=new Set(paths.slice(i,i+size));const ns=nodes.filter(n=>pathSet.has(n.filePath));const ids=new Set(ns.map(n=>n.id));chunks.push({nodes:ns,edges:unique.filter(e=>ids.has(e.source))});}
  const orphan=unique.filter(e=>!nodes.some(n=>n.id===e.source));if(orphan.length)chunks[0].edges.push(...orphan);
  if(chunks.every(c=>c.nodes.length<=60&&c.edges.length<=120)||parts>=paths.length)break;
 }
 const ids=new Set(nodes.map(n=>n.id));for(const e of unique){for(const id of [e.source,e.target])if(!ids.has(id)&&!id.startsWith('file:'))throw Error('未知节点 '+id);if(e.source===e.target||!Number.isFinite(e.weight))throw Error('非法关系');}
 for(let i=0;i<chunks.length;i++){const p='.understand-anything/intermediate/batch-'+selected+(chunks.length>1?'-part-'+(i+1):'')+'.json';fs.writeFileSync(p,JSON.stringify(chunks[i],null,2)+'\n');}
 console.log(JSON.stringify({batch:selected,files:b.files.length,nodes:nodes.length,edges:unique.length,parts:chunks.length,imports:unique.filter(e=>e.type==='imports').length}));
}
