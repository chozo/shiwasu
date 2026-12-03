// node tests/logic.test.js — headless ロジックテスト
const path = require('path');
const L = require(path.resolve(__dirname, '../src/logic.js'));
const C = L.C; let pass = 0, fail = 0, group = '';
const G = n => { group = n; console.log('\n[' + n + ']'); };
const ok = (name, c, d) => { c ? pass++ : fail++; console.log(`  ${c ? 'PASS' : 'FAIL'} ${name}${d !== undefined ? '  ' + d : ''}`); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const clean = () => { const g = L.createGame({ noCars: true, noDogs: true, noPunks: true }); g.start(); g.events.length = 0; return g; };
const put = (g, x, z) => { g.m.x = x; g.m.z = z; g.m.v = 0; g.m.state = 'run'; g.m.y = 0; };
const types = g => g.events.map(e => e.type);
const run = (g, t, input) => { for (let i = 0; i < Math.round(t * 60); i++) g.step(1 / 60, typeof input === 'function' ? input(g) : input); };
const far = g => put(g, 42, 60);   // v4：南北の通り x=42 の上（両側 10m 開けている）

G('ミッション到着判定');
ok('ミッションは 8 つ・id 重複なし', L.MISSIONS.length === 8 && new Set(L.MISSIONS.map(m => m.id)).size === 8);
ok('八方に 1 つずつ（角度が 45° 刻みで全部違う）', new Set(L.MISSIONS.map(m => Math.round(Math.atan2(m.x, m.z) / (Math.PI / 4) + 8) % 8)).size === 8);
ok('スナックとキャバクラは隣り合う方角（東・南東）', L.MISSIONS[2].dir === 'SE' && L.MISSIONS[3].dir === 'E');
L.MISSIONS.forEach((m, i) => {
  const g = clean(); put(g, m.x, m.z); g.step(1 / 60, null);
  ok(`${m.name}：圏内で達成・イベント 1 回`, g.done[i] && g.count === 1 && g.events.filter(e => e.type === 'mission' && e.i === i).length === 1);
  run(g, 1, null);
  ok(`${m.name}：圏内に居続けても二重達成しない`, g.count === 1 && g.events.filter(e => e.type === 'mission').length === 1);
});
{
  const g = clean(), m = L.MISSIONS[0]; put(g, m.x + C.MISSION_R + 0.05, m.z); g.step(1 / 60, null); ok('半径のすぐ外では達成しない', g.count === 0);
  put(g, m.x + C.MISSION_R - 0.05, m.z); g.step(1 / 60, null); ok('半径のすぐ内で達成', g.count === 1);
}
{
  const g = clean(), m = L.MISSIONS[0]; put(g, -12, m.z); g.m.a = Math.PI / 2; g.m.v = C.SPEED; let minV = 99, hits = 0;
  run(g, 2.2, gg => { minV = Math.min(minV, gg.m.moved || 99); return { x: 1, z: 0 }; });
  ok('通過式：走り抜けても減速しない', g.count === 1 && minV > C.SPEED - 0.01, `最低 ${minV.toFixed(2)} m/s`);
}
for (const ord of [[0, 1, 2, 3, 4, 5, 6, 7], [7, 3, 5, 1, 0, 6, 2, 4]]) { const g = clean(); ord.forEach(i => { put(g, L.MISSIONS[i].x, L.MISSIONS[i].z); g.step(1 / 60, null); }); ok('達成順は自由 ' + ord.join(''), g.count === 8 && g.order.join() === ord.join() && types(g).filter(t => t === 'allDone').length === 1); }

G('ゴール条件');
{
  const g = clean(); put(g, L.BELL.x, L.BELL.z + 4); g.step(1 / 60, null); ok('0/8 で鐘に触れてもゴールしない', g.phase === 'play');
  for (let i = 0; i < 7; i++) { put(g, L.MISSIONS[i].x, L.MISSIONS[i].z); g.step(1 / 60, null); }
  put(g, L.BELL.x, L.BELL.z + 4); g.step(1 / 60, null); ok('7/8 でもゴールしない', g.phase === 'play' && g.count === 7);
  put(g, L.MISSIONS[7].x, L.MISSIONS[7].z); g.step(1 / 60, null); ok('8 つ目を達成した瞬間（寺の外）はゴールしない', g.phase === 'play' && g.count === 8);
  put(g, L.BELL.x, L.BELL.z + C.GOAL_R + 0.1); g.step(1 / 60, null); ok('8/8 でもマーカーの外ではゴールしない', g.phase === 'play');
  put(g, L.BELL.x, L.BELL.z + C.GOAL_R - 0.1); g.step(1 / 60, null); ok('8/8＋鐘マーカーでゴール', g.phase === 'goal' && types(g).includes('goal'));
  const t = g.time; run(g, C.GOAL_T + 0.1, { x: 1, z: 0 }); ok('ゴール後はタイマー停止', g.time === t);
  ok('演出後に結果画面（clear）へ', g.phase === 'clear' && types(g).filter(x => x === 'clear').length === 1);
  ok('結果イベントにタイムとランク', (e => e.time === t && e.rank === L.rankOf(t))(g.events.find(e => e.type === 'clear')));
  ok('ゴール後は被弾しない', g.hit('car', 1, 0) === false && g.lives === 3);
}
{
  let reach = 0; for (let a = 0; a < 360; a += 10) { const r = a * Math.PI / 180, x = L.BELL.x + Math.sin(r) * (C.GOAL_R - 0.3), z = L.BELL.z + Math.cos(r) * (C.GOAL_R - 0.3); if (L.isFree(x, z, C.R)) reach++; }
  ok('鐘マーカーは鐘楼の外側から触れられる', reach >= 30, `${reach}/36 方向`);
}

G('ライフ・無敵');
{
  const g = clean(); far(g); ok('初期ライフ 3', g.lives === 3);
  ok('被弾で -1', g.hit('dog') && g.lives === 2); ok('無敵 2 秒が付く', near(g.invuln, 2));
  ok('無敵中は被弾しない', !g.hit('car', 1, 0) && g.lives === 2);
  run(g, 1.95, null); ok('1.95 秒後もまだ無敵', !g.hit('dog') && g.lives === 2, g.invuln.toFixed(3));
  run(g, 0.1, null); ok('2 秒経過後は被弾する', g.hit('dog') && g.lives === 1);
  run(g, 2.1, null); ok('3 回目でライフ 0・dying', g.hit('dog') && g.lives === 0 && g.phase === 'dying');
  const t = g.time; run(g, C.DYING_T + 0.1, null); ok('ゲームオーバーへ遷移・over イベント 1 回', g.phase === 'over' && types(g).filter(x => x === 'over').length === 1);
  ok('ゲームオーバー後タイマー停止', g.time === t); ok('達成数を保持', g.count === 0);
  g.start(); ok('リトライで全リセット', g.phase === 'play' && g.lives === 3 && g.time === 0 && g.count === 0 && g.invuln === 0 && g.m.x === L.START.x);
}
{ const g = clean(); g.hit('dog'); const m = L.MISSIONS[0]; put(g, m.x, m.z); g.step(1 / 60, null); ok('無敵中でもミッションは達成できる', g.count === 1); }
{ const g = L.createGame({}); ok('タイトル中は被弾しない', !g.hit('car', 1, 0) && g.lives === 3); }

G('タイマー');
{
  const g = L.createGame({ noCars: true, noDogs: true, noPunks: true }); run(g, 1, null); ok('タイトルでは進まない', g.time === 0);
  g.start(); ok('スタートで 0 から', g.time === 0); run(g, 10, null); ok('10 秒で 10.00', near(g.time, 10, 1e-6), g.time.toFixed(4));
  const h = clean(); for (let i = 0; i < 100; i++) h.step(0.1, null); ok('フレームレートが低くても（10fps）同じ', near(h.time, 10, 1e-6));
  const k = clean(); for (let i = 0; i < 1200; i++) k.step(1 / 120, null); ok('120fps でも同じ', near(k.time, 10, 1e-6));
  g.hit('punk'); const t = g.time; run(g, 1, null); ok('揉めている間もタイマーは進む', near(g.time - t, 1, 1e-6));
  ok('表示：0 / 59.999 / 60 / 150.5', L.fmt(0) === '0:00.00' && L.fmt(59.999) === '0:59.99' && L.fmt(60) === '1:00.00' && L.fmt(150.5) === '2:30.50');
  ok('ランク境界', L.rankOf(150) === '住職級' && L.rankOf(150.01) === '副住職級' && L.rankOf(210) === '副住職級' && L.rankOf(210.01) === '修行僧級' && L.rankOf(270) === '修行僧級' && L.rankOf(270.01) === 'まだまだ級');
}

G('移動');
{
  const g = clean(); put(g, 42, 60); g.m.a = 0; run(g, 1, { x: 0, z: 1 }); ok('倒すと全力疾走に達する', near(g.m.v, C.SPEED)); run(g, 0.6, null); ok('離すと止まる', g.m.v === 0);
  const s = clean(); put(s, 42, 60); run(s, 1, { x: 0, z: 0.2 }); ok('倒し量によらず全力（ダッシュ段階なし）', near(s.m.v, C.SPEED));
  const u = clean(); put(u, 42, 60); u.m.a = 0; u.m.v = C.SPEED; let w = 0; run(u, 1.2, gg => { w = Math.max(w, Math.abs(gg.m.x - 42)); return { x: 0.02, z: -1 }; }); ok('U ターンは大回り（直径 4〜8m）', w > 4 && w < 8, w.toFixed(2) + 'm');
  const q = clean(); put(q, 42, 60); q.m.a = 0; const z0 = q.m.z; run(q, 0.4, null); ok('入力なしでは動かない', q.m.z === z0);
}

G('v2 スワイプでその場旋回');
{
  const W = 390, deg = r => r * 180 / Math.PI;
  ok('感度：画面幅の半分で 90°、右なぞりは右回り（角度 −）', near(L.swipeAngle(W / 2, W), -Math.PI / 2) && near(L.swipeAngle(-W / 2, W), Math.PI / 2));
  ok('感度は画面幅に対する割合（幅 320 でも 430 でも同じ）', near(L.swipeAngle(80, 320), L.swipeAngle(107.5, 430)));
  ok('スワイプ量に比例', near(L.swipeAngle(60, W), 3 * L.swipeAngle(20, W)));
  for (const dx of [W / 2, -W / 2, 39, -W * 0.9]) { const g = clean(); put(g, 42, 60); g.m.a = 0.3; const x = g.m.x, z = g.m.z; g.turn(L.swipeAngle(dx, W)); let mv = 0; for (let i = 0; i < 60; i++) { g.step(1 / 60, null); mv = Math.max(mv, Math.abs(g.m.x - x), Math.abs(g.m.z - z), g.m.v); }
    ok(`静止中 ${dx.toFixed(0)}px：向きがちょうど ${deg(L.swipeAngle(dx, W)).toFixed(0)}° 変わり、位置・速度は 0 のまま`, near(L.wrap(g.m.a - 0.3 - L.swipeAngle(dx, W)), 0, 1e-9) && mv === 0); }
  { const g = clean(); put(g, 42, 60); g.m.a = 0; for (let i = 0; i < 30; i++) { g.turn(L.swipeAngle(W / 60, W)); g.step(1 / 60, null); } run(g, 0.3, null); ok('30 回に分けたスワイプも合計は同じ', near(g.m.a, -Math.PI / 2, 1e-9)); }
  { const g = clean(); put(g, 42, 60); g.m.a = 0; g.turn(-Math.PI / 2); run(g, 0.2, null); ok('90° の旋回は 0.2 秒以内に終わる', near(g.m.a, -Math.PI / 2, 1e-9)); }
  { const g = clean(); put(g, 42, 60); g.m.a = 0; g.turn(-Math.PI / 2); run(g, 0.3, null); const x = g.m.x, z = g.m.z; run(g, 0.5, { x: Math.sin(g.m.a), z: Math.cos(g.m.a) }); ok('旋回後に前へ倒すと新しい向き（西）へ直進', g.m.x < x - 3 && near(g.m.z, z, 1e-6), `Δx ${(g.m.x - x).toFixed(2)} Δz ${(g.m.z - z).toFixed(2)}`); }
  { const g = clean(); put(g, 42, 60); g.m.a = 0; g.m.v = C.SPEED; g.turn(-Math.PI / 2); let mx = 0, p = 0; for (let i = 0; i < 40; i++) { g.step(1 / 60, { x: -1, z: 0 }); mx = Math.max(mx, Math.abs(L.wrap(g.m.a - p))); p = g.m.a; } ok('走行中のスワイプも従来の旋回の重み（3.7 rad/s）を超えない', mx <= C.TURN / 60 + 1e-9 && near(g.m.a, -Math.PI / 2, 1e-9) && g.m.turn === 0, (mx * 60).toFixed(2) + ' rad/s'); }
  { const g = clean(); put(g, 42, 60); g.m.a = 0; g.m.v = C.SPEED; const d = -3.5; g.turn(d); g.step(1 / 60, { x: Math.sin(d), z: Math.cos(d) }); ok('走行中に 180° を超えるスワイプでも、なぞった側（右）へ回る', g.m.a < 0); for (let i = 0; i < 80; i++) g.step(1 / 60, { x: Math.sin(d), z: Math.cos(d) }); ok('　最後は狙った向きになる', near(L.wrap(g.m.a - d), 0, 1e-9)); }
  for (const k of ['car', 'dog', 'punk']) { const g = clean(); put(g, 42, 60); g.m.a = 0; g.hit(k, 1, 0); const r = g.turn(1); run(g, 2.2, null); ok(`被弾中（${k}）は旋回しない・後に持ち越さない`, r === false && g.m.a === 0 && g.m.turn === 0); }
  { const g = clean(); put(g, 42, 60); g.turn(1); g.hit('punk'); run(g, 1.5, null); ok('旋回途中で被弾したら残りは捨てる', g.m.turn === 0 && g.m.state === 'run'); }
  { const g = L.createGame({}); ok('タイトル中は旋回しない', g.turn(1) === false && g.m.turn === 0); g.start(); g.turn(1); g.start(); ok('リトライで旋回の残りも消える', g.m.turn === 0); }
  { const g = clean(); ok('不正値（NaN）を受け付けない', g.turn(NaN) === false && g.m.turn === 0); }
  ok('スティック領域：描かれた円（直径 124px）は全部スティック', [[320, 568], [390, 693], [390, 844], [430, 932]].every(([w, h]) => { for (let a = 0; a < 6.28; a += 0.2) if (!L.inStick(w * 0.24 + Math.cos(a) * 62, h - w * 0.25 + Math.sin(a) * 62, w, h)) return false; return true; }));
  ok('スティック領域の外：右半分の下端・中央・左上・円の上 40px', [[320, 568], [390, 693], [390, 844], [430, 932]].every(([w, h]) => ![[w * 0.75, h - 20], [w / 2, h / 2], [30, 60], [w * 0.24, h - w * 0.25 - 102]].some(([x, y]) => L.inStick(x, y, w, h))));
}

G('車');
{
  const mk = () => { const g = L.createGame({ noDogs: true, noPunks: true }); g.start(); g.events.length = 0; return g; };
  const g = mk(), c = g.cars[0]; c.s = 60; const o = L.sample(c.path, 75); put(g, o.x, o.z); let h = null; for (let i = 0; i < 120 && !h; i++) { g.step(1 / 60, null); h = g.events.find(e => e.type === 'hit'); }
  ok('進路上に立つと轢かれて -1', h && h.kind === 'car' && g.lives === 2); ok('轢かれる前にクラクションが鳴っている', g.events.findIndex(e => e.type === 'horn') >= 0 && g.events.findIndex(e => e.type === 'horn') < g.events.indexOf(h));
  ok('吹っ飛ばし状態になる', g.m.state === 'blown'); const x0 = g.m.x, z0 = g.m.z; let my = 0; for (let i = 0; i < 80; i++) { g.step(1 / 60, null); my = Math.max(my, g.m.y); }
  ok('実際に飛ぶ', my > 1.5 && Math.hypot(g.m.x - x0, g.m.z - z0) > 4, `高さ ${my.toFixed(1)}m 距離 ${Math.hypot(g.m.x - x0, g.m.z - z0).toFixed(1)}m`); ok('起き上がって走れる', g.m.state === 'run');
  const k = L.createGame({ noDogs: true, noPunks: true }); let min = 1e9; for (let i = 0; i < 60 * 180; i++) { k.step(1 / 60, null); if (i % 6 === 0) for (let a = 0; a < k.cars.length; a++) for (let b = a + 1; b < k.cars.length; b++) min = Math.min(min, Math.hypot(k.cars[a].x - k.cars[b].x, k.cars[a].z - k.cars[b].z)); }
  ok('3 分間、車同士が重ならない', min > 4.3, `最小中心間 ${min.toFixed(2)}m`);
  // v4 格子：南北の通りでは南へ向かう車が東側（中心線より x が大）、東西の通りでは東へ向かう車が北側（z が小）＝左側通行
  const nearLine = v => L.LINES.reduce((b, u) => Math.abs(v - u) < Math.abs(v - b) ? u : b, L.LINES[0]);
  let bad = 0, left = 0, tot = 0, offRoad = 0; L.PATHS.forEach(p => { for (let s = 0; s < p.len; s += 1) { const o = L.sample(p, s); if (!L.isFree(o.x, o.z, 1.2)) bad++;
    const ex = o.x - nearLine(o.x), ez = o.z - nearLine(o.z); if (Math.min(Math.abs(ex), Math.abs(ez)) > C.ROAD - 1) offRoad++;
    if (Math.abs(o.dx) < 0.01) { tot++; if (Math.sign(ex) === Math.sign(o.dz)) left++; } else if (Math.abs(o.dz) < 0.01) { tot++; if (Math.sign(ez) === -Math.sign(o.dx)) left++; } } });
  ok('経路が建物に食い込まない', bad === 0); ok('経路は全部車道の上（格子の通り）', offRoad === 0, `${offRoad}`); ok('格子の全通りで左側通行', tot > 0 && left === tot, `${left}/${tot}`);
  { const used = new Set(); L.PATHS.forEach(p => { for (let s = 0; s < p.len; s += 2) { const o = L.sample(p, s); if (Math.abs(o.dx) < 0.01) used.add('x' + nearLine(o.x) + (o.dz > 0 ? '+' : '-')); else if (Math.abs(o.dz) < 0.01) used.add('z' + nearLine(o.z) + (o.dx > 0 ? '+' : '-')); } });
    ok('格子の 12 本の通り全部を車が往復する（両方向）', used.size === 24, `${used.size}/24`); }
  { const g = L.createGame({ noDogs: true, noPunks: true }); ok('車は全区画のループ＋外周に配置', L.PATHS.every(p => g.cars.some(c => c.path === p)), `${g.cars.length} 台 / ${L.PATHS.length} 経路`); }
  // 大通りの横断：直進で全員が理不尽に轢かれないか（予告→到達の猶予）
  let leads = []; const t = mk(); put(t, 3.5, 100); for (let i = 0; i < 60 * 60; i++) { t.invuln = 0; t.lives = 3; put(t, 3.5, 100); t.step(1 / 60, null); }
  const evs = []; const t2 = mk(); let now = 0; for (let i = 0; i < 60 * 90; i++) { put(t2, 3.5, -100); t2.lives = 3; t2.invuln = 0; t2.phase = 'play'; t2.step(1 / 60, null); now += 1 / 60; t2.events.splice(0).forEach(e => evs.push({ t: now, ...e })); }
  const hits = []; let last = -9; evs.forEach(e => { if (e.type === 'hit' && e.t - last > 1.5) hits.push(e); if (e.type === 'hit') last = e.t; });
  hits.forEach(h => { const pre = evs.filter(e => e.type === 'horn' && e.t <= h.t && e.t > h.t - 4); leads.push(pre.length ? h.t - Math.min(...pre.map(e => e.t)) : 0); });
  ok('被弾の 1 秒以上前に必ずクラクション', leads.length > 2 && Math.min(...leads) > 1, `${leads.length} 回 / 最短 ${Math.min(...leads).toFixed(2)}s`);
}

{
  // 走って大通りを横断：いろいろなタイミング・場所で渡り、轢かれた全ケースで事前に鳴っていたか
  const leads = []; let tries = 0;
  for (const [z, dir] of [[-73, 1], [-73, -1], [73, 1], [73, -1]]) for (let off = 0; off < 240; off++) {   // v4：南北の通り x=42 を区画の中ほどで横断
    const g = L.createGame({ noDogs: true, noPunks: true }); g.start(); far(g); g.m.x = 25; g.m.z = 25; for (let i = 0; i < off; i++) g.step(0.1, null); g.events.length = 0; if (g.phase !== 'play') continue;
    put(g, 42 - 9.2 * dir, z); g.m.a = dir * Math.PI / 2; tries++; let now = 0, ev = [];
    for (let i = 0; i < 150; i++) { g.step(1 / 60, { x: dir, z: 0 }); now += 1 / 60; g.events.splice(0).forEach(e => ev.push({ t: now, ...e })); if (Math.abs(g.m.x - 42) > 9.3 && i > 30) break; }
    const h = ev.find(e => e.type === 'hit'); if (h) { const p = ev.filter(e => e.type === 'horn' && e.t < h.t); leads.push(p.length ? h.t - p[0].t : 0); }
  }
  ok('走って横断して轢かれる場合も事前にクラクション', leads.length > 5 && Math.min(...leads) > 0.3, `${tries} 回横断 / 被弾 ${leads.length} / 予告の最短 ${Math.min(...leads).toFixed(2)}s`);
}

G('犬');
{
  const mk = () => { const g = L.createGame({ noCars: true, noPunks: true }); g.start(); g.events.length = 0; return g; };
  let g = mk(), d = g.dogs[0]; far(g); run(g, 2, null); ok('離れていれば寝たまま', g.dogs.every(x => x.state === 'sleep'));
  const idle = () => { const q = mk(); const dd = q.dogs[9]; put(q, dd.hx - 8, dd.hz); return [q, dd]; };
  let [q, dd] = idle(); q.step(1 / 60, null); ok('縄張りに入ると起きて吠える', dd.state === 'wake' && types(q).includes('bark')); run(q, C.DOG_WAKE_T + 0.1, null); ok('追跡開始', dd.state === 'chase');
  run(q, 2, null); ok('止まっていると噛まれて -1', q.lives === 2 && q.events.some(e => e.type === 'hit' && e.kind === 'dog')); ok('噛んだら帰り、やがて寝る', (run(q, 8, gg => ({ x: -0.2, z: 1 })), dd.state === 'sleep'), dd.state);
  let [r, rd] = idle(); rd.state = 'chase'; rd.x = r.m.x; rd.z = r.m.z - 3; rd.vz = C.DOG_V; r.m.a = 0; r.m.v = C.SPEED; let mind = 99; run(r, 4, gg => { mind = Math.min(mind, Math.hypot(gg.m.x - rd.x, gg.m.z - rd.z)); return { x: 0, z: 1 }; });
  ok('全力なら振り切れる', r.lives === 3 && C.DOG_V < C.SPEED, `最接近 ${mind.toFixed(2)}m`); ok('縄張りを離れると諦める', rd.state === 'back' || rd.state === 'sleep');
  ok('家に戻って寝る', (run(r, 12, null), rd.state === 'sleep' && Math.hypot(rd.x - rd.hx, rd.z - rd.hz) < 0.01));
  ok('犬の初期位置は建物に埋まっていない', L.DOGS.every(p => L.isFree(p.x, p.z, 0.45)), L.DOGS.length + ' 匹');
}

G('チンピラ');
{
  const mk = () => { const g = L.createGame({ noCars: true, noDogs: true }); g.start(); g.events.length = 0; return g; };
  const g = mk(), p = g.punks[1]; put(g, p.x + 4, p.z - 4); g.step(1 / 60, null); ok('近づくと気付く', p.state === 'notice'); run(g, 3, null);
  ok('寄ってきて接触で -1', g.lives === 2 && g.events.some(e => e.type === 'hit' && e.kind === 'punk'));
  const h = mk(), hp = h.punks[1]; put(h, hp.x + 0.6, hp.z); h.step(1 / 60, null); ok('接触で揉め状態', h.m.state === 'hassle' && hp.state === 'hassle');
  const x = h.m.x, z = h.m.z; run(h, 0.95, { x: 1, z: -1 }); ok('1 秒間は移動できない', h.m.x === x && h.m.z === z && h.m.state === 'hassle'); run(h, 0.5, { x: 1, z: -1 }); ok('1 秒後は動ける', h.m.state === 'run' && Math.hypot(h.m.x - x, h.m.z - z) > 1);
  run(h, 3, { x: 1, z: -1 }); ok('そのまま走れば連続被弾しない', h.lives === 2);
  ok('全員が繁華街側（南東の区画）の路地', L.PUNKS.every(q => q.p.x > 0 && q.p.z > 0 && L.isFree(q.p.x, q.p.z, 0.5) && (a => a && a.town)(L.inAlley(q.p.x, q.p.z))), L.PUNKS.length + ' 人'); ok('坊さんより遅い', C.PUNK_V < C.SPEED);
}

G('街');
{
  const N = L.OUT; const seen = new Set(), q = [[0, 18]]; seen.add('0,18');
  while (q.length) { const [x, z] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (z + b); if (seen.has(k) || Math.abs(x + a) > N || Math.abs(z + b) > N) continue; if (!L.isFree(x + a, z + b, C.R)) continue; seen.add(k); q.push([x + a, z + b]); } }
  ok('全ミッションと鐘に歩いて行ける', L.MISSIONS.every(m => seen.has(Math.round(m.x) + ',' + Math.round(m.z))));
  ok('全路地（24 本）が端から端まで通行可', L.ALLEYS.length === 24 && L.ALLEYS.every(a => { for (let t = 0; t <= 1; t += 0.05) { const p = L.alleyPt(a.key, t, 0); if (!L.isFree(p.x, p.z, C.ALLEY - 0.3)) return false; } return true; }));
  ok('犬は路地（9 匹）と民家の前の歩道（4 匹）', L.DOGS.filter(d => L.inAlley(d.x, d.z)).length === 9 && L.DOGS.length === 13);
  let in_ = 0, n = 0; L.PIECES.forEach(p => { for (let i = 0; i < 400; i++) { const x = p.minX + (p.maxX - p.minX) * ((i * 0.618) % 1), z = p.minZ + (p.maxZ - p.minZ) * (i / 400); if (!L.insidePoly(p, x, z, 0)) continue; n++; const o = { x, z }; L.pushOut(o, C.R); L.pushOut(o, C.R); if (L.insidePoly(p, o.x, o.z, 0.01)) in_++; } });
  ok('街区の中に入れない（どこに置いても押し出される）', in_ === 0, `${n} 点`);
  const B = L.CITY.buildings; let ov = 0; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) if (L.overlap(B[i], B[j])) ov++;
  ok('建物同士が重ならない', ov === 0, `${B.length} 棟`);
  let onRoad = 0; B.forEach(b => L.corners(b).forEach(c => { if (Math.abs(c.x) < N - 0.1 && Math.abs(c.z) < N - 0.1 && !L.PIECES.some(p => L.insidePoly(p, c.x, c.z, -0.1))) onRoad++; })); ok('建物が道路にはみ出さない', onRoad === 0);
  ok('建物は低め（高さ 7.5m 以下）', B.every(b => b.h <= 7.5));
  // ランダム入力で壁抜けしない
  const g = clean(); let esc = 0, R = L.rng(5), inp = { x: 0, z: 1 }; for (let i = 0; i < 60 * 300; i++) { if (i % 40 === 0) { const a = R() * 6.283; inp = { x: Math.sin(a), z: Math.cos(a) }; } g.step(1 / 60, inp); if (L.PIECES.some(p => L.insidePoly(p, g.m.x, g.m.z, 0.05)) || Math.abs(g.m.x) > N || Math.abs(g.m.z) > N) esc++; } ok('5 分間のランダム走行で壁抜け 0', esc === 0);
}

