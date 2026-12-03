// index.html を生成：src/game.html に three.js（../tools、読み取りのみ）と src/logic.js・monk.js・town.js・sound.js をインライン化（../sled-sonic/build.js を簡略化）
// Three.js r18x は ESM のみなので、import/export を外して classic script（window.THREE）に変換する。
const fs = require('fs');
const path = require('path');

const VENDOR_DIR = path.resolve(__dirname, 'vendor/three/build');
const THREE_DIR = fs.existsSync(path.join(VENDOR_DIR, 'three.core.js')) ? VENDOR_DIR : path.resolve(__dirname, '../tools/node_modules/three/build');
const core = fs.readFileSync(path.join(THREE_DIR, 'three.core.js'), 'utf8');
const mod = fs.readFileSync(path.join(THREE_DIR, 'three.module.js'), 'utf8');
const threeVersion = require(path.resolve(THREE_DIR, '../package.json')).version;

function names(list) {
  return list.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    const m = s.split(/\s+as\s+/);
    return { local: m[0].trim(), exported: (m[1] || m[0]).trim() };
  });
}

// three.core.js：末尾の export { ... }; を回収
const coreExportRe = /^export\s*\{([^}]*)\};?\s*$/m;
const ce = core.match(coreExportRe);
if (!ce) throw new Error('core export not found');
const coreNames = names(ce[1]);
const coreBody = core.replace(coreExportRe, '');

// three.module.js：import from core / re-export from core / 自前 export
let modBody = mod;
const imp = modBody.match(/^import\s*\{([^}]*)\}\s*from\s*'\.\/three\.core\.js';?\s*$/m);
if (!imp) throw new Error('module import not found');
const impNames = names(imp[1]);
modBody = modBody.replace(imp[0], 'var { ' + impNames.map(n => `${n.local === n.exported ? n.local : n.local + ': ' + n.exported}`).join(', ') + ' } = __core;');
// 注: import { a as b } は 'a' を 'b' としてローカル束縛。上は簡略（three には alias が無いことを確認済み）
if (impNames.some(n => n.local !== n.exported)) throw new Error('aliased import not supported');
modBody = modBody.replace(/^export\s*\{[^}]*\}\s*from\s*'\.\/three\.core\.js';?\s*$/m, '');
const me = modBody.match(/^export\s*\{([^}]*)\};?\s*$/m);
if (!me) throw new Error('module export not found');
const modNames = names(me[1]);
modBody = modBody.replace(me[0], '');
if (/^\s*(import|export)\s/m.test(coreBody + modBody)) throw new Error('leftover import/export');

const threeScript = [
  `/* three.js ${threeVersion} (MIT) — inlined from local node_modules, converted to classic script */`,
  'var THREE = (function () {',
  'var __core = (function () {', coreBody,
  'return {' + coreNames.map(n => `${n.exported}: ${n.local}`).join(',') + '};',
  '})();',
  '(function () {', modBody,
  modNames.map(n => `__core.${n.exported} = ${n.local};`).join('\n'),
  '})();',
  'return __core;',
  '})();'
].join('\n');

const rd = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const safe = s => s.replace(/<\/script/gi, '<\\/script');
let html = rd('game.html');
html = html.replace('/*__THREE__*/', () => safe(threeScript));
for (const [tag, f] of [['LOGIC', 'logic.js'], ['SOUND', 'sound.js'], ['MONK', 'monk.js'], ['TOWN', 'town.js'], ['MAIN', 'main.js']]) {
  const k = '/*__' + tag + '__*/'; if (html.split(k).length !== 2) throw new Error('placeholder ' + k);
  html = html.replace(k, () => safe(rd(f)));
}
// v3 達成イラスト：assets/clear_<名前>.jpg があるミッションだけ Base64 で埋め込む（無いものは従来のテロップ表示になる）
// 後から足すときはファイルを置いて再ビルドするだけ
const ART_FILE = { arcade: 'gamecenter' };   // id とファイル名が違うもの
const art = {}; let artBytes = 0;
for (const m of require('./src/logic.js').MISSIONS) {
  const f = path.join(__dirname, 'assets', 'clear_' + (ART_FILE[m.id] || m.id) + '.jpg');
  if (!fs.existsSync(f)) { console.log('no illustration: ' + m.id + '（テロップのみ）'); continue; }
  art[m.id] = 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'); artBytes += art[m.id].length;
}
if (html.split('/*__ART__*/').length !== 2) throw new Error('placeholder ART');
html = html.replace('/*__ART__*/', () => 'var CLEAR_ART = ' + JSON.stringify(art) + ';');
// 地雷チェック：リンクタグ（a＋href）は Muse アプリのプレビューが黒画面になる
if (/<a\s+href\s*=/i.test(html)) { console.error('ERROR: link tag found — build aborted'); process.exit(1); }
// favicon（同じフォルダの ./favicon.svg）だけは許可。外部 URL ではないので単一ファイルで開いても通信は起きない
const htmlNoIcon = html.replace('<link rel="icon" href="./favicon.svg" type="image/svg+xml">', '');
if (/<script[^>]+src=|<link[^>]+href=|(src|href)\s*=\s*["']https?:|url\(\s*["']?https?:|import\s*\(\s*["']https?:|@font-face/i.test(htmlNoIcon)) { console.error('ERROR: external reference found — build aborted'); process.exit(1); }
// ルートの index.html は単一ファイル配布用：favicon を data URI で埋め込み、ほかのファイルが無くても読み込みエラーを出さない
const ICON_TAG = '<link rel="icon" href="./favicon.svg" type="image/svg+xml">', ICON_FILE = path.join(__dirname, 'public/favicon.svg');
const single = fs.existsSync(ICON_FILE) ? html.replace(ICON_TAG, () => '<link rel="icon" href="data:image/svg+xml;base64,' + fs.readFileSync(ICON_FILE).toString('base64') + '" type="image/svg+xml">') : html.replace(ICON_TAG, '');
fs.writeFileSync(path.join(__dirname, 'index.html'), single);
// 公開用：dist/<slug>/ を空にしてから index.html と public/ の中身（favicon.svg・ogp.png）を置く
const SLUG = 'shiwasu', DIST = path.join(__dirname, 'dist', SLUG), PUB = path.join(__dirname, 'public');
fs.rmSync(path.join(__dirname, 'dist'), { recursive: true, force: true }); fs.mkdirSync(DIST, { recursive: true });
fs.writeFileSync(path.join(DIST, 'index.html'), html);
if (fs.existsSync(PUB)) fs.cpSync(PUB, DIST, { recursive: true });
console.log('dist/' + SLUG + '/: ' + fs.readdirSync(DIST).join(', '));
console.log(`built index.html (${(html.length / 1024 / 1024).toFixed(2)} MB, three r${threeVersion.split('.')[1]}, illustrations ${Object.keys(art).length} = ${(artBytes / 1024 / 1024).toFixed(2)} MB)`);
