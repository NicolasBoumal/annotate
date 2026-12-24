import { copyFileSync, cpSync, mkdirSync } from 'node:fs';
mkdirSync('assets/vendor', {recursive: true});
for (const [source, target] of [['dist/esm/index.mjs','freehand.js'],['LICENSE','LICENSE.txt']]) {
  copyFileSync('node_modules/perfect-freehand/' + source, 'assets/vendor/' + target);
}

// Quarto loads this local distribution instead of fetching KaTeX from a CDN.
const katex = 'assets/vendor/katex/';
mkdirSync(katex, {recursive: true});
for (const file of ['katex.min.js', 'katex.min.css', 'fonts']) {
  cpSync('node_modules/katex/dist/' + file, katex + file, {recursive: true});
}
copyFileSync('node_modules/katex/LICENSE', katex + 'LICENSE.txt');
