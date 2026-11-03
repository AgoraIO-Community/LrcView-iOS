const fs = require('fs');
const path = require('path');
const scan = JSON.parse(fs.readFileSync('.understand-anything/intermediate/batches.json','utf8'));
const base = 'AgoraLyricsScore/Class/';
const F = p => p.startsWith('AgoraLyricsScore/') || ['745012-new.xml','AgoraLyricsScore.podspec'].includes(p) ? p : base+p;
const records = {};
function record(p, summary, tags, defs=[]) {records[F(p)]={summary,tags,defs};}
const C=(name,start,end,summary)=>[name,start,end,summary,'class'];
const M=(name,start,end,summary)=>[name,start,end,summary,'function'];
record('745012-new.xml','《十年》的逐字 XML 歌词样本，包含句子、音符开始结束秒数、语言及参考音高，可用于检查旧 XML 解析与时间同步。',['歌词样本','xml','参考音高']);
record('AgoraLyricsScore.podspec','定义歌词计分组件的 CocoaPods 包、Swift 与 C 源码范围、iOS 10 最低版本、Zip/日志依赖、资源包及需要宿主应用的单元测试。',['cocoapods','组件发布','构建配置']);
record('Al/Algorithm.c','默认 C 音准算法：把 Hz 转为半音尺度，按难度及补偿计算 0–100 分，并通过倍频或半频修正跨八度的人声音高。',['计分算法','c','八度补偿'],[
M('pitchToToneC',17,20,'将 Hz 按 55 Hz 基准和对数转换为非负半音尺度。'),M('calculedScoreC',22,53,'过滤无效音高、限制难度和补偿范围，按参考与人声半音差计算并裁剪 0–100 音符采样分。'),M('handlePitchC',60,95,'当参考与人声相差超过六个半音时，多次倍频或半频使二者靠近。'),M('resetC',97,100,'清零 C 算法持有的偏移累计状态。')]);
record('Al/Algorithm.h','暴露四个 C 算法入口，供 Swift 的音符评分和人声音高补偿封装调用。',['c','接口声明','计分算法']);
record('Downloader/DownloadedLyricsFile.swift','先读取下载临时文件，再尝试原子写入缓存；缓存失败仍返回已读歌词数据并附带 cacheError。',['下载','缓存','错误恢复'],[M('DownloadedLyricsFile.consume',14,28,'读取源文件数据并尝试创建缓存目录和原子写入，区分读取失败与可恢复的缓存失败。')]);
record('Downloader/Downloader.swift','通过 URLSessionDataDelegate 流式下载单个文件到隔离临时目录，校验 HTTP 状态、完整写入数据并分发进度、完成或失败回调。',['下载','流式写入','http'],[
C('Downloader',15,106,'单文件下载对象，持有 URLSession、临时输出文件及下载生命周期回调。'),M('Downloader.download',41,71,'在后台创建 GET 请求并启动 URLSession 数据任务和对应运行循环。'),M('Downloader.stopDownloadSession',79,90,'按取消或正常结束方式停止会话，同时停止下载线程运行循环。'),M('Downloader.urlSession.didReceiveResponse',110,142,'拒绝非 200 HTTP 状态，创建并打开隔离临时文件，决定是否接受响应数据。'),M('Downloader.urlSession.didReceiveData',145,167,'完整写入响应数据，写入错误立即取消任务，按已接收长度回报下载进度。'),M('Downloader.urlSession.didComplete',170,187,'关闭输出流；失败清理临时文件，成功交付本地文件路径并释放会话。')]);
record('Downloader/DownloaderManager.swift','以完整 URL 为键管理并发 Downloader，拒绝重复下载并在完成、失败或取消时移除任务和回调。',['下载调度','去重','线程安全'],[
C('DownloaderManager',12,84,'使用读写锁字典持有下载对象，并允许注入下载器工厂进行行为测试。'),M('DownloaderManager.download',37,68,'检测 URL 重复下载，创建下载器并包装终态回调以移除任务。'),M('DownloaderManager.cancelTask',70,81,'移除指定 URL 的下载器，清空回调后取消网络任务。')]);
record('Downloader/DownloadTemporaryFile.swift','每次下载创建 UUID 隔离目录并规范化文件名，通过 OutputStream 处理部分写入，关闭或删除自己的临时目录。',['临时文件','流式写入','资源清理'],[
C('DownloadTemporaryFile',14,80,'拥有隔离临时目录和输出流的下载文件生命周期对象。'),M('DownloadTemporaryFile.init',26,37,'创建本次下载目录并提取文件名末段，避免服务器文件名携带路径。'),M('DownloadTemporaryFile.write',48,67,'循环推进输出缓冲区，处理输出流部分写入并抛出无进展或流错误。')]);
record('Downloader/Extentions.swift','提供下载缓存目录、URL 到歌词缓存名的映射及安全删除辅助函数，只清理指定下载根目录中的文件或请求子目录。',['下载工具','缓存路径','安全清理'],[
M('String.timeIntervalToMMSSFormat',12,23,'将秒级时间间隔按时长格式化为时分秒或分秒字符串。'),M('FileManager.createDirectoryIfNeeded',55,72,'检查路径是否为目录，缺失时创建并记录失败原因。'),M('FileManager.removeDownloadedItem',74,92,'标准化下载路径并验证它位于下载根目录内，再清理单文件或隔离子目录。')]);
record('Downloader/FileCache.swift','管理本地歌词缓存的最大文件数和八小时默认存活期，扫描创建时间、淘汰旧缓存并支持查询与清空。',['歌词缓存','过期淘汰','文件系统'],[
C('FileCache',10,109,'歌词缓存目录的维护器，执行容量和年龄限制及本地文件扫描。'),M('FileCache.removeFilesIfNeeded',27,68,'删除过期缓存，必要时删除创建时间最早的记录。'),M('FileCache.findFiles',70,89,'读取目录中非隐藏文件及其创建时间，扫描失败返回空列表。'),M('FileCache.clearAll',91,108,'逐个删除扫描到的缓存文件并记录过程和错误。'),M('FileCache.cacheFileExists',115,121,'依据缓存目录和 URL 文件名查找本地缓存路径。'),M('FileCache.clearCache',126,136,'尝试移除整个歌词缓存目录并以布尔值报告结果。')]);
record('Downloader/LyricsArchiveContent.swift','枚举歌词 ZIP 的解压目录并要求恰好一个普通文件，同时用处理阶段标识定位解压、选择、读取或缓存失败。',['zip','歌词校验','错误定位'],[M('LyricsArchiveContent.onlyRegularFile',35,55,'递归筛选普通文件，数量不等于一时抛出明确的归档内容错误。')]);
record('Downloader/LyricsFileDownloader.swift','公共歌词下载入口：优先命中缓存，最多同时执行三个请求，支持排队取消、LRC 读取、ZIP 解压及可配置队列的委托通知。',['公共接口','下载队列','歌词缓存'],[
C('LyricsFileDownloader',11,380,'整合网络下载、缓存、ZIP 校验和请求队列的公共歌词下载器。'),M('LyricsFileDownloader.download',42,86,'校验 URL、生成请求 ID，返回缓存数据或把任务送入三并发下载队列。'),M('LyricsFileDownloader.cancelDownload',89,98,'在串行队列取消指定请求，并尝试恢复等待中的任务。'),M('LyricsFileDownloader.cleanAll',101,103,'清空歌词缓存和下载临时目录。'),M('LyricsFileDownloader.fetchFromLocal',106,123,'通过 URL 的歌词缓存名定位并读取已缓存数据。'),M('LyricsFileDownloader._startDownload',125,191,'启动网络下载；LRC 直接读取并缓存，其他下载结果进入 ZIP 解压，并在终态回收请求配额。'),M('LyricsFileDownloader._cancelDownload',193,206,'取消正在运行的 URL 下载或从等待队列删除尚未启动的请求。'),M('LyricsFileDownloader.unzip',215,230,'将归档处理转移到歌词下载器的串行队列。'),M('LyricsFileDownloader._unzip',232,287,'解压到独立目录，要求一个普通歌词文件，读取并缓存；按具体阶段回报处理失败。'),M('LyricsFileDownloader._resumeTaskIfNeeded',330,341,'在并发配额有空位时取出等待任务并启动下载。'),M('LyricsFileDownloader._removeWaittingTaskIfNeeded',343,355,'筛除指定请求 ID 的排队任务并重建等待队列。'),M('LyricsFileDownloader._clearDownloadFloder',357,372,'遍历歌词下载临时根目录，删除其中下载产物。'),M('LyricsFileDownloader.invokeOnLyricsFileDownloadCompleted',385,404,'再次维护缓存并把完成结果送到配置的委托队列，主线程调用时直接转发。'),M('LyricsFileDownloader.invokeOnLyricsFileDownloadProgress',406,414,'把网络下载进度转发到委托队列。')]);
record('Downloader/LyricsFileDownloader+Info.swift','定义排队下载任务保存的请求 ID 和完整 URL 字符串，供三并发调度使用。',['任务模型','下载队列','请求标识']);
record('Downloader/LyricsFileDownloaderProtocol.swift','定义公共下载错误类型及 NSError 包装，区分重复请求、HTTP 传输、HTTP 状态和 ZIP 失败，并声明进度与终态委托。',['下载协议','错误模型','公共接口'],[
C('DownloadError',56,84,'封装下载错误域、业务消息及可选原始 NSError 的公共错误对象。'),C('LyricsFileDownloaderDelegate',86,97,'以请求 ID 区分歌词下载进度、成功数据和失败错误的公共委托协议。')]);
record('Events.swift','声明 KaraokeDelegate 的拖拽及句末评分回调、可替换的句评分协议和日志协议；句分范围 0–100 并提供累计分数及计分行数。',['公共协议','句末回调','日志接口'],[
C('KaraokeDelegate',10,31,'公共卡拉 OK 回调协议，向业务层通知拖拽时间和句分、累计分数、行索引及行数。'),C('IScoreAlgorithm',34,42,'允许调用方以音符得分集合替换默认句评分规则的公共协议。'),C('ILogger',45,54,'向控制台或文件输出日志内容、标签、时间和等级的协议。')]);
record('KaraokeView.swift','公共歌词与评分组合视图：解析 TME 音高 JSON+LRC，接入毫秒进度和人声 Hz，并把 ScoringView 的句末分数转发给 KaraokeDelegate。',['公共入口','tme','歌词计分'],[
C('KaraokeView',10,71,'组合歌词显示与音准计分的 UIKit 公共视图，拥有播放器进度和人声音高输入接口。'),M('KaraokeView.parseLyricData',81,90,'委托通用 Parser 识别并解析 XML、KRC 或 LRC，可附带 KRC 音高数据。'),M('KaraokeView.parseTMEToneData',93,100,'按音高路径在前、歌词路径在后的顺序读取两个本地文件，交给 TMEToneParser 合并。'),M('KaraokeView.setLyricData',105,124,'在主线程将同一模型分别送入歌词与评分视图，选择是否使用内部 Hz 评分并启动输入。'),M('KaraokeView.reset',127,139,'停止输入并重置歌词、评分和进度暂停检测状态，供切歌或退出时使用。'),M('KaraokeView.setPitch',146,165,'过滤无效、未开始和短串零音高，向计分视图传递实时人声音高。'),M('KaraokeView.setProgress',170,182,'接收播放器毫秒时间，同时推进歌词显示、音准评分及暂停检测。'),M('KaraokeView.setScoreAlgorithm',187,192,'为评分视图安装遵循 IScoreAlgorithm 的自定义句评分器。'),M('KaraokeView.setScoreLevel',197,206,'校验 0–100 难度范围并配置计分视图。'),M('KaraokeView.setScoreCompensationOffset',211,220,'校验 -100–100 句分补偿设置并转交计分视图。'),M('KaraokeView.setupUI',225,256,'创建背景、音准图和歌词视图的约束布局。'),M('KaraokeView.scoringView.didFinishLine',300,313,'将内部评分回调原样转交公开委托，包括仅用于计分的行数量。'),M('KaraokeView.logProgressIfNeed',325,333,'对过大的进度输入间隔作限量日志提示。')]);
record('Lyrics/FirstToneHintView.swift','实现演唱前奏的三点倒计时提示和公共样式配置，按剩余毫秒时间更新显隐，避免过于频繁刷新。',['歌词界面','前奏倒计时','样式配置'],[
C('FirstToneHintViewStyle',10,21,'提供圆点颜色、大小及底部间距的公共可观察样式对象。'),C('FirstToneHintView',23,118,'渲染演唱首句前剩余时间的三个圆点视图。'),M('FirstToneHintView.setupUI',43,67,'创建并布局三个倒计时圆点。'),M('FirstToneHintView.updateUI',69,78,'应用圆点样式并更新大小约束。'),M('FirstToneHintView.setRemainingTime',87,107,'以至少 500 毫秒更新间隔调整三秒倒计时圆点，负值时重置。')]);
record('Lyrics/LyricCell.swift','显示一行歌词的文本、选中状态和填充进度；长句超过可见宽度时根据进度水平滚动，复用时清空旧状态。',['歌词行','滚动显示','视图模型'],[
C('LyricCell',10,141,'将 LyricCell.Model 的状态和进度映射为歌词标签样式和长句滚动。'),C('LyricCell.Model',144,182,'保存文本、毫秒行时间、音符和歌词显示状态的行视图模型。'),M('LyricCell.setupUI',65,85,'只初始化一次歌词标签及边距约束。'),M('LyricCell.updateUI',87,98,'同步歌词颜色、字体、对齐和行间距。'),M('LyricCell.rollLabelIfNeed',108,140,'依据歌词显示比例与可见宽度计算并动画更新长句的水平偏移。')]);
record('Lyrics/LyricLabel.swift','根据歌词行状态切换字体与颜色，并用 Core Graphics 裁剪按进度覆盖高亮色的文本区域。',['文本高亮','绘图','歌词标签'],[
C('LyricLabel',10,74,'支持正常、选中和按比例高亮的歌词 UILabel 子类。'),M('LyricLabel.updateState',35,44,'按行状态切换普通与活跃字体和文字颜色。'),M('LyricLabel.draw',46,73,'计算真实文本宽度并裁剪进度对应区域，再绘制高亮文字。')]);
record('Lyrics/LyricMachine.swift','在串行队列把所有展示 lines 转成行视图模型，用播放器毫秒进度定位当前歌词；TME 的 LRC 保持整行高亮而 XML/KRC 使用逐字比例。',['歌词状态机','毫秒同步','行高亮'],[
C('LyricMachine',10,154,'负责歌词行选择、滚动进度和首句剩余时间，不计算句末分数。'),M('LyricMachine._setLyricData',53,80,'以所有展示行创建 LyricCell.Model，设置首行默认选中并通知界面。'),M('LyricMachine._setProgress',82,138,'依据毫秒时间处理换行、更新当前行高亮比例并发送前奏剩余时间。'),M('LyricMachine.calculateProgressRate',161,178,'XML/KRC 按字时间计算填充比例，LRC 行到达时返回整行高亮。')]);
record('Lyrics/LyricMachine+Events.swift','定义歌词状态机的初始化、倒计时、换行及更新事件，并将后台事件统一投递到主线程。',['歌词回调','主线程','委托协议'],[
C('LyricMachineDelegate',10,30,'接收歌词行模型、倒计时、换行、高亮更新和调试文本的界面协议。'),M('LyricMachine.invokeLyricMachine.didSetLyricData',33,43,'将初始歌词行模型列表送到主线程委托。'),M('LyricMachine.invokeLyricMachine.didUpdateRemainingTime',45,55,'把前奏剩余时间切换到主线程回调。'),M('LyricMachine.invokeLyricMachine.didStartLine',57,74,'向主线程交付新旧行位置和是否动画滚动的信息。'),M('LyricMachine.invokeLyricMachine.didUpdateLine',76,86,'向主线程通知指定行需要刷新填充状态。'),M('LyricMachine.invokeLyricMachine.didUpdateConsole',88,98,'向主线程转发歌词状态机调试文本。')]);
record('Lyrics/LyricsView.swift','公共歌词列表界面，组合 LyricMachine、歌词行及倒计时提示，按播放进度高亮滚动并把用户拖动转换成毫秒 seek 请求。',['歌词组件','播放同步','拖拽'],[
C('LyricsViewDelegate',10,13,'通知业务上层歌词拖拽开始及所选毫秒播放位置的协议。'),C('LyricsView',15,116,'通过列表显示全部歌词行并管理无歌词提示、前奏倒计时和用户拖动。'),M('LyricsView.dragCellHandler',96,115,'根据可视区域中央行确定拖拽结束后应跳转的歌词开始时间。'),M('LyricsView.setupUI',120,161,'布局无歌词提示、倒计时、列表及拖拽参考线。'),M('LyricsView.commonInit',163,174,'注册歌词 cell、表格委托和样式变更回调，并连接歌词状态机。'),M('LyricsView.updateUI',176,208,'配置无歌词与拖拽显隐、倒计时布局以及可选调试面板。'),M('LyricsView.tableView.cellForRow',217,229,'创建歌词 cell，应用颜色字体并填充对应的行显示模型。'),M('LyricsView.lyricMachine.didSetLyricData',258,270,'接收初始行列表并默认滚动、高亮首行。'),M('LyricsView.lyricMachine.didStartLine',276,288,'刷新新旧歌词行，并按配置位置滚动到当前行。')]);
record('Model.swift','定义歌词、行、音符、KRC 音高与采样得分模型；TME 使用全部 lines 显示，只用可选 scoringLines 计分，时间统一毫秒且参考音高为 Hz。',['歌词模型','计分行','毫秒'],[
C('KrcPitchData',10,22,'公共 KRC 标准音高数据，保存音高及毫秒开始时间、时长。'),C('LyricModel',41,89,'歌曲聚合模型；lines 用于歌词显示，scoringLines 可限制内部计分到含参考音符的行。'),C('LyricLineModel',91,110,'保存一行歌词的毫秒起止、文本和参考音符列表。'),C('LyricToneModel',112,133,'保存单个字或 TME 音符的毫秒时间、词语、参考 Hz、语言和发音。'),C('ToneScoreModel',136,152,'收集同一标准音符的多次采样得分，以采样均值维护该音符分数。')]);
record('Other/DataStructs.swift','提供歌词下载排队使用的泛型先进先出队列，以及使用 pthread 读写锁保护下载任务映射的字典。',['数据结构','下载调度','读写锁'],[C('Queue',10,44,'下载等待任务的泛型先进先出容器，支持重建队列以取消排队任务。'),C('SafeDictionary',47,80,'以 pthread_rwlock 协调读写的下载对象字典。')]);
record('Other/Extensions.swift','补充歌词行和音符的毫秒结束时间、组件资源包加载、十六进制颜色、时间戳与浮点显示辅助功能。',['模型扩展','资源加载','界面工具'],[M('UIColor.colorWithHex.alpha',58,92,'规范化十六进制颜色前缀，解析三个颜色通道并构造带透明度的 UIColor。')]);
record('Other/KrcParser.swift','解析 KRC 元信息及逐字毫秒时间，可合并独立 pitchDatas 数据并依据首个音高位置移除版权介绍行。',['krc','逐字解析','音高合并'],[
C('KRCParser',10,172,'解析 KRC 行字时间和可选独立参考音高文件的格式解析器。'),M('KRCParser.parse.withPitch',13,51,'先解析 KRC，再通过 PitchParser 合并独立音高和前奏信息，按配置过滤版权句。'),M('KRCParser.parse.lyrics',53,108,'处理元信息和不同换行格式，解析逐字行并构建初始无音高歌词模型。'),M('KRCParser.parseLine',115,171,'解析行开始与时长、逐字相对时间和词语，应用歌词偏移并生成行模型。'),M('KRCParser.getMostCloseToFirstPitchIndex',175,189,'查找开始时间最接近首个参考音高的歌词行，用于过滤版权介绍。')]);
record('Other/LineScoreRecorder.swift','独立公共逐行记分辅助类，按原始歌词行索引保存分数、计算总和并在 seek 后清零未来行；当前 TME 内部评分器使用自己的 lineScores，不依赖此类。',['公共辅助类','分数记录','seek'],[
C('LineScoreRecorder',10,66,'供业务独立记录歌词行得分及 seek 回滚的公共工具类。'),C('LineScoreRecorder.LineScoreInfo',69,89,'保存单行开始时间、时长和当前分数的记录项。'),M('LineScoreRecorder.setLyricData',14,24,'按传入模型所有展示行建立零分记录。'),M('LineScoreRecorder.setLineScore',31,40,'更新指定原始行索引的分数并返回所有已记分行的总分。'),M('LineScoreRecorder.seek',45,56,'清零跳转位置及之后开始的行分数，并返回保留分数总和。')]);
record('Other/Log.swift','SDK 日志静态入口及串行输出管理器，将错误、信息、调试和警告附带格式化时间分发给已配置 ILogger。',['日志','串行队列','输出分发'],[
C('Log',11,42,'为各组件提供错误、信息、调试、警告和日志器配置的统一静态入口。'),C('LogManager',44,118,'在串行队列格式化日志时间并向多个 ILogger 输出。'),M('LogManager.error',55,73,'从原始错误中选择可读文本并交给错误日志入口。'),M('LogManager.log.enqueue',103,111,'异步排队日志，过滤没有输出器的情况并生成时间字符串。')]);
record('Other/Logger.swift','实现 ILogger 的控制台和轮转文件输出器，文件日志通过 AgoraComponetLog 存储并转换日志等级。',['日志输出','控制台','文件轮转'],[
C('ConsoleLogger',13,22,'输出带时间、组件标记和可选标签的控制台日志。'),C('FileLogger',26,60,'以单文件一 MiB、最多四个文件的默认策略写出组件日志。'),M('FileLogger.init.default',33,40,'创建默认轮转文件日志器。'),M('FileLogger.init.path',44,51,'使用调用方指定目录创建文件日志器。'),M('FileLogger.onLog',53,59,'转换日志等级并把日志交给底层文件输出器。')]);
record('Other/LrcParser.swift','解析普通或增强 LRC 的行与字时间并补全相邻时长；单独的 LRC 结果 hasPitch=false，TME 计分走专用 TMEToneParser 合并参考音高。',['lrc','显示解析','格式识别'],[
C('LrcParser',24,178,'将 UTF-8 LRC 时间戳及可选增强逐字时间解析为歌词模型。'),M('LrcParser.parseLyricData',32,39,'清空旧行状态，解码 UTF-8 并进入 LRC 文本解析。'),M('LrcParser.parse',41,120,'提取行时间戳、可选增强词时间，按下一行补全时长并构建无音高歌词模型。'),M('LrcParser.containsWordStartTime',123,134,'用正则检测增强 LRC 的逐字起始时间标记。'),M('LrcParser.parseLineStringOfEnhancedFormat',136,164,'拆解增强 LRC 的词时间和文本，以下一字时间补齐前一个音符时长。'),M('LrcParser.parseTime',166,176,'把分秒与小数时间戳转换为内部毫秒数。')]);
record('Other/Parser.swift','根据文本特征检测 XML、KRC 与 LRC，转交对应解析器；此通用入口不负责 TME 数组音高 JSON 与 LRC 的合并。',['解析入口','格式分派','歌词'],[
C('Parser',10,89,'通用歌词格式识别和解析分派器。'),M('Parser.parseLyricData',12,40,'拒绝空输入并按识别格式调用 KRCParser、XmlParser 或 LrcParser。'),M('Parser.detectLyricFormat',49,86,'利用 LRC 时间戳、KRC 元信息和 XML 标签判断歌词文件类型。')]);
record('Other/PitchParser.swift','解析 KRC 外部参考音高对象中的 pitchDatas 数组，支持整数和浮点音高，创建 KrcPitchData；其结构不同于 TME 的 st/d/p 数组。',['krc','音高解析','json'],[
C('PitchParser',10,63,'解析 pitchDatas 对象格式的独立 KRC 音高文件。'),M('PitchParser.parse',13,62,'读取 JSON pitchDatas 数组，跳过缺失字段的行并构造参考音高列表。')]);
record('Other/ProgressChecker.swift','每秒检查播放器毫秒进度是否继续推进，仅在暂停状态首次出现时回调主线程，供 KaraokeView 停止游标和粒子动画。',['暂停检测','播放器进度','定时器'],[
C('ProgressCheckerDelegate',10,12,'接收进度暂停通知的内部委托协议。'),C('ProgressChecker',15,97,'在串行队列维护最近两次进度与一秒周期检查定时器。'),M('ProgressChecker._check',57,71,'比较当前与上次非零进度，仅在首次停滞时通知暂停。'),M('ProgressChecker.invokeProgressCheckerDidProgressPause',100,110,'把暂停事件投递到主线程委托。')]);
record('Other/TMEToneParser.swift','把 TME 的 st/d/p 音高数组与 UTF-8 LRC 合并：st/d 为毫秒，p 转为 Hz；裁剪跨行音符、跳过版权行，保留展示 lines 并单列有音符的 scoringLines。',['tme','参考音高','计分行'],[
C('TMEToneParser',4,144,'TME 音高 JSON 与 LRC 的专用合并解析器，输出可用内部计分的 LyricModel。'),M('TMEToneParser.parse',11,60,'将合法音符绑定到对应 LRC 行并限制到下一行开始，按参考音符筛出 scoringLines，构建有音高模型。'),M('TMEToneParser.parseNote',62,75,'接收数字或数字字符串 st/d/p，拒绝非法时长或溢出，并用 55×(2^((p−32)/12)−10^-6) 转成 Hz。'),M('TMEToneParser.parseLyrics',84,132,'解析标题、歌手与 1–3 位小数的 LRC 毫秒时间，排序歌词并用相邻行补齐时长。'),M('TMEToneParser.isCredit',134,143,'过滤空白、歌曲标题和词曲编曲署名，避免介绍文字进入参考音符计分。')]);
record('Other/XmlParser.swift','通过 XMLParser 委托解析 song/sentence/tone，秒级 begin/end 转为毫秒，补全行文本与时长并推导是否存在音高。',['xml','逐字歌词','时间转换'],[
C('XmlParser',10,98,'使用元素状态栈组装歌词模型的 XML 解析器。'),M('XmlParser.parseLyricData',20,40,'重置解析状态，运行 XMLParser 并校验是否成功获得 song。'),M('XmlParser.process',42,97,'处理英文空格、行起止与拼接文本，确定全曲时长和首个音高位置。'),M('XmlParser.parser.didStartElement',135,214,'按元素类型创建歌曲、句子或音符，把秒数转换为毫秒并检查非法时间范围。'),M('XmlParser.parser.foundCharacters',216,246,'累计标题、歌手和音符文字，在语言缺失时推断中英文。'),M('XmlParser.parser.didEndElement',248,272,'在 XML 元素关闭时弹出相应解析状态。')]);
record('Scoring/Other/ScoreAlgorithm.swift','默认句评分规则：对当前句所有 ToneScoreModel 的采样均分再次求均值，空句返回零，整数转换丢弃小数。',['句评分','平均值','可替换算法'],[
C('ScoreAlgorithm',10,16,'IScoreAlgorithm 默认实现，按音符得分平均得到 0–100 句分。'),M('ScoreAlgorithm.getLineScore',11,15,'求本句全部音符得分的算术均值，未命中的零分音符也计入。')]);
record('Scoring/Other/ToneCalculator.swift','Swift 音符计分封装，默认 useC=true 调用 C 半音差评分；也保留 Swift 的音高到半音转换与替代公式。',['音符计分','swift-c','半音差'],[
C('ToneCalculator',12,37,'把参考 Hz 和实时人声 Hz 转交底层计分算法的静态工具类。'),M('ToneCalculator.calculedScore',14,28,'默认调用 calculedScoreC，关闭 useC 时按 Swift 音高差公式计算。')]);
record('Scoring/Other/VoicePitchChanger.swift','对人声与参考 Hz 作八度或累计偏移补偿，默认使用 C 倍频/半频实现，并支持评分会话重置。',['八度补偿','人声音高','状态重置'],[
C('VoicePitchChanger',10,73,'内部计分前的人声音高归一处理器，拥有可重置的偏移累计状态。'),M('VoicePitchChanger.handlePitch',22,63,'默认调用 handlePitchC 修正跨八度差异，备用 Swift 路径按累计偏差渐进补偿。')]);
record('Scoring/ScoringMachine/ScoringMachine.swift','TME 内部 Hz 评分状态机：串行处理 scoringLines、播放器毫秒进度和人声 Hz，采样计分、句末平均及 lineScores 累加后经主线程委托输出。',['内部计分','tme','串行状态机'],[
C('ScoringMachine',10,333,'默认内部评分引擎，以音符 Hz 和最新 setProgress 时间匹配；累计分数来自自身 lineScores。'),M('ScoringMachine._setLyricData',102,115,'优先选择 scoringLines，展平参考音符并初始化当前句音符分和所有句分。'),M('ScoringMachine._setProgress',117,123,'在非拖拽且存在参考音高时记录毫秒进度并推进界面与句末结算。'),M('ScoringMachine._setPitch',125,224,'匹配当前时刻的参考音符，补偿人声 Hz、计算采样分并更新音符平均值、命中高亮和游标。'),M('ScoringMachine._dragDidEnd',230,249,'根据跳转位置重算历史累计分数，清零当前及未来句分并结束拖拽。'),M('ScoringMachine.resetToneScores',251,263,'以当前进度重建该句音符分，清零未来句分和高亮片段。'),M('ScoringMachine._reset',265,281,'清空歌词、音符、句分、进度、高亮及人声补偿状态。'),M('ScoringMachine.handleProgress',283,309,'生成可见音符和高亮图形，连续跨入下一计分行时结算上一句。'),M('ScoringMachine.didLineEnd',311,332,'调用句评分算法、累加 lineScores，并回调计分行模型、行分数和计分行数。')]);
record('Scoring/ScoringMachine/ScoringMachine+DataHandle.swift','补充内部计分数据整理和渲染几何：从 scoringLines 或普通 lines 展平音符、修正重叠时长，按毫秒窗口筛选参考线并计算累计分。',['计分数据','时间窗口','渲染几何'],[
M('ScoringMachine.createData',14,48,'仅遍历评分行，修正音符时间重叠并生成每行音符结束时间和内部参考数据。'),M('ScoringMachine.makeHighlightInfos',50,79,'按 50 毫秒采样生成命中高亮段，时间接近时合并到前一个段。'),M('ScoringMachine.makeInfos',83,135,'计算视口对应毫秒窗口，筛选可见参考与命中音符并生成绘图矩形。'),M('ScoringMachine.getHitedInfo',148,156,'按时间定位当前参考音符；TME 调用者使用半开区间以避免共享边界重复命中。'),M('ScoringMachine.findCurrentIndexOfLine',161,182,'依据各行参考音符末尾时间确定当前计分行，超过尾句返回行数。'),M('ScoringMachine.filterInfos',185,199,'从有序音符列表提取与可见毫秒窗口相交的参考数据。'),M('ScoringMachine.calculatedCumulativeScore',204,212,'累加当前结束行及之前的内部 lineScores。'),M('ScoringMachine.calculateDrawRect',217,241,'将音符开始时间、时长和 Hz 映射到画布矩形。'),M('ScoringMachine.calculatedY',243,281,'依据参考音高上下界计算垂直坐标，并拒绝无效画布或 NaN 结果。')]);
record('Scoring/ScoringMachineEx/ScoringMachineEx.swift','外部 0–100 归一化音高展示分支，按绝对音高差控制参考线着色与动画；不执行 TME 的 Hz 句末累计评分，getCumulativeScore 固定返回零。',['外部音高','归一化','显示状态机'],[
C('ScoringMachineEx',9,251,'外部归一化音高的渲染状态机，由 usingInternalScoring=false 选择，与当前 TME 内部 Hz 评分分开。'),M('ScoringMachineEx.setPitch',57,67,'拒绝超过 100 的输入并携带音高对应毫秒进度送入串行队列。'),M('ScoringMachineEx._setLyricData',95,105,'展平 pitchDatas 作为标准音高并初始化外部音高画布。'),M('ScoringMachineEx._setPitch',118,186,'使用进度匹配参考音高，按分层归一化差值决定着色和游标动画。'),M('ScoringMachineEx.calculateScoreAfterNormalization',193,211,'根据归一化音高绝对差 0–5 返回 100、90、80、70、60、50，差值更大返回零。'),M('ScoringMachineEx.handleProgress',234,250,'更新外部音高可见标准线与命中高亮，向界面发送绘图数据。')]);
record('Scoring/ScoringMachineEx/ScoringMachineEx+DataHandle.swift','从 KRC pitchDatas 构建外部归一化音高的绘图数据，提供命中筛选、视口裁剪及垂直坐标换算；含保留的旧外部音高映射辅助函数。',['外部音高','渲染几何','krc'],[
M('ScoringMachineEx.createData',12,25,'把独立 pitchDatas 转成参考音高图形数据，并保存展示歌词的行结束时间。'),M('ScoringMachineEx.makeHighlightInfos',27,56,'为外部音高命中创建或延长 50 毫秒高亮段。'),M('ScoringMachineEx.makeInfos',60,112,'计算视口时间范围并生成外部音高标准线与高亮线矩形。'),M('ScoringMachineEx.findCurrentIndexOfLine',136,157,'按毫秒结束时间列表寻找外部歌词行索引。'),M('ScoringMachineEx.filterInfos',160,174,'筛选当前可见时间窗口内的音高数据。'),M('ScoringMachineEx.calculateActualSpeakerPitch',176,209,'保留的旧辅助映射，将 1–5 特殊值相对参考音高偏移，其余值作为归一化音高。'),M('ScoringMachineEx.calculateDrawRect',214,238,'把外部音高时间和幅度换算为绘图矩形。'),M('ScoringMachineEx.calculatedY',248,286,'按外部参考音高上下界和画布高度计算游标 Y 值。')]);
record('Scoring/ScoringMachineProtocol.swift','统一内部与外部评分引擎接口、布局参数、进度/音高输入和重置，同时声明绘图、游标及句末结果委托。',['计分协议','引擎接口','界面回调'],[
C('ScoringMachineProtocol',10,38,'由内部 Hz 评分和外部归一化音高显示共同实现的接口。'),C('ScoringMachineDelegate',40,61,'提供画布尺寸并接收参考线、游标和句末评分事件的协议。')]);
record('Scoring/ScoringMachineProtocol+Events.swift','统一转发评分引擎的绘图、游标及句末结果事件，保证从串行计分队列回到主线程后再更新 UIKit。',['主线程','计分回调','事件转发'],[
C('ScoringMachineEventInvoker',10,72,'包装评分引擎到界面的三类主线程事件分发。'),M('ScoringMachineEventInvoker.invokeScoringMachine.draw',11,26,'在主线程通知标准线和命中高亮线的绘图信息。'),M('ScoringMachineEventInvoker.invokeScoringMachine.cursor',28,45,'在主线程通知游标位置、动画状态及音高调试信息。'),M('ScoringMachineEventInvoker.invokeScoringMachine.line',47,71,'在主线程通知句末模型、当前句分、累计分数及计分行数量。')]);
record('Scoring/ScoringMachineProtocol+Infos.swift','定义引擎内部的标准音符时间与绘图时间、参考音高以及绘图矩形和调试信息，在计算与 UIKit 之间传递。',['计分模型','绘图数据','毫秒'],[C('ScoringMachineInfo',10,52,'保存参考音符与绘制片段的不同起止时间，支持构造 LyricToneModel。')]);
record('Scoring/View/ConsoleView.swift','用于开发调试的半透明多行文本面板，显示实时音高、进度或歌词状态，不参与计分运算。',['调试界面','文本显示','开发工具'],[C('ConsoleView',11,36,'简单调试 UILabel 容器，供歌词和评分视图显示诊断文本。')]);
record('Scoring/View/LocalPitchView.swift','渲染实时人声音高游标、垂直参考线和命中粒子效果，依据评分结果启停动画，使用组件资源包或自定义图片。',['音高游标','粒子动画','资源加载'],[
C('LocalPitchView',10,108,'将实时音高 Y 值映射到三角游标和粒子发射位置的视图。'),C('Emitter',110,214,'管理 CAEmitterLayer 及粒子资源、启停与周期重建的动画辅助对象。'),M('LocalPitchView.setupUI',45,74,'加载评分背景与游标图片，创建约束并附加粒子层。'),M('LocalPitchView.setIndicatedViewY',83,92,'按上下移动方向设置动画时长，更新游标约束和粒子发射点。'),M('Emitter.updateLayer',138,155,'替换粒子层，保留发射点并以默认或自定义图片创建粒子单元。'),M('Emitter.createEmitterCell',185,213,'配置粒子的速度、尺寸、角度、寿命、透明度及图片内容。')]);
record('Scoring/View/ScoringCanvasView.swift','绘制参考音高短棒、命中高亮和谱线背景，由评分引擎提供矩形列表；重置时清空绘图数据。',['音准画布','参考线','命中高亮'],[
C('ScoringCanvasView',10,53,'按引擎绘图数据绘制音准标准线与命中区域的 UIKit 画布。'),M('ScoringCanvasView.drawStaff',58,71,'绘制弱透明度的谱线背景。'),M('ScoringCanvasView.drawInfosStandrad',92,99,'以当前颜色绘制音高短棒圆角矩形。')]);
record('Scoring/View/ScoringView.swift','公共音准视图根据 usingInternalScoring 选择 ScoringMachine 或 ScoringMachineEx，配置引擎参数、展示参考线与游标，并向 KaraokeView 转发句末结果。',['计分界面','引擎选择','结果转发'],[
C('ScoringView',10,183,'组合音准画布与本地游标，承接实时音高和毫秒进度并连接评分引擎。'),M('ScoringView.setLyricData',76,99,'TME 内部计分选择 ScoringMachine，外部分支选择 ScoringMachineEx，配置参数与委托后提交模型。'),M('ScoringView.setupUI',129,148,'为参考画布和本地游标建立位置与大小约束。'),M('ScoringView.updateUI',150,182,'同步音准线、游标、粒子资源和画布布局，按需显示调试面板。'),M('ScoringView.scoringMachine.didUpdateCursor',198,208,'更新实时音高游标与命中粒子动画，并可输出音高诊断文本。'),M('ScoringView.scoringMachine.didFinishLine',210,222,'将内部计分引擎的句分、累计分和计分行数传递给 ScoringViewDelegate。')]);
record('Scoring/View/ScoringView+Events.swift','声明音准视图向上层组合视图发送布局更新及句末计分结果的内部委托。',['计分回调','视图协议','句分'],[C('ScoringViewDelegate',10,21,'在音准视图和 KaraokeView 之间传递布局与句末评分信息的协议。')]);
records[F('Model.swift')].defs.push(
 M('KrcPitchData.init',15,21,'初始化独立 KRC 参考音高及毫秒起始时间和时长。'),
 M('LyricModel.init',64,78,'初始化歌曲元信息、全部展示行和音高可用标识。'),
 M('LyricLineModel.init',101,109,'初始化行文本、毫秒时间和参考音符列表。'),
 M('LyricToneModel.init',120,132,'初始化单字或音符时间、参考音高、语言和发音。'),
 M('ToneScoreModel.init',142,146,'为标准音符建立初始得分记录。'));