G('v4 格子状の街');
{
  ok('通りは x・z とも 6 本ずつの格子（間隔 60m 前後）', L.LINES.length === 6 && L.LINES.every((v, i) => !i || (v - L.LINES[i - 1] >= 60 && v - L.LINES[i - 1] <= 84)), L.LINES.join(','));
  ok('寺（本堂・鐘楼・スタート）は街の中心の区画', [L.BELL, L.START, { x: (L.HALL.x0 + L.HALL.x1) / 2, z: (L.HALL.z0 + L.HALL.z1) / 2 }].every(p => Math.abs(p.x) < L.LINES[3] - C.SW && Math.abs(p.z) < L.LINES[3] - C.SW));
  ok('街区はすべて軸にそろった長方形（斜めの道なし）', L.PIECES.every(p => p.pts.length === 4 && p.edges.every(e => Math.abs(e.dx) < 1e-9 || Math.abs(e.dz) < 1e-9)), L.PIECES.length + ' 街区');
  // 通りの上（中心線から車道＋歩道の幅）は全部歩ける
  let blocked = 0; L.LINES.forEach(v => { for (let s = -C.H; s <= C.H; s += 2) for (const o of [-8, 0, 8]) { if (!L.isFree(v + o, s, C.R)) blocked++; if (!L.isFree(s, v + o, C.R)) blocked++; } }); ok('格子の通りは端から端まで通れる', blocked === 0, `${blocked}`);
  ok('街区の中には道が無い（街区の内側の点は通りから車道＋歩道ぶん離れる）', L.PIECES.every(p => L.LINES.every(v => p.minX >= v + C.SW - 1e-9 || p.maxX <= v - C.SW + 1e-9) && L.LINES.every(v => p.minZ >= v + C.SW - 1e-9 || p.maxZ <= v - C.SW + 1e-9)));
  const oct = L.MISSIONS.map(m => (Math.round(Math.atan2(m.x, -m.z) / (Math.PI / 4)) + 8) % 8), want = { N: 0, NE: 1, E: 2, SE: 3, S: 4, SW: 5, W: 6, NW: 7 };
  ok('ミッションは中心から八方（北・北東・東・南東・南・南西・西・北西）のエリアに 1 つずつ', L.MISSIONS.every((m, i) => oct[i] === want[m.dir]), L.MISSIONS.map(m => m.dir + ' ' + Math.round(Math.hypot(m.x, m.z)) + 'm').join(' / '));
  L.MISSIONS.forEach(m => {
    const fx = Math.round(Math.sin(m.rot)), fz = Math.round(Math.cos(m.rot)), front = fx ? m.bx + fx * m.d / 2 : m.bz + fz * m.d / 2, line = front + (fx || fz) * C.SW;
    ok(`${m.name}：格子の通り（${fx ? 'x' : 'z'}=${line}）に正面を向けた店`, L.LINES.includes(line) && near(Math.abs(Math.sin(m.rot)) + Math.abs(Math.cos(m.rot)), 1, 1e-9) && !L.inAlley(m.x, m.z, 0.5));
  });
}

