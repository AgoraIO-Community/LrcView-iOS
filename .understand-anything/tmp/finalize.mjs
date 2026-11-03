import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {KnowledgeGraphSchema, validateGraph} from '/Users/weihognqin/.understand-anything/repo/understand-anything-plugin/packages/core/dist/index.js';

const root = '/Users/weihognqin/Documents/work/KLyrics/LrcView-iOS';
const out = path.join(root, '.understand-anything');
const intermediate = path.join(out, 'intermediate');
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
const scan = read(path.join(intermediate, 'scan-result.json'));
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding:'utf8'}).trim();
const fileTypes = new Set(['file','config','document','service','pipeline','table','schema','resource','endpoint']);
const count = (items, field) => items.reduce((a,x) => (a[x[field]]=(a[x[field]]||0)+1,a),{});
const forbidden = /(^|\/)(Pods|Vendor|vendor|build|Build|DerivedData|xcuserdata|\.worktrees|\.superpowers)(\/|$)|(^|\/)localConfig\.swift$|\.(xcframework|framework|app|dSYM|xcarchive)(\/|$)/;

if (process.argv.includes('--finish')) {
  const report = read(path.join(out, 'analysis-report.json'));
  const fingerprints = read(path.join(out, 'fingerprints.json'));
  if (!fingerprints.files || Object.keys(fingerprints.files).length === 0) throw Error('Missing fingerprint baseline');
  const paths = new Set(scan.files.map(f=>f.path));
  for (const p of Object.keys(fingerprints.files)) {
    if (!paths.has(p) || forbidden.test(p)) throw Error('Unexpected fingerprint file: '+p);
  }
  report.fingerprintFiles = Object.keys(fingerprints.files).length;
  write(path.join(out,'analysis-report.json'),report);
  write(path.join(out,'meta.json'),{
    lastAnalyzedAt:report.analyzedAt, gitCommitHash:sha, version:'1.0.0',
    analyzedFiles:scan.totalFiles, analyzedWorkingTree:true,
    workingTreeChanges:report.workingTreeChanges,
    sourceSnapshotHash:report.sourceSnapshotHash
  });
  console.log(JSON.stringify({saved:true,...report.stats,fingerprintFiles:report.fingerprintFiles,warnings:report.warnings},null,2));
  // 这两个目录是在本次分析中新建的临时产物，正式图谱与验证报告保留。
  fs.rmSync(path.join(out,'intermediate'),{recursive:true});
  fs.rmSync(path.join(out,'tmp'),{recursive:true});
  process.exit(0);
}

