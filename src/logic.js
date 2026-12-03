// 師走、坊さんも走る — 純ロジック（ブラウザでは window.MonkLogic、Node では module.exports）
// three.js / DOM に依存しない。描画側は state を読み、events を消費するだけ。
// 座標系：x 東が +、z 南が +（北 = -z）。寺が原点。角度 a の向きは (sin a, cos a)。
var MonkLogic = (function () {
  'use strict';

  // ---------- 寸法・定数 ----------
  var C = {
    H: 165,            // 外周の通りの中心線までの距離（v4：通りは格子状。LINES 参照）
    SW: 10,            // 大通りの半幅（歩道込み）
    ROAD: 7,           // 大通りの車道の半幅
    LANE: 3.5,         // 車線の中心線からのオフセット
    PLAZA: 30,         // 境内の塀
    ALLEY: 4,          // 路地の半幅
    SPEED: 11, ACCEL: 34, BRAKE: 30,
    TURN: 3.7, TURN_SLOW: 11,     // 旋回（rad/s）。最高速では半径 約3m の大回り
    SWIPE: Math.PI,    // v2 その場旋回：画面幅いっぱいのスワイプでの旋回角（＝画面幅の半分で 90°）
    R: 0.65,           // 坊さんの半径
    LIVES: 3, INVULN: 2.0,
    MISSION_R: 5.5, FRONT: 1.6,   // v3 FRONT：到達地点は建物の正面（入り口）から道路側へこの距離
    GOAL_R: 6.5,
    CAR_V: 15, CAR_VC: 8, CAR_HL: 2.1, CAR_HW: 0.95, BLOWN_T: 1.1,
    DOG_WAKE_R: 9, DOG_WAKE_T: 0.5, DOG_V: 9.5, DOG_A: 14, DOG_LEASH: 24, DOG_R: 1.25, TRIP_T: 0.8,
    PUNK_R: 12, PUNK_NOTICE_T: 0.4, PUNK_V: 5.5, PUNK_A: 8, PUNK_LEASH: 22, PUNK_HIT: 1.25, HASSLE_T: 1.0, PUNK_COOL: 4,
    DYING_T: 1.6, GOAL_T: 3.2
  };
  var OUT = C.H + C.SW, IN = C.H - C.SW, S2 = Math.SQRT2;

  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------- v4 格子状の街 ----------
  // 通り（車道の中心線）は x・z とも LINES の 6 本ずつ。5×5 の区画のうち中央が寺の境内。
  // ほかの 24 区画はそれぞれ真ん中を路地（半幅 C.ALLEY）が貫き、2 つの街区に分かれる。
  // 路地の向き：'ns'＝南北に走る路地（x を分ける）、'ew'＝東西に走る路地（z を分ける）。キーは区画の番号 "cx,cz"（-2〜2、東・南が +）
  var LINES = [-C.H, -104, -42, 42, 104, C.H];
  var ALLEY_DIR = {
    '0,-2': 'ew', '0,2': 'ew', '2,0': 'ns', '-2,0': 'ns', '2,-2': 'ns', '1,1': 'ns', '-1,-1': 'ew', '-2,2': 'ew',   // ミッションのある区画（店の正面と平行）
    '0,-1': 'ns', '0,1': 'ns', '-1,0': 'ew', '1,0': 'ew', '1,-1': 'ew', '-1,1': 'ns', '2,-1': 'ew', '2,1': 'ew',
    '2,2': 'ns', '1,2': 'ns', '-1,2': 'ew', '-2,1': 'ns', '-2,-1': 'ew', '-2,-2': 'ns', '-1,-2': 'ew', '1,-2': 'ns'
  };
  function cell(cx, cz) {                        // 区画の街区範囲（歩道の内側）
    var a = LINES[cx + 2] + C.SW, b = LINES[cx + 3] - C.SW, c = LINES[cz + 2] + C.SW, d = LINES[cz + 3] - C.SW;
    return { x0: a, x1: b, z0: c, z1: d, mx: (a + b) / 2, mz: (c + d) / 2 };
  }

  // ---------- ミッション（八方に 1 つずつ。東と南東＝繁華街） ----------
  // 格子の通りに面した店。face：正面が向く方角（N/S/E/W）。along：区画の中心から正面に沿ったずれ
  // x,z：到達地点（正面から C.FRONT 道路側）。bx,bz：建物の中心。rot：正面の向き (sin rot, cos rot)
  var FACE = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
  function shop(cx, cz, face, along, w, d) {
    var k = cell(cx, cz), f = FACE[face], fx = f[0], fz = f[1];
    var front = fx ? (fx > 0 ? k.x1 : k.x0) : (fz > 0 ? k.z1 : k.z0);
    var ux = fx ? front : k.mx + along, uz = fz ? front : k.mz + along;      // 正面の中心
    return { x: ux + fx * C.FRONT, z: uz + fz * C.FRONT, bx: ux - fx * d / 2, bz: uz - fz * d / 2, rot: Math.atan2(fx, fz), w: w, d: d, cell: cx + ',' + cz, face: face };
  }
  function mission(id, name, color, dir, geo, h) { geo.id = id; geo.name = name; geo.color = color; geo.dir = dir; geo.h = h; return geo; }
  var MISSIONS = [
    mission('pachinko', 'パチンコ屋', '#ff3b3b', 'N', shop(0, -2, 'N', 0, 22, 11), 7),
    mission('keiba', '場外馬券場', '#25d04a', 'NE', shop(2, -2, 'W', 9.5, 17, 9), 6),
    mission('snack', 'スナック', '#b35cff', 'SE', shop(2, 2, 'W', -9.5, 12, 8), 4.4),
    mission('cabaret', 'キャバクラ', '#ff4fb4', 'E', shop(2, 0, 'E', 0, 20, 11), 7),
    mission('mahjong', '雀荘', '#00c2ae', 'NW', shop(-2, -2, 'E', 9.5, 14, 8), 5),
    mission('yakiniku', '焼肉食べ放題', '#ff8412', 'SW', shop(-2, 2, 'N', 0, 17, 9), 5.4),
    mission('karaoke', 'カラオケ', '#3d8bff', 'S', shop(0, 2, 'S', 0, 20, 11), 7),
    mission('arcade', 'ゲームセンター', '#ffe24d', 'W', shop(-2, 0, 'W', 0, 22, 11), 6.6)
  ];
  var BELL = { x: 17, z: 14, half: 2.6 };
  var START = { x: 0, z: 18, a: 0 };

  // ---------- 街区（長方形＝通り抜け不可）と路地 ----------
  var PIECES = [], ALLEYS = [], ALLEY_BY = {};
  for (var gx = -2; gx <= 2; gx++) for (var gz = -2; gz <= 2; gz++) {
    if (!gx && !gz) continue;
    var key = gx + ',' + gz, k = cell(gx, gz), ns = ALLEY_DIR[key] === 'ns', A = C.ALLEY, town = gx > 0 && gz > 0, al;
    if (ns) {
      PIECES.push(orient({ pts: rpts(k.x0, k.z0, k.mx - A, k.z1), cell: key, town: town }));
      PIECES.push(orient({ pts: rpts(k.mx + A, k.z0, k.x1, k.z1), cell: key, town: town }));
      al = { x0: k.mx - A, z0: k.z0, x1: k.mx + A, z1: k.z1, ax: k.mx, az: k.z0, bx: k.mx, bz: k.z1, px: 1, pz: 0 };
    } else {
      PIECES.push(orient({ pts: rpts(k.x0, k.z0, k.x1, k.mz - A), cell: key, town: town }));
      PIECES.push(orient({ pts: rpts(k.x0, k.mz + A, k.x1, k.z1), cell: key, town: town }));
      al = { x0: k.x0, z0: k.mz - A, x1: k.x1, z1: k.mz + A, ax: k.x0, az: k.mz, bx: k.x1, bz: k.mz, px: 0, pz: 1 };
    }
    al.key = key; al.ns = ns; al.len = hyp(al.bx - al.ax, al.bz - al.az); al.town = town; ALLEYS.push(al); ALLEY_BY[key] = al;
  }
  function rpts(x0, z0, x1, z1) { return [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]; }
  // 路地 key の始点→終点の割合 t、横 lat（ns なら東が +、ew なら南が +）
  function alleyPt(key, t, lat) { var a = ALLEY_BY[key]; return { x: a.ax + (a.bx - a.ax) * t + a.px * (lat || 0), z: a.az + (a.bz - a.az) * t + a.pz * (lat || 0) }; }
  function inAlley(x, z, m) { m = m || 0; for (var i = 0; i < ALLEYS.length; i++) { var a = ALLEYS[i]; if (x > a.x0 - m && x < a.x1 + m && z > a.z0 - m && z < a.z1 + m) return a; } return null; }
  // 頂点の並びを統一（外向き法線 = (dz, -dx) になる向き）
  function orient(p) {
    var a = 0, n = p.pts.length;
    for (var i = 0; i < n; i++) { var s = p.pts[i], t = p.pts[(i + 1) % n]; a += s.x * t.z - t.x * s.z; }
    if (a < 0) p.pts.reverse();
    p.edges = p.pts.map(function (s, i) {
      var t = p.pts[(i + 1) % n], dx = t.x - s.x, dz = t.z - s.z, l = hyp(dx, dz);
      return { x: s.x, z: s.z, dx: dx / l, dz: dz / l, len: l, nx: dz / l, nz: -dx / l };
    });
    p.minX = Math.min.apply(null, p.pts.map(function (o) { return o.x; })); p.maxX = Math.max.apply(null, p.pts.map(function (o) { return o.x; }));
    p.minZ = Math.min.apply(null, p.pts.map(function (o) { return o.z; })); p.maxZ = Math.max.apply(null, p.pts.map(function (o) { return o.z; }));
    return p;
  }
  function rect(x0, z0, x1, z1, tag) { return orient({ pts: [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], kind: tag }); }
  var HALL = { x0: -11, z0: -21, x1: 11, z1: -5 };
  var SOLIDS = PIECES.slice();
  SOLIDS.push(rect(HALL.x0, HALL.z0, HALL.x1, HALL.z1, 'hall'));
  SOLIDS.push(rect(BELL.x - BELL.half, BELL.z - BELL.half, BELL.x + BELL.half, BELL.z + BELL.half, 'bell'));
  var WALLS = [];
  [-1, 1].forEach(function (s) { [-1, 1].forEach(function (t) {
    WALLS.push(rect(Math.min(t * 9, t * 23), s * C.PLAZA - 0.4, Math.max(t * 9, t * 23), s * C.PLAZA + 0.4, 'wall'));
    WALLS.push(rect(s * C.PLAZA - 0.4, Math.min(t * 9, t * 23), s * C.PLAZA + 0.4, Math.max(t * 9, t * 23), 'wall'));
  }); });
  SOLIDS = SOLIDS.concat(WALLS);
  var TREES = [{ x: -22, z: 8 }, { x: -24, z: -16 }, { x: 24, z: -18 }, { x: -17, z: 23 }, { x: 22, z: -6 }, { x: -19, z: -24 }];   // 境内の木

  // 点を押し出す（円 r）。押したら true
  function pushOut(o, r) {
    var hit = false;
    for (var k = 0; k < SOLIDS.length; k++) {
      var p = SOLIDS[k];
      if (o.x < p.minX - r || o.x > p.maxX + r || o.z < p.minZ - r || o.z > p.maxZ + r) continue;
      var best = -1e9, be = null;
      for (var i = 0; i < p.edges.length; i++) { var e = p.edges[i], d = (o.x - e.x) * e.nx + (o.z - e.z) * e.nz; if (d > best) { best = d; be = e; } }
      if (best >= r) continue;
      if (best < 0) { o.x += be.nx * (r - best); o.z += be.nz * (r - best); hit = true; continue; }
      var bd = 1e9, cx = 0, cz = 0;
      for (i = 0; i < p.edges.length; i++) {
        e = p.edges[i]; var t = clamp((o.x - e.x) * e.dx + (o.z - e.z) * e.dz, 0, e.len), qx = e.x + e.dx * t, qz = e.z + e.dz * t, dd = hyp(o.x - qx, o.z - qz);
        if (dd < bd) { bd = dd; cx = qx; cz = qz; }
      }
      if (bd < r) { if (bd < 1e-6) { o.x += be.nx * r; o.z += be.nz * r; } else { o.x = cx + (o.x - cx) / bd * r; o.z = cz + (o.z - cz) / bd * r; } hit = true; }
    }
    for (k = 0; k < TREES.length; k++) { var tr = TREES[k], dx = o.x - tr.x, dz = o.z - tr.z, m = hyp(dx, dz); if (m < r + 0.5 && m > 1e-6) { o.x = tr.x + dx / m * (r + 0.5); o.z = tr.z + dz / m * (r + 0.5); hit = true; } }
    var lim = OUT - r;
    if (Math.abs(o.x) > lim) { o.x = lim * Math.sign(o.x); hit = true; }
    if (Math.abs(o.z) > lim) { o.z = lim * Math.sign(o.z); hit = true; }
    return hit;
  }
  function insidePoly(p, x, z, m) { for (var i = 0; i < p.edges.length; i++) { var e = p.edges[i]; if ((x - e.x) * e.nx + (z - e.z) * e.nz > -(m || 0) + 1e-6) return false; } return true; }
  function isFree(x, z, r) { var o = { x: x, z: z }; return !pushOut(o, r); }

  // ---------- 建物の配置（見た目＋カメラ遮蔽用。当たりは街区の多角形） ----------
  function corners(b) {
    var ux = Math.cos(b.rot), uz = -Math.sin(b.rot), fx = Math.sin(b.rot), fz = Math.cos(b.rot), w = b.w / 2, d = b.d / 2;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (s) { return { x: b.x + ux * w * s[0] + fx * d * s[1], z: b.z + uz * w * s[0] + fz * d * s[1] }; });
  }
  function overlap(a, b) {
    if (hyp(a.x - b.x, a.z - b.z) > (hyp(a.w, a.d) + hyp(b.w, b.d)) / 2) return false;
    var A = corners(a), B = corners(b), ax = [a.rot, a.rot + Math.PI / 2, b.rot, b.rot + Math.PI / 2];
    for (var i = 0; i < 4; i++) {
      var nx = Math.sin(ax[i]), nz = Math.cos(ax[i]), f = function (p) { return p.x * nx + p.z * nz; };
      var pa = A.map(f), pb = B.map(f);
      if (Math.max.apply(null, pa) <= Math.min.apply(null, pb) + 0.05 || Math.max.apply(null, pb) <= Math.min.apply(null, pa) + 0.05) return false;
    }
    return true;
  }
  function buildCity() {
    var R = rng(1231), list = [], gaps = [];
    MISSIONS.forEach(function (m, i) { list.push({ x: m.bx, z: m.bz, rot: m.rot, w: m.w, d: m.d, h: m.h, type: 'mission', mission: i }); });
    function place(b, piece) {
      if (piece) { var cs = corners(b); for (var i = 0; i < 4; i++) if (!insidePoly(piece, cs[i].x, cs[i].z, -0.02)) return false; }
      for (i = 0; i < list.length; i++) if (overlap(list[i], b)) return false;
      list.push(b); return true;
    }
    function row(e, piece, nx, nz) {           // 辺 e に沿って正面をそろえて並べる（n = 道路側の向き）
      var rot = Math.atan2(nx, nz), t = 0.4, used = [];
      MISSIONS.forEach(function (m) {           // この辺に面したミッション建物の範囲を予約
        var fx = m.bx + Math.sin(m.rot) * m.d / 2, fz = m.bz + Math.cos(m.rot) * m.d / 2, s = (fx - e.x) * e.dx + (fz - e.z) * e.dz, dd = Math.abs((fx - e.x) * nx + (fz - e.z) * nz);
        if (dd < 0.6 && s > 0 && s < e.len) used.push([s - m.w / 2, s + m.w / 2]);
      });
      var alley = e.alley, streetShop = !alley;
      while (t < e.len - 4) {
        var w = 6.5 + R() * 6, d = 6.5 + R() * 3, ok = false;
        var shop = R() < (piece && piece.town ? 0.85 : alley ? 0.25 : 0.6);
        var h = alley ? 3.2 + R() * 1.4 : (streetShop && R() < 0.4 ? 5.6 + R() * 1.6 : 3.4 + R() * 1.4);
        for (var tries = 0; tries < 3 && !ok; tries++) {
          if (t + w > e.len - 0.3) { w = e.len - 0.3 - t; if (w < 4) break; }
          ok = place({ x: e.x + e.dx * (t + w / 2) - nx * (d / 2 + 0.05), z: e.z + e.dz * (t + w / 2) - nz * (d / 2 + 0.05), rot: rot, w: w, d: d, h: h, type: shop ? 'shop' : 'house', tint: R(), sign: R(), town: !!(piece && piece.town) }, piece);
          if (!ok) { w = Math.max(4.5, w * 0.72); d = Math.max(4.5, d * 0.75); }
        }
        if (ok) { used.push([t, t + w]); t += w + (R() < 0.3 ? 0.8 + R() * 2.2 : 0.25); } else t += 1.5;
      }
      used.sort(function (a, b) { return a[0] - b[0]; });
      var cur = 0;
      used.concat([[e.len, e.len]]).forEach(function (u) { if (u[0] - cur > 0.15) gaps.push({ x: e.x + e.dx * (cur + u[0]) / 2, z: e.z + e.dz * (cur + u[0]) / 2, len: u[0] - cur, rot: rot, hedge: R() < 0.35 }); cur = Math.max(cur, u[1]); });
    }
    PIECES.forEach(function (p) {
      p.edges.forEach(function (e) { e.alley = !!inAlley(e.x + e.dx * e.len / 2 + e.nx, e.z + e.dz * e.len / 2 + e.nz); row(e, p, e.nx, e.nz); });
      for (var i = 0; i < 160; i++) {          // 街区の内側を埋める
        var w = 6 + R() * 5, d = 6 + R() * 4;
        place({ x: p.minX + R() * (p.maxX - p.minX), z: p.minZ + R() * (p.maxZ - p.minZ), rot: 0, w: w, d: d, h: 3.4 + R() * 3, type: 'house', tint: R(), sign: R(), interior: true }, p);
      }
    });
    [[-OUT, -OUT, 1, 0, 0, 1], [-OUT, OUT, 1, 0, 0, -1], [-OUT, -OUT, 0, 1, 1, 0], [OUT, -OUT, 0, 1, -1, 0]].forEach(function (o) {
      row({ x: o[0], z: o[1], dx: o[2], dz: o[3], len: 2 * OUT }, null, o[4], o[5]);
    });
    return { buildings: list, gaps: gaps };
  }
  var CITY = buildCity();

  // ---------- 車の経路（左側通行の閉ループ。互いに交差しない） ----------
  function makePath(pts, rad, warn) {
    var out = [], n = pts.length, corner = [];
    for (var i = 0; i < n; i++) {
      var p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = hyp(a.x - p.x, a.z - p.z), lb = hyp(b.x - p.x, b.z - p.z), r = Math.min(rad, la * 0.48, lb * 0.48);
      var s = { x: p.x + (a.x - p.x) / la * r, z: p.z + (a.z - p.z) / la * r }, e = { x: p.x + (b.x - p.x) / lb * r, z: p.z + (b.z - p.z) / lb * r };
      for (var k = 0; k <= 8; k++) { var t = k / 8, u = 1 - t; out.push({ x: u * u * s.x + 2 * u * t * p.x + t * t * e.x, z: u * u * s.z + 2 * u * t * p.z + t * t * e.z, c: k === 4 }); }
    }
    var cum = [0];
    for (i = 0; i < out.length; i++) { var q = out[(i + 1) % out.length]; cum.push(cum[i] + hyp(q.x - out[i].x, q.z - out[i].z)); if (out[i].c) corner.push(cum[i]); }
    var path = { pts: out, cum: cum, len: cum[out.length], corners: corner, warns: [] };
    corner.forEach(function (c) { var o = sample(path, c); path.warns.push({ s: c, x: o.x, z: o.z }); });
    (warn || []).forEach(function (w) {        // 直進で通過する交差点
      var bs = 0, bd = 1e9; for (var s = 0; s < path.len; s += 1) { var o = sample(path, s), d = hyp(o.x - w.x, o.z - w.z); if (d < bd) { bd = d; bs = s; } }
      path.warns.push({ s: bs, x: w.x, z: w.z });
    });
    return path;
  }
  function sample(path, s) {
    s = ((s % path.len) + path.len) % path.len;
    var lo = 0, hi = path.pts.length; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (path.cum[m] <= s) lo = m; else hi = m; }
    var a = path.pts[lo], b = path.pts[(lo + 1) % path.pts.length], l = path.cum[lo + 1] - path.cum[lo] || 1, t = (s - path.cum[lo]) / l;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l };
  }
  function pathSpeed(path, s) {
    var m = 1e9; for (var i = 0; i < path.corners.length; i++) { var d = Math.abs(s - path.corners[i]); d = Math.min(d, path.len - d); if (d < m) m = d; }
    var t = clamp((m - 4) / 16, 0, 1); return C.CAR_VC + (C.CAR_V - C.CAR_VC) * t * t * (3 - 2 * t);
  }
  // v4：各区画（寺の区画も）を左側通行で 1 周する閉ループ＋外周の外側車線。
  // 区画のループは自分の区画側の車線だけを使い、交差点では必ず曲がるので、ループ同士は交差しない（最短でも車線 2 本ぶん 7m 離れる）
  var PATHS = [];
  (function () {
    var l = C.LANE, o = C.H + C.LANE;
    for (var i = 0; i < 5; i++) for (var j = 0; j < 5; j++) {
      var x0 = LINES[i] + l, x1 = LINES[i + 1] - l, z0 = LINES[j] + l, z1 = LINES[j + 1] - l;
      var p = makePath([{ x: x0, z: z0 }, { x: x0, z: z1 }, { x: x1, z: z1 }, { x: x1, z: z0 }], 6);   // 西側を南へ → 南側を東へ → 東側を北へ → 北側を西へ
      p.cell = (i - 2) + ',' + (j - 2); PATHS.push(p);
    }
    var warn = []; LINES.slice(1, -1).forEach(function (v) { warn.push({ x: v, z: -o }, { x: o, z: v }, { x: v, z: o }, { x: -o, z: v }); });
    var ring = makePath([{ x: -o, z: -o }, { x: o, z: -o }, { x: o, z: o }, { x: -o, z: o }], 7, warn); ring.cell = 'ring'; PATHS.push(ring);
  })();

  // ---------- 犬・チンピラの配置 ----------
  var DOGS = [
    alleyPt('-1,1', 0.3, 2.7), alleyPt('-1,1', 0.75, -2.7), alleyPt('1,-1', 0.3, -2.7), alleyPt('1,-1', 0.72, 2.7), alleyPt('-1,-2', 0.3, 2.7), alleyPt('-2,-1', 0.7, -2.7),
    alleyPt('-2,1', 0.3, 2.7), alleyPt('1,-2', 0.6, -2.7), alleyPt('0,-1', 0.5, 2.7),
    { x: -95.2, z: 80 }, { x: 80, z: -95.2 }, { x: -134, z: 33.2 }, { x: 33.2, z: -130 }          // 民家の前（歩道）
  ];
  var PUNKS = [   // 南東の繁華街の路地。dx,dz：路地に沿ってうろつく向き（単位ベクトル）
    { p: alleyPt('1,1', 0.35, 0), dx: 0, dz: 1 }, { p: alleyPt('2,1', 0.5, 0.8), dx: 1, dz: 0 }, { p: alleyPt('1,2', 0.6, 0), dx: 0, dz: 1 }, { p: alleyPt('2,2', 0.45, 0), dx: 0, dz: 1 }
  ];

  // ---------- ランク（仮） ----------
  var RANKS = [{ t: 150, name: '住職級' }, { t: 210, name: '副住職級' }, { t: 270, name: '修行僧級' }, { t: Infinity, name: 'まだまだ級' }];
  function rankOf(t) { for (var i = 0; i < RANKS.length; i++) if (t <= RANKS[i].t) return RANKS[i].name; }
  // 表示は 1/100 秒切り捨て
  function fmt(t) { var c = Math.floor(t * 100 + 1e-6), m = Math.floor(c / 6000), s = Math.floor(c / 100) % 60, f = c % 100; return m + ':' + (s < 10 ? '0' : '') + s + '.' + (f < 10 ? '0' : '') + f; }

  // ---------- ゲーム本体 ----------
  function createGame(opt) {
    opt = opt || {};
    var g = { phase: 'title', events: [], city: CITY, opt: opt };
    function reset() {
      var R = rng(opt.seed === undefined ? 7 : opt.seed);
      g.time = 0; g.phaseT = 0; g.lives = C.LIVES; g.invuln = 0; g.done = MISSIONS.map(function () { return false; }); g.count = 0; g.order = [];
      g.m = { x: START.x, z: START.z, y: 0, a: START.a, v: 0, state: 'run', st: 0, kx: 0, kz: 0, moved: 0, wall: false, turn: 0 };   // turn＝スワイプで頼まれ、まだ回っていない角度
      g.cars = [];
      PATHS.forEach(function (p, i) {
        var n = p.cell === 'ring' ? 7 : p.cell === '0,0' ? 2 : 1; if (opt.noCars) n = 0;   // v4：区画のループは 1 台（寺のまわりは 2 台）、外周は 7 台
        for (var k = 0; k < n; k++) { var c = { path: p, s: (k + 0.3 + R() * 0.4) / n * p.len, kind: Math.floor(R() * 4), color: R(), horn: 0, v: 0 }; var o = sample(p, c.s); c.x = o.x; c.z = o.z; c.dx = o.dx; c.dz = o.dz; g.cars.push(c); }
      });
      g.dogs = opt.noDogs ? [] : DOGS.map(function (d) { var h = { x: d.x, z: d.z }; return { hx: h.x, hz: h.z, x: h.x, z: h.z, vx: 0, vz: 0, a: Math.atan2(-h.x, -h.z), state: 'sleep', st: 0 }; });
      g.punks = opt.noPunks ? [] : PUNKS.map(function (p, i) { return { hx: p.p.x, hz: p.p.z, x: p.p.x, z: p.p.z, dx: p.dx / (hyp(p.dx, p.dz) || 1), dz: p.dz / (hyp(p.dx, p.dz) || 1), vx: 0, vz: 0, a: 0, state: 'roam', st: i * 2, cool: 0 }; });
      g.events.length = 0;
    }
    reset();
    g.reset = reset;
    g.start = function () { reset(); g.phase = 'play'; g.events.push({ type: 'start' }); };
    g.toTitle = function () { reset(); g.phase = 'title'; };

    // 被弾。無敵中・プレイ外は無効。戻り値＝実際に被弾したか
    g.hit = function (kind, dx, dz) {
      if (g.phase !== 'play' || g.invuln > 0) return false;
      g.lives--; g.invuln = C.INVULN;
      var m = g.m; m.st = 0; m.v = 0;
      if (kind === 'car') { m.state = 'blown'; m.kx = dx; m.kz = dz; }
      else if (kind === 'punk') { m.state = 'hassle'; m.kx = m.kz = 0; }
      else { m.state = 'trip'; m.kx = Math.sin(m.a) * 5; m.kz = Math.cos(m.a) * 5; }
      g.events.push({ type: 'hit', kind: kind, lives: g.lives });
      if (g.lives <= 0) { g.phase = 'dying'; g.phaseT = 0; g.events.push({ type: 'dying' }); }
      return true;
    };

    // v2 スワイプ旋回。立っている（run）ときだけ受け付ける。戻り値＝受け付けたか
    g.turn = function (d) {
      if (g.phase !== 'play' || g.m.state !== 'run' || !isFinite(d)) return false;
      g.m.turn += d; return true;
    };

    g.step = function (dt, input) {
      if (!(dt > 0)) return;
      var n = Math.max(1, Math.ceil(dt * 60 - 1e-6)); dt /= n;
      for (var i = 0; i < n; i++) sub(dt, input);
    };
    function sub(dt, input) {
      g.phaseT += dt;
      if (g.phase === 'play') { g.time += dt; if (g.invuln > 0) g.invuln = Math.max(0, g.invuln - dt); }
      stepCars(dt);
      if (g.phase === 'play' || g.phase === 'dying') {
        stepMonk(dt, g.phase === 'play' ? input : null);
        stepDogs(dt); stepPunks(dt);
      }
      if (g.phase === 'play') { hitTests(); }
      if (g.phase === 'play') { checkMissions(); }
      if (g.phase === 'dying' && g.phaseT >= C.DYING_T) { g.phase = 'over'; g.phaseT = 0; g.events.push({ type: 'over' }); }
      if (g.phase === 'goal' && g.phaseT >= C.GOAL_T) { g.phase = 'clear'; g.phaseT = 0; g.events.push({ type: 'clear', time: g.time, rank: rankOf(g.time) }); }
    }
    function turnRate(m) { return C.TURN_SLOW + (C.TURN - C.TURN_SLOW) * clamp(m.v / C.SPEED, 0, 1); }
    function stepMonk(dt, input) {
      var m = g.m, ox = m.x, oz = m.z; m.st += dt; if (m.state !== 'run') m.turn = 0;
      if (m.state === 'run') {
        var L = input ? hyp(input.x, input.z) : 0;
        if (L > 1e-3) {
          // スワイプぶん（turn）は入力の基準ごと回っているので、回る側を保ったまま従来の旋回速度で向く
          var ta = Math.atan2(input.x, input.z), df = wrap(ta - m.a - m.turn) + m.turn, rd = clamp(df, -turnRate(m) * dt, turnRate(m) * dt);
          m.a = wrap(m.a + rd); m.turn = rd * m.turn > 0 && Math.abs(rd) < Math.abs(m.turn) ? m.turn - rd : 0;
          m.v = Math.min(C.SPEED, m.v + C.ACCEL * dt);
        } else {
          if (m.turn) { var td = clamp(m.turn, -turnRate(m) * dt, turnRate(m) * dt); m.a = wrap(m.a + td); m.turn -= td; }
          m.v = Math.max(0, m.v - C.BRAKE * dt);
        }
        m.x += Math.sin(m.a) * m.v * dt; m.z += Math.cos(m.a) * m.v * dt;
      } else if (m.state === 'blown') {
        var k = clamp(m.st / C.BLOWN_T, 0, 1); m.y = Math.max(0, 4 * 2.6 * Math.min(1, k / 0.75) * (1 - Math.min(1, k / 0.75)));
        m.x += m.kx * dt * (1 - k); m.z += m.kz * dt * (1 - k);
        if (m.st >= C.BLOWN_T) { m.state = g.phase === 'play' ? 'run' : 'down'; m.st = 0; m.y = 0; }
      } else if (m.state === 'trip') {
        k = clamp(m.st / C.TRIP_T, 0, 1); m.x += m.kx * dt * (1 - k); m.z += m.kz * dt * (1 - k);
        if (m.st >= C.TRIP_T) { m.state = g.phase === 'play' ? 'run' : 'down'; m.st = 0; }
      } else if (m.state === 'hassle') { if (m.st >= C.HASSLE_T) { m.state = g.phase === 'play' ? 'run' : 'down'; m.st = 0; } }
      m.wall = pushOut(m, C.R); if (m.wall) pushOut(m, C.R);
      m.moved = hyp(m.x - ox, m.z - oz) / dt;
    }
    function stepCars(dt) {
      var m = g.m;
      for (var i = 0; i < g.cars.length; i++) {
        var c = g.cars[i], p = c.path, prev = c.s; c.v = pathSpeed(p, c.s); c.s = (c.s + c.v * dt) % p.len; c.horn -= dt;
        var o = sample(p, c.s); c.x = o.x; c.z = o.z; c.dx = o.dx; c.dz = o.dz;
        if (g.phase !== 'play') continue;
        if (c.horn <= 0) {                    // 予告クラクション：交差点の手前 / 進路上に坊さん
          var warn = false, rx = m.x - c.x, rz = m.z - c.z, al = rx * c.dx + rz * c.dz, la = Math.abs(rx * c.dz - rz * c.dx);
          if (al > 0 && al < 30 && la < 4) warn = true;
            else if (al > -2 && al < 34 && la < 18 && m.state === 'run' && m.v > 2) {   // 走り込んでくる坊さん：1.1 秒以内に車線へ入るなら先に鳴らす
              var sl = rx * c.dz - rz * c.dx, vl = (Math.sin(m.a) * c.dz - Math.cos(m.a) * c.dx) * m.v, al2 = al + ((Math.sin(m.a) * c.dx + Math.cos(m.a) * c.dz) * m.v - c.v) * 1.1;
              if (sl * vl < 0 && Math.abs(vl) * 1.1 > la - 1.6 && al2 < 14) warn = true;
            }
          for (var w = 0; w < p.warns.length && !warn; w++) { var q = p.warns[w], d = (q.s - c.s + p.len) % p.len; if (d < 24 && d > 12 && hyp(q.x - m.x, q.z - m.z) < 26) warn = true; }
          if (warn) { c.horn = 2.6; g.events.push({ type: 'horn', car: i, x: c.x, z: c.z }); }
        }
      }
    }
    function chase(o, tx, tz, v, acc, dt, r) {
      var dx = tx - o.x, dz = tz - o.z, l = hyp(dx, dz) || 1, wx = dx / l * v - o.vx, wz = dz / l * v - o.vz, wl = hyp(wx, wz) || 1, k = Math.min(wl, acc * dt);
      o.vx += wx / wl * k; o.vz += wz / wl * k; o.x += o.vx * dt; o.z += o.vz * dt;
      var bx = o.x, bz = o.z; if (pushOut(o, r)) { o.vx += (o.x - bx) / dt * 0.5; o.vz += (o.z - bz) / dt * 0.5; var sp = hyp(o.vx, o.vz); if (sp > v) { o.vx *= v / sp; o.vz *= v / sp; } }
      if (hyp(o.vx, o.vz) > 0.3) o.a = Math.atan2(o.vx, o.vz);
    }
    function stepDogs(dt) {
      var m = g.m;
      g.dogs.forEach(function (d, i) {
        d.st += dt;
        var dm = hyp(m.x - d.x, m.z - d.z), hm = hyp(m.x - d.hx, m.z - d.hz);
        if (d.state === 'sleep') { if (hm < C.DOG_WAKE_R && g.phase === 'play') { d.state = 'wake'; d.st = 0; g.events.push({ type: 'bark', dog: i, x: d.x, z: d.z }); } }
        else if (d.state === 'wake') { d.a = Math.atan2(m.x - d.x, m.z - d.z); if (d.st >= C.DOG_WAKE_T) { d.state = 'chase'; d.st = 0; } }
        else if (d.state === 'chase') {
          chase(d, m.x, m.z, C.DOG_V, C.DOG_A, dt, 0.45);
          if (hyp(d.x - d.hx, d.z - d.hz) > C.DOG_LEASH || hm > C.DOG_LEASH + 4 || g.phase !== 'play') { d.state = 'back'; d.st = 0; }
        } else {                               // back：あきらめて家へ
          chase(d, d.hx, d.hz, 4, 14, dt, 0.45);
          if (hyp(d.x - d.hx, d.z - d.hz) < 0.5 || (d.st > 12 && dm > 40)) { d.x = d.hx; d.z = d.hz; d.vx = d.vz = 0; d.state = 'sleep'; d.st = 0; }
        }
      });
    }
    function stepPunks(dt) {
      var m = g.m;
      g.punks.forEach(function (p, i) {
        p.st += dt; p.cool = Math.max(0, p.cool - dt);
        var dm = hyp(m.x - p.x, m.z - p.z), dh = hyp(p.x - p.hx, p.z - p.hz);
        if (p.state === 'roam') {
          var ph = Math.sin(p.st * 0.22) * 9; chase(p, p.hx + p.dx * ph, p.hz + p.dz * ph, 2, 6, dt, 0.5);
          if (dm < C.PUNK_R && p.cool <= 0 && g.phase === 'play') { p.state = 'notice'; p.st = 0; p.vx = p.vz = 0; g.events.push({ type: 'punk', punk: i, x: p.x, z: p.z }); }
        } else if (p.state === 'notice') { p.a = Math.atan2(m.x - p.x, m.z - p.z); if (p.st >= C.PUNK_NOTICE_T) { p.state = 'chase'; p.st = 0; } }
        else if (p.state === 'chase') { chase(p, m.x, m.z, C.PUNK_V, C.PUNK_A, dt, 0.5); if (dh > C.PUNK_LEASH || dm > C.PUNK_R + 8 || g.phase !== 'play') { p.state = 'roam'; p.st = 0; p.cool = 1; } }
        else if (p.state === 'hassle') { p.a = Math.atan2(m.x - p.x, m.z - p.z); if (p.st >= C.HASSLE_T) { p.state = 'roam'; p.st = 0; p.cool = C.PUNK_COOL; } }
      });
    }
    function hitTests() {
      var m = g.m; if (g.invuln > 0) return;
      for (var i = 0; i < g.cars.length; i++) {
        var c = g.cars[i], rx = m.x - c.x, rz = m.z - c.z; if (Math.abs(rx) > 4 || Math.abs(rz) > 4) continue;
        var al = rx * c.dx + rz * c.dz, la = rx * c.dz - rz * c.dx;
        if (Math.abs(al) < C.CAR_HL + 0.45 && Math.abs(la) < C.CAR_HW + 0.45) { var s = la >= 0 ? 1 : -1; if (g.hit('car', c.dx * 13 + c.dz * s * 9, c.dz * 13 - c.dx * s * 9)) return; }
      }
      for (i = 0; i < g.dogs.length; i++) { var d = g.dogs[i]; if (d.state === 'chase' && hyp(m.x - d.x, m.z - d.z) < C.DOG_R) { if (g.hit('dog')) { d.state = 'back'; d.st = 0; return; } } }
      for (i = 0; i < g.punks.length; i++) { var p = g.punks[i]; if (p.cool <= 0 && p.state !== 'hassle' && hyp(m.x - p.x, m.z - p.z) < C.PUNK_HIT) { if (g.hit('punk')) { p.state = 'hassle'; p.st = 0; p.vx = p.vz = 0; return; } } }
    }
    function checkMissions() {
      var m = g.m;
      for (var i = 0; i < MISSIONS.length; i++) if (!g.done[i] && hyp(m.x - MISSIONS[i].x, m.z - MISSIONS[i].z) <= C.MISSION_R) {
        g.done[i] = true; g.count++; g.order.push(i); g.events.push({ type: 'mission', i: i, id: MISSIONS[i].id, count: g.count });
        if (g.count === MISSIONS.length) g.events.push({ type: 'allDone' });
      }
      if (g.count === MISSIONS.length && hyp(m.x - BELL.x, m.z - BELL.z) <= C.GOAL_R) { g.phase = 'goal'; g.phaseT = 0; g.invuln = 0; g.events.push({ type: 'goal', time: g.time }); }
    }
    return g;
  }

  // v2 スワイプの横移動量 dx（px）→ 旋回角。右へなぞると右を向く（角度は左回りが +）
  function swipeAngle(dx, width) { return -dx / width * C.SWIPE; }
  // v2 スティック領域：待機位置のスティック（直径 124px）＋余白 28px から画面の左下隅まで
  function inStick(x, y, w, h) { return x <= w * 0.24 + 90 && y >= h - w * 0.25 - 90; }

  // カメラ遮蔽用：線分 (ax,az)-(bx,bz) に建物が掛かる最初の割合と、その屋根高
  function occlude(ax, az, bx, bz) {
    var best = null, mx = (ax + bx) / 2, mz = (az + bz) / 2, hl = hyp(bx - ax, bz - az) / 2;
    for (var i = 0; i < CITY.buildings.length; i++) {
      var b = CITY.buildings[i], dx = mx - b.x, dz = mz - b.z, rr = hl + hyp(b.w, b.d) / 2 + 0.6; if (dx * dx + dz * dz > rr * rr) continue;
      var cs = Math.cos(b.rot), sn = Math.sin(b.rot), tr = function (x, z) { x -= b.x; z -= b.z; return [x * cs - z * sn, x * sn + z * cs]; };
      var p = tr(ax, az), q = tr(bx, bz), t0 = 0, t1 = 1, h = [b.w / 2 + 0.5, b.d / 2 + 0.5], ok = true;
      for (var k = 0; k < 2; k++) {
        var d = q[k] - p[k]; if (Math.abs(d) < 1e-9) { if (Math.abs(p[k]) > h[k]) ok = false; continue; }
        var u = (-h[k] - p[k]) / d, v = (h[k] - p[k]) / d; if (u > v) { var t = u; u = v; v = t; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) ok = false;
      }
      if (ok && (!best || t0 < best.t)) best = { t: t0, h: b.h };
    }
    return best;
  }

  return { C: C, MISSIONS: MISSIONS, BELL: BELL, START: START, HALL: HALL, PIECES: PIECES, WALLS: WALLS, TREES: TREES, SOLIDS: SOLIDS, CITY: CITY, PATHS: PATHS, LINES: LINES, ALLEYS: ALLEYS, ALLEY_BY: ALLEY_BY, cell: cell, DOGS: DOGS, PUNKS: PUNKS, OUT: OUT, IN: IN, RANKS: RANKS,
    createGame: createGame, swipeAngle: swipeAngle, inStick: inStick, rankOf: rankOf, fmt: fmt, pushOut: pushOut, isFree: isFree, insidePoly: insidePoly, corners: corners, overlap: overlap, sample: sample, pathSpeed: pathSpeed, occlude: occlude, wrap: wrap, rng: rng, alleyPt: alleyPt, inAlley: inAlley };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = MonkLogic;
