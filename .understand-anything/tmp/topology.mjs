import fs from 'node:fs';
import path from 'node:path';
const root='/Users/weihognqin/Documents/work/KLyrics/LrcView-iOS';
const base=path.join(root,'.understand-anything');
const graph=JSON.parse(fs.readFileSync(path.join(base,'intermediate/assembled-graph.json'),'utf8'));
const fileTypes=new Set(['file','config','document','service','pipeline','resource','table','schema','endpoint']);
const fileNodes=graph.nodes.filter(n=>fileTypes.has(n.type));
const ids=new Set(fileNodes.map(n=>n.id));
const byId=new Map(fileNodes.map(n=>[n.id,n]));
const allEdges=graph.edges.filter(e=>ids.has(e.source)&&ids.has(e.target));
const importEdges=allEdges.filter(e=>e.type==='imports');
const groups={},types={},inCount={},outCount={},adj={};
const groupOf=n=>n.filePath?.includes('/')?n.filePath.split('/')[0]:'root';
for(const n of fileNodes){
  (groups[groupOf(n)]??=[]).push(n.id);(types[n.type]??=[]).push(n.id);
  inCount[n.id]=0;outCount[n.id]=0;adj[n.id]=[];
}
for(const e of allEdges){inCount[e.target]++;outCount[e.source]++;if(['imports','calls'].includes(e.type))adj[e.source].push(e.target);}
const ranking=(counts,key)=>Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,20).map(([id,n])=>({id,[key]:n,name:byId.get(id).name}));
const inter={},cross={},density={};
for(const key of Object.keys(groups))density[key]={internalEdges:0,totalEdges:0,density:0};
const importIn={},importOut={};
for(const n of fileNodes){importIn[n.id]=0;importOut[n.id]=0;}
for(const e of importEdges){
  importIn[e.target]++;importOut[e.source]++;
  const a=groupOf(byId.get(e.source)),b=groupOf(byId.get(e.target));
  if(a!==b)inter[JSON.stringify([a,b])]=(inter[JSON.stringify([a,b])]||0)+1;
  for(const key of new Set([a,b]))density[key].totalEdges++;
  if(a===b)density[a].internalEdges++;
}
for(const v of Object.values(density))v.density=v.totalEdges?v.internalEdges/v.totalEdges:0;
for(const e of allEdges){const key=JSON.stringify([byId.get(e.source).type,byId.get(e.target).type,e.type]);cross[key]=(cross[key]||0)+1;}
const interGroupImports=Object.entries(inter).map(([k,count])=>{const[from,to]=JSON.parse(k);return{from,to,count};});
const crossCategoryEdges=Object.entries(cross).map(([k,count])=>{const[fromType,toType,edgeType]=JSON.parse(k);return{fromType,toType,edgeType,count};});
const docs=fileNodes.filter(n=>n.type==='document');
const documented=new Set(docs.map(groupOf));
const infra=fileNodes.filter(n=>['service','pipeline','resource'].includes(n.type));
const arch={scriptCompleted:true,directoryGroups:groups,nodeTypeGroups:types,crossCategoryEdges,
  interGroupImports,intraGroupDensity:density,
  patternMatches:{AgoraLyricsScore:'service',Demo:'ui',scripts:'test',docs:'documentation',root:'config'},
  deploymentTopology:{hasDockerfile:false,hasCompose:false,hasK8s:false,hasTerraform:false,hasCI:infra.some(n=>n.type==='pipeline'),infraFiles:infra.map(n=>n.filePath)},
  dataPipeline:{schemaFiles:fileNodes.filter(n=>n.type==='schema').map(n=>n.filePath),migrationFiles:[],dataModelFiles:fileNodes.filter(n=>n.tags.some(t=>['data-model','数据模型'].includes(t))).map(n=>n.filePath),apiHandlerFiles:fileNodes.filter(n=>/TMEParser|TmeManager/.test(n.name)).map(n=>n.filePath)},
  docCoverage:{groupsWithDocs:documented.size,totalGroups:Object.keys(groups).length,coverageRatio:documented.size/Object.keys(groups).length,undocumentedGroups:Object.keys(groups).filter(k=>!documented.has(k))},
  dependencyDirection:interGroupImports.filter(e=>e.count>(inter[JSON.stringify([e.to,e.from])]||0)).map(e=>({dependent:e.from,dependsOn:e.to})),
  fileStats:{totalFileNodes:fileNodes.length,filesPerGroup:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length])),nodeTypeCounts:Object.fromEntries(Object.entries(types).map(([k,v])=>[k,v.length]))},fileFanIn:importIn,fileFanOut:importOut};