const fragment = read(path.join(intermediate, 'assembled-graph.json'));
const unwrap = (v, key) => Array.isArray(v) ? v : v[key];
const graph = {
  version:'1.0.0', kind:'codebase',
  project:{name:scan.name,languages:scan.languages,frameworks:scan.frameworks,
    description:scan.description,analyzedAt:new Date().toISOString(),gitCommitHash:sha},
  nodes:fragment.nodes,edges:fragment.edges,
  layers:unwrap(read(path.join(intermediate,'layers.json')),'layers'),
  tour:unwrap(read(path.join(intermediate,'tour.json')),'steps').sort((a,b)=>a.order-b.order)
};
const issues=[], warnings=[];
const schema=KnowledgeGraphSchema.safeParse(graph);
if (!schema.success) issues.push(...schema.error.issues.map(i=>JSON.stringify(i)));
const official=validateGraph(graph);
if (!official.success || official.issues.length) issues.push(...official.issues.map(i=>i.message));
const nodes=new Map();
for (const n of graph.nodes) {
  if (nodes.has(n.id)) issues.push('Duplicate node: '+n.id);
  nodes.set(n.id,n);
  if (!n.summary || !n.tags?.length) issues.push('Missing summary/tags: '+n.id);
  if (n.filePath && forbidden.test(n.filePath)) issues.push('Excluded path: '+n.filePath);
}
const inventory=new Map(scan.files.map(f=>[f.path,f]));
const fileNodes=graph.nodes.filter(n=>fileTypes.has(n.type));
const covered=new Set(fileNodes.map(n=>n.filePath));
for (const f of scan.files) if (!covered.has(f.path)) issues.push('Missing file node: '+f.path);
for (const n of graph.nodes) {
  if (!n.filePath) continue;
  const f=inventory.get(n.filePath);
  if (!f) {issues.push('Path outside scan: '+n.filePath);continue;}
  if (!fs.existsSync(path.join(root,n.filePath))) issues.push('Source missing: '+n.filePath);
  if (n.lineRange) {
    const [start,end]=n.lineRange;
    if (!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<start||end>f.sizeLines) issues.push('Invalid line range: '+n.id+' '+JSON.stringify(n.lineRange));
  }
}
const edgeKeys=new Set(), connected=new Set();
for (const e of graph.edges) {
  if (!nodes.has(e.source)||!nodes.has(e.target)) issues.push('Dangling edge: '+JSON.stringify(e));
  if (e.source===e.target) issues.push('Self edge: '+e.source);
  const key=JSON.stringify([e.source,e.target,e.type]);
  if (edgeKeys.has(key)) issues.push('Duplicate edge: '+key);
  edgeKeys.add(key);connected.add(e.source);connected.add(e.target);
}
const assigned=new Map();
for (const l of graph.layers) for (const id of l.nodeIds) {
  if (!nodes.has(id)) issues.push('Layer refs missing node: '+id);
  if (assigned.has(id)) issues.push('Multiple layer assignments: '+id);
  assigned.set(id,l.id);
}
for (const n of fileNodes) if (!assigned.has(n.id)) issues.push('File not in layer: '+n.id);
for (const [i,step] of graph.tour.entries()) {
  if (step.order!==i+1||!step.nodeIds.length) issues.push('Invalid tour step: '+i);
  for (const id of step.nodeIds) if (!nodes.has(id)) issues.push('Tour refs missing node: '+id);
}
if (graph.layers.length<3||graph.layers.length>10) issues.push('Invalid layer count');
if (graph.tour.length<5||graph.tour.length>15) issues.push('Invalid tour count');
const orphanNodes=graph.nodes.filter(n=>!connected.has(n.id)).map(n=>n.id);
warnings.push('当前技能不支持 Swift 静态导入提取；Swift 定义与调用关系由源码阅读补充，图谱不是编译器级精确调用图。');
if (orphanNodes.length) warnings.push('有 '+orphanNodes.length+' 个节点没有关系边，详情见 orphanNodes。');
const stats={analyzedFiles:scan.files.length,filesByCategory:count(scan.files,'fileCategory'),
  totalNodes:graph.nodes.length,totalEdges:graph.edges.length,totalLayers:graph.layers.length,
  tourSteps:graph.tour.length,nodeTypes:count(graph.nodes,'type'),edgeTypes:count(graph.edges,'type')};
write(path.join(intermediate,'review.json'),{issues,warnings,stats});
if (issues.length) {console.error(JSON.stringify({issues,stats},null,2));process.exit(1);}
const snapshot=crypto.createHash('sha256');
for (const f of scan.files) {snapshot.update(f.path+'\0');snapshot.update(fs.readFileSync(path.join(root,f.path)));}
const workingTreeChanges=execFileSync('git',['diff','--name-only','HEAD'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean);
write(path.join(intermediate,'assembled-graph.json'),graph);
write(path.join(out,'knowledge-graph.json'),graph);
write(path.join(intermediate,'fingerprint-input.json'),{projectRoot:root,sourceFilePaths:scan.files.map(f=>f.path),gitCommitHash:sha});
write(path.join(out,'analysis-report.json'),{
  project:scan.name,analyzedAt:graph.project.analyzedAt,gitCommitHash:sha,
  analyzedWorkingTree:true,workingTreeChanges,sourceSnapshotHash:snapshot.digest('hex'),
  stats,filteredByIgnore:scan.filteredByIgnore,validationPassed:true,
  layers:graph.layers.map(l=>({name:l.name,files:l.nodeIds.length})),
  tour:graph.tour.map(t=>t.title),warnings,orphanNodes,
  exclusions:['Pods','Vendor','构建产物','本地账号配置'],
  extractionLimitations:['Swift 静态导入映射为空，重要定义和关系按源码补充。'],
  assemblyReview:read(path.join(intermediate,'assemble-review.json'))
});
console.log(JSON.stringify({validated:true,stats,warnings},null,2));