G('v3 到達地点はお店の正面');
{
  L.MISSIONS.forEach((m, i) => {
    const fx = Math.sin(m.rot), fz = Math.cos(m.rot), dx = m.x - m.bx, dz = m.z - m.bz, front = dx * fx + dz * fz - m.d / 2, side = dx * fz - dz * fx;
    ok(`${m.name}：建物正面から ${C.FRONT}m・入り口の真ん前`, near(front, C.FRONT, 1e-9) && Math.abs(side) < 1e-9, `正面から ${front.toFixed(2)}m 横ずれ ${Math.abs(side).toFixed(2)}m`);
    // v4：面している通りの中心線からの距離（車道の端は 7m）
    const line = (Math.abs(fx) > 0.5 ? m.bx + fx * m.d / 2 : m.bz + fz * m.d / 2) + Math.round(Math.abs(fx) > 0.5 ? fx : fz) * C.SW, c = Math.abs((Math.abs(fx) > 0.5 ? m.x : m.z) - line);
    ok(`${m.name}：道の中央でなくお店側（歩道）にある`, c > C.ROAD + 1, `通りの中央から ${c.toFixed(1)}m（車道の端は 7m）`);
    ok(`${m.name}：到達地点に坊さんが立てる（当たり判定に埋まらない）`, L.isFree(m.x, m.z, C.R) && !L.CITY.buildings.some(b => { const X = m.x - b.x, Z = m.z - b.z, cs = Math.cos(b.rot), sn = Math.sin(b.rot); return Math.abs(X * cs - Z * sn) < b.w / 2 && Math.abs(X * sn + Z * cs) < b.d / 2; }));
    // 壁に触れずに立てる場所だけを数える（道路側は圏内がほぼ全部歩ける）
    let free = 0; for (let k = 0; k < 24; k++) { const a = m.rot + (k / 23 - 0.5) * Math.PI * 0.9; if (L.isFree(m.x + Math.sin(a) * (C.MISSION_R - 0.1), m.z + Math.cos(a) * (C.MISSION_R - 0.1), C.R)) free++; }
    ok(`${m.name}：道路側の圏内の縁に歩いて入れる`, free >= 18, `${free}/24 方向`);
    // 道路側から正面へ走り込む／店の前の歩道を横切る
    const reach = (x, z, dirx, dirz, t) => { const g = clean(); put(g, x, z); g.m.a = Math.atan2(dirx, dirz); g.m.v = C.SPEED; run(g, t, { x: dirx, z: dirz }); return g.done[i]; };
    const px = fz, pz = -fx, lane = 1.4;
    ok(`${m.name}：正面へ走り込んで達成`, reach(m.x + fx * 8, m.z + fz * 8, -fx, -fz, 1));
    ok(`${m.name}：店の前の歩道を走り抜けても達成（左右どちらからも）`, [1, -1].every(s => reach(m.x + fx * lane - px * 10 * s, m.z + fz * lane - pz * 10 * s, px * s, pz * s, 2)));
  });
  ok('到達半径は従来どおり 5.5m', C.MISSION_R === 5.5);
}

