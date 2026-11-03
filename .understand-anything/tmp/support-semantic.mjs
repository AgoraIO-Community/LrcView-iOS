import fs from 'node:fs';
import path from 'node:path';
const root='/Users/weihognqin/Documents/work/KLyrics/LrcView-iOS';
const batches=JSON.parse(fs.readFileSync(`${root}/.understand-anything/intermediate/batches.json`)).batches;
const selected=[1,2,3,4,5,6,9,10];
const allFiles=batches.flatMap(b=>b.files), known=new Map(allFiles.map(f=>[f.path,f]));
const contents=new Map();
const text=p=>{if(!contents.has(p))contents.set(p,fs.readFileSync(`${root}/${p}`,'utf8'));return contents.get(p)};
const typeOf=f=>f.fileCategory==='docs'?'document':f.fileCategory==='config'?'config':'file';
const idOf=p=>`${typeOf(known.get(p))}:${p}`;
const code='AgoraLyricsScore/Class/', test='AgoraLyricsScore/Tests/', demo='Demo/Demo/Other/Utils/';
const descriptions={
 TestDownload:'验证歌词 ZIP/XML 与 LRC 下载、进度、缓存命中、重复请求及清理后重新下载；这些用例依赖真实测试服务。',
 TestDownloadCancle:'启动多文件网络下载并取消指定请求，检查回调数及缓存文件数，覆盖取消行为。',
 TestDownloadFile:'验证歌词下载缓存数量上限、已有文件命中及缓存年龄配置的行为，使用网络服务和委托回调。',
 TestDownloadForFakeUrl:'验证非法 URL、连接失败、DNS 或超时、HTTP 404 等错误分类与回调，部分用例依赖网络条件。',
 TestDownloadLifecycle:'离线验证 ZIP 缓存名映射、任务目录清理、失败后重试以及下载数据读取和缓存失败处理。',
 TestDownloadMuti:'混合有效与无效 URL 发起多文件下载，验证各请求完成及失败通知。',
 TestDownloadMutiThread:'通过多个调度队列发起下载和取消，检查并发访问及取消后不再回调的契约。',
 TestDownloadTemporaryFile:'验证下载文件截断、同名任务目录隔离、关闭与删除职责和防止文件名逃逸，附独立 XCTest 入口。',
 TestFileCache:'创建本地模拟缓存文件，验证按数量和创建时间清理、缓存全量删除与年龄过期规则。',
 TestLyricsArchiveContent:'验证 ZIP 解压结果只选择唯一普通文件，覆盖嵌套、隐藏、空目录、多文件及处理失败日志。',
 TestLineScoreRecorder:'以 KRC 和配套 pitch 模型验证逐句分累加，以及向前回跳时撤销相应句分。',
 TestKaraokeView:'使用历史异常 XML 重现卡拉 OK 内部打分长进度推进与重置问题，并等待逐句完成回调。',
 TestLyricsView:'验证含音符间隙时的逐词歌词进度计算，检查空隙内返回无进度而有效音符内返回进度。',
 Extensions:'为测试 Bundle 资源定位提供标记类型，并扩展 Data 的闭区间截取。',
 TestLrcParser:'直接验证增强 LRC 的逐词时间标记识别、词段持续时间与旧版时间字符串解析规则。',
 TestParser:'覆盖统一歌词入口、XML/KRC/LRC 解析、异常时间和空数据、KRC/pitch 合并、增强 LRC 与版权行过滤。',
 TestTMEToneParser:'验证 TME 音高 JSON 与 LRC 合并、音调转频率、跨句截断、无计分行保留、坏记录和最长结束时间。',
 LogFileReader:'从实际卡拉 OK 日志读取两首歌曲的播放进度和本地音高事件，为离线打分重放提供有序输入。',
 TestEstimateScore:'以 50 毫秒音高记录和歌曲 XML 重放内部打分，核对多份演唱样本的历史累计分结果。',
 internal_scoring_rtc_token:'静态检查内部计分 Demo 的 RTC token 生成、带 token 入会与 MCC 初始化错误处理接线。',
 local_mcc_config:'检查本地凭证文件忽略规则、Config 引用和 Xcode 编译登记，并执行配置类型检查及项目语法校验；本图谱不读取被排除的本地文件。',
 tme_sdk_flow:'静态核验 TME 新 SDK 依赖、请求和播放回调、计分资料准备、RTC 本地音高、演唱页得分接线及麦克风权限提示。'
};
const docRoles={
 'download-temp-file-safety':'下载临时文件的独立目录、截断、成功消费和失败取消清理、缓存映射及重试',
 'zip-single-entry-extraction':'ZIP 解压后唯一普通文件选择、缓存消费及各步骤的错误日志',
 'iphone-online-karaoke':'曾经规划的独立 iPhone 在线卡拉 OK 应用、凭证服务、会话状态和页面流程；部分方案后来被旧版 Demo 恢复取代',
 'restore-legacy-demo':'通过回退历史合并恢复旧版 Demo、依赖安装及模拟器验证',
 'local-mcc-config':'本地 MCC 凭证隔离、配置引用、忽略规则和编译登记',
 'tme-response-parser':'TME 八类业务响应的类型模型、后台解析、主线程回调和旧请求过滤',
 'tme-tone-data':'TME 音高 JSON/LRC 合并、可计分行筛选及现有逐句计分兼容',
 'tme-demo-scoring':'计分资料准备、媒体与资料播放门槛、RTC 音高和进度输入及独立演唱页',
 'tme-microphone-permission':'TME 启动前麦克风授权、重复请求抑制及退出后迟到回调取消'
};
const summaries={
 testNormalXMLSucess:'下载 ZIP/XML 并再次请求，分别检查网络完成、进度与缓存命中。',
 testNormalLRCSucess:'下载普通 LRC 并再次请求，验证进度、字节数和本地缓存路径。',
 testUrlRepeatFail:'同时提交相同 URL，验证正在下载的重复请求被拒绝。',
 testSame:'成功下载、清空缓存后再次下载相同 URL，验证状态释放。',
 testExample:'执行文件所属回归场景，通过期望和委托核对完成行为。',
 testMaxFile:'验证超出缓存数量上限时按旧文件顺序删除，且重复命中不增加条目。',
 testMaxAge:'配置缓存年龄并重复下载，验证对应进度和完成回调。',
 testMaxFileAge:'等待模拟缓存文件过期后清理，验证缓存数量归零。',
 testFakeUrlFail:'提交无法连接的 URL，等待并验证连接失败错误。',
 testFakeUrlFail2:'提交不存在的域名，验证 DNS 或超时错误。',
 testFakeUrlFail3:'提交不存在的文件，验证 HTTP 404 业务下载错误。',
 testFakeUrlFail4:'提交不可达地址，验证网络超时错误。',
 testRemoveDownloadedItemDeletesTaskDirectory:'清理下载项时验证整个独立任务目录被删除。',
 testRemoveDownloadedItemPreservesLegacyDownloadRoot:'清理历史共享根内的单个文件，验证下载根目录仍然保留。',
 testManagerAllowsRetryAfterFailure:'注入立即失败的下载器并重复同 URL，验证失败释放管理器条目。',
 testDownloadedLyricsFileReadsAndCachesData:'消费已下载文件，验证返回原始数据及成功写入缓存。',
 testDownloadedLyricsFileThrowsWhenSourceCannotBeRead:'提供不存在的下载文件，验证数据读取错误抛出。',
 testDownloadedLyricsFileReturnsCacheFailureWithoutDiscardingData:'以目录作为缓存目标触发失败，验证仍保留读取数据并返回缓存错误。',
 makeRootURL:'为下载生命周期测试创建唯一系统临时目录。',
 testMuti:'批量提交多个有效及无效请求，并等待完成和失败通知。',
 testMutiThread:'多个后台队列并发操作下载和缓存配置，验证各请求完成。',
 testMutiThread1:'在不同队列下载并取消无效 URL，验证取消后不触发下载完成回调。',
 testOpenStartsWithEmptyFile:'预置旧内容后重新打开并写入，验证新下载不会追加旧数据。',
 testRemoveDeletesWholeTaskDirectory:'向任务临时文件写入后删除，验证整个任务目录被清理。',
 testClosePreservesCompletedFileUntilConsumerCleanup:'写入并关闭临时文件，验证已完成内容仍供消费者读取。',
 testReturnsOnlyRegularFileFromNestedDirectory:'在嵌套目录创建唯一普通文件，验证 ZIP 内容选择不受目录层级影响。',
 testFailureDescriptionIncludesRequestStepPathAndError:'验证解压处理失败描述包含请求 ID、处理步骤、归档路径及错误原因。',
 testLineScoreRecorder:'设置多句分数后在不同句起点 seek，验证累计分随回跳撤销。',
 testLyricsToneSpace:'针对 XML 中音符间隙，检查逐词进度只在有效音符时段产生。',
 testLrcParseOfEnhancedFormat:'验证逐词时间标记识别、文字拼接和最后词段持续时间。',
 testLrcFile:'通过公共入口读取普通 LRC，验证歌词行和内容。',
 testLrcFile2:'读取另一份普通 LRC，验证非空歌词及第一行内容。',
 testXMLFile:'解析正常 XML，核对元数据、开始时间、总时长、前奏和音高标记。',
 testTimeIssue2:'解析时间异常 XML，验证 ScoringMachine 展开后的音符不会逆序重叠。',
 testOneline:'验证压成单行的 XML 仍可解析并保留第一句时间。',
 testNoWordInTone:'验证 XML 音符可以含空文字且保持时间和相邻文字。',
 testKRCFile:'解析 KRC 并施加歌词偏移，验证句数、元数据、时长与无音高状态。',
 testKRCFile2:'解析另一首 KRC，验证总句数和末句结束时间。',
 testKRCFile3:'重放历史 KRC 异常模式，验证不崩溃并产生空行列表。',
 testKRCFile4:'解析多句 KRC，验证获得完整歌词行。',
 testPitchParser:'解析配套 pitch JSON，核对音高记录数量和首末记录字段。',
 testKrcPitchMerge:'合并 KRC 与 pitch JSON，验证歌词、音高数据和可计分前奏时间。',
 testKrcEmptyPitchData:'只解析 KRC 不传音高，验证仍能显示歌词并正确标记无音高。',
 testLryType:'验证公共入口识别 KRC 类型并保留歌曲标题、行数和开始时间。',
 testEnhancedLrcFile:'验证增强 LRC 的逐词时间及跨行一毫秒间隙，保持无音高展示状态。',
 testEnhancedLrcFile2:'验证另一份增强 LRC 的行数、首词时间与行间时长。',
 testEnhancedLrcFile3:'验证长时间戳增强 LRC 的行数、单字时间和跨行边界。',
 testEnhancedLrcFile4:'验证增强 LRC 的格式变体仍保留行数、逐词时间与无音高状态。',
 testIncludeCopyrightSentence1:'在 KRC/pitch 合并中关闭版权行，验证过滤数量和首个可唱句。',
 testIncludeCopyrightSentence2:'对两首 KRC/pitch 样本过滤版权行，验证剩余行数与版权行计数。',
 testConvertsPitchAndPreservesUnscoredLyrics:'验证音调数值转频率，保留标题署名空行但只提取有效计分行。',
 testCentisecondBoundaryAndCrossingNote:'验证二三位小数时间戳换算及跨下一句的音符边界截断。',
 testSkipsInvalidRecordsAndTimedCredits:'验证坏字段、无效音调和有时间署名被跳过，不污染有效计分行。',
 testLastLineEndsAfterLongestOverlappingNote:'验证末句持续时间由最晚结束的有效重叠音符决定。',
 parseOptional:'创建会话临时音高和歌词文件，调用公共 TME 合并入口并自动清理目录。',
 readFromFile:'按 setLyricData 分割两首歌日志并按原顺序提取进度和音高事件。',
 goTest:'读取 XML 和音高样本，推进 20 毫秒进度及 50 毫秒音高以重放打分。',
 parse:'兼容 CRLF 和 LF 读取每行浮点音高记录。',
 scoringMachine:'在逐句结束回调中核验历史累计分并完成对应演唱样本期望。',
 onLyricsFileDownloadCompleted:'按当前用例检查下载数据、缓存或错误并满足异步测试期望。',
 onLyricsFileDownloadProgress:'按当前测试阶段确认下载进度通知。',
 setUpWithError:'为本地文件测试创建唯一临时目录并准备测试状态。',
 download:'注入立即失败结果，用于验证下载管理器允许重试。'
};
// Swift is unsupported by the bundled parser. Supplement already-reviewed declarations,
// masking strings/comments solely to locate balanced source boundaries accurately.
function mask(s){return s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"""[\s\S]*?"""|"(?:\\.|[^"\\])*"/g,m=>m.replace(/[^\n]/g,' '));}
function swiftDecls(p){const s=text(p),m=mask(s),rx=/^[ \t]*(?:(?:private|public|internal|fileprivate|open|final|override|static|class|mutating)\s+)*(func|class|struct)\s+(\w+)/gm;const out=[];
 for(const hit of m.matchAll(rx)){const kind=hit[1],name=hit[2],start=hit.index;const open=m.indexOf('{',start);if(open<0)continue;let depth=1,end=open+1;while(end<m.length&&depth){if(m[end]==='{')depth++;if(m[end]==='}')depth--;end++;}const a=m.slice(0,start).split('\n').length,b=m.slice(0,end).split('\n').length;if((kind==='func'&&b-a+1>=10)||(kind!=='func'&&b-a+1>=20))out.push({kind,name,start:a,end:b});}return out;}
