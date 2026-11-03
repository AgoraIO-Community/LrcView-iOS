import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const projectRoot = '/Users/weihognqin/Documents/work/KLyrics/LrcView-iOS';
const root = '/Users/weihognqin/.understand-anything/repo/understand-anything-plugin';
const batches = JSON.parse(fs.readFileSync(`${projectRoot}/.understand-anything/intermediate/batches.json`)).batches;
for (const b of batches.filter(b => [1,2,3,4,5,6,9,10].includes(b.batchIndex))) {
 const input = `${projectRoot}/.understand-anything/tmp/ua-file-analyzer-input-${b.batchIndex}.json`;
 const output = `${projectRoot}/.understand-anything/tmp/ua-file-extract-results-${b.batchIndex}.json`;
 fs.writeFileSync(input, JSON.stringify({projectRoot,batchFiles:b.files,batchImportData:b.batchImportData,neighborMap:b.neighborMap},null,2));
 const r=spawnSync('node',[`${root}/skills/understand/extract-structure.mjs`,input,output],{encoding:'utf8'});
 console.log('batch',b.batchIndex,'status',r.status,r.stderr,r.stdout);
 if(r.status!==0 || !fs.existsSync(output) || fs.statSync(output).size===0) process.exit(1);
}
