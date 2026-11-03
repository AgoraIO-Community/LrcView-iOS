import fs from 'node:fs';
const base = new URL('../', import.meta.url);
const input = JSON.parse(fs.readFileSync(new URL('tmp/ua-arch-input.json', base)));
const definitions = [
  ['tme-integration', 'TME 请求与播放协调', '协调 TME 业务请求与响应、原始歌曲 ID、计分资料准备、麦克风授权、播放门控及毫秒进度。'],
  ['parsing-models', '歌词解析与共享模型', '将 TME、LRC、KRC、XML 等歌词音高格式转换为共享模型，并提供 SDK 日志、时间与数据结构辅助。'],
  ['downloading', '歌词下载与缓存', '提供通用歌词下载、并发调度、隔离临时文件、ZIP 内容校验和缓存管理。'],
  ['scoring', '音准展示与计分引擎', '比较实时音高和标准音高，在内部引擎累计句分并绘制音准视图，同时保留外部归一化音高分支。'],
  ['lyrics-ui', '歌词视图与公共接口', '通过 KaraokeView、KaraokeDelegate 和歌词状态机组合展示歌词、高亮、拖动、倒计时与句分回调。'],
  ['demo', 'Demo 应用与演示界面', '提供 UIKit 应用入口、TME 选歌演唱页面及旧版 MCC、MCCEx、下载、外观与同步演示。'],
  ['tests-resources', '行为测试与歌词样本', '以 XCTest、离线 Swift 和 Shell 检查验证解析、计分、异步会话与下载行为，并保存歌词、歌谱及录唱日志样本。'],
  ['documentation', '接入文档与历史设计', '包含 README 与 TME 接入指南，以及用于追溯背景的历史设计和实施计划，当前行为以源码为准。'],
  ['project-config', '工程与依赖配置', '声明 CocoaPods 依赖、Xcode 工程和工作空间、应用场景与权限配置，并提供空值本地账号模板。']
];
const layers = definitions.map(([id,name,description]) => ({id:`layer:${id}`, name, description, nodeIds:[]}));
const byKey = Object.fromEntries(layers.map(l => [l.id.slice(6), l]));
for (const node of input.fileNodes) {
  const p = node.filePath;
  let key;
  if (p.startsWith('AgoraLyricsScore/Tests/') || p.startsWith('scripts/tests/') || p.startsWith('Demo/Demo/Resource/') || p === '745012-new.xml') key = 'tests-resources';
  else if (node.type === 'document') key = 'documentation';
  else if (p.startsWith('Demo/Demo/Other/Utils/') && /\/(TmeManager|TmeSongCatalog|TME[^/]*|ProgressProvider)\.swift$/.test(p)) key = 'tme-integration';
  else if (p.startsWith('AgoraLyricsScore/Class/Downloader/')) key = 'downloading';
  else if (p.startsWith('AgoraLyricsScore/Class/Scoring/') || p.startsWith('AgoraLyricsScore/Class/Al/') || p.endsWith('/LineScoreRecorder.swift')) key = 'scoring';
  else if (p.startsWith('AgoraLyricsScore/Class/Lyrics/') || p.startsWith('AgoraLyricsScore/Resources/') || /AgoraLyricsScore\/Class\/(KaraokeView|Events)\.swift$/.test(p)) key = 'lyrics-ui';
  else if (p.startsWith('AgoraLyricsScore/Class/')) key = 'parsing-models';
  else if (p === 'AgoraLyricsScore.podspec' || p === 'Demo/Podfile' || p.includes('.xcodeproj/') || p.includes('.xcworkspace/') || /Demo\/Demo\/(Config\.swift|localConfig\.example\.swift|Info\.plist|Demo-Bridging-Header\.h)$/.test(p)) key = 'project-config';
  else if (p.startsWith('Demo/Demo/')) key = 'demo';
  else throw new Error(`Unassigned file ${p}`);
  byKey[key].nodeIds.push(node.id);
}
const ids = new Set(input.fileNodes.map(n => n.id));
const memberships = layers.flatMap(l => l.nodeIds);
if (layers.length < 3 || layers.length > 10 || memberships.length !== ids.size || new Set(memberships).size !== ids.size || memberships.some(id => !ids.has(id)) || layers.some(l => !l.nodeIds.length || !/^layer:[a-z]+(?:-[a-z]+)*$/.test(l.id) || !l.name || !l.description)) throw new Error('Layer schema or coverage failed');
fs.writeFileSync(new URL('intermediate/layers.json', base), JSON.stringify(layers, null, 2) + '\n');
console.log(JSON.stringify({valid:true,fileCount:ids.size,layers:layers.map(l=>({name:l.name,count:l.nodeIds.length}))}));
