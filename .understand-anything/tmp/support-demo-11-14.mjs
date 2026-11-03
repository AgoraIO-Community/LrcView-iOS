import fs from 'node:fs';
import path from 'node:path';
const root='/Users/weihognqin/Documents/work/KLyrics/LrcView-iOS';
const batches=JSON.parse(fs.readFileSync(`${root}/.understand-anything/intermediate/batches.json`)).batches;
const all=batches.flatMap(b=>b.files),known=new Map(all.map(f=>[f.path,f]));
const ty=f=>f.fileCategory==='docs'?'document':f.fileCategory==='config'?'config':'file';
const id=p=>`${ty(known.get(p))}:${p}`;
const lib='AgoraLyricsScore/Class/',util='Demo/Demo/Other/Utils/',test='AgoraLyricsScore/Tests/';
const descriptions={
 TestMockScoring:'通过 XML 模型模拟每个音符一次或多次音高命中，核对逐句累计分与重复采样场景。',
 TestMockScoringByLogFile:'读取历史两首歌日志并重放第一首 XML 的音高与进度，打印逐句分用于诊断；日志音高解析要求 iOS 16，当前用例没有严格分数断言。',
 TestScoringMachine:'验证原内置打分器的句索引、累计分、音高坐标、音域变换、计算分数及音符命中边界与崩溃回归。',
 TestScoringMachineEx:'验证扩展打分器的句索引、音高坐标、KRC/pitch 命中、归一化音高及分层打分阈值。',
 TestTMEToneScoring:'集成 TME 音高/LRC 合并与内置打分，验证只对可计分行回调、累计分、主线程、半开区间和末句结束时间。',
 AppDelegate:'iOS Demo 的 @main 启动入口，初始化日志并创建默认 Scene 配置。',
 SongListVC:'旧版歌曲选择表格，以名称和歌手展示列表，并通过委托返回内部歌曲编码与高潮片段信息。',
 ViewTestVC:'通过本地 XML 演示并手动修改 KaraokeView、歌词和音准视图外观参数，提供背景、字体、布局和计分开关调试。',
 DownloadView:'显示歌词下载任务的进度、结果和取消状态，并将新增任务、全量添加、清理缓存与取消交给控制器委托。',
 KTVView:'组合 KaraokeView 与外部 ScoreEffectUI 的逐句分、等级和激励视图，提供旧版卡拉 OK 页面布局。',
 LyricsFileCheckView:'将音高片段、歌词句和音符绘成时间轴，同时展示句时间表格，向检查控制器回报选择与滚动。',
 MainView:'旧版内置计分页面视图，组合歌词音准与得分效果，应用 Param 外观设置并将跳前奏、切歌、暂停和原伴奏切换交给委托。',
 ViewController:'Demo 功能导航入口，以集成、体验、模块分组进入内置计分、TME 选歌和各调试场景。',
 DownloaderManagerBehavior:'独立命令行测试，提供日志与下载器桩，注入立即失败结果验证 DownloaderManager 释放同 URL 任务并允许重试。',
 DownloadTemporaryFileBehavior:'离线命令行行为测试，覆盖任务目录隔离与清理、文件名安全、缓存命名、ZIP 唯一文件以及缓存失败不丢下载数据。',
 TMEMicrophonePermissionGateTests:'离线命令行测试，验证已授权或拒绝、只发起一次未决定授权、取消后丢弃迟到授权及主线程回调。',
 TMEParserTests:'离线命令行测试，覆盖 TME 八类响应、嵌套字段、最小/空列表、错误类型和后台解析的主线程异步顺序回调。',
 TMEPlaybackGateTests:'验证媒体打开和资料成功/失败任意顺序只启动一次，以及停止后忽略迟到资料事件。',
 TMEResponseTrackerTests:'验证请求 ID 消费、旧响应过滤、清理取消及回调重入后旧状态不得覆盖新请求。',
 TMEScoringPreparationTests:'以 URLProtocol 模拟文件下载，验证原始 songId、匹配歌曲和非空 LRC、签名 URL 保留、下载/解析失败及取消/复用 ID 的会话隔离。',
 TmeSongCatalogTests:'验证曲库保留字符串歌曲 ID、只展示六首、HTTP/业务/JSON 错误，以及完整 TME 歌曲元数据解码。'
};
const funcSummaries={
 testAll:'为 XML 前几句的每个音符输入一次匹配音高，等待历史累计分达到 500。',
 testAll2:'持续推进同一句进度并重复音高输入，验证历史累计分为 66。',
 scoringMachine:'接收逐句计分结果并记录索引、累计分或满足当前回归期望。',
 readFromFile:'按日志中的歌词加载分段，关联最近进度与音高，为历史两首歌曲构建重放输入。',
 goTest:'解析指定 XML 后依次回放记录进度和音高，并推进到歌曲末尾。',
 testCurrentIndexOfLine:'验证句结束点及结束点后一毫秒的当前句索引。',
 testCalculatedCumulativeScore:'验证负索引、有效句索引和越界末尾的累计分计算。',
 testGetCenterY:'验证音高映射至画布 Y 坐标、超范围夹取及无效尺寸返回 nil。',
 testCalculatedY:'验证扩展打分画布的音高坐标、边界夹取和无效参数。',
 testCalculatedYWithScore:'验证归一化计分数据的画布坐标及非法尺寸。',
 testVoiceChange:'验证本地声音按标准音域进行倍频或半频调整。',
 testCalculatedScore:'核对多种标准/人声音高差异对应的内置连续分数。',
 testHit:'验证歌曲模型展开后的音符在指定毫秒进度能否命中。',
 testPerformanceExample:'以测量块执行音符命中查找或历史测试占位。',
 testNoCrashWhenEndTimeGatterThanBeginTime:'重放历史 XML 音符时间异常，验证创建打分数据不崩溃。',
 testCalculateScoreAfterNormalization:'验证扩展打分器按归一化音高差分层得到 100 到 50 或 0 分。',
 testOnlyScorableLyricsProduceLineCallbacks:'将 TME 合并模型推进至两句结束，验证署名/空行不回调且索引与累计分一致。',
 testTMENoteEndIsExclusiveButLegacyEndRemainsInclusive:'验证 TME 音符结束点不接受采样，而旧 XML 模型仍按包含结束点命中。',
 testOverlappingTMENotesKeepTheLatestLineEnd:'验证重叠音符所在句子的结束时间使用最晚结束点。',
 createData:'构造本页面的表格分组和调试功能条目。',
 setupUI:'创建页面或视图子组件并配置约束、颜色与显示参数。',
 commonInit:'配置按钮事件和表格数据源委托。',
 buttonTap:'将对应按钮转换为视图动作并通知控制器委托。',
 updateView:'将 Param 中的歌词字体、音准绘制和计分参数应用到 KaraokeView。',
 setDrawInfo:'将音高、歌词句及音符矩形绘制成可滚动时间轴并刷新句列表。',
 tableView:'根据表格选择切换 Demo 功能或更新歌词音准调试参数。',
 testFreshWrite:'预置旧内容并重新打开写入，验证文件截断而非追加。',
 testCloseAndRemove:'验证关闭保留完成文件，删除则清理整个任务目录。',
 testFilenameCannotEscapeTaskDirectory:'以父目录路径文件名验证目标只能位于独立任务目录。',
 testCacheFilenameMapping:'验证 ZIP URL 映射 XML 缓存名，LRC URL 保留扩展名并排除查询参数。',
 testDownloadedItemCleanup:'验证新式任务目录整体清理和历史根文件清理均保留下载根目录。',
 testOnlyRegularFileIgnoresNameAndExtension:'验证 ZIP 结果选择不要求特定名称和扩展名。',
 testOnlyRegularFileSupportsNestedContent:'验证嵌套目录中的唯一普通文件可以被选中。',
 testOnlyRegularFileSupportsHiddenFilename:'验证隐藏文件名不会被 ZIP 内容选择器排除。',
 testOnlyRegularFileRejectsInvalidCounts:'验证零个或多个普通文件的解压结果被拒绝。',
 testArchiveFailureDescriptionIncludesContext:'验证归档错误描述保留请求 ID、失败步骤、文件路径和错误。',
 testDownloadedLyricsFileReadsAndCachesData:'验证读取已下载数据并成功写入缓存。',
 testDownloadedLyricsFileReturnsCacheFailure:'验证缓存目标错误时保留已读取数据并返回缓存错误。',
 requireThrows:'执行操作并验证产生错误，供离线行为测试复用。',
 onSongs:'验证歌曲嵌套封面、分页信息、空列表和最小歌曲字段后记录主线程回调。',
 startLoading:'使用 URLProtocol 返回预置响应数据或下载错误，并记录请求 URL。',
 testRequestContainsOriginalSongId:'检查提交的 song-info JSON 使用 vendorId 2 和原始字符串 songId。',
 testSelectsMatchingSongAndLRC:'在多歌曲响应中只选匹配歌曲和 LRC，验证下载状态、签名 URL 及本地文件内容。',
 testMissingLRCFails:'提供只有 KRC 的响应，验证资料准备返回 invalidSongInfo。',
 testSkipsEmptyLRCUrl:'跳过空 LRC 地址并选择后续有效 LRC，验证模型准备完成。',
 testDownloadAndParsingFailures:'分别模拟资源下载失败及模型解析 nil，验证失败类型且只完成一次。',
 testCancelIgnoresLateResponse:'取消资料会话后输入迟到响应，验证不处理并不触发完成。',
 testCancelDuringStatusStopsOtherDownloads:'在下载状态回调中取消会话，验证停止后续下载状态和完成。',
 testCancelBeforeParsingSkipsModel:'在解析状态回调取消，验证解析闭包不执行并无完成回调。',
 testOldParserCallbackCannotAffectNewSongWithReusedRequestId:'旧解析错误排队后取消并复用 requestId，验证旧结果不会失败新歌曲。'
};
function mask(s){return s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|#"[\s\S]*?"#|"""[\s\S]*?"""|"(?:\\.|[^"\\])*"/g,m=>m.replace(/[^\n]/g,' '));}
function defs(s){const m=mask(s),r=/^[ \t]*(?:@\w+(?:\([^\n]*?\))?\s+)?(?:(?:private|public|internal|fileprivate|open|final|override|static|class|mutating)\s+)*(func|class|struct)\s+(\w+)/gm,out=[];for(const h of m.matchAll(r)){const open=m.indexOf('{',h.index);if(open<0||m.slice(h.index,open).includes('}'))continue;let d=1,end=open+1;while(end<m.length&&d){if(m[end]==='{')d++;if(m[end]==='}')d--;end++;}const a=m.slice(0,h.index).split('\n').length,b=m.slice(0,end).split('\n').length,methods=(m.slice(open,end).match(/\bfunc\s+/g)||[]).length;if(h[1]==='func'?b-a+1>=10:b-a+1>=20||methods>=2)out.push({kind:h[1],name:h[2],a,b});}return out;}
const deps={
 TestMockScoring:[lib+'KaraokeView.swift',lib+'Scoring/ScoringMachine/ScoringMachine.swift'],
 TestMockScoringByLogFile:[lib+'KaraokeView.swift',lib+'Scoring/ScoringMachine/ScoringMachine.swift'],
 TestScoringMachine:[lib+'KaraokeView.swift',lib+'Scoring/ScoringMachine/ScoringMachine.swift',lib+'Scoring/Other/VoicePitchChanger.swift',lib+'Scoring/Other/ToneCalculator.swift'],
 TestScoringMachineEx:[lib+'KaraokeView.swift',lib+'Scoring/ScoringMachineEx/ScoringMachineEx.swift'],
 TestTMEToneScoring:[lib+'Other/TMEToneParser.swift',lib+'Model.swift',lib+'Scoring/ScoringMachine/ScoringMachine.swift'],
 DownloaderManagerBehavior:[lib+'Downloader/DownloaderManager.swift'],
 DownloadTemporaryFileBehavior:[lib+'Downloader/DownloadTemporaryFile.swift',lib+'Downloader/Extentions.swift',lib+'Downloader/DownloadedLyricsFile.swift',lib+'Downloader/LyricsArchiveContent.swift'],
 TMEMicrophonePermissionGateTests:[util+'TMEMicrophonePermissionGate.swift'],
 TMEParserTests:[util+'TMEParser.swift',util+'TMEParserModels.swift'],
 TMEPlaybackGateTests:[util+'TMEPlaybackGate.swift'],
 TMEResponseTrackerTests:[util+'TMEResponseTracker.swift'],
 TMEScoringPreparationTests:[util+'TMEScoringPreparation.swift',util+'TMEParser.swift',util+'TMEParserModels.swift'],
 TmeSongCatalogTests:[util+'TmeSongCatalog.swift',util+'TMEParserModels.swift'],
 KTVView:[lib+'KaraokeView.swift'],
 MainView:[lib+'KaraokeView.swift','Demo/Demo/VC/ParamVC/ParamSetVC+Info.swift'],
 ViewTestVC:[lib+'KaraokeView.swift','Demo/Demo/Other/Extensions.swift','Demo/Demo/VC/GCDTimer.swift','Demo/Demo/Resource/745012.xml'],
 LyricsFileCheckView:['Demo/Demo/VC/CheckLyric/CheckLyricVC.swift',lib+'Model.swift'],
 ViewController:['Demo/Demo/Other/Extensions.swift',...['MainVC/MainTestVC','MainVC/TmeTestVC','AudienceVC','HostVC','QiangChangVC','MiniSizeVC','FirstToneHintViewTestVC','NoLyricsTestVC','LyricsTestVC','AVPlayerTestVC','EmitterVC','ScoreAniVC','IncentiveVC','LyricLabelVC','OCVC.m','ProfileVC','DownloadVC'].map(x=>'Demo/Demo/VC/'+x+(x.endsWith('.m')?'':'.swift'))],
 AppDelegate:['Demo/Demo/Other/Log/Log.swift']
};
// Resolve verified spelling only; no file path outside the scanner is introduced.
for(const v of Object.values(deps))for(let i=0;i<v.length;i++)if(!known.has(v[i])){const basename=path.basename(v[i]);const candidates=all.filter(f=>path.basename(f.path)===basename);if(candidates.length===1)v[i]=candidates[0].path;else throw Error('Unresolved dependency '+v[i]);}
let total=0;
for(const batch of batches.filter(b=>[11,14].includes(b.batchIndex))){const extracted=JSON.parse(fs.readFileSync(`${root}/.understand-anything/tmp/ua-file-extract-results-${batch.batchIndex}.json`));if(!extracted.scriptCompleted||extracted.filesSkipped.length)throw Error('Extraction incomplete');const nodes=[],edges=[],seen=new Set();
 const edge=(s,t,type,w)=>{if(!known.has(t)&&!t.startsWith('function:')&&!t.startsWith('class:'))throw Error('unknown target '+t);const target=t.startsWith('function:')||t.startsWith('class:')?t:id(t);const k=[s,target,type].join('|');if(s!==target&&!seen.has(k)){edges.push({source:s,target,type,direction:'forward',weight:w});seen.add(k)}};
 for(const f of batch.files){const p=f.path,s=fs.readFileSync(`${root}/${p}`,'utf8'),stem=path.basename(p).replace(/\.[^.]+$/,''),type=ty(f);let summary=descriptions[stem],tags=['swift','组件','演示'];
  if(p.includes('/Tests/')||p.startsWith('scripts/tests/'))tags=['测试','回归','打分'];
  if(p.endsWith('project.pbxproj')){summary='Demo Xcode 工程配置，登记 Swift/资源及 CocoaPods 构建阶段；应用 target 使用 iOS 13、Swift 5 和录音音高计分权限文案，本地账号文件不进入图谱。';tags=['构建配置','xcode','demo'];}
  if(p.endsWith('contents.xcworkspacedata')){summary=p==='Demo/Demo.xcworkspace/contents.xcworkspacedata'?'CocoaPods 工作空间，连接 Demo 工程与生成的 Pods 工程，是运行 Demo 的入口；生成的依赖工程按本次范围排除。':'Demo 工程内部工作空间的自身引用元数据。';tags=['工作空间','xcode','构建入口'];}
  if(p.endsWith('Demo.xcscheme')){summary='共享 Demo scheme 配置 Debug 启动/分析和 Release 归档；Testables 为空，未在此 scheme 明确列入测试 target。';tags=['构建配置','xcode','scheme'];}
  if(p.includes('Assets.xcassets')){summary=`Demo 的 ${p.split('/').at(-2)} 资源配置，描述图像分辨率或强调色和 Xcode 资源元数据。`;tags=['资源配置','图像','demo'];}
  if(p.endsWith('LaunchScreen.storyboard')){summary='Demo 的静态启动屏 Storyboard，定义首屏背景布局与安全区域。';tags=['启动屏','界面配置','storyboard'];}
  if(p==='Demo/Podfile'){summary='配置 Demo 的本地歌词库与测试 spec、RTC/MCC SDK、token 生成、ZIP、得分效果和日志依赖，并对模拟器排除 arm64。';tags=['依赖配置','cocoapods','构建'];}
  if(p==='Demo/TME_SCORING.md'){summary='在已有 RTC/MCC/播放器中复制四个准备与门控文件接入 TME 计分的简版指南，解释原始 songId、下载降级、取消与音高进度回调。';tags=['接入指南','tme','打分'];}
  if(p==='README.md'){summary='项目公开接入说明；TME用法完整覆盖业务响应、音高/LRC 合并、资料下载、播放门控、麦克风、进度与逐句分，并列出通用歌词和音准组件 API。';tags=['接入指南','tme','歌词打分'];}
  if(!summary)throw Error('Missing summary '+p);const count=s.split('\n').filter(l=>l.trim()).length;nodes.push({id:id(p),type,name:path.basename(p),filePath:p,summary,tags,complexity:count>200?'complex':count>=50?'moderate':'simple'});
  if(f.fileCategory==='code')for(const target of batch.batchImportData[p]||[])edge(id(p),target,'imports',0.7);
  if(p.endsWith('.swift')){const names=new Set();for(const d of defs(s)){const kind=d.kind==='func'?'function':'class';let name=d.name;if(names.has(`${kind}:${name}`))name+=`@${d.a}`;names.add(`${kind}:${name}`);const subId=`${kind}:${p}:${name}`;const subSummary=kind==='class'?`${d.name} 组织${summary}`:d.name==='main'?`命令行测试入口：${summary}`:funcSummaries[d.name]||`执行 ${d.name} 的组件行为：${summary}`;nodes.push({id:subId,type:kind,name,filePath:p,lineRange:[d.a,d.b],summary:subSummary,tags:p.includes('Tests')||p.includes('Behavior')?['测试','行为验证','swift']:['组件','界面交互','swift'],complexity:d.b-d.a>150?'complex':d.b-d.a>=50?'moderate':'simple'});edge(id(p),subId,'contains',1);}
   for(const target of deps[stem]||[]){edge(id(p),target,'depends_on',0.6);if(p.includes('/Tests/')||p.startsWith('scripts/tests/'))edge(id(target),p,'tested_by',0.5);}
   if(p.startsWith(test)&&s.includes('Bundle.current'))edge(id(p),test+'TestParser/Extensions.swift','depends_on',0.6);
   for(const resource of all.filter(f=>f.path.startsWith(test+'Resource/'))){const b=path.basename(resource.path),st=b.replace(/\.[^.]+$/,'');if(s.includes(`"${b}"`)||s.includes(`"${st}"`))edge(id(p),resource.path,'depends_on',0.6);}
   for(const asset of all.filter(f=>f.path.includes('Demo/Demo/Assets.xcassets/'))){const assetName=asset.path.split('/').at(-2).replace(/\.(imageset|colorset|appiconset)$/,'');if(s.includes(`"${assetName}"`))edge(id(p),asset.path,'depends_on',0.6);}
  }
  if(p==='README.md'||p==='Demo/TME_SCORING.md')for(const target of [util+'TMEParser.swift',util+'TMEParserModels.swift',util+'TMEScoringPreparation.swift',util+'TMEPlaybackGate.swift',util+'TmeManager.swift',lib+'KaraokeView.swift',lib+'Other/TMEToneParser.swift','Demo/Demo/VC/MainVC/TmeSingingVC.swift'])edge(id(p),target,'documents',0.5);
  if(p==='README.md')for(const target of [lib+'Lyrics/LyricsView.swift',lib+'Scoring/View/ScoringView.swift',lib+'Events.swift',util+'ProgressProvider.swift','Demo/Podfile','Demo/TME_SCORING.md'])edge(id(p),target,'documents',0.5);
  if(p==='Demo/Podfile')for(const target of ['AgoraLyricsScore.podspec','Demo/Demo.xcodeproj/project.pbxproj','Demo/Demo/ViewController.swift'])edge(id(p),target,'configures',0.6);
  if(p.endsWith('project.pbxproj'))for(const target of all.filter(f=>f.path.startsWith('Demo/Demo/')&&f.path.endsWith('.swift')&&!f.path.includes('localConfig.example'))){if(s.includes(`/* ${path.basename(target.path)} in Sources */`))edge(id(p),target.path,'configures',0.6);}
  if(p==='Demo/Demo.xcworkspace/contents.xcworkspacedata'||p.endsWith('Demo.xcscheme'))edge(id(p),'Demo/Demo.xcodeproj/project.pbxproj','depends_on',0.6);
 }
 const ids=new Set(nodes.map(n=>n.id));if(ids.size!==nodes.length)throw Error('duplicate');for(const e of edges)for(const endpoint of [e.source,e.target])if(!ids.has(endpoint)&&!known.has(endpoint.replace(/^(file|config|document):/,'')))throw Error('Unverified endpoint '+endpoint);
 const paths=batch.files.map(f=>f.path).sort();let parts=Math.ceil(Math.max(nodes.length/60,edges.length/120));let groups;
 do{const size=Math.ceil(paths.length/parts);groups=Array.from({length:parts},(_,i)=>{const g=new Set(paths.slice(i*size,(i+1)*size)),ns=nodes.filter(n=>g.has(n.filePath)),is=new Set(ns.map(n=>n.id)),es=edges.filter(e=>is.has(e.source)||(!ids.has(e.source)&&is.has(e.target)));return {nodes:ns,edges:es};});if(groups.every(g=>g.nodes.length<=60&&g.edges.length<=120))break;parts++;}while(parts<=paths.length);
 for(let i=0;i<groups.length;i++){if(!groups[i].nodes.length)continue;const output=`${root}/.understand-anything/intermediate/batch-${batch.batchIndex}${parts>1?`-part-${i+1}`:''}.json`;fs.writeFileSync(output,JSON.stringify(groups[i],null,2)+'\n');}
 const imports=edges.filter(e=>e.type==='imports').length,expected=batch.files.filter(f=>f.fileCategory==='code').reduce((v,f)=>v+(batch.batchImportData[f.path]||[]).length,0);if(imports!==expected)throw Error('imports mismatch');
 console.log(`batch ${batch.batchIndex}: files ${batch.files.length}, nodes ${nodes.length}, edges ${edges.length}, parts ${parts}, imports ${imports}/${expected}; no skips`);total+=nodes.length;
}
console.log('total nodes',total);
