import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('assets/vendor', {recursive: true});
for (const [source, target] of [['dist/esm/index.mjs','freehand.js'],['LICENSE','LICENSE.txt']]) {
  copyFileSync('node_modules/perfect-freehand/' + source, 'assets/vendor/' + target);
}
