const fs = require('fs');
const path = require('path');
const root = process.cwd();
const data = JSON.parse(fs.readFileSync('.understand-anything/intermediate/batches.json', 'utf8'));
for (const batch of data.batches.filter(b => [7, 8].includes(b.batchIndex))) {
  fs.writeFileSync(path.join(root, '.understand-anything/tmp', `ua-file-analyzer-input-${batch.batchIndex}.json`), JSON.stringify({projectRoot:root,batchFiles:batch.files,batchImportData:batch.batchImportData}));
}
