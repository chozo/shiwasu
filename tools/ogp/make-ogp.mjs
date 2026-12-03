// npm run ogp — SNS 共有用の OGP 画像 public/ogp.png（1200×630）を作る
// 1) index.html?debug を横長 1200×630 で開き、確認用の入口 window.__game で坊さんを通り x=42 で走らせて 3D 画面を撮る
// 2) その画面を背景に、タイトル・一言の遊び方・公開 URL・達成イラスト（年配の坊さん）を重ねて撮る
// playwright-core とインストール済みの Google Chrome を使う（別のブラウザは PW_CHANNEL で指定）。
// 走る姿勢は時刻で決まり、車や犬の位置は Math.random 次第なので、乱数を固定して毎回同じ絵にしている。
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SLUG = 'shiwasu';
const W = 1200, H = 630;
const BW = 1560, BX = -60;   // 背景のゲーム画面は横長に描き、坊さん（画面中央）が文字とイラストの間 x≈720 に来るようにずらす
const OUT = path.join(ROOT, 'public/ogp.png');
const ART = path.join(ROOT, 'assets/clear_keiba.jpg');
const dataUrl = (f, t) => `data:${t};base64,${fs.readFileSync(f).toString('base64')}`;

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  // ---- 1) ゲーム画面（横長に描き直す） ----
  const page = await browser.newPage({ viewport: { width: BW, height: H } });
  await page.addInitScript(() => { let s = 20261204; Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); });
  await page.goto('file://' + path.join(ROOT, 'index.html') + '?debug');
  await page.waitForFunction(() => window.__game);
  await page.waitForTimeout(800);
  await page.evaluate(([W, H]) => {
    const G = window.__game; G.manual = true; G.begin();
    const app = document.getElementById('app'); app.style.width = W + 'px'; app.style.height = H + 'px';
    G.renderer.setSize(W, H, false); G.cam.aspect = W / H; G.cam.updateProjectionMatrix();
    ['hud', 'title', 'mute'].forEach(id => document.getElementById(id).classList.add('hide'));
    // 通り x=42 を南へ走らせる（v4 の格子の街。画面テストの走行場面と同じ場所）
    const m = G.g.m; m.x = 42; m.z = -60; m.a = 0; m.state = 'run'; m.v = 11; G.camS.yaw = 0; G.camS.snap = true;
    G.g.cars.forEach(c => { if (Math.hypot(c.x - m.x, c.z - m.z) < 60) c.s += 100; });
    G.bot = () => ({ x: 0, z: 1 }); G.skip(1.2); G.bot = () => ({ x: 0, z: 1 }); G.advance(0.4, 1 / 60);
  }, [BW, H]);
  const bg = await page.screenshot({ type: 'png' });
  await page.close();

  // ---- 2) 文字とイラストを重ねる ----
  const card = await browser.newPage({ viewport: { width: W, height: H } });
  await card.setContent(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><style>
  body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; position: relative; font-family: "Hiragino Sans", "Hiragino Kaku Gothic ProN", sans-serif; color: #fff; }
  .bg { position: absolute; left: ${BX}px; top: 0; width: ${BW}px; height: ${H}px; background: url(data:image/png;base64,${bg.toString('base64')}) 0 0 / 100% 100%; }
  .shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(40,14,4,.88) 0%, rgba(40,14,4,.66) 40%, rgba(40,14,4,0) 58%); }
  .mincho { font-family: "Hiragino Mincho ProN", "YuMincho", serif; font-weight: 900; }
  h1 { position: absolute; left: 64px; top: 70px; margin: 0; transform: rotate(-4deg); transform-origin: left top; }
  h1 span { display: block; line-height: 1.05; text-shadow: 0 4px 0 #a0220c, 0 -4px 0 #a0220c, 4px 0 0 #a0220c, -4px 0 0 #a0220c, 3px 3px 0 #a0220c, -3px 3px 0 #a0220c, 3px -3px 0 #a0220c, -3px -3px 0 #a0220c, 0 10px 0 rgba(80,15,0,.85), 0 16px 20px rgba(0,0,0,.4); }
  .l1 { font-size: 118px; } .l2 { font-size: 92px; color: #ffd23a; margin: 8px 0 0 70px; }
  .how { position: absolute; left: 70px; top: 388px; font-size: 36px; font-weight: 800; line-height: 1.45; text-shadow: 0 3px 6px rgba(0,0,0,.6); }
  .how b { color: #ffd23a; }
  .url { position: absolute; left: 70px; bottom: 44px; font-size: 26px; font-weight: 800; letter-spacing: .02em; padding: 8px 18px; border-radius: 10px; background: rgba(255,255,255,.14); border: 2px solid rgba(255,255,255,.5); }
  .snap { position: absolute; right: 50px; top: 64px; width: 300px; padding: 16px 16px 20px; box-sizing: border-box; background: #fffdf6; border-radius: 4px; transform: rotate(5deg); box-shadow: 0 6px 14px rgba(0,0,0,.4), 0 22px 44px rgba(0,0,0,.45); }
  .photo { aspect-ratio: 3 / 4; background: url(${dataUrl(ART, 'image/jpeg')}) 50% 42% / cover; }
  .cap { margin-top: 12px; text-align: center; font-size: 36px; color: #c2281a; }
  </style></head><body>
  <div class="bg"></div><div class="shade"></div>
  <h1 class="mincho"><span class="l1">師走、</span><span class="l2">坊さんも走る</span></h1>
  <div class="how">お坊さんを操って街中を走り、<br><b>8つの煩悩</b>を果たして鐘を撞け！</div>
  <div class="url">game.chozo.net/${SLUG}/</div>
  <div class="snap"><div class="photo"></div><div class="cap mincho">煩悩達成！</div></div>
  </body></html>`);
  await card.waitForTimeout(200);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  await card.screenshot({ path: OUT });
  console.log('wrote ' + path.relative(ROOT, OUT));
} finally {
  await browser.close();
}
