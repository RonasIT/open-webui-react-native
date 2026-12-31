// Builds the self-contained HTML of the Shell WebView (xterm.js and its fit addon, no CDN) into an asset file
// that the form-chat-input library loads into the WebView by URI (kept out of the JS bundle).
// Usage: node tools/scripts/build-shell-renderer-html.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '../..');
const rendererDir = join(
  rootDir,
  'libs/mobile/chat/features/form-chat-input/src/lib/components/shell-sheet/components/shell-terminal',
);

const readFile = (path) => readFileSync(join(rootDir, path), 'utf8');
// NOTE: The source map comments point to files the page cannot reach.
const stripSourceMap = (script) => script.replace(/\/\/# sourceMappingURL=\S+\s*$/, '');

const scripts = [
  stripSourceMap(readFile('node_modules/@xterm/xterm/lib/xterm.js')),
  stripSourceMap(readFile('node_modules/@xterm/addon-fit/lib/addon-fit.js')),
  readFileSync(join(rendererDir, 'host.js'), 'utf8'),
];

const html = [
  '<!doctype html><html><head><meta charset="utf-8">',
  // NOTE: Everything is inline and the Shell socket lives in React Native, so any network or file access is refused.
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">`,
  '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">',
  `<style>${readFile('node_modules/@xterm/xterm/css/xterm.css')}</style>`,
  // NOTE: 16px around the output as in the design; the page never scrolls, xterm scrolls its own buffer.
  '<style>html,body{margin:0;height:100%;overflow:hidden}#terminal{position:absolute;inset:16px}</style>',
  // NOTE: host.js scrolls by touches; without this the browser takes a swipe over as its own pan.
  '<style>*{touch-action:none}</style>',
  '</head><body><div id="terminal"></div>',
  ...scripts.map((script) => `<script>${script.replace(/<\/script/gi, '<\\/script')}</script>`),
  '</body></html>',
].join('');

const outputPath = join(rendererDir, 'renderer.html');

writeFileSync(outputPath, html);

console.log(`Wrote ${outputPath} (${(html.length / 1024).toFixed(0)} KB of HTML)`);
