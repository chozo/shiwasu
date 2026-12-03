// node tests/mute.js — 音の ON/OFF（v5.3）：全画面で押せる・M キー・設定の保存・favicon/OGP のメタタグ。撮影は shots/40_*.png
const path = require('path'), fs = require('fs');
const { chromium } = (() => { try { return require('playwright-core'); } catch (e) { return require(path.resolve(__dirname, '../../tools/node_modules/playwright')); } })();
const OUT = path.resolve(__dirname, '../shots'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?debug';
let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`  ${c ? 'PASS' : 'FAIL'} ${n}${d !== undefined ? '  ' + d : ''}`); };
(async () => {
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 693 } }), p = await ctx.newPage(); const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(URL); await p.waitForFunction(() => window.__game); await p.waitForTimeout(800);
  const box = id => p.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, vis: r.width > 0 && getComputedStyle(document.getElementById(id)).display !== 'none' }; }, id);
  const gain = () => p.evaluate(() => __game.SFX.info().state);

  console.log('[タイトル画面]');
  let m = await box('mute'), app = await box('app');
  ok('タイトルでも音ボタンが見えて画面内（右上）', m.vis && m.r <= app.r && m.t >= app.t && m.t < app.t + 40, JSON.stringify(m));
  ok('はじめは「音 ON」', (await p.innerText('#mute')) === '音 ON' && (await p.getAttribute('#mute', 'aria-pressed')) === 'false');
  await p.click('#mute'); ok('タイトルで押すと「音 OFF」', (await p.innerText('#mute')) === '音 OFF' && (await p.getAttribute('#mute', 'aria-pressed')) === 'true');
  ok('タイトルで押してもゲームは始まらない', (await p.evaluate(() => __game.g.phase)) === 'title');
  await p.screenshot({ path: path.join(OUT, '40_title_mute_off.png') });

  console.log('[保存]');
  await p.reload(); await p.waitForFunction(() => window.__game); await p.waitForTimeout(500);
  ok('読み込み直しても「音 OFF」のまま（localStorage）', (await p.innerText('#mute')) === '音 OFF');

  console.log('[プレイ中]');
  await p.click('#startBtn'); await p.waitForTimeout(400);
  await p.waitForTimeout(300); let si = await p.evaluate(() => __game.SFX.info());
  ok('OFF のまま始めると音量 0（BGM は動いている）', si.state === 'running' && si.bgm && si.muted && si.gain < 0.01, JSON.stringify(si));
  const master = () => p.evaluate(() => new Promise(r => setTimeout(() => r(document.getElementById('mute').classList.contains('off')), 100)));
  m = await box('mute'); const map = await box('mapWrap');
  ok('プレイ中はミニマップの下', m.vis && m.t >= map.b + 4, JSON.stringify({ mute: m.t, map: map.b }));
  await p.keyboard.press('KeyM'); await p.waitForTimeout(300); si = await p.evaluate(() => __game.SFX.info()); ok('M キーで「音 ON」・音量が戻る', (await p.innerText('#mute')) === '音 ON' && !(await master()) && !si.muted && si.gain > 0.7, JSON.stringify(si));
  await p.keyboard.press('KeyM'); ok('もう一度 M キーで「音 OFF」', (await p.innerText('#mute')) === '音 OFF');
  ok('プレイ中に押しても走りは止まらない', (await p.evaluate(() => __game.g.phase)) === 'play');
  await p.screenshot({ path: path.join(OUT, '41_play_mute_off.png') });
  await p.click('#mute'); ok('プレイ中にタップで「音 ON」', (await p.innerText('#mute')) === '音 ON');

  console.log('[結果画面]');
  // 実際に力尽きさせる（ライフ 0 → dying → over）
  await p.evaluate(() => { const G = __game; G.manual = true; G.g.lives = 0; G.g.phase = 'dying'; G.g.phaseT = 0; G.advance(4); });
  ok('ゲームオーバー画面になる', await p.isVisible('#over'));
  m = await box('mute'); ok('結果画面でも見えて右上', m.vis && m.t < app.t + 40);

  console.log('[favicon・OGP]');
  const head = await p.evaluate(() => ({ icon: document.querySelector('link[rel=icon]')?.getAttribute('href'), img: document.querySelector('meta[property="og:image"]')?.content, url: document.querySelector('meta[property="og:url"]')?.content, card: document.querySelector('meta[name="twitter:card"]')?.content }));
  ok('favicon と og:image・og:url・twitter:card', head.icon.startsWith('data:image/svg+xml;base64,') && head.img === 'https://game.chozo.net/shiwasu/ogp.png' && head.url === 'https://game.chozo.net/shiwasu/' && head.card === 'summary_large_image', JSON.stringify(head).slice(0, 160));
  const D = path.resolve(__dirname, '../dist/shiwasu'), png = fs.readFileSync(path.join(D, 'ogp.png'));
  ok('dist/shiwasu/ に index.html・favicon.svg・ogp.png', ['index.html', 'favicon.svg', 'ogp.png'].every(f => fs.existsSync(path.join(D, f))));
  ok('公開用 index.html は ./favicon.svg を参照', fs.readFileSync(path.join(D, 'index.html'), 'utf8').includes('<link rel="icon" href="./favicon.svg" type="image/svg+xml">'));
  ok('ogp.png は 1200×630', png.readUInt32BE(16) === 1200 && png.readUInt32BE(20) === 630);
  ok('ページエラーなし', errors.length === 0, errors.join(' / '));
  await browser.close();
  console.log(`\n==== ${pass + fail} 件中 PASS ${pass} / FAIL ${fail} ====`); process.exit(fail ? 1 : 0);
})();