G('通し（ボット）');
{
  // 2m グリッドの A* 経路をなぞるボット（tests/route.js）
  const route = require('./route.js')(L);
  const ring = ['pachinko', 'keiba', 'cabaret', 'snack', 'karaoke', 'yakiniku', 'arcade', 'mahjong'].map(id => L.MISSIONS.find(m => m.id === id));
  const play = (opt, order, allow, dodge) => {
    const g = L.createGame(opt); g.start(); let i = 0, pts = null, idx = 0, hits = {}, tgt, len = 0;
    for (let f = 0; f < 60 * 600 && g.phase === 'play'; f++) {
      if (!pts) { tgt = i < 8 ? order[i] : L.BELL; pts = route(g.m, tgt, allow); idx = 0; }
      while (idx < pts.length - 1 && Math.hypot(pts[idx].x - g.m.x, pts[idx].z - g.m.z) < 3) idx++;
      let t = pts[idx], inp = { x: t.x - g.m.x, z: t.z - g.m.z };
      if (dodge) {
        const fx = Math.sin(g.m.a), fz = Math.cos(g.m.a);
        for (const c of g.cars) { const rx = c.x + c.dx * c.v * .6 - g.m.x, rz = c.z + c.dz * c.v * .6 - g.m.z, al = rx * fx + rz * fz; const ax = g.m.x - c.x, az = g.m.z - c.z, ca = ax * c.dx + az * c.dz, cl = ax * c.dz - az * c.dx; if (Math.hypot(ax, az) < 24 && ca > -3 && Math.abs(cl) < 2.6) { const s = cl >= 0 ? 1 : -1; inp = { x: c.dz * s + c.dx * .2, z: -c.dx * s + c.dz * .2 }; } else if (Math.hypot(rx, rz) < 6 && al > 0 && Math.abs(cl) < 7 && ca > 0) inp = null; if (!inp) break; }
        if (inp) for (const p of g.punks.concat(g.dogs.filter(d => d.state !== 'sleep'))) { const rx = p.x - g.m.x, rz = p.z - g.m.z, dd = Math.hypot(rx, rz); if (dd < 8 && rx * fx + rz * fz > 0) { const il = Math.hypot(inp.x, inp.z) || 1; let nx = fz, nz = -fx; if (rx * nx + rz * nz > 0) { nx = -nx; nz = -nz; } inp = { x: inp.x / il + nx * 1.2, z: inp.z / il + nz * 1.2 }; } }
      }
      const ph = g.count; g.step(1 / 60, inp); len += g.m.moved / 60; g.events.splice(0).forEach(e => { if (e.type === 'hit') hits[e.kind] = (hits[e.kind] || 0) + 1; });
      if (g.lives < 3 && !opt.mortal) g.lives = Math.max(g.lives, 2);
      if (i < 8 && g.done[L.MISSIONS.indexOf(order[i])]) { i++; pts = null; }
    }
    return { g, hits, len };
  };
  const street = (x, z) => !L.inAlley(x, z, 1.5);   // v4：路地を使わない（格子の通りだけ）
  const A = play({ noCars: 1, noDogs: 1, noPunks: 1 }, ring); ok('障害物なし・路地使用で完走', A.g.phase === 'goal', `${L.fmt(A.g.time)}  ${A.len.toFixed(0)}m`);
  const S = play({ noCars: 1, noDogs: 1, noPunks: 1 }, ring, street); ok('障害物なし・大通りだけで完走', S.g.phase === 'goal', `${L.fmt(S.g.time)}  ${S.len.toFixed(0)}m`);
  console.log(`  （参考）全コースでの路地の短縮：${(S.g.time - A.g.time).toFixed(1)}s（v3 の放射状の街では 51s。格子では最短ルートがほぼ通りだけで済むため）`);
  { // v4：路地は区画を突っ切る近道。路地の両口の外（通りの歩道）同士を、路地あり／路地なしで比べる
    const plen = r => r.reduce((s, p, i) => i ? s + Math.hypot(p.x - r[i - 1].x, p.z - r[i - 1].z) : 0, 0); let minSave = 1e9, worst = '';
    L.ALLEYS.forEach(a => { const dx = (a.bx - a.ax) / a.len, dz = (a.bz - a.az) / a.len, p = { x: a.ax - dx * 4, z: a.az - dz * 4 }, q = { x: a.bx + dx * 4, z: a.bz + dz * 4 }; const sv = plen(route(p, q, street)) - plen(route(p, q)); if (sv < minSave) { minSave = sv; worst = a.key; } });
    ok('24 本の路地すべてが、区画を回り込むより 30m 以上近い近道', minSave > 30, `最小の短縮 ${minSave.toFixed(0)}m（区画 ${worst}）`); }
  const naive = [3, 0, 5, 6, 1, 7, 4, 2].map(i => L.MISSIONS[i]); const Nv = play({ noCars: 1, noDogs: 1, noPunks: 1 }, naive, street); ok('でたらめな順路・大通りのみ（参考：初見の下手な走り）', Nv.g.phase === 'goal', L.fmt(Nv.g.time));
  for (const seed of [1, 2, 3]) { const F = play({ seed }, ring, null, true); ok(`全障害物あり・簡易回避ボット seed${seed} で完走できる`, F.g.phase === 'goal', `${L.fmt(F.g.time)} 被弾 ${JSON.stringify(F.hits)}（ボットはライフ補充あり）`); }
  const T = play({}, ring, street, true); ok('全障害物あり・大通りのみ', T.g.phase === 'goal', `${L.fmt(T.g.time)} 被弾 ${JSON.stringify(T.hits)}`);
  ok('目安 2:30（上手い）が路地ルートで射程内：障害物なし理論値 < 2:30', A.g.time < 150);
}
console.log(`\n==== ${pass + fail} 件中 PASS ${pass} / FAIL ${fail} ====`); process.exit(fail ? 1 : 0);
