// 街の見た目（頂点カラーのマージメッシュ。タイルごとに分割して視錐台カリング）
var Town = (function () {
  'use strict';
  var T = THREE, L = MonkLogic, PI = Math.PI, colCache = {};
  function col(c) { return colCache[c] || (colCache[c] = new T.Color(c)); }
  function Builder() { this.p = []; this.n = []; this.c = []; this.u = []; }
  Builder.prototype.quad = function (a, b, c, d, color, uv) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1, k = col(color), self = this;
    [a, b, c, a, c, d].forEach(function (q) { self.p.push(q[0], q[1], q[2]); self.n.push(nx / l, ny / l, nz / l); self.c.push(k.r, k.g, k.b); });
    if (uv) [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach(function (q) { self.u.push(uv[0] + (uv[2] - uv[0]) * q[0], uv[1] + (uv[3] - uv[1]) * q[1]); });
  };
  Builder.prototype.tri = function (a, b, c, color) { this.quad(a, b, c, c, color); this.p.length -= 9; this.n.length -= 9; this.c.length -= 9; };
  Builder.prototype.geo = function () { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); if (this.u.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); return g; };
  // ローカル座標系（x 右, z 正面）で箱などを置く
  function Frame(b, x, z, rot) { this.b = b; this.x = x; this.z = z; this.c = Math.cos(rot); this.s = Math.sin(rot); }
  Frame.prototype.w = function (x, y, z) { return [this.x + x * this.c + z * this.s, y, this.z - x * this.s + z * this.c]; };
  Frame.prototype.q = function (a, b, c, d, color, uv, bl) { (bl || this.b).quad(this.w.apply(this, a), this.w.apply(this, b), this.w.apply(this, c), this.w.apply(this, d), color, uv); };
  Frame.prototype.box = function (x, y, z, w, h, d, color, noBottom) {   // y は底面
    var a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, t = y + h;
    this.q([a, y, e], [b, y, e], [b, t, e], [a, t, e], color); this.q([b, y, c], [a, y, c], [a, t, c], [b, t, c], color); this.q([b, y, e], [b, y, c], [b, t, c], [b, t, e], color); this.q([a, y, c], [a, y, e], [a, t, e], [a, t, c], color); this.q([a, t, e], [b, t, e], [b, t, c], [a, t, c], color);
    if (!noBottom && y > 0.5) this.q([a, y, c], [b, y, c], [b, y, e], [a, y, e], color);
  };
  Frame.prototype.gable = function (y, w, d, h, over, color, wall) {     // 棟は x 方向
    var a = -w / 2 - over, b = w / 2 + over, f = d / 2 + over, t = y + h, th = 0.18;
    this.q([a, y, f], [b, y, f], [b, t, 0], [a, t, 0], color); this.q([b, y, -f], [a, y, -f], [a, t, 0], [b, t, 0], color);
    this.q([a, y - th, f], [b, y - th, f], [b, y, f], [a, y, f], '#4a4038'); this.q([b, y - th, -f], [a, y - th, -f], [a, y, -f], [b, y, -f], '#4a4038'); this.q([a, y - th, -f], [b, y - th, -f], [b, y - th, f], [a, y - th, f], '#6a5a4a');
    this.b.tri(this.w(-w / 2, y - th, d / 2), this.w(-w / 2, t - 0.15, 0), this.w(-w / 2, y - th, -d / 2), wall); this.b.tri(this.w(w / 2, y - th, d / 2), this.w(w / 2, y - th, -d / 2), this.w(w / 2, t - 0.15, 0), wall);
    var x0 = [a, y - th, f], x1 = [a, t, 0], x2 = [a, y - th, -f]; this.b.tri(this.w.apply(this, x0), this.w.apply(this, x1), this.w(a, t - th * 1.6, 0), color); this.b.tri(this.w.apply(this, x2), this.w(a, t - th * 1.6, 0), this.w.apply(this, x1), color);
    this.box(0, t - 0.05, 0, w + over * 2, 0.16, 0.3, '#3a3f4a');
  };
  Frame.prototype.hip = function (y, w, d, h, rx, color, curve) {         // 寄棟（反り付き）
    var self = this, n = 4, prev = null;
    for (var i = 0; i <= n; i++) { var k = i / n, f = Math.pow(k, 1.6), ww = w / 2 + (rx - w / 2) * k, dd = d / 2 * (1 - k), yy = y + h * (curve ? f : k); var cur = [[-ww, yy, dd], [ww, yy, dd], [ww, yy, -dd], [-ww, yy, -dd]]; if (prev) for (var j = 0; j < 4; j++) { var m = (j + 1) % 4; self.q(prev[j], prev[m], cur[m], cur[j], i % 2 ? color : '#56606f'); } prev = cur; }
  };
  Frame.prototype.cyl = function (x, y, z, r0, r1, h, color, n) { n = n || 8; for (var i = 0; i < n; i++) { var a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; this.q([x + Math.sin(a) * r0, y, z + Math.cos(a) * r0], [x + Math.sin(b) * r0, y, z + Math.cos(b) * r0], [x + Math.sin(b) * r1, y + h, z + Math.cos(b) * r1], [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1], color); this.b.tri(this.w(x, y + h, z), this.w(x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1), this.w(x + Math.sin(b) * r1, y + h, z + Math.cos(b) * r1), color); } };

  var WALLC = ['#f3ead8', '#e8d9bd', '#dcc7a4', '#f7f2e8', '#cfd8dc', '#e6cdb6', '#c9a77e', '#b5c4b1'], ROOFC = ['#4e5a6b', '#5b4a45', '#7a4436', '#3f5c6e', '#6b5b4a', '#8a3b2e', '#476052'], SHOPC = ['#fff3dc', '#f6d9c0', '#d7e8f0', '#ffe3e0', '#e9f2d8', '#efe3f7'], AWN = ['#e23b3b', '#2d8f5a', '#2f6fd0', '#f39a1f', '#8a4fd0', '#e0559a'];
  var SIGNS = ['そば処', '酒', '八百屋', '魚', '床屋', '薬', '米', '豆腐', 'パン', '喫茶', '本', '文具', '鮨', 'とんかつ', '天ぷら', '茶', '花', '時計', '眼鏡', '靴', '畳', '銭湯', '団子', 'おでん', 'うなぎ', '餅', '質', '中華', '氷', '金物', '蒲団', '電器'];
  var SCOL = ['#c22a2a', '#1f5fa8', '#1d7a4a', '#6b3a1a', '#222831', '#b8860b', '#7a2a7a', '#d2601a'];
  var NOB = ['歳末大売出し', '年末セール', '福引', '門松あります', 'おせち', '年越しそば', '鏡餅', 'おでん'];
  var FONT = '-apple-system,"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Yu Gothic",sans-serif';

  function atlas() {
    return Models.canvasTex(1024, 1024, function (x) {
      x.textAlign = 'center'; x.textBaseline = 'middle';
      SIGNS.forEach(function (s, i) { var cx = (i % 4) * 256, cy = Math.floor(i / 4) * 64; x.fillStyle = i % 3 === 1 ? '#fffbe8' : SCOL[i % SCOL.length]; x.fillRect(cx, cy, 256, 64); x.fillStyle = i % 3 === 1 ? SCOL[i % SCOL.length] : '#fff'; x.font = '900 46px ' + FONT; x.fillText(s, cx + 128, cy + 34, 236); });
      NOB.forEach(function (s, i) { var cx = i * 64; x.fillStyle = ['#e02525', '#f4b400', '#e02525', '#1d7a4a', '#c2185b', '#1f5fa8', '#e0531a', '#8a4b12'][i]; x.fillRect(cx, 512, 64, 256); x.fillStyle = '#fff'; var n = s.length, fs = Math.min(50, 236 / n); x.font = '900 ' + fs + 'px ' + FONT; for (var k = 0; k < n; k++) x.fillText(s[k], cx + 32, 512 + 128 + (k - (n - 1) / 2) * fs * 1.04); });
    });
  }

  function build(scene) {
    var R = L.rng(99), C = L.C, tiles = {}, signB = new Builder(), groundB = new Builder(), shadowB = new Builder(), OUT = L.OUT;
    function tile(x, z) { var k = Math.floor(x / 70) + ',' + Math.floor(z / 70); return tiles[k] || (tiles[k] = new Builder()); }
    // ---- 地面（描画順＝塗り重ね順。奥行きは書かない） ----
    function gr(x0, z0, x1, z1, c) { groundB.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], c); }
    function gp(pts, c) { for (var i = 1; i + 1 < pts.length; i++) { groundB.quad([pts[0].x, 0, pts[0].z], [pts[i].x, 0, pts[i].z], [pts[i + 1].x, 0, pts[i + 1].z], [pts[i + 1].x, 0, pts[i + 1].z], c); } }
    var ASP = '#6f757d', SIDE = '#c6c1b6', H = C.H, RD = C.ROAD;
    gr(-700, -700, 700, 700, '#9fb57c'); gr(-OUT - 40, -OUT - 40, OUT + 40, OUT + 40, '#c9b891'); gr(-OUT, -OUT, OUT, OUT, SIDE);
    // v4 格子の街：路地 → 街区 → 車道 → 境内の順に塗る
    L.ALLEYS.forEach(function (a) { gr(a.x0, a.z0, a.x1, a.z1, '#d8b98c'); if (a.ns) gr(a.ax - 0.5, a.z0, a.ax + 0.5, a.z1, '#e4cba3'); else gr(a.x0, a.az - 0.5, a.x1, a.az + 0.5, '#e4cba3'); });
    L.PIECES.forEach(function (p) { gp(p.pts, '#b9ab8c'); });
    var LN = L.LINES, IL = C.PLAZA + 2;
    LN.forEach(function (v) { gr(v - RD, -H - RD, v + RD, H + RD, ASP); gr(-H - RD, v - RD, H + RD, v + RD, ASP); });
    gr(-IL, -IL, IL, IL, SIDE); gr(-31, -31, 31, 31, '#e6dcc0');
    gr(-2.4, 4, 2.4, IL, '#bdb5a2'); for (var i = 0; i < 12; i++) gr(-2.2, 5 + i * 2.2, 2.2, 6.8 + i * 2.2, '#cfc8b6');        // 参道
    // 白線（中心線の破線。交差点の中は描かない）
    function nearX(s, m) { return LN.some(function (u) { return Math.abs(s - u) < m; }); }
    LN.forEach(function (v) { for (var s = -H + 4.5; s <= H - 4.5; s += 9) { if (nearX(s, RD + 5)) continue; gr(v - 0.15, s - 2.2, v + 0.15, s + 2.2, '#fff8d8'); gr(s - 2.2, v - 0.15, s + 2.2, v + 0.15, '#fff8d8'); } });
    function zebra(x, z, hor) { for (var k = -5; k <= 5; k++) hor ? gr(x + k * 1.25 - 0.36, z - 1.8, x + k * 1.25 + 0.36, z + 1.8, '#f4f4ee') : gr(x - 1.8, z + k * 1.25 - 0.36, x + 1.8, z + k * 1.25 + 0.36, '#f4f4ee'); }
    // 横断歩道：交差点の四方（街の外へ出る腕には描かない）
    LN.forEach(function (u) { LN.forEach(function (v) { [-1, 1].forEach(function (s) { var d = RD + 4.2; if (Math.abs(v + s * d) < H) zebra(u, v + s * d, true); if (Math.abs(u + s * d) < H) zebra(u + s * d, v, false); }); }); });
    // ---- 影（地面へ落とす。ステンシルで重なりを 1 回だけ） ----
    var SX = 0.62, SZ = -0.42;
    function shadow(b, h) { var cs = L.corners(b), k = cs.map(function (c) { return { x: c.x + SX * h, z: c.z + SZ * h }; }), all = cs.concat(k), hull = convex(all); for (var i = 1; i + 1 < hull.length; i++) shadowB.quad([hull[0].x, 0.02, hull[0].z], [hull[i].x, 0.02, hull[i].z], [hull[i + 1].x, 0.02, hull[i + 1].z], [hull[i + 1].x, 0.02, hull[i + 1].z], '#000'); }
    function convex(p) { p = p.slice().sort(function (a, b) { return a.x - b.x || a.z - b.z; }); var cr = function (o, a, b) { return (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x); }, lo = [], up = []; p.forEach(function (q) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }); p.reverse().forEach(function (q) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }); lo.pop(); up.pop(); return lo.concat(up); }

    function windowQ(f, x, y, z, w, h) { f.q([x - w / 2 - 0.1, y - 0.1, z + 0.03], [x + w / 2 + 0.1, y - 0.1, z + 0.03], [x + w / 2 + 0.1, y + h + 0.1, z + 0.03], [x - w / 2 - 0.1, y + h + 0.1, z + 0.03], '#5a4a3a'); f.q([x - w / 2, y, z + 0.05], [x - 0.04, y, z + 0.05], [x - 0.04, y + h, z + 0.05], [x - w / 2, y + h, z + 0.05], '#9fd0ea'); f.q([x + 0.04, y, z + 0.05], [x + w / 2, y, z + 0.05], [x + w / 2, y + h, z + 0.05], [x + 0.04, y + h, z + 0.05], '#86bfe0'); }
    L.CITY.buildings.forEach(function (b, bi) {
      if (b.type === 'mission' || b.type === 'hall') return;
      var f = new Frame(tile(b.x, b.z), b.x, b.z, b.rot), w = b.w, d = b.d, fz = d / 2; shadow(b, b.h);
      var two = b.h > 5;
      if (b.type === 'house') {
        var wc = WALLC[Math.floor(b.tint * WALLC.length)], rc = ROOFC[Math.floor(b.sign * ROOFC.length)], wh = b.h * (two ? 0.74 : 0.68);
        f.box(0, 0, 0, w, wh, d, wc); f.box(0, 0, 0, w + 0.06, 0.4, d + 0.06, '#8d8378'); f.gable(wh, w, d, b.h - wh, b.interior ? 0.4 : 0.35, rc, wc);
        if (!b.interior) {
          var dx = (b.tint > 0.5 ? 1 : -1) * w * 0.26; f.box(dx, 0, fz, 1.3, 2.1, 0.12, '#6b4226'); f.q([dx - 0.5, 0.3, fz + 0.08], [dx + 0.5, 0.3, fz + 0.08], [dx + 0.5, 1.9, fz + 0.08], [dx - 0.5, 1.9, fz + 0.08], '#c9a36a'); f.box(dx, 2.15, fz + 0.1, 1.9, 0.12, 0.5, rc);
          windowQ(f, -dx, 0.9, fz, Math.min(2.2, w * 0.3), 1.1);
          if (b.tint > 0.7) { f.cyl(dx + 1.1, 0, fz + 0.25, 0.22, 0.2, 0.4, '#8a5a2a', 6);[0, 1, 2].forEach(function (k) { f.cyl(dx + 1.02 + k * 0.08, 0.4, fz + 0.25, 0.06, 0.06, 0.5 + k * 0.2, '#4fae4a', 5); }); }   // 門松
        }
        if (two) { windowQ(f, -w * 0.22, wh - 1.6, fz, 1.5, 1); windowQ(f, w * 0.22, wh - 1.6, fz, 1.5, 1); }
      } else {
        var sc = SHOPC[Math.floor(b.tint * SHOPC.length)], ac = AWN[Math.floor(b.sign * 6)]; f.box(0, 0, 0, w, b.h, d, sc); f.box(0, b.h, 0, w + 0.1, 0.35, d + 0.1, '#8b8f96');
        f.q([-w / 2 + 0.4, 0.15, fz + 0.04], [w / 2 - 0.4, 0.15, fz + 0.04], [w / 2 - 0.4, 2.15, fz + 0.04], [-w / 2 + 0.4, 2.15, fz + 0.04], '#4b3a2c'); var n = Math.max(2, Math.round(w / 2)); for (var k = 0; k < n; k++) { var x0 = -w / 2 + 0.5 + k * (w - 1) / n, x1 = x0 + (w - 1) / n - 0.12; f.q([x0, 0.3, fz + 0.06], [x1, 0.3, fz + 0.06], [x1, 2.05, fz + 0.06], [x0, 2.05, fz + 0.06], k % 2 ? '#ffe9b0' : '#b9e0ee'); }
        var ns = Math.round(w / 0.9), sw = w / ns; for (k = 0; k < ns; k++) { x0 = -w / 2 + k * sw; f.q([x0, 2.2, fz + 0.5], [x0 + sw, 2.2, fz + 0.5], [x0 + sw, 2.7, fz + 0.02], [x0, 2.7, fz + 0.02], k % 2 ? '#fffaf0' : ac); }
        var si = Math.floor(b.sign * 997) % 32, u0 = (si % 4) / 4, v1 = 1 - Math.floor(si / 4) / 16, sgw = Math.min(w - 0.5, 4.6), sgh = Math.min(sgw / 4, b.h - 2.8); if (sgh > 0.3) { f.box(0, 2.74, fz + 0.06, sgw + 0.16, sgh + 0.12, 0.12, '#3a3026'); f.q([-sgw / 2, 2.8, fz + 0.14], [sgw / 2, 2.8, fz + 0.14], [sgw / 2, 2.8 + sgh, fz + 0.14], [-sgw / 2, 2.8 + sgh, fz + 0.14], '#fff', [u0 + 0.002, v1 - 0.0605, u0 + 0.248, v1 - 0.002], signB); }
        if (two) { for (k = 0; k < 3; k++) windowQ(f, (k - 1) * w * 0.3, b.h - 1.5, fz, w * 0.18, 0.9); }
        if (b.tint > 0.45) { var ni = Math.floor(b.sign * 131) % 8, nx = (b.tint > 0.7 ? 1 : -1) * (w / 2 - 0.5); f.box(nx - 0.3, 0, fz + 0.3, 0.06, 2.9, 0.06, '#eee'); [0, 1].forEach(function (bk) { var e = bk ? -1 : 1; f.q([nx - 0.27 * e, 0.7, fz + 0.3 + e * 0.01], [nx + 0.27 * e, 0.7, fz + 0.3 + e * 0.01], [nx + 0.27 * e, 2.85, fz + 0.3 + e * 0.01], [nx - 0.27 * e, 2.85, fz + 0.3 + e * 0.01], '#fff', [ni / 16 + 0.001, 0.2505, (ni + 1) / 16 - 0.001, 0.4995], signB); }); }
        // 繁華街：赤ちょうちん
        if (b.town) for (k = 0; k < 3; k++) f.cyl((k - 1) * w * 0.28, 1.6, fz + 0.6, 0.2, 0.2, 0.5, '#ff3a22', 7);
      }
    });
    // 塀・生け垣（建物のすき間）
    L.CITY.gaps.forEach(function (g) { var f = new Frame(tile(g.x, g.z), g.x, g.z, g.rot); if (g.len < 0.5) { f.box(0, 0, -0.3, g.len + 0.1, 1.6, 0.3, '#9a9488'); return; } g.hedge ? f.box(0, 0, -0.4, g.len, 1.2, 0.7, '#5f9a4a') : (f.box(0, 0, -0.18, g.len, 1.35, 0.3, '#b4b0a6'), f.box(0, 1.35, -0.18, g.len + 0.05, 0.14, 0.42, '#8b877e')); });
    // 街区の内側の木
    L.PIECES.forEach(function (p) { for (var i = 0; i < 60; i++) { var x = p.minX + R() * (p.maxX - p.minX), z = p.minZ + R() * (p.maxZ - p.minZ); if (!L.insidePoly(p, x, z, 1.4)) continue; if (L.CITY.buildings.some(function (b) { return Math.hypot(b.x - x, b.z - z) < Math.hypot(b.w, b.d) / 2 + 0.9; })) continue; tree(x, z, 0.8 + R() * 0.5); } });
    function tree(x, z, s) { var f = new Frame(tile(x, z), x, z, R() * 6); f.cyl(0, 0, 0, 0.28 * s, 0.2 * s, 1.5 * s, '#7a5432', 6); f.cyl(0, 1.2 * s, 0, 1.5 * s, 0.9 * s, 1.1 * s, '#4f8f45', 7); f.cyl(0, 2.3 * s, 0, 1.15 * s, 0.12 * s, 1.5 * s, '#65a852', 7); shadow({ x: x, z: z, w: 2 * s, d: 2 * s, rot: 0 }, 3 * s); }
    L.TREES.forEach(function (t) { tree(t.x, t.z, 1.15); });
    for (i = 0; i < 4; i++) { var a = i * PI / 2; for (var k = 0; k < 14; k++) { var q = [(k - 6.5) * 26 + R() * 8, OUT + 18 + R() * 14]; tree(q[0] * Math.cos(a) + q[1] * Math.sin(a), -q[0] * Math.sin(a) + q[1] * Math.cos(a), 1.2 + R() * 0.7); } }
    // 電柱と電線
    var wires = [];
    // v4：格子の各通りの片側（中心線から 9.7m）に 24m おき。交差点では途切れる
    function pole(x, z, a, prev) { var f = new Frame(tile(x, z), x, z, a), c = Math.cos(a), s = Math.sin(a); f.cyl(0, 0, 0, 0.16, 0.12, 7.6, '#8f8b84', 6); f.box(0, 6.6, 0, 1.6, 0.12, 0.12, '#6f6b66'); f.cyl(0.35, 5.5, 0, 0.2, 0.2, 0.8, '#a5a8ab', 6); if (prev) [-0.7, 0, 0.7].forEach(function (o) { for (var j = 0; j < 6; j++) { var t0 = j / 6, t1 = (j + 1) / 6, y = function (t) { return 6.7 - 4 * t * (1 - t) * 0.7; }; [t0, t1].forEach(function (t) { wires.push(prev[0] + (x - prev[0]) * t + o * c, y(t), prev[1] + (z - prev[1]) * t - o * s); }); } }); }
    L.LINES.forEach(function (v, li) {
      [0, 1].forEach(function (hor) {
        for (var k = 0; k + 1 < L.LINES.length; k++) {
          var a0 = L.LINES[k] + C.SW + 2, a1 = L.LINES[k + 1] - C.SW - 2, n = Math.max(1, Math.round((a1 - a0) / 24)), prev = null, side = li % 2 ? 9.7 : -9.7;
          if (Math.abs(v) < 50 && k === 2) continue;            // 境内のまわりは電柱なし（寺の塀）
          for (var q = 0; q <= n; q++) { var s = a0 + (a1 - a0) * q / n, x = hor ? s : v + side, z = hor ? v + side : s, ang = hor ? PI / 2 : 0; if (L.inAlley(x, z, 1.2)) { prev = null; continue; } pole(x, z, ang, prev); prev = [x, z]; }   // 路地の入り口には立てない
        }
      });
    });
    var wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wires, 3)); scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: 0x3a3f48 })));

    // ---- 寺 ----
    var hb = L.HALL, hx = (hb.x0 + hb.x1) / 2, hz = (hb.z0 + hb.z1) / 2, hw = hb.x1 - hb.x0, hd = hb.z1 - hb.z0, t = new Frame(tile(hx, hz), hx, hz, 0);
    t.box(0, 0, 0, hw, 1.1, hd, '#a7a398'); t.box(0, 1.1, 0, hw - 1, 0.2, hd - 1, '#8a5a34'); t.box(0, 1.3, -0.8, hw - 5, 3.6, hd - 5, '#f5eddc');
    for (i = 0; i < 6; i++) { t.cyl(-hw / 2 + 1.6 + i * (hw - 3.2) / 5, 1.3, hd / 2 - 1.4, 0.28, 0.28, 3.6, '#a3321f', 8); if (i < 5) { var mx = -hw / 2 + 1.6 + (i + 0.5) * (hw - 3.2) / 5; t.box(mx, 1.4, hd / 2 - 3.2, 2.4, 2.6, 0.2, i === 2 ? '#3a2418' : '#b5793f'); t.box(mx, 2.2, hd / 2 - 3.05, 2.0, 0.1, 0.1, '#5a3418'); } }
    t.box(0, 4.8, 0, hw - 2, 0.4, hd - 2, '#8a2f1c'); t.hip(5.1, hw + 5, hd + 4.4, 4.6, hw * 0.28, '#48525f', true); t.box(0, 9.6, 0, hw * 0.56 + 0.8, 0.5, 0.7, '#3a424d'); t.q([-(hw + 5) / 2, 5.1, (hd + 4.4) / 2], [-(hw + 5) / 2, 5.1, -(hd + 4.4) / 2], [(hw + 5) / 2, 5.1, -(hd + 4.4) / 2], [(hw + 5) / 2, 5.1, (hd + 4.4) / 2], '#7a4a2a');
    for (i = 0; i < 4; i++) t.box(0, 0, hd / 2 + 0.3 + i * 0.0 - i * 0.35, 5, 0.28 * (i + 1), 1.2, '#c2bdb0'); t.box(0, 1.1, hd / 2 - 1.0, 2.2, 0.8, 0.9, '#6b3f1f'); shadow({ x: hx, z: hz, w: hw + 4, d: hd + 4, rot: 0 }, 5);
    L.CITY.buildings.push({ x: hx, z: hz, w: hw, d: hd, rot: 0, h: 9, type: 'hall' });   // v4：カメラ遮蔽は本堂の壁まで（軒下は歩ける。軒の下ではカメラを軒より低く保つ：main.js）
    L.WALLS.forEach(function (w) { var x = (w.minX + w.maxX) / 2, z = (w.minZ + w.maxZ) / 2, ww = w.maxX - w.minX, dd = w.maxZ - w.minZ, f = new Frame(tile(x, z), x, z, 0); f.box(0, 0, 0, ww, 1.5, dd, '#f7f1e2'); f.box(0, 0, 0, ww + 0.05, 0.5, dd + 0.05, '#a59f92'); f.box(0, 1.5, 0, ww + 0.5, 0.3, dd + 0.5, '#48525f'); });
    var gt = new Frame(tile(0, 30), 0, C.PLAZA, 0); [-8.6, 8.6].forEach(function (x) { gt.box(x, 0, 0, 0.9, 5.2, 0.9, '#a3321f'); gt.box(x, 0, 0, 1.2, 0.5, 1.2, '#8a8578'); }); gt.box(0, 4.6, 0, 18.4, 0.5, 0.7, '#8a2f1c'); gt.hip(5.2, 21, 3.6, 1.6, 8.6, '#48525f', true); gt.box(0, 6.8, 0, 17.4, 0.3, 0.4, '#3a424d');
    // 鐘楼
    var B = L.BELL, bt = new Frame(tile(B.x, B.z), B.x, B.z, 0), bh = B.half; bt.box(0, 0, 0, bh * 2, 0.7, bh * 2, '#a7a398'); [-1, 1].forEach(function (x) { [-1, 1].forEach(function (z) { bt.box(x * 2.1, 0.7, z * 2.1, 0.36, 3.7, 0.36, '#a3321f'); }); bt.box(x * 2.1, 4.1, 0, 0.3, 0.3, 4.4, '#8a2f1c'); bt.box(0, 4.1, x * 2.1, 4.4, 0.3, 0.3, '#8a2f1c'); }); bt.hip(4.4, 7.4, 7.4, 2.6, 0.4, '#48525f', true); bt.box(0, 3.95, 0, 0.3, 0.3, 4.2, '#8a2f1c'); shadow({ x: B.x, z: B.z, w: 6, d: 6, rot: 0 }, 4.5);
    var bellG = new T.Group(); bellG.position.set(B.x, 4.0, B.z); var pts = [[0, -0.1], [0.3, -0.12], [0.5, -0.3], [0.58, -0.7], [0.62, -1.3], [0.74, -1.75], [0.78, -1.85], [0.66, -1.85]].map(function (p) { return new T.Vector2(p[0], p[1]); }); bellG.add(new T.Mesh(new T.LatheGeometry(pts.reverse(), 18), new T.MeshLambertMaterial({ color: 0x5f7f6a, side: T.DoubleSide }))); [-0.75, -1.35].forEach(function (y) { var r = new T.Mesh(new T.TorusGeometry(0.62, 0.035, 5, 20), new T.MeshLambertMaterial({ color: 0x8aa58f })); r.rotation.x = PI / 2; r.position.y = y; bellG.add(r); }); scene.add(bellG);
    var log = new T.Group(); log.position.set(B.x, 4.0, B.z + 1.75); var lm = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 1.7, 8), new T.MeshLambertMaterial({ color: 0x9a6a3a })); lm.rotation.x = PI / 2; lm.position.y = -1.5; log.add(lm); [-0.5, 0.5].forEach(function (z) { var r = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 1.4, 4), new T.MeshLambertMaterial({ color: 0xe8d9a8 })); r.position.set(0, -0.75, z); log.add(r); }); scene.add(log);

    // ---- ミッション建物 ----
    var anim = [], pillars = [];
    L.MISSIONS.forEach(function (m, mi) {
      var f = new Frame(tile(m.bx, m.bz), m.bx, m.bz, m.rot), w = m.w, d = m.d, h = m.h, fz = d / 2; shadow({ x: m.bx, z: m.bz, w: w, d: d, rot: m.rot }, h);
      var ST = { pachinko: ['#ffe9e0', '#e01f2f', '#ffd400'], keiba: ['#eaf6e6', '#147a35', '#ffffff'], snack: ['#3c2358', '#8a3fd0', '#ffb3f0'], cabaret: ['#ffd9ee', '#e0208a', '#ffd35a'], mahjong: ['#dff5ee', '#0a8a72', '#fff6d8'], yakiniku: ['#2a1a16', '#d8260f', '#ffb300'], karaoke: ['#dfeaff', '#1f5fe0', '#ffef5a'], arcade: ['#2b2f6b', '#ff4fb4', '#35e0ff'] }[m.id];
      f.box(0, 0, 0, w, h, d, ST[0]); f.box(0, h, 0, w + 0.3, 0.4, d + 0.3, ST[1]); f.box(0, 0, 0, w + 0.1, 0.5, d + 0.1, '#55504a');
      f.q([-w * 0.32, 0.1, fz + 0.07], [w * 0.32, 0.1, fz + 0.07], [w * 0.32, 2.5, fz + 0.07], [-w * 0.32, 2.5, fz + 0.07], ST[1]); [-1, 1].forEach(function (s) { f.q([s * w * 0.15 - w * 0.13, 0.2, fz + 0.1], [s * w * 0.15 + w * 0.13, 0.2, fz + 0.1], [s * w * 0.15 + w * 0.13, 2.3, fz + 0.1], [s * w * 0.15 - w * 0.13, 2.3, fz + 0.1], '#fff3b8'); f.box(s * (w / 2 - 0.5), 0, fz + 0.1, 0.7, h, 0.3, ST[2]); });
      var sgh = Math.min(h - 2.9, w * 0.28), sgw = Math.min(w - 2.2, sgh * 4.6);
      var tex = Models.canvasTex(768, 192, function (x, W, HH) { x.fillStyle = ST[1]; x.fillRect(0, 0, W, HH); x.strokeStyle = ST[2]; x.lineWidth = 14; x.strokeRect(10, 10, W - 20, HH - 20); x.setLineDash([2, 22]); x.lineCap = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 9; x.strokeRect(10, 10, W - 20, HH - 20); x.setLineDash([]); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; var nm = { pachinko: 'パチンコ', keiba: '場外馬券場', snack: 'スナック煩悩', cabaret: 'キャバクラ極楽', mahjong: '雀荘', yakiniku: '焼肉食べ放題', karaoke: 'カラオケ', arcade: 'ゲームセンター' }[m.id]; x.font = '900 ' + Math.min(128, 680 / nm.length) + 'px ' + FONT; x.lineWidth = 16; x.strokeStyle = 'rgba(0,0,0,.45)'; x.strokeText(nm, W / 2, HH / 2 + 6, W - 60); x.fillStyle = m.id === 'cabaret' || m.id === 'keiba' ? '#fff' : ST[2]; x.fillText(nm, W / 2, HH / 2 + 6, W - 60); });
      var g = new T.Group(); g.position.set(m.bx, 0, m.bz); g.rotation.y = m.rot; scene.add(g);
      var sg = new T.Mesh(new T.PlaneGeometry(sgw, sgh), new T.MeshBasicMaterial({ map: tex })); sg.position.set(0, 2.75 + sgh / 2, fz + 0.36); g.add(sg); f.box(0, 2.65, fz + 0.2, sgw + 0.2, sgh + 0.2, 0.26, '#2a2420');
      // 屋上のシンボル
      var top = new T.Group(); top.position.set(0, h + 0.4, 0); g.add(top); var M = Models.mesh, mt = Models.mat, box = function (a, b, c) { return new T.BoxGeometry(a, b, c); };
      if (m.id === 'pachinko') { for (var i = 0; i < 9; i++) M(new T.SphereGeometry(0.75, 10, 8), new T.MeshPhongMaterial({ color: 0xd8dde6, shininess: 120, specular: 0xffffff }), (i % 3 - 1) * 1.5 + (i > 5 ? 0.0 : 0), 0.7 + Math.floor(i / 3) * 1.15, 0, top).position.x = ((i % 3) - 1) * (1.5 - Math.floor(i / 3) * 0.35); anim.push(function (t) { top.rotation.y = t * 0.8; }); }
      else if (m.id === 'keiba') { var br = mt(0x8a4f22), hs = new T.Group(); top.add(hs); hs.position.y = 1.6; M(box(2.2, 0.9, 0.8), br, 0, 0, 0, hs); var nk = M(box(0.5, 1.2, 0.5), br, 1.15, 0.75, 0, hs); nk.rotation.z = -0.5; M(box(0.9, 0.45, 0.45), br, 1.75, 1.3, 0, hs); M(box(0.2, 1.1, 0.2), mt(0x2a1a12), 0.85, 0.95, 0, hs).rotation.z = -0.5; M(box(0.7, 0.2, 0.2), mt(0x2a1a12), -1.35, 0.1, 0, hs); var lg = [[0.8, .25], [0.8, -.25], [-0.8, .25], [-0.8, -.25]].map(function (p) { var l = Models.group(p[0], -0.4, p[1], hs); M(box(0.22, 1.1, 0.22), br, 0, -0.5, 0, l); return l; }); anim.push(function (t) { lg.forEach(function (l, i) { l.rotation.z = Math.sin(t * 9 + i * 1.4) * 0.7; }); hs.position.y = 1.7 + Math.abs(Math.sin(t * 9)) * 0.3; }); }
      else if (m.id === 'snack') { var gl = new T.MeshLambertMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.6 }); M(new T.CylinderGeometry(0.8, 0.65, 1.8, 10), gl, 0, 1, 0, top); M(new T.CylinderGeometry(0.72, 0.6, 0.9, 10), mt(0xd98a1f), 0, 0.6, 0, top); M(box(0.6, 0.6, 0.6), mt(0xeaf8ff), 0.1, 1.2, 0.1, top).rotation.set(0.4, 0.5, 0.2); anim.push(function (t) { top.rotation.z = Math.sin(t * 3) * 0.12; }); }
      else if (m.id === 'cabaret') { var sh = new T.Shape(); sh.moveTo(0, -1); sh.bezierCurveTo(-2, 0.4, -1.1, 1.7, 0, 0.8); sh.bezierCurveTo(1.1, 1.7, 2, 0.4, 0, -1); var he = M(new T.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false, curveSegments: 8 }), mt(0xff2f8f), 0, 1.5, 0, top); anim.push(function (t) { top.rotation.y = t * 1.2; var s = 1.25 + Math.sin(t * 6) * 0.12; he.scale.set(s, s, 1); }); }
      else if (m.id === 'mahjong') { M(box(1.7, 2.3, 0.7), mt(0xfffbee), 0, 1.2, 0.12, top); M(box(1.7, 2.3, 0.5), mt(0x12a37f), 0, 1.2, -0.45, top); var pl = M(new T.PlaneGeometry(1.5, 2.0), new T.MeshBasicMaterial({ map: Models.canvasTex(96, 128, function (x) { x.fillStyle = '#fffbee'; x.fillRect(0, 0, 96, 128); x.fillStyle = '#d01818'; x.font = '900 88px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('中', 48, 68); }) }), 0, 1.2, 0.48, top); anim.push(function (t) { top.rotation.y = Math.sin(t * 1.5) * 0.7; }); }
      else if (m.id === 'yakiniku') { M(new T.CylinderGeometry(1.5, 1.2, 0.6, 12), mt(0x333333), 0, 0.4, 0, top); for (i = 0; i < 5; i++) M(box(0.12, 0.08, 2.7), mt(0x999999), (i - 2) * 0.5, 0.75, 0, top); [[-0.5, 0.3], [0.5, -0.3]].forEach(function (p) { M(box(0.9, 0.2, 0.7), mt(0xd0463a), p[0], 0.9, p[1], top); M(box(0.15, 0.22, 0.7), mt(0xffe3d8), p[0] + 0.1, 0.9, p[1], top); }); var sm = [0, 1, 2, 3].map(function (i) { return M(new T.IcosahedronGeometry(0.5, 0), new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }), 0, 1, 0, top); }); anim.push(function (t) { sm.forEach(function (s, i) { var k = (t * 0.45 + i / 4) % 1; s.position.set(Math.sin(i * 2 + k * 4) * 0.4, 1 + k * 4, 0); s.scale.setScalar(0.5 + k * 1.4); s.material.opacity = 0.65 * (1 - k); }); }); }
      else if (m.id === 'karaoke') { var mc = Models.group(0, 1.6, 0, top); M(new T.CylinderGeometry(0.32, 0.2, 2.2, 10), mt(0x222a3a), 0, -0.4, 0, mc); M(new T.IcosahedronGeometry(0.78, 1), mt(0xc9d2e0), 0, 1.1, 0, mc); M(new T.CylinderGeometry(0.5, 0.5, 0.2, 10), mt(0xffd35a), 0, 0.65, 0, mc); anim.push(function (t) { mc.rotation.set(0.25, 0, Math.sin(t * 4) * 0.35); }); }
      else { M(box(2, 0.6, 1.6), mt(0x1c1f4a), 0, 0.3, 0, top); var js = Models.group(0, 0.6, 0, top); M(new T.CylinderGeometry(0.14, 0.14, 1.4, 8), mt(0xdddddd), 0, 0.7, 0, js); M(new T.SphereGeometry(0.5, 12, 9), mt(0xff2f3f), 0, 1.6, 0, js); anim.push(function (t) { js.rotation.set(Math.sin(t * 3) * 0.4, 0, Math.cos(t * 4.1) * 0.4); }); }
      pillars.push(pillar(m.x, m.z, m.color, C.MISSION_R));
    });
    var alphaT = Models.canvasTex(4, 128, function (x) { var g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,.85)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); });
    function pillar(x, z, color, r) {
      var g = new T.Group(); g.position.set(x, 0, z);
      var c1 = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, 150, 16, 1, true), new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false, fog: false })); c1.position.y = 75;
      var c2 = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 150, 12, 1, true), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false, fog: false })); c2.position.y = 75;
      var rg = new T.Mesh(new T.RingGeometry(r - 0.55, r, 40), new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.95, depthWrite: false })); rg.rotation.x = -PI / 2; rg.position.y = 0.06;
      var fl = new T.Mesh(new T.CircleGeometry(r - 0.5, 32), new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.32, depthWrite: false })); fl.rotation.x = -PI / 2; fl.position.y = 0.05;
      var cur = new T.Mesh(new T.CylinderGeometry(r, r, 2.2, 32, 1, true), new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.3, side: T.DoubleSide, depthWrite: false, fog: false })); cur.position.y = 1.1;
      [c1, c2, rg, fl, cur].forEach(function (o, i) { o.renderOrder = 5 + i; g.add(o); }); scene.add(g);
      return { g: g, update: function (t, cp) { var nd = cp ? Math.max(0.22, Math.min(1, (Math.hypot(cp.x - x, cp.z - z) - 8) / 40)) : 1; c1.material.opacity = 0.6 * nd; c2.material.opacity = 0.5 * nd; var k = 1 + Math.sin(t * 3 + x) * 0.12; c1.scale.set(k, 1, k); cur.scale.y = 0.8 + 0.3 * Math.sin(t * 4); cur.position.y = 1.1 * cur.scale.y; rg.material.opacity = 0.7 + 0.3 * Math.sin(t * 5); } };
    }
    pillars.forEach(function (p) { [0, 1].forEach(function (k) { p.g.children[k].material.map = alphaT; p.g.children[k].material.needsUpdate = true; }); });
    var bellP = pillar(B.x, B.z, '#ffc400', C.GOAL_R); [0, 1].forEach(function (k) { bellP.g.children[k].material.map = alphaT; });

    // ---- メッシュ化 ----
    var gm = new T.Mesh(groundB.geo(), new T.MeshBasicMaterial({ vertexColors: true, depthWrite: false, side: T.DoubleSide })); gm.renderOrder = -10; scene.add(gm);
    var sm = new T.Mesh(shadowB.geo(), new T.MeshBasicMaterial({ color: 0x1d2748, transparent: true, opacity: 0.26, depthWrite: false, side: T.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp })); sm.renderOrder = -5; scene.add(sm);
    var mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); Object.keys(tiles).forEach(function (k) { scene.add(new T.Mesh(tiles[k].geo(), mat)); });
    scene.add(new T.Mesh(signB.geo(), new T.MeshBasicMaterial({ map: atlas() })));
    // 空・雲・山
    var sky = new T.Mesh(new T.SphereGeometry(640, 24, 12), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: {}, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec3 p; void main(){ float h = clamp(normalize(p).y*1.9,0.0,1.0); gl_FragColor = vec4(mix(vec3(0.72,0.90,1.0), vec3(0.13,0.50,0.93), pow(h,0.6)),1.0); }' })); sky.renderOrder = -20; scene.add(sky);
    var cb = new Builder(); for (i = 0; i < 18; i++) { var ca = i / 18 * 6.28 + R(), cr = 300 + R() * 120, cy = 75 + R() * 70, cf = new Frame(cb, Math.sin(ca) * cr, Math.cos(ca) * cr, ca); for (k = 0; k < 4; k++) cf.box((k - 1.5) * 15, cy + R() * 5, R() * 8, 22 - Math.abs(k - 1.5) * 4, 7 + R() * 7, 12, '#ffffff'); }
    scene.add(new T.Mesh(cb.geo(), new T.MeshLambertMaterial({ vertexColors: true, emissive: 0xc8d4e0, emissiveIntensity: 0.75, fog: false })));
    var hbld = new Builder(); for (i = 0; i < 34; i++) { ca = i / 34 * 6.28; cr = 400 + R() * 60; var hf = new Frame(hbld, Math.sin(ca) * cr, Math.cos(ca) * cr, 0); hf.cyl(0, -2, 0, 60 + R() * 30, 6, 28 + R() * 34, i % 2 ? '#7fa57c' : '#6f9a86', 7); } scene.add(new T.Mesh(hbld.geo(), new T.MeshLambertMaterial({ vertexColors: true })));
    return { pillars: pillars, bellP: bellP, bell: bellG, log: log, sky: sky, update: function (t, cp) { anim.forEach(function (a) { a(t); }); pillars.forEach(function (p) { if (p.g.visible) p.update(t, cp); }); if (bellP.g.visible) bellP.update(t, cp); } };
  }
  return { build: build, FONT: FONT };
})();