records[F('Lyrics/LyricCell.swift')].defs.push(M('LyricCell.Model.init',157,169,'初始化文本、选中状态、毫秒时间和音符列表的行展示模型。'));
records[F('Scoring/View/ScoringCanvasView.swift')].defs.push(M('ScoringCanvasView.drawInfosHighlight',81,90,'保留的渐变高亮绘制辅助方法，为每个音符添加渐变层。'));
records[F('Scoring/View/ScoringView.swift')].defs.push(
 M('ScoringView.getCumulativeScore',67,69,'返回当前选定评分引擎维护的累计分数。'),
 M('ScoringView.forceStopIndicatorAnimationWhenReachingContinuousZeros',72,74,'重置游标并停止粒子动画，用于进度暂停或连续零音高。'));
const deps = {
'Downloader/DownloadedLyricsFile.swift':[],
'Downloader/Downloader.swift':['Downloader/DownloadTemporaryFile.swift','Downloader/LyricsFileDownloaderProtocol.swift','Other/Log.swift'],
'Downloader/DownloaderManager.swift':['Downloader/Downloader.swift','Other/DataStructs.swift','Downloader/Extentions.swift'],
'Downloader/DownloadTemporaryFile.swift':[],
'Downloader/Extentions.swift':['Downloader/DownloadTemporaryFile.swift'],
'Downloader/FileCache.swift':['Downloader/Extentions.swift'],
'Downloader/LyricsFileDownloader.swift':['Downloader/DownloadedLyricsFile.swift','Downloader/DownloaderManager.swift','Downloader/FileCache.swift','Downloader/LyricsArchiveContent.swift','Downloader/LyricsFileDownloaderProtocol.swift','Downloader/LyricsFileDownloader+Info.swift','Downloader/Extentions.swift','Downloader/DownloadTemporaryFile.swift','Other/DataStructs.swift'],
'Downloader/LyricsFileDownloader+Info.swift':['Downloader/LyricsFileDownloader.swift'],
'KaraokeView.swift':['Events.swift','Model.swift','Other/Parser.swift','Other/TMEToneParser.swift','Other/ProgressChecker.swift','Lyrics/LyricsView.swift','Scoring/View/ScoringView.swift','Scoring/View/ScoringView+Events.swift','Other/Logger.swift'],
'Lyrics/FirstToneHintView.swift':[],
'Lyrics/LyricCell.swift':['Lyrics/LyricLabel.swift','Model.swift'],
'Lyrics/LyricMachine.swift':['Model.swift','Lyrics/LyricCell.swift','Lyrics/LyricMachine+Events.swift'],
'Lyrics/LyricMachine+Events.swift':['Lyrics/LyricMachine.swift','Lyrics/LyricCell.swift'],
'Lyrics/LyricsView.swift':['Lyrics/FirstToneHintView.swift','Lyrics/LyricCell.swift','Lyrics/LyricMachine.swift','Lyrics/LyricMachine+Events.swift','Scoring/View/ConsoleView.swift'],
'Other/Extensions.swift':['Model.swift'],
'Other/KrcParser.swift':['Model.swift','Other/PitchParser.swift','Other/Extensions.swift'],
'Other/LineScoreRecorder.swift':['Model.swift'],
'Other/Log.swift':['Events.swift'],
'Other/Logger.swift':['Events.swift'],
'Other/LrcParser.swift':['Model.swift','Other/Extensions.swift'],
'Other/Parser.swift':['Other/LrcParser.swift','Other/KrcParser.swift','Other/XmlParser.swift'],
'Other/PitchParser.swift':['Model.swift'],
'Other/TMEToneParser.swift':['Model.swift','Other/Extensions.swift'],
'Other/XmlParser.swift':['Model.swift'],
'Scoring/Other/ScoreAlgorithm.swift':['Model.swift','Events.swift'],
'Scoring/Other/ToneCalculator.swift':['Al/Algorithm.c'],
'Scoring/Other/VoicePitchChanger.swift':['Al/Algorithm.c','Scoring/Other/ToneCalculator.swift'],
'Scoring/ScoringMachine/ScoringMachine.swift':['Model.swift','Scoring/ScoringMachine/ScoringMachine+DataHandle.swift','Scoring/ScoringMachineProtocol.swift','Scoring/ScoringMachineProtocol+Events.swift','Scoring/Other/ScoreAlgorithm.swift','Scoring/Other/ToneCalculator.swift','Scoring/Other/VoicePitchChanger.swift'],
'Scoring/ScoringMachine/ScoringMachine+DataHandle.swift':['Model.swift','Other/Extensions.swift','Scoring/ScoringMachineProtocol+Infos.swift'],
'Scoring/ScoringMachineEx/ScoringMachineEx.swift':['Model.swift','Scoring/ScoringMachineEx/ScoringMachineEx+DataHandle.swift','Scoring/ScoringMachineProtocol.swift','Scoring/ScoringMachineProtocol+Events.swift','Scoring/Other/ScoreAlgorithm.swift'],
'Scoring/ScoringMachineEx/ScoringMachineEx+DataHandle.swift':['Model.swift','Scoring/ScoringMachineProtocol+Infos.swift'],
'Scoring/ScoringMachineProtocol.swift':['Model.swift','Events.swift','Scoring/ScoringMachineProtocol+Infos.swift'],
'Scoring/ScoringMachineProtocol+Events.swift':['Scoring/ScoringMachineProtocol.swift','Scoring/ScoringMachineProtocol+Infos.swift'],
'Scoring/ScoringMachineProtocol+Infos.swift':['Model.swift'],
'Scoring/View/LocalPitchView.swift':['Other/Extensions.swift'],
'Scoring/View/ScoringCanvasView.swift':['Scoring/ScoringMachineProtocol+Infos.swift'],
'Scoring/View/ScoringView.swift':['Model.swift','Events.swift','Scoring/ScoringMachine/ScoringMachine.swift','Scoring/ScoringMachineEx/ScoringMachineEx.swift','Scoring/ScoringMachineProtocol.swift','Scoring/ScoringMachineProtocol+Events.swift','Scoring/View/ScoringView+Events.swift','Scoring/View/LocalPitchView.swift','Scoring/View/ScoringCanvasView.swift','Scoring/View/ConsoleView.swift'],
'Scoring/View/ScoringView+Events.swift':['Model.swift']};
const allPaths=new Set(scan.batches.flatMap(b=>b.files.map(f=>f.path)));
const allNodes = new Map();
const graphs = new Map();
const weights={contains:1,imports:.7,calls:.8,implements:.9,exports:.8,depends_on:.6,related:.5,configures:.6};
function edge(graph,source,target,type='depends_on') {if(source===target)throw Error('self edge');graph.edges.push({source,target,type,direction:'forward',weight:weights[type]});}
for(const batch of scan.batches.filter(b=>[7,8].includes(b.batchIndex))){
 const graph={nodes:[],edges:[]}; graphs.set(batch.batchIndex,graph);
 const extraction=JSON.parse(fs.readFileSync(`.understand-anything/tmp/ua-file-extract-results-${batch.batchIndex}.json`,'utf8'));
 if(!extraction.scriptCompleted||extraction.results.length!==batch.files.length)throw Error('incomplete extraction');
 for(const f of batch.files){
   const r=records[f.path];if(!r)throw Error('missing record '+f.path);
   const m=extraction.results.find(x=>x.path===f.path);
   const type=f.fileCategory==='config'?'config':'file';const id=`${type}:${f.path}`;
   const n={id,type,name:path.basename(f.path),filePath:f.path,summary:r.summary,tags:r.tags,complexity:m.nonEmptyLines>200?'complex':m.nonEmptyLines>=50?'moderate':'simple'};
   if(f.language==='swift')n.languageNotes='Swift 同模块符号无需逐文件 import；结构由源码核对补充，依赖边表示实际类型与调用关系。';
   graph.nodes.push(n);allNodes.set(id,n);
   for(const d of r.defs){const [name,start,end,summary,kind]=d;const sub={id:`${kind}:${f.path}:${name}`,type:kind,name,filePath:f.path,lineRange:[start,end],summary,tags:[...r.tags.slice(0,2),kind==='class'?'类型定义':'函数'],complexity:end-start>70?'complex':end-start>25?'moderate':'simple'};
     if(start<1||end>m.totalLines||start>end)throw Error('bad line range '+sub.id);
     if(allNodes.has(sub.id))throw Error('duplicate '+sub.id);graph.nodes.push(sub);allNodes.set(sub.id,sub);edge(graph,id,sub.id,'contains');
     const sourceText=fs.readFileSync(f.path,'utf8').split('\n').slice(start-1,Math.min(end,start+3)).join('\n');
     if(/public\s+(?:static\s+|override\s+|convenience\s+)*?(?:class|protocol|func|init)/.test(sourceText)||f.language==='c')edge(graph,id,sub.id,'exports');
   }
   for(const target of batch.batchImportData[f.path]||[])edge(graph,id,'file:'+target,'imports');
   for(const p of deps[f.path.slice(base.length)]||[]){const t=F(p);if(!allPaths.has(t))throw Error('bad target '+t);edge(graph,id,'file:'+t);}
 }
}
function call(srcPath,srcName,dstPath,dstName){const s=`function:${F(srcPath)}:${srcName}`,t=`function:${F(dstPath)}:${dstName}`;if(!allNodes.has(s)||!allNodes.has(t))throw Error('unresolved call '+s+' '+t);const b=scan.batches.find(b=>b.files.some(f=>f.path===F(srcPath))).batchIndex;edge(graphs.get(b),s,t,'calls');}
function implementsType(srcPath,srcName,dstPath,dstName){const s=`class:${F(srcPath)}:${srcName}`,t=`class:${F(dstPath)}:${dstName}`;if(!allNodes.has(s)||!allNodes.has(t))throw Error('unresolved implements');const b=scan.batches.find(b=>b.files.some(f=>f.path===F(srcPath))).batchIndex;edge(graphs.get(b),s,t,'implements');}
call('KaraokeView.swift','KaraokeView.parseTMEToneData','Other/TMEToneParser.swift','TMEToneParser.parse');
call('KaraokeView.swift','KaraokeView.parseLyricData','Other/Parser.swift','Parser.parseLyricData');
call('KaraokeView.swift','KaraokeView.setLyricData','Scoring/View/ScoringView.swift','ScoringView.setLyricData');
call('Other/TMEToneParser.swift','TMEToneParser.parse','Other/TMEToneParser.swift','TMEToneParser.parseLyrics');
call('Other/TMEToneParser.swift','TMEToneParser.parse','Other/TMEToneParser.swift','TMEToneParser.parseNote');
call('Other/TMEToneParser.swift','TMEToneParser.parse','Other/TMEToneParser.swift','TMEToneParser.isCredit');
call('Scoring/ScoringMachine/ScoringMachine.swift','ScoringMachine._setLyricData','Scoring/ScoringMachine/ScoringMachine+DataHandle.swift','ScoringMachine.createData');
call('Scoring/ScoringMachine/ScoringMachine.swift','ScoringMachine._setPitch','Scoring/Other/VoicePitchChanger.swift','VoicePitchChanger.handlePitch');
call('Scoring/ScoringMachine/ScoringMachine.swift','ScoringMachine._setPitch','Scoring/Other/ToneCalculator.swift','ToneCalculator.calculedScore');
call('Scoring/ScoringMachine/ScoringMachine.swift','ScoringMachine._setPitch','Scoring/ScoringMachine/ScoringMachine+DataHandle.swift','ScoringMachine.getHitedInfo');
call('Scoring/ScoringMachine/ScoringMachine.swift','ScoringMachine.handleProgress','Scoring/ScoringMachine/ScoringMachine.swift','ScoringMachine.didLineEnd');
call('Scoring/ScoringMachine/ScoringMachine.swift','ScoringMachine.didLineEnd','Scoring/Other/ScoreAlgorithm.swift','ScoreAlgorithm.getLineScore');
call('Scoring/ScoringMachine/ScoringMachine.swift','ScoringMachine.didLineEnd','Scoring/ScoringMachine/ScoringMachine+DataHandle.swift','ScoringMachine.calculatedCumulativeScore');
call('Scoring/ScoringMachine/ScoringMachine.swift','ScoringMachine.didLineEnd','Scoring/ScoringMachineProtocol+Events.swift','ScoringMachineEventInvoker.invokeScoringMachine.line');
call('Scoring/View/ScoringView.swift','ScoringView.scoringMachine.didFinishLine','KaraokeView.swift','KaraokeView.scoringView.didFinishLine');
call('Scoring/Other/ToneCalculator.swift','ToneCalculator.calculedScore','Al/Algorithm.c','calculedScoreC');
call('Scoring/Other/VoicePitchChanger.swift','VoicePitchChanger.handlePitch','Al/Algorithm.c','handlePitchC');
call('Al/Algorithm.c','calculedScoreC','Al/Algorithm.c','pitchToToneC');
call('Al/Algorithm.c','handlePitchC','Al/Algorithm.c','pitchToToneC');
call('Lyrics/LyricMachine.swift','LyricMachine._setProgress','Lyrics/LyricMachine.swift','LyricMachine.calculateProgressRate');
call('Downloader/LyricsFileDownloader.swift','LyricsFileDownloader._startDownload','Downloader/DownloaderManager.swift','DownloaderManager.download');
call('Downloader/LyricsFileDownloader.swift','LyricsFileDownloader._startDownload','Downloader/DownloadedLyricsFile.swift','DownloadedLyricsFile.consume');
call('Downloader/LyricsFileDownloader.swift','LyricsFileDownloader._unzip','Downloader/LyricsArchiveContent.swift','LyricsArchiveContent.onlyRegularFile');
call('Downloader/DownloaderManager.swift','DownloaderManager.download','Downloader/Downloader.swift','Downloader.download');
call('Other/Parser.swift','Parser.parseLyricData','Other/LrcParser.swift','LrcParser.parseLyricData');
call('Other/Parser.swift','Parser.parseLyricData','Other/XmlParser.swift','XmlParser.parseLyricData');
call('Other/Parser.swift','Parser.parseLyricData','Other/KrcParser.swift','KRCParser.parse.withPitch');
call('Other/KrcParser.swift','KRCParser.parse.withPitch','Other/PitchParser.swift','PitchParser.parse');
implementsType('Scoring/ScoringMachine/ScoringMachine.swift','ScoringMachine','Scoring/ScoringMachineProtocol.swift','ScoringMachineProtocol');
implementsType('Scoring/ScoringMachineEx/ScoringMachineEx.swift','ScoringMachineEx','Scoring/ScoringMachineProtocol.swift','ScoringMachineProtocol');
implementsType('Scoring/View/ScoringView.swift','ScoringView','Scoring/ScoringMachineProtocol.swift','ScoringMachineDelegate');
implementsType('KaraokeView.swift','KaraokeView','Scoring/View/ScoringView+Events.swift','ScoringViewDelegate');
implementsType('KaraokeView.swift','KaraokeView','Other/ProgressChecker.swift','ProgressCheckerDelegate');
implementsType('KaraokeView.swift','KaraokeView','Lyrics/LyricsView.swift','LyricsViewDelegate');
implementsType('Lyrics/LyricsView.swift','LyricsView','Lyrics/LyricMachine+Events.swift','LyricMachineDelegate');
implementsType('Scoring/Other/ScoreAlgorithm.swift','ScoreAlgorithm','Events.swift','IScoreAlgorithm');
implementsType('Other/Logger.swift','ConsoleLogger','Events.swift','ILogger');
implementsType('Other/Logger.swift','FileLogger','Events.swift','ILogger');
for(const [index,graph] of graphs){
 const seen=new Set();graph.edges=graph.edges.filter(e=>{const k=[e.source,e.target,e.type].join('|');if(seen.has(k))return false;seen.add(k);return true;});
 const b=scan.batches.find(b=>b.batchIndex===index);const importCount=b.files.reduce((n,f)=>n+(b.batchImportData[f.path]||[]).length,0);if(graph.edges.filter(e=>e.type==='imports').length!==importCount)throw Error('import mismatch');
 for(const e of graph.edges){for(const id of [e.source,e.target]){if(allNodes.has(id))continue;const p=id.startsWith('file:')?id.slice(5):null;if(!p||!allPaths.has(p))throw Error('unknown endpoint '+id);}}
 const parts=Math.ceil(Math.max(graph.nodes.length/60,graph.edges.length/120));const files=b.files.map(f=>f.path).sort();const size=Math.ceil(files.length/parts);
 for(let k=0;k<parts;k++){const owned=new Set(files.slice(k*size,(k+1)*size));const nodes=graph.nodes.filter(n=>owned.has(n.filePath));const ids=new Set(nodes.map(n=>n.id));const edges=graph.edges.filter(e=>ids.has(e.source));const out=`.understand-anything/intermediate/batch-${index}${parts>1?'-part-'+(k+1):''}.json`;fs.writeFileSync(out,JSON.stringify({nodes,edges},null,2)+'\n');console.log(out+' '+nodes.length+' nodes '+edges.length+' edges');}
 console.log('TOTAL batch '+index+': '+graph.nodes.length+' nodes '+graph.edges.length+' edges; imports '+importCount+'; 0 files skipped.');
}
