// 「師走、坊さんも走る」告知動画の台本（縦型 1080×1920、約 30 秒）
// 撮影は index.html?promo=1 の window.__game（src/main.js の末尾）を 1 コマずつ進める。
// 移動は本物と同じ api.bot の入力（tests/route.js の A* 経路をなぞる）。場面の切り替え（店の前・犬の前へ移す）は台本の中だけの編集で、ゲーム本体は変えない。
// 称号（ランク）が出るクリア画面は映さない：鐘を撞く場面（goal、3.2 秒）の途中でエンドカードにする。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROUTE_SRC = fs.readFileSync(path.resolve(here, '../../tests/route.js'), 'utf8');

export const config = {
  slug: 'shiwasu',
  url: 'https://game.chozo.net/shiwasu/',
  orientation: 'portrait',
  game: { width: 390, height: 693 },
  serveDir: 'dist',
  gamePath: '/shiwasu/',
  music: { file: 'tools/promo/bgm.wav', volume: 0.24 },
};

export default async function scenario(p) {
  await p.seed(3);

  // ---- 台本用の小道具（ゲームの window に置く）----
  await p.eval((src, win) => {
    win.eval(src); // makeRouter（tests/route.js）
    const G = win.__game, L = G.L, g = G.g, route = win.makeRouter(L);
    win.__P = {
      warp(x, z, a) { const m = g.m; m.x = x; m.z = z; m.a = a; m.state = 'run'; m.y = 0; m.v = 11; G.camS.yaw = a; G.camS.snap = true; g.invuln = 0; },
      clearCars(x, z, r) { g.cars.forEach((c) => { if (Math.hypot(c.x - x, c.z - z) < r) c.s = (c.s + 100) % c.path.len; }); },
      dir(dx, dz) { G.setBot(() => ({ x: dx, z: dz })); },
      stop() { G.setBot(null); },
      // A* の経路をなぞって (x, z) へ走る
      follow(x, z) {
        const pts = route(g.m, { x, z }); let i = 0;
        G.setBot((gg) => { while (i < pts.length - 1 && Math.hypot(pts[i].x - gg.m.x, pts[i].z - gg.m.z) < 3) i++; const t = i < pts.length - 1 ? pts[i] : { x, z }; return { x: t.x - gg.m.x, z: t.z - gg.m.z }; });
      },
      // 店の正面の通りから店へ向かって走らせる（D m 手前に置く）
      toMission(id, D) {
        const m = L.MISSIONS.find((q) => q.id === id), fx = -Math.round(Math.sin(m.rot)), fz = -Math.round(Math.cos(m.rot));
        this.warp(m.x - fx * D, m.z - fz * D, Math.atan2(fx, fz)); this.clearCars(m.x, m.z, 60); this.dir(fx, fz);
      },
      // 店の前の通りを s m 手前から走ってきて、曲がって店に入る（A* の経路）。近くの犬とチンピラはどかす
      alongMission(id, sAlong) {
        const m = L.MISSIONS.find((q) => q.id === id), fx = -Math.round(Math.sin(m.rot)), fz = -Math.round(Math.cos(m.rot));
        const cx = m.x - fx * 8.4, cz = m.z - fz * 8.4, x = cx + fz * sAlong, z = cz - fx * sAlong;
        this.warp(x, z, Math.atan2(cx - x, cz - z)); this.clearCars(cx, cz, 70);
        g.dogs.concat(g.punks).forEach((d) => { if (Math.hypot(d.x - cx, d.z - cz) < 60) { d.x += 1000; d.hx = (d.hx || 0) + 1000; } });
        this.follow(m.x, m.z);
      },
      // 正面から来る車に向かって走る（つかみ用）。直線が 34m 以上残っている車を選ぶ
      headOn() {
        for (const c of g.cars) {
          const cum = c.path.cum; let k = 0; while (k < cum.length - 2 && cum[k + 1] <= c.s) k++;
          if (cum[k + 1] - cum[k] < 40 || cum[k + 1] - c.s < 34) continue;
          const x = c.x + c.dx * 24, z = c.z + c.dz * 24;
          if (!L.isFree(x, z, 1)) continue;
          this.warp(x, z, Math.atan2(-c.dx, -c.dz)); this.dir(-c.dx, -c.dz);
          g.cars.forEach((o) => { if (o !== c && Math.hypot(o.x - x, o.z - z) < 50) o.s = (o.s + 100) % o.path.len; });
          return true;
        }
        return false;
      },
      // 寝ている犬に向かって走る
      toDog(D) {
        const d = g.dogs.find((q) => q.state === 'sleep' && Math.hypot(q.x, q.z) > 60 && L.isFree(q.x, q.z + D, 1) && L.isFree(q.x, q.z + D / 2, 1));
        if (!d) return false;
        this.warp(d.x, d.z + D, Math.PI); this.clearCars(d.x, d.z, 50); this.follow(d.x, d.z);
        return true;
      },
      // 路地をうろつくチンピラに向かって走る
      toPunk(D) {
        for (const q of g.punks) {
          const x = q.x - q.dx * D, z = q.z - q.dz * D;
          if (!L.isFree(x, z, 1) || !L.isFree(q.x - q.dx * D / 2, q.z - q.dz * D / 2, 1)) continue;
          this.warp(x, z, Math.atan2(q.dx, q.dz)); this.clearCars(x, z, 50); this.follow(q.x, q.z);
          return true;
        }
        return false;
      },
      // 残りの店を撮らずに済ませる（8/8 にする）
      finishRest(ids) { ids.forEach((id) => { const i = L.MISSIONS.findIndex((q) => q.id === id); if (!g.done[i]) { this.toMission(id, 3); for (let n = 0; n < 60 && !g.done[i]; n++) G.step(1 / 30); G.closeCut(); } }); },
    };
  }, ROUTE_SRC);

  p.on('hit', (e) => {
    if (e.kind === 'car') { p.flash({ dur: 0.25, strength: 0.8 }); p.shake(16, 0.5); }
    else p.shake(10, 0.35);
  });

  // ---- 0〜2.3 秒 つかみ：正面から来る車にはねられる（スロー）----
  await p.call('start');
  await p.skip(0.6);
  await p.eval((_, win) => win.__P.headOn());
  await p.skip(0.1);
  p.zoom(1.18, 0.01, { x: 0.5, y: 0.5 });
  p.caption('師走の街を\n全力疾走！', { y: 0.16, dur: 2.2, size: 54 });
  p.speed(0.7, { badge: false });
  await p.until((s, ev) => ev.some((e) => e.type === 'hit'), { max: 2.5 });
  p.speed(0.3);
  await p.wait(0.9);
  p.speed(1); p.zoom(1, 0.3);

  // ---- 2.3〜5.8 秒 タイトル ----
  await p.call('start');
  await p.eval((_, win) => { win.__P.warp(42, 60, Math.PI); win.__P.clearCars(42, 40, 70); win.__P.dir(0, -1); });
  p.title({ title: '師走、\n坊さんも走る', sub: 'お坊さんが煩悩を果たしに\n街中を駆け回る！', dur: 3.4 });
  await p.wait(3.6);

  // ---- 5.8〜15 秒 操作 → 店に入って煩悩達成 ----
  await p.call('start');
  await p.eval((_, win) => win.__P.alongMission('keiba', 30));
  p.caption('スティックで走る！', { y: 0.16, dur: 1.2 });
  await p.wait(1.25);
  p.caption('店に入れば…', { y: 0.16, dur: 1.0 });
  await p.until((s) => s.cut, { max: 4 });
  p.caption('煩悩達成！', { y: 0.12, dur: 1.6, size: 60, color: '#ffe14d' });
  await p.wait(0.8);
  p.cover(); // 表紙：達成カード（スナップ写真）と「煩悩達成！」
  await p.wait(1.5);
  await p.call('closeCut');

  // ---- 15〜19 秒 邪魔もの ----
  await p.eval((_, win) => { win.__game.g.lives = 3; win.__P.toDog(16); });
  p.caption('寝てる犬に\nご用心…', { y: 0.16, dur: 2.0 });
  await p.until((s, ev) => ev.some((e) => e.type === 'hit'), { max: 4 });
  await p.wait(1.5);

  await p.eval((_, win) => { win.__game.g.lives = 3; win.__P.toPunk(14); });
  p.caption('チンピラにも\n絡まれる！', { y: 0.16, dur: 2.2 });
  await p.until((s, ev) => ev.some((e) => e.type === 'hit'), { max: 4 });
  await p.wait(1.4);

  // ---- 早送りで次々に ----
  await p.eval((_, win) => { win.__game.g.lives = 3; win.__P.toMission('pachinko', 30); });
  p.speed(2);
  p.caption('次々に煩悩を\nコンプリート！', { y: 0.16, dur: 3.0 });
  await p.until((s) => s.cut, { max: 3 });
  await p.wait(1.0); await p.call('closeCut');
  await p.eval((_, win) => win.__P.toMission('karaoke', 30));
  await p.until((s) => s.cut, { max: 3 });
  await p.wait(1.0); await p.call('closeCut');
  await p.eval((_, win) => win.__P.finishRest(['snack', 'cabaret', 'mahjong', 'yakiniku']));
  await p.eval((_, win) => win.__P.toMission('arcade', 14));
  p.speed(1);
  await p.until((s) => s.cut, { max: 3 });
  p.caption('8つ全部\nコンプリート！', { y: 0.12, dur: 1.3, size: 56, color: '#ffe14d' });
  await p.wait(1.4);
  await p.call('closeCut');
  await p.wait(1.3); // ゲームのテロップ「寺に戻って鐘を撞け！」

  // ---- クライマックス：寺に戻って除夜の鐘 ----
  await p.eval((_, win) => { win.__P.warp(17, 26, Math.PI); win.__P.dir(0, -1); });
  await p.until((s) => s.phase === 'goal', { max: 3 });
  await p.wait(1.0);
  p.fx('ゴーン！', { x: 0.5, y: 0.4, dur: 1.2, size: 96 });
  p.flash({ dur: 0.3, strength: 0.6 });
  p.shake(8, 0.4);
  await p.wait(1.9);

  // ---- 27〜30 秒 エンドカード（クリア画面＝称号は映さない。ここでゲームを止める）----
  await p.eval((_, win) => { win.__game.step = () => {}; });
  p.endCard({ title: '師走、\n坊さんも走る', sub: 'スマホでもPCでも', cta: '今すぐ遊べる！', dur: 3.5 });
  await p.wait(3.5);
}
