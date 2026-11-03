import fs from 'node:fs';
import path from 'node:path';

const root = '/Users/weihognqin/Documents/work/KLyrics/LrcView-iOS';
const scratch = path.join(root, '.understand-anything/tmp');
const scan = JSON.parse(fs.readFileSync(path.join(scratch, 'ua-scan-files.json'), 'utf8'));
if (process.argv[2] === 'input') {
  fs.writeFileSync(path.join(scratch, 'ua-import-map-input.json'), JSON.stringify({ projectRoot: root, files: scan.files }, null, 2) + '\n');
} else {
  const imports = JSON.parse(fs.readFileSync(path.join(scratch, 'ua-import-map-output.json'), 'utf8'));
  if (scan.totalFiles !== scan.files.length) throw new Error('File count mismatch');
  const result = {
    name: 'LrcView-iOS',
    description: '面向 iOS 的歌词解析、歌词展示与实时音准评分组件，支持 XML、LRC、KRC 及 TME pitch 数据。项目包含基于 Agora RTC/MCC 的 TME Demo，覆盖业务请求、歌词与音高资料下载、播放准备和逐句评分；当前扫描超过 100 个文件，可按 SDK 与 Demo 分模块理解。',
    languages: Object.keys(scan.stats.byLanguage).sort(),
    frameworks: ['UIKit', 'Foundation', 'AVFoundation', 'CoreFoundation', 'XCTest', 'CocoaPods', 'AgoraRtcKit', 'AgoraLyricsScore', 'RTMTokenBuilder', 'Zip', 'ScoreEffectUI', 'AgoraComponetLog', 'SVProgressHUD'],
    files: scan.files,
    totalFiles: scan.totalFiles,
    filteredByIgnore: scan.filteredByIgnore,
    estimatedComplexity: scan.estimatedComplexity,
    importMap: imports.importMap,
  };
  fs.writeFileSync(path.join(root, '.understand-anything/intermediate/scan-result.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({totalFiles: result.totalFiles, stats: scan.stats, importStats: imports.stats, languages: result.languages, frameworks: result.frameworks}, null, 2));
}