const testDeps={
 TestDownload:['Downloader/LyricsFileDownloader.swift','Downloader/Downloader.swift','Downloader/FileCache.swift','KaraokeView.swift'],
 TestDownloadCancle:['Downloader/LyricsFileDownloader.swift','Downloader/Downloader.swift','Downloader/FileCache.swift'],
 TestDownloadFile:['Downloader/LyricsFileDownloader.swift','Downloader/Downloader.swift','Downloader/FileCache.swift'],
 TestDownloadForFakeUrl:['Downloader/LyricsFileDownloader.swift','Downloader/Downloader.swift'],
 TestDownloadLifecycle:['Downloader/Downloader.swift','Downloader/DownloaderManager.swift','Downloader/DownloadTemporaryFile.swift','Downloader/DownloadedLyricsFile.swift','Downloader/Extentions.swift'],
 TestDownloadMuti:['Downloader/LyricsFileDownloader.swift','Downloader/Downloader.swift'],
 TestDownloadMutiThread:['Downloader/LyricsFileDownloader.swift','Downloader/Downloader.swift'],
 TestDownloadTemporaryFile:['Downloader/DownloadTemporaryFile.swift','Downloader/Extentions.swift'],
 TestFileCache:['Downloader/FileCache.swift','Downloader/Extentions.swift'],
 TestLyricsArchiveContent:['Downloader/LyricsArchiveContent.swift'],
 TestLineScoreRecorder:['Other/LineScoreRecorder.swift','KaraokeView.swift'],
 TestKaraokeView:['KaraokeView.swift'],
 TestLyricsView:['KaraokeView.swift','Lyrics/LyricMachine.swift','Lyrics/LyricCell.swift'],
 TestLrcParser:['Other/LrcParser.swift'],
 TestParser:['KaraokeView.swift','Other/Parser.swift','Other/KrcParser.swift','Other/PitchParser.swift','Scoring/ScoringMachine/ScoringMachine.swift'],
 TestTMEToneParser:['KaraokeView.swift','Other/TMEToneParser.swift','Model.swift'],
 TestEstimateScore:['KaraokeView.swift','Scoring/ScoringMachine/ScoringMachine.swift']
};
const docDeps={
 'download-temp-file-safety':[`${code}Downloader/DownloadTemporaryFile.swift`,`${code}Downloader/Downloader.swift`,`${code}Downloader/DownloaderManager.swift`,`${code}Downloader/DownloadedLyricsFile.swift`,`${code}Downloader/LyricsFileDownloader.swift`,`${test}TestDownload/TestDownloadLifecycle.swift`],
 'zip-single-entry-extraction':[`${code}Downloader/LyricsArchiveContent.swift`,`${code}Downloader/LyricsFileDownloader.swift`,`${test}TestDownload/TestLyricsArchiveContent.swift`],
 'local-mcc-config':['Demo/Demo/Config.swift','Demo/Demo/localConfig.example.swift','Demo/Demo.xcodeproj/project.pbxproj','scripts/tests/local_mcc_config.sh'],
 'tme-response-parser':[`${demo}TMEParser.swift`,`${demo}TMEParserModels.swift`,`${demo}TMEResponseTracker.swift`,`${demo}TmeSongCatalog.swift`,`${demo}TmeManager.swift`,'scripts/tests/TMEParserTests.swift'],
 'tme-tone-data':[`${code}Other/TMEToneParser.swift`,`${code}KaraokeView.swift`,`${code}Model.swift`,`${code}Scoring/ScoringMachine/ScoringMachine.swift`,`${test}TestParser/TestTMEToneParser.swift`,`${test}TestScoringMachine/TestTMEToneScoring.swift`],
 'tme-demo-scoring':[`${demo}TMEScoringPreparation.swift`,`${demo}TMEPlaybackGate.swift`,`${demo}TmeManager.swift`,'Demo/Demo/VC/MainVC/TmeSingingVC.swift','Demo/TME_SCORING.md','scripts/tests/TMEScoringPreparationTests.swift'],
 'tme-microphone-permission':[`${demo}TMEMicrophonePermissionGate.swift`,`${demo}TmeManager.swift`,'Demo/Demo/VC/MainVC/TmeTestVC.swift','Demo/Demo.xcodeproj/project.pbxproj','scripts/tests/TMEMicrophonePermissionGateTests.swift']
};
let totalNodes=0,totalEdges=0;
for(const batch of batches.filter(b=>selected.includes(b.batchIndex))){
 const extracted=JSON.parse(fs.readFileSync(`${root}/.understand-anything/tmp/ua-file-extract-results-${batch.batchIndex}.json`));if(!extracted.scriptCompleted)throw Error('Extraction incomplete');
 const nodes=[],edges=[],edgeSet=new Set();
 const edge=(source,target,type,weight)=>{if(source===target)return;const k=`${source}|${target}|${type}`;if(!edgeSet.has(k)){edges.push({source,target,type,direction:'forward',weight});edgeSet.add(k)}};
 for(const f of batch.files){const p=f.path,src=text(p),base=path.basename(p),stem=base.replace(/\.[^.]+$/,''),type=typeOf(f);let summary,tags=['测试','资源','歌词'];
  if(descriptions[stem]){summary=descriptions[stem];tags=f.fileCategory==='script'?['测试','接线校验','脚本']:['测试','回归','swift'];}
  else if(p.startsWith('docs/')){const key=Object.keys(docRoles).find(k=>stem.includes(k));summary=`历史${p.includes('/plans/')?'实施计划':'设计文档'}：记录${docRoles[key]||'项目方案与验证'}。运行时行为以当前源码为准。`;tags=['文档','历史设计','实施计划'];}
  else if(p.includes('Media.xcassets')){const asset=p.split('/').at(-2);summary=asset==='Media.xcassets'?'库内图像资源目录的 Xcode 元数据。':`配置 ${asset} 图像资源的文件名、设备类型和分辨率槽位，供音准视图绘制。`;tags=['资源配置','图像','音准视图'];}
  else if(base==='readme.txt'){summary='说明歌词测试样本的正常格式、零音高和明显时间错误案例，对应解析回归素材。';tags=['文档','测试样本','格式说明'];}
  else if(/_50ms_pitch\.txt$/.test(p)){summary=`逐行浮点音高记录，${stem.startsWith('houlai')?'后来':'七里香'}演唱样本按 50 毫秒采样，供 TestEstimateScore 重放计分。`;tags=['测试样本','音高记录','打分回归'];}
  else if(p.includes('/TestLogFile/')&&p.endsWith('.txt')){summary='实际卡拉 OK 调试日志，含两首歌的歌词加载、进度和本地音高事件，用于离线重放历史打分流程。';tags=['测试样本','调试日志','打分重放'];}
  else if(p.endsWith('.xml')){const name=/<name>([^<]*)/.exec(src)?.[1]?.trim()||stem;const variants={ '147383':'后半段零音高', 'CJ1420023417':'明显时间错误', 'noWordInTone':'音符文字为空', '745012-timeissue2':'音符时间异常', '810507-oneline':'压成单行格式', '872957':'历史异常音符崩溃', 'testissue60022':'历史长进度与计分回归'};summary=`歌曲“${name}”的 XML 歌词和音高测试素材，包含句子、音符时间与文字${variants[stem]?`；覆盖${variants[stem]}场景`:''}。${p.startsWith('Demo/')?'用于 Demo 本地演示。':'供解析或打分测试读取。'}`;tags=['测试样本','xml','歌词音高'];}
  else if(p.endsWith('.pitch')){summary='KRC 配套音高 JSON，pitchDatas 保存 pitch、startTime 与 duration，供统一解析器合并成可计分歌词模型。';tags=['测试样本','音高数据','krc合并'];}
  else if(p.endsWith('.krc')){summary=stem==='krc-error-pattern'?'历史异常 KRC 单行模式，验证解析不会崩溃并返回空歌词列表。':'KRC 歌词文本样本，包含歌曲元数据、句起点和逐词偏移时长，用于格式识别、版权行过滤及配套音高合并回归。';tags=['测试样本','krc','解析回归'];}
  else if(p.endsWith('.lrc')){summary=stem.startsWith('Enhanced')?'增强 LRC 逐词时间戳样本，验证行时间、词段时长和行间边界，素材自身不携带音高。':'普通 LRC 时间行样本，验证歌词格式识别和逐行显示，素材自身不携带音高。';tags=['测试样本','lrc','时间戳'];}
  else throw Error(`No semantic summary ${p}`);
  const r=extracted.results.find(r=>r.path===p),nonEmpty=r?.nonEmptyLines??src.split('\n').filter(l=>l.trim()).length;
  const fixture=!p.endsWith('.swift')&&!p.endsWith('.md')&&!p.endsWith('.sh');const complexity=fixture?'simple':nonEmpty>200?'complex':nonEmpty>=50?'moderate':'simple';
  nodes.push({id:idOf(p),type,name:base,filePath:p,summary,tags,complexity,...(fixture&&p.includes('/Resource/')?{languageNotes:'此节点是歌词/音高测试数据，节点类型沿用扫描器分类，不是运行时配置或产品说明。'}:{})});
  if(f.fileCategory==='code')for(const target of batch.batchImportData[p]||[])edge(idOf(p),`file:${target}`,'imports',0.7);
  if(p.endsWith('.swift')){
    const seen=new Set();for(const d of swiftDecls(p)){let name=d.name; if(seen.has(`${d.kind}:${name}`))name=`${name}@${d.start}`;seen.add(`${d.kind}:${name}`);const kind=d.kind==='func'?'function':'class';const id=`${kind}:${p}:${name}`;
     const subSummary=kind==='class'?`${d.name} 组织${summary}`:summaries[d.name]||`执行 ${d.name} 回归步骤：${summary}`;
     nodes.push({id,type:kind,name,filePath:p,lineRange:[d.start,d.end],summary:subSummary,tags:['测试',kind==='class'?'测试组织':'行为校验','swift'],complexity:d.end-d.start>=150?'complex':d.end-d.start>=50?'moderate':'simple'});edge(idOf(p),id,'contains',1);
    }
    for(const dep of testDeps[stem]||[]){const target=code+dep;if(!known.has(target))throw Error(`missing ${target}`);edge(idOf(p),idOf(target),'depends_on',0.6);edge(idOf(target),idOf(p),'tested_by',0.5);}
    // Fixture references are literal names or stable test sample names read in source.
    for(const data of allFiles.filter(x=>x.path.includes('/Tests/Resource/'))){const b=path.basename(data.path),s=b.replace(/\.[^.]+$/,'');if(src.includes(`"${b}"`)||src.includes(`"${s}"`))edge(idOf(p),idOf(data.path),'depends_on',0.6);}
    if(src.includes('Bundle.current')&&stem!=='Extensions')edge(idOf(p),idOf(`${test}TestParser/Extensions.swift`),'depends_on',0.6);
  }
  if(p.startsWith('docs/')){const key=Object.keys(docRoles).find(k=>stem.includes(k));for(const target of docDeps[key]||[])if(known.has(target))edge(idOf(p),idOf(target),'documents',0.5);}
  if(p.includes('Media.xcassets')&&!p.endsWith('Media.xcassets/Contents.json'))edge(idOf(p),idOf(`${code}Scoring/View/LocalPitchView.swift`),'configures',0.6);
  if(p.endsWith('.sh')){const targets=[...new Set([...src.matchAll(/(?:Demo\/[\w/+.]+\.(?:swift|pbxproj)|Demo\/Podfile)/g)].map(m=>m[0]))];for(const target of targets.filter(t=>known.has(t))){edge(idOf(p),idOf(target),'depends_on',0.6);edge(idOf(target),idOf(p),'tested_by',0.5);}}
 }
 const ids=new Set(nodes.map(n=>n.id));if(ids.size!==nodes.length)throw Error('duplicate node');
 const importCount=edges.filter(e=>e.type==='imports').length,expected=batch.files.filter(f=>f.fileCategory==='code').reduce((s,f)=>s+(batch.batchImportData[f.path]||[]).length,0);if(importCount!==expected)throw Error('imports mismatched');
 for(const e of edges)for(const id of [e.source,e.target])if(!ids.has(id)){const fp=id.replace(/^(file|config|document):/,'');if(!known.has(fp))throw Error(`Unverified external node ${id}`);}
 const parts=batch.batchIndex===10?3:Math.ceil(Math.max(nodes.length/60,edges.length/120));const sorted=batch.files.map(f=>f.path).sort(),chunkSize=Math.ceil(sorted.length/parts);let written=0;
 for(let i=0;i<parts;i++){const group=new Set(sorted.slice(i*chunkSize,(i+1)*chunkSize));const partNodes=nodes.filter(n=>group.has(n.filePath)),partIds=new Set(partNodes.map(n=>n.id));
  // Production->test tested_by belongs with its target test's batch fragment.
  const partEdges=edges.filter(e=>partIds.has(e.source)||(!ids.has(e.source)&&partIds.has(e.target)));
  if(!partNodes.length)continue;if(partNodes.length>60||partEdges.length>120)throw Error(`Explicit part size validation failure: batch ${batch.batchIndex} part ${i+1} nodes ${partNodes.length} edges ${partEdges.length}`);const out=`${root}/.understand-anything/intermediate/batch-${batch.batchIndex}${parts>1?`-part-${i+1}`:''}.json`;fs.writeFileSync(out,JSON.stringify({nodes:partNodes,edges:partEdges},null,2)+'\n');written++;
 }
 totalNodes+=nodes.length;totalEdges+=edges.length;console.log(`batch ${batch.batchIndex}: ${written} parts, ${nodes.length} nodes, ${edges.length} edges; imports ${importCount}/${expected}; no skips`);
}
console.log(`TOTAL ${totalNodes} nodes ${totalEdges} edges`);
