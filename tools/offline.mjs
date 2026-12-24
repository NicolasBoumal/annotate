import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const dir = '_site/';
const files = readdirSync(dir, {recursive:true})
  .map(path => path.replaceAll('\\','/'))
  .filter(path => /^(index|test)\.html$/.test(path) || /^assets\/.+\.(css|js|svg|txt|woff2?|ttf)$/.test(path)).sort();
if (!files.includes('index.html')) throw Error('Missing index.html');
const worker = readFileSync('tools/sw.js','utf8');
const revision = createHash('sha256').update(worker);
for (const name of files) revision.update(name).update(readFileSync(dir+name));
writeFileSync(dir+'sw.js', 'const files='+JSON.stringify(files)+', revision="'+revision.digest('hex').slice(0,16)+'";\n'+worker);