const candidates=fileNodes.map(n=>({id:n.id,name:n.name,summary:n.summary,score:
  (n.id==='document:README.md'?5:0)+(/AppDelegate\.swift|ViewController\.swift|TmeTestVC\.swift/.test(n.name)?3:0)+
  ((n.filePath||'').split('/').length<=2?1:0)+(outCount[n.id]>=Math.max(...Object.values(outCount))*.9?1:0)+(inCount[n.id]===0?1:0)
})).sort((a,b)=>b.score-a.score);
const entry=candidates.find(n=>byId.get(n.id).type==='file');
const order=[],depthMap={},byDepth={};
if(entry){depthMap[entry.id]=0;const q=[entry.id];while(q.length){const id=q.shift(),depth=depthMap[id];order.push(id);(byDepth[depth]??=[]).push(id);for(const next of adj[id])if(depthMap[next]===undefined){depthMap[next]=depth+1;q.push(next);}}}
const seenCluster=new Set(),clusters=[];
for(const n of fileNodes){if(seenCluster.has(n.id))continue;const mutual=adj[n.id].filter(id=>adj[id].includes(n.id));if(mutual.length){const members=[n.id,...mutual].slice(0,5);members.forEach(id=>seenCluster.add(id));clusters.push({nodes:members,edgeCount:allEdges.filter(e=>members.includes(e.source)&&members.includes(e.target)).length});}}
const pick=types=>fileNodes.filter(n=>types.includes(n.type)).map(({id,name,type,summary})=>({id,name,type,summary}));
const layersPath=path.join(base,'intermediate/layers.json');
const layerData=fs.existsSync(layersPath)?JSON.parse(fs.readFileSync(layersPath,'utf8')):[];
const layers=Array.isArray(layerData)?layerData:layerData.layers;
const tour={scriptCompleted:true,entryPointCandidates:candidates.slice(0,5),fanInRanking:ranking(inCount,'fanIn'),fanOutRanking:ranking(outCount,'fanOut'),
  bfsTraversal:{startNode:entry?.id,order,depthMap,byDepth},
  nonCodeFiles:{documentation:pick(['document']),infrastructure:pick(['service','pipeline','resource']),data:pick(['table','schema','endpoint']),config:pick(['config'])},
  clusters:clusters.sort((a,b)=>b.edgeCount-a.edgeCount).slice(0,10),layers:{count:layers.length,list:layers.map(({id,name,description})=>({id,name,description}))},
  nodeSummaryIndex:Object.fromEntries(fileNodes.map(n=>[n.id,{name:n.name,type:n.type,summary:n.summary}])),totalNodes:fileNodes.length,totalEdges:allEdges.length};
for(const [name,data] of [['ua-arch-input.json',{fileNodes,importEdges,allEdges}],['ua-arch-results.json',arch],['ua-tour-input.json',{nodes:fileNodes,edges:allEdges,layers}],['ua-tour-results.json',tour]])fs.writeFileSync(path.join(base,'tmp',name),JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify({fileNodes:fileNodes.length,edges:allEdges.length,groups:Object.keys(groups),entry:entry?.id,layers:layers.length}));
