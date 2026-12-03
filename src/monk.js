// お坊さん・犬・チンピラ・車のモデルとアニメーション（外部アセットなし）。正面は +z、左手側が +x。
var Models = (function () {
  'use strict';
  var T = THREE, PI = Math.PI;
  function mat(c, o) { return new T.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o || {})); }
  function mesh(geo, m, x, y, z, parent) { var o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(o); return o; }
  function group(x, y, z, parent) { var o = new T.Group(); o.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(o); return o; }
  function canvasTex(w, h, draw) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ss(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }

  var ORANGE = '#f7861b', ORANGE_D = '#d9650c', GOLD = '#ffd35a', BROWN = '#7a3f1a', BROWN_D = '#5d2d10', WHITE = '#fff6e6', SKIN = 0xf2b98c;
  function kesaPattern(x, w, h, cols, rows) {           // 条（田相）模様
    x.fillStyle = ORANGE; x.fillRect(0, 0, w, h);
    for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) if ((i + j) % 2) { x.fillStyle = 'rgba(217,101,12,.45)'; x.fillRect(i * w / cols, j * h / rows, w / cols, h / rows); }
    x.strokeStyle = GOLD; x.lineWidth = Math.max(3, w / 90);
    for (i = 0; i <= cols; i++) { x.beginPath(); x.moveTo(i * w / cols, 0); x.lineTo(i * w / cols, h); x.stroke(); }
    for (j = 1; j < rows; j++) for (i = 0; i < cols; i++) { var yy = (j + (i % 2 ? 0.35 : 0)) * h / rows; x.beginPath(); x.moveTo(i * w / cols, yy); x.lineTo((i + 1) * w / cols, yy); x.stroke(); }
  }

  function makeMonk() {
    var root = group(), pivot = group(0, 0.9, 0, root), bodyOff = group(0, -0.9, 0, pivot);   // pivot：吹っ飛び回転の中心
    var skin = mat(SKIN), skinHead = new T.MeshPhongMaterial({ color: SKIN, shininess: 90, specular: 0x8a7a66 }), white = mat(0xfff8ec), dark = mat(0x2a1a12), straw = mat(0xd9b25a), red = mat(0xc23a2a), robe = mat(0x7a3f1a, { side: T.DoubleSide });
    // ---- 上半身 ----
    var hips = group(0, 0.92, 0, bodyOff), torso = group(0, 0, 0, hips);
    var tTorso = canvasTex(512, 256, function (x, w, h) {
      kesaPattern(x, w, h, 12, 4);
      x.fillStyle = BROWN; x.beginPath(); x.moveTo(w * .44, 0); x.lineTo(w * .76, h * .66); x.lineTo(w * 1.0, h * .3); x.lineTo(w, 0); x.fill();   // 右肩は法衣が見える
      x.strokeStyle = GOLD; x.lineWidth = 9; x.beginPath(); x.moveTo(w * .44, 0); x.lineTo(w * .76, h * .66); x.lineTo(w, h * .3); x.stroke();
      x.fillStyle = WHITE; x.beginPath(); x.moveTo(0, 0); x.lineTo(w * .07, 0); x.lineTo(0, h * .4); x.fill(); x.beginPath(); x.moveTo(w, 0); x.lineTo(w * .93, 0); x.lineTo(w, h * .4); x.fill();
    });
    var tg = new T.CylinderGeometry(0.25, 0.33, 0.62, 14, 3), tp = tg.attributes.position;
    for (var i = 0; i < tp.count; i++) { tp.setZ(i, tp.getZ(i) * 0.82); }
    mesh(tg, new T.MeshLambertMaterial({ map: tTorso }), 0, 0.31, 0, torso);
    mesh(new T.SphereGeometry(0.265, 14, 8, 0, 2 * PI, 0, PI / 2), new T.MeshLambertMaterial({ color: 0xf7861b }), 0, 0.615, 0, torso).scale.set(1.05, 0.5, 0.86);
    mesh(new T.CylinderGeometry(0.3, 0.335, 0.1, 14), mat(0xffd35a), 0, 0.03, 0, torso).scale.z = 0.84;   // 帯
    mesh(new T.SphereGeometry(0.1, 8, 6), mat(0xf7861b), 0.24, 0.62, 0.02, torso);                         // 左肩の結び
    var ring = mesh(new T.TorusGeometry(0.075, 0.022, 6, 14), mat(0xffe9a8), 0.14, 0.4, 0.245, torso); ring.rotation.y = 0.3;
    mesh(new T.CylinderGeometry(0.1, 0.12, 0.16, 10), skin, 0, 0.72, 0.01, torso);
    // ---- 頭 ----
    var head = group(0, 0.78, 0.03, torso), hg = new T.SphereGeometry(0.31, 22, 16);
    mesh(hg, skinHead, 0, 0.25, 0, head).scale.set(0.97, 1.06, 0.98);
    [-1, 1].forEach(function (s) {
      var ear = mesh(new T.SphereGeometry(0.085, 8, 6), skin, s * 0.3, 0.2, -0.01, head); ear.scale.set(0.5, 1.2, 0.8);
      var ey = mesh(new T.SphereGeometry(0.085, 12, 8), new T.MeshLambertMaterial({ color: 0xffffff }), s * 0.115, 0.27, 0.245, head); ey.scale.set(0.9, 1.1, 0.55);
      mesh(new T.SphereGeometry(0.036, 8, 6), new T.MeshBasicMaterial({ color: 0x1a0f08 }), s * 0.105, 0.265, 0.288, head);
      var br = mesh(new T.BoxGeometry(0.18, 0.052, 0.06), dark, s * 0.125, 0.4, 0.262, head); br.rotation.z = s * 0.38;
      mesh(new T.CircleGeometry(0.055, 10), new T.MeshBasicMaterial({ color: 0xff8f78 }), s * 0.19, 0.16, 0.262, head).rotation.y = s * 0.7;
    });
    mesh(new T.SphereGeometry(0.048, 8, 6), skin, 0, 0.2, 0.31, head);
    var mouth = mesh(new T.SphereGeometry(0.1, 12, 8), new T.MeshBasicMaterial({ color: 0x7a1414 }), 0, 0.075, 0.245, head); mouth.scale.set(1.15, 0.75, 0.5);
    mesh(new T.BoxGeometry(0.15, 0.036, 0.04), white, 0, 0.115, 0.288, head);
    var gl = mesh(new T.SphereGeometry(0.05, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff }), -0.11, 0.515, -0.13, head); gl.scale.set(1.3, 0.35, 0.9); gl.rotation.set(-0.5, 0, 0.35);   // 頭のテカリ（背後からも見える）
    var glint = new T.Sprite(new T.SpriteMaterial({ map: canvasTex(64, 64, function (x) { x.translate(32, 32); x.fillStyle = '#fff'; for (var k = 0; k < 2; k++) { x.beginPath(); x.moveTo(0, -31); x.quadraticCurveTo(0, 0, 31, 0); x.quadraticCurveTo(0, 0, 0, 31); x.quadraticCurveTo(0, 0, -31, 0); x.quadraticCurveTo(0, 0, 0, -31); x.fill(); x.rotate(PI / 4); x.scale(.5, .5); } }), transparent: true, depthWrite: false, fog: false })); glint.position.set(-0.12, 0.52, -0.2); head.add(glint);
    // ---- 脚（素足＋草鞋＋白い股引） ----
    mesh(new T.SphereGeometry(0.235, 12, 8), white, 0, -0.06, 0, hips).scale.set(1.12, 0.75, 0.95);
    var legs = [1, -1].map(function (s) {
      var th = group(s * 0.14, -0.04, 0, hips); mesh(new T.CylinderGeometry(0.13, 0.095, 0.42, 9), skin, 0, -0.21, 0, th); mesh(new T.CylinderGeometry(0.142, 0.128, 0.2, 9), white, 0, -0.08, 0, th);
      var kn = group(0, -0.42, 0, th); mesh(new T.SphereGeometry(0.098, 8, 6), skin, 0, 0, 0, kn); mesh(new T.CylinderGeometry(0.1, 0.06, 0.42, 9), skin, 0, -0.21, 0, kn); mesh(new T.SphereGeometry(0.085, 8, 6), skin, 0, -0.12, -0.045, kn);
      var ft = group(0, -0.43, 0, kn); mesh(new T.BoxGeometry(0.13, 0.075, 0.27), skin, 0, 0, 0.07, ft); mesh(new T.BoxGeometry(0.185, 0.045, 0.36), straw, 0, -0.05, 0.07, ft); mesh(new T.BoxGeometry(0.15, 0.03, 0.05), red, 0, 0.045, 0.1, ft); mesh(new T.CylinderGeometry(0.075, 0.075, 0.035, 8), red, 0, 0.07, -0.01, ft);
      return { th: th, kn: kn, ft: ft, s: s };
    });
    // ---- 腕 ----
    var UA = 0.33, FA = 0.3;
    var arms = [1, -1].map(function (s) {
      var sh = group(s * 0.29, 0.56, 0, torso); mesh(new T.CylinderGeometry(0.085, 0.07, UA, 8), robe, 0, -UA / 2, 0, sh);
      var el = group(0, -UA, 0, sh); mesh(new T.CylinderGeometry(0.066, 0.052, FA, 8), skin, 0, -FA / 2, 0, el);
      var hd = group(0, -FA - 0.04, 0, el); mesh(new T.SphereGeometry(0.09, 8, 6), skin, 0, 0, 0, hd);
      return { sh: sh, el: el, hd: hd, s: s };
    });
    var beads = group(0, -0.02, 0, arms[1].hd); for (i = 0; i < 14; i++) { var ba = i / 14 * 2 * PI; mesh(new T.SphereGeometry(i ? 0.026 : 0.042, 6, 5), i ? mat(0x8a1f1f) : mat(0xffd35a), Math.cos(ba) * 0.15, Math.sin(ba) * 0.15 - 0.15, 0, beads); }

    // ---- 布：裾・袖・袈裟の垂れ ----
    function cloth(nu, nv, closed, material) {
      var g = new T.BufferGeometry(), n = nu * nv, idx = [], uv = new Float32Array(n * 2);
      for (var v = 0; v < nv; v++) for (var u = 0; u < nu; u++) { uv[(v * nu + u) * 2] = u / (nu - 1); uv[(v * nu + u) * 2 + 1] = 1 - v / (nv - 1); if (u < nu - 1 && v < nv - 1) { var a = v * nu + u; idx.push(a, a + nu, a + 1, a + 1, a + nu, a + nu + 1); } }
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
      var m = new T.Mesh(g, material); m.frustumCulled = false; m.userData = { nu: nu, nv: nv, p: g.attributes.position.array }; return m;
    }
    var NU = 29, NV = 7;
    var tSkirt = canvasTex(1024, 256, function (x, w, h) {
      x.fillStyle = BROWN; x.fillRect(0, 0, w, h);
      for (var k = 0; k < 40; k++) { x.fillStyle = k % 2 ? 'rgba(93,45,16,.55)' : 'rgba(150,86,40,.35)'; x.fillRect(k * w / 40, 0, w / 80, h); }
      x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h * .12); x.lineTo(w * .74, h * .2); x.lineTo(w * .6, h * .56); x.lineTo(w * .3, h * .56); x.lineTo(w * .1, h * .2); x.lineTo(0, h * .12); x.closePath(); x.clip(); kesaPattern(x, w, h * .62, 16, 2); x.restore();
      x.strokeStyle = GOLD; x.lineWidth = 8; x.beginPath(); x.moveTo(w, h * .12); x.lineTo(w * .74, h * .2); x.lineTo(w * .6, h * .56); x.lineTo(w * .3, h * .56); x.lineTo(w * .1, h * .2); x.lineTo(0, h * .12); x.stroke();
      x.fillStyle = WHITE; x.fillRect(0, h * .9, w, h * .1);
    });
    var skirt = cloth(NU, NV, true, new T.MeshLambertMaterial({ map: tSkirt, side: T.FrontSide, flatShading: true })); hips.add(skirt);
    var lining = new T.Mesh(skirt.geometry, new T.MeshLambertMaterial({ color: 0xfff1dc, side: T.BackSide, flatShading: true })); lining.frustumCulled = false; hips.add(lining);   // 裏地
    var tTail = canvasTex(256, 256, function (x, w, h) { kesaPattern(x, w, h, 4, 4); x.strokeStyle = GOLD; x.lineWidth = 18; x.strokeRect(0, 0, w, h); });
    var tail = cloth(5, 8, false, new T.MeshLambertMaterial({ map: tTail, side: T.DoubleSide, flatShading: true })); hips.add(tail);
    var tSleeve = canvasTex(64, 128, function (x, w, h) { x.fillStyle = BROWN; x.fillRect(0, 0, w, h); x.fillStyle = BROWN_D; for (var k = 0; k < 4; k++) x.fillRect(0, k * 32, w, 8); x.fillStyle = WHITE; x.fillRect(0, h - 12, w, 12); });
    var sleeves = arms.map(function () { var c = cloth(11, 6, true, new T.MeshLambertMaterial({ map: tSleeve, side: T.DoubleSide, flatShading: true })); hips.add(c); return c; });
    var bunch = mesh(new T.IcosahedronGeometry(0.12, 0), new T.MeshLambertMaterial({ color: 0x7a3f1a, flatShading: true }), 0.0, -0.06, -0.02, arms[0].hd); bunch.scale.set(0.8, 1.2, 0.9); var bunch2 = mesh(new T.ConeGeometry(0.09, 0.12, 6), white, 0, -0.17, 0, arms[0].hd); bunch2.rotation.x = PI;   // つかんだ裾のたるみ
    var blob = mesh(new T.CircleGeometry(0.42, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.03, 0, root); blob.rotation.x = -PI / 2;

    var v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), dr = new T.Vector3(), sd = new T.Vector3(), ax = new T.Vector3(), tmpM = new T.Matrix4();
    var S = { ph: 0, amp: 0, wind: 0, t: 0, lastStep: 0 };
    function updateCloth(flail) {
      var t = S.t, w = S.wind, ph = S.ph, p = skirt.userData.p, o = 0;
      // 左手首の位置（hips 座標）
      var L = arms[0]; torso.updateMatrix(); L.sh.updateMatrix(); L.el.updateMatrix();
      var wr = v0.set(0, -FA - 0.04, 0).applyMatrix4(L.el.matrix).applyMatrix4(L.sh.matrix).applyMatrix4(torso.matrix); var wx = wr.x, wy = wr.y, wz = wr.z;
      for (var j = 0; j < NV; j++) { var r = j / (NV - 1); for (var i = 0; i < NU; i++) {
        var th = i / (NU - 1) * 2 * PI, sx = Math.sin(th), cz = Math.cos(th), back = Math.max(0, -cz), front = Math.max(0, cz);
        var len = 0.46, rad = 0.31 + r * (0.14 + 0.07 * Math.sin(th * 7));
        var x = sx * rad, y = -0.01 - len * r, z = cz * rad * 0.86;
        var wave = Math.sin(t * 17 - r * 4 + th * 2) * 0.5 + Math.sin(t * 26 - r * 5 - th * 3) * 0.3;
        z -= w * r * r * (0.34 * back + 0.1 + 0.05 * front); y += w * r * r * (0.36 * back + 0.06) + wave * r * r * (0.05 + 0.13 * w) * (0.4 + back); x += Math.sin(t * 15 + r * 4 + z * 5) * r * r * 0.07 * w; z += wave * r * 0.05 * w;
        // 膝が布を押し上げる
        var k = sx > 0 ? Math.sin(ph) : -Math.sin(ph); if (front > 0) { z += Math.max(0, k) * r * 0.2 * S.amp * front; y += Math.max(0, k) * r * r * 0.2 * S.amp * front; }
        // 左手でまくり上げ：手の角度付近の裾を手首へ寄せる
        var da = Math.atan2(Math.sin(th - 1.7), Math.cos(th - 1.7)), hk = Math.exp(-da * da * 1.15) * Math.pow(r, 0.8) * flail.hike; hk = Math.min(1, hk * 1.2);
        x += (wx + sx * 0.05 * Math.sin(th * 9) - x) * hk; y += (wy - 0.03 + 0.06 * Math.sin(th * 8) * r - y) * hk; z += (wz + cz * 0.08 - z) * hk;
        p[o++] = x; p[o++] = y; p[o++] = z;
      } }
      skirt.geometry.attributes.position.needsUpdate = true;
      // 袈裟の垂れ（左肩から背中へ）
      p = tail.userData.p; o = 0; var tv = tail.userData;
      for (j = 0; j < tv.nv; j++) { r = j / (tv.nv - 1); for (i = 0; i < tv.nu; i++) {
        var u = i / (tv.nu - 1) - 0.5, drop = 0.78 * r, lift = w * 0.75;
        var wv = Math.sin(t * 15 - r * 5 + u * 2) * 0.12 * r * (0.25 + w);
        p[o++] = 0.06 - 0.1 * r + u * (0.3 + 0.06 * r) + Math.sin(t * 11 - r * 4) * 0.1 * r * w; p[o++] = 0.58 - drop * (1 - lift * 0.62) + wv; p[o++] = -0.23 - 0.12 * r - drop * lift * 0.8 - Math.abs(u) * 0.05 + wv * 0.3;
      } }
      tail.geometry.attributes.position.needsUpdate = true;
      // 袖
      arms.forEach(function (A, ai) {
        var c = sleeves[ai], q = c.userData.p, n = 0; A.sh.updateMatrix(); A.el.updateMatrix();
        tmpM.multiplyMatrices(torso.matrix, A.sh.matrix); var s0 = v0.set(0, 0.02, 0).applyMatrix4(tmpM), e0 = v1.set(0, -UA, 0).applyMatrix4(tmpM); tmpM.multiply(A.el.matrix); var w0 = v2.set(0, -FA * (ai ? 0.8 : 0.08), 0).applyMatrix4(tmpM);
        for (var j = 0; j < 6; j++) {
          var s = j / 5, on = s < 0.5, k = on ? s * 2 : s * 2 - 1, a = on ? s0 : e0, b = on ? e0 : w0;
          ax.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
          var fl = Math.sin(t * 19 - s * 4 + ai * 2) * (0.15 + 0.45 * w);
          dr.set(Math.sin(t * 13 + ai) * 0.25 * w, -1 + w * 0.35 + fl * 0.4, -w * 1.1 - fl * 0.3).normalize();
          sd.crossVectors(ax, dr); if (sd.lengthSq() < 0.01) sd.set(1, 0, 0); sd.normalize();
          var d = 0.1 + (ai ? 0.44 : 0.2) * Math.pow(s, 1.4) * (1 + fl * 0.25), rr = 0.1 + 0.05 * s;
          for (var i = 0; i < 11; i++) { var al = i / 10 * 2 * PI, cs = Math.cos(al), sn = Math.sin(al), dd = sn > 0 ? d * Math.pow(sn, 0.6) : rr * sn; q[n++] = a.x + (b.x - a.x) * k + sd.x * cs * rr + dr.x * dd; q[n++] = a.y + (b.y - a.y) * k + sd.y * cs * rr + dr.y * dd; q[n++] = a.z + (b.z - a.z) * k + sd.z * cs * rr + dr.z * dd; }
        }
        c.geometry.attributes.position.needsUpdate = true;
      });
    }
    // st：{ v: 0..1, state, t: 状態経過秒, y, C: 定数 }
    function update(dt, st) {
      S.t += dt; var run = st.state === 'run', v = run ? st.v : 0;
      S.amp += ((run ? 0.2 + 0.8 * v : 0) - S.amp) * (1 - Math.exp(-dt * 10)); S.wind += ((st.state === 'blown' ? 0.9 : v) - S.wind) * (1 - Math.exp(-dt * 6));
      S.ph += dt * (run ? 12 + 8.5 * v : 0); var ph = S.ph, A = S.amp, sn = Math.sin(ph), cs = Math.cos(ph), t = S.t, hike = 1;
      pivot.rotation.set(0, 0, 0); pivot.position.set(0, 0.9, 0); root.position.y = 0;
      bodyOff.position.set(0, -0.9, 0); hips.position.set(0, 0.92, 0); hips.rotation.set(0, 0, 0);
      legs.forEach(function (l) {
        var q = l.s > 0 ? 1 : -1, f = q * sn, rec = Math.max(0, q * cs);
        l.th.rotation.set(-(0.28 * A + 1.12 * A * f), 0, l.s * (0.16 + 0.24 * A)); l.kn.rotation.x = 0.25 * A + 1.75 * A * rec + (f > 0 ? 0.55 * A * f : 0); l.ft.rotation.set(-0.35 * A * f + 0.5 * rec * A, l.s * 0.45, 0);
      });
      var low = 9; legs.forEach(function (l) { var a = l.th.rotation.x, b = a + l.kn.rotation.x; low = Math.min(low, -0.04 - 0.42 * Math.cos(a) - 0.43 * Math.cos(b)); }); hips.position.y = Math.max(0.74, 0.06 - low) + Math.pow(Math.abs(cs), 1.5) * 0.13 * A; hips.rotation.set(0.1 * v, sn * 0.22 * A, cs * 0.1 * A);
      torso.rotation.set(0.12 + 0.2 * v, -sn * 0.42 * A, -cs * 0.14 * A);
      head.rotation.set(-0.2 * v + Math.sin(ph * 2) * 0.09 * A, sn * 0.16 * A, Math.sin(ph + 0.6) * 0.17 * A);
      // 左：裾をつかむ。右：頭上までぶん回す
      var Lh = arms[0], Rh = arms[1];
      Lh.sh.rotation.set(0.12 + Math.sin(ph * 2) * 0.08 * A, 0, 1.02 + Math.sin(ph * 2 + 1) * 0.1 * A); Lh.el.rotation.set(-0.12, 0, -0.42 + Math.sin(ph * 2) * 0.12 * A);
      var big = 0.35 + 0.65 * v; Rh.sh.rotation.set(-1.35 * big + sn * 1.35 * A, 0, -0.45 - 0.5 * Math.abs(cs) * A); Rh.el.rotation.set(-0.7 - 0.7 * Math.max(0, -sn) * A, 0, 0);
      beads.rotation.set(Math.sin(ph) * 0.9 * A, 0, Math.sin(ph * 1.5) * 0.8 * A);
      mouth.scale.y = 0.75 + 0.35 * Math.abs(Math.sin(ph));
      if (run && v < 0.15) { torso.rotation.x += 0.16 + Math.sin(t * 9) * 0.05; }
      if (st.state === 'blown') {
        var k = clamp(st.t / 1.1, 0, 1), sp = ss(0, 0.75, k); pivot.rotation.set(-sp * PI * 4, 0, Math.sin(sp * PI) * 0.7); pivot.position.y = 0.9 + Math.max(0, st.y);
        if (k > 0.72) { pivot.rotation.x = -PI / 2 * (1 - ss(0.86, 1, k)); pivot.position.y = 0.9 - 0.55 * (1 - ss(0.86, 1, k)); }
        Rh.sh.rotation.set(-2.6 + Math.sin(t * 24) * 0.5, 0, -0.6); Lh.sh.rotation.set(-2.6 + Math.cos(t * 22) * 0.5, 0, 0.6); Lh.el.rotation.set(-0.2, 0, 0); legs.forEach(function (l) { l.th.rotation.set(Math.sin(t * 20 + l.s) * 0.8, 0, l.s * 0.6); l.kn.rotation.x = 0.6 + Math.sin(t * 22 - l.s) * 0.5; }); hike = 0.1;
      } else if (st.state === 'trip') {
        k = clamp(st.t / 0.8, 0, 1); var d = ss(0, 0.22, k) * (1 - ss(0.78, 1, k)); pivot.rotation.x = d * 1.5; pivot.position.y = 0.9 - d * 0.6; pivot.position.z = d * 0.4;
        Rh.sh.rotation.set(-2.7 * d, 0, -0.5); Lh.sh.rotation.set(-2.7 * d, 0, 0.5); Lh.el.rotation.set(-0.2, 0, 0); legs.forEach(function (l) { l.th.rotation.set(0.1 + Math.sin(t * 22 + l.s * 1.6) * 0.15, 0, l.s * 0.35); l.kn.rotation.x = 0.8 + Math.sin(t * 22 + l.s * 1.6) * 0.6; }); hike = 1 - d;
      } else if (st.state === 'hassle') {
        pivot.rotation.set(-0.2 + Math.sin(t * 31) * 0.14, Math.sin(t * 27) * 0.3, Math.sin(t * 37) * 0.22); pivot.position.x = Math.sin(t * 41) * 0.1;
        Rh.sh.rotation.set(-1.6 + Math.sin(t * 33) * 0.9, 0, -0.5); Lh.sh.rotation.set(-1.6 + Math.cos(t * 29) * 0.9, 0, 0.5); Lh.el.rotation.set(-0.9, 0, 0); Rh.el.rotation.set(-0.9, 0, 0); head.rotation.set(-0.3, Math.sin(t * 25) * 0.6, 0); hike = 0.1;
      } else if (st.state === 'down') {
        pivot.rotation.x = 1.5; pivot.position.y = 0.3; Rh.sh.rotation.set(-2.7, 0, -0.6); Lh.sh.rotation.set(-2.7, 0, 0.6); Lh.el.rotation.set(0, 0, 0); legs.forEach(function (l) { l.th.rotation.set(0.05, 0, l.s * 0.35); l.kn.rotation.x = 0.2 + Math.max(0, Math.sin(t * 7 + l.s)) * 0.25; }); hike = 0.1;
      } else if (st.state === 'bell') {       // 除夜の鐘：撞木を引く
        var b = st.swing; torso.rotation.set(0.15 + b * 0.35, 0, 0); [Lh, Rh].forEach(function (a) { a.sh.rotation.set(-1.35 + b * 0.35, 0, a.s * 0.1); a.el.rotation.set(-0.3 + Math.min(0, b) * 0.6, 0, 0); }); legs.forEach(function (l) { l.th.rotation.set(l.s * 0.35, 0, l.s * 0.18); l.kn.rotation.x = 0.15; l.ft.rotation.set(0, l.s * 0.3, 0); }); hips.rotation.set(0, 0, 0); hips.position.y = 0.9; hike = 0;
      }
      blob.scale.setScalar(1 / (1 + pivot.position.y * 0.15)); blob.position.x = 0;
      var gs = Math.max(0, Math.sin(t * 2.3)); gs = gs > 0.86 ? (gs - 0.86) / 0.14 : 0; glint.scale.setScalar(0.02 + gs * 0.5); glint.material.rotation = t;
      bunch.visible = bunch2.visible = hike > 0.5; updateCloth({ hike: hike });
      var stepI = Math.floor(ph / PI), stepped = run && v > 0.3 && stepI !== S.lastStep; S.lastStep = stepI; return stepped ? (stepI % 2 ? 1 : 2) : 0;
    }
    root.scale.setScalar(1.14);
    return { root: root, pivot: pivot, update: update, S: S, arms: arms, legs: legs, skirt: skirt };
  }

  function makeDog() {
    var root = group(), b = group(0, 0, 0, root), tan = mat(0xd9893a), wh = mat(0xfff1dd), bk = mat(0x2a1a12), redm = mat(0xd02525);
    var body = group(0, 0.48, 0, b); mesh(new T.BoxGeometry(0.42, 0.42, 0.85), tan, 0, 0, 0, body); mesh(new T.BoxGeometry(0.36, 0.2, 0.7), wh, 0, -0.14, 0.02, body);
    var head = group(0, 0.25, 0.48, body); mesh(new T.BoxGeometry(0.42, 0.4, 0.36), tan, 0, 0.08, 0, head); mesh(new T.BoxGeometry(0.24, 0.2, 0.22), wh, 0, 0, 0.26, head); mesh(new T.BoxGeometry(0.1, 0.08, 0.05), bk, 0, 0.07, 0.38, head); mesh(new T.BoxGeometry(0.2, 0.04, 0.18), redm, 0, -0.1, 0.25, head);
    mesh(new T.BoxGeometry(0.46, 0.09, 0.34), redm, 0, -0.1, -0.06, head);
    [-1, 1].forEach(function (s) { var e = mesh(new T.ConeGeometry(0.1, 0.2, 4), tan, s * 0.15, 0.36, 0, head); e.rotation.y = PI / 4; mesh(new T.BoxGeometry(0.06, 0.07, 0.03), bk, s * 0.11, 0.14, 0.19, head); });
    var tail = mesh(new T.TorusGeometry(0.13, 0.07, 6, 8, 4.6), tan, 0, 0.26, -0.42, body); tail.rotation.y = PI / 2;
    var legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(function (p) { var l = group(p[0] * 0.14, -0.12, p[1] * 0.3, body); mesh(new T.BoxGeometry(0.12, 0.38, 0.13), p[1] > 0 ? wh : tan, 0, -0.16, 0, l); return l; });
    var blob = mesh(new T.CircleGeometry(0.5, 14), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.03, 0, root); blob.rotation.x = -PI / 2;
    var z = textSprite('Zzz', '#ffffff', '#3a5a9a', 1.0), ex = textSprite('！', '#ff2d2d', '#ffffff', 1.1), hd = textSprite('ワン！', '#ff2d2d', '#ffffff', 1.5); [z, ex, hd].forEach(function (s) { s.position.y = 1.7; root.add(s); });
    root.scale.setScalar(1.15); var ph = 0;
    return { root: root, update: function (dt, d, t) {
      root.position.set(d.x, 0, d.z); root.rotation.y = d.a; z.visible = d.state === 'sleep'; ex.visible = d.state === 'wake'; hd.visible = d.state === 'chase' && Math.sin(t * 8) > -0.2; z.position.y = 1.4 + Math.sin(t * 2) * 0.12;
      if (d.state === 'sleep') { body.position.y = 0.24; body.rotation.set(0, 0, 0); head.rotation.set(0.4, 0.4, 0); legs.forEach(function (l, i) { l.rotation.x = i < 2 ? -1.45 : 1.45; }); body.scale.y = 1 + Math.sin(t * 2.2) * 0.05; return; }
      body.scale.y = 1; var sp = Math.hypot(d.vx, d.vz); ph += dt * (6 + sp * 2.2); body.position.y = 0.48 + (sp > 1 ? Math.abs(Math.sin(ph)) * 0.14 : 0); body.rotation.x = sp > 1 ? Math.sin(ph) * 0.16 : 0; head.rotation.set(d.state === 'wake' ? Math.sin(t * 30) * 0.25 - 0.2 : -0.1, 0, 0);
      legs.forEach(function (l, i) { l.rotation.x = sp > 0.5 ? Math.sin(ph + (i < 2 ? 0 : 2.4) + (i % 2) * 0.4) * 0.95 : 0; });
    } };
  }
  function makePunk(kind) {
    var root = group(), b = group(0, 0, 0, root), suit = mat([0x6b2fb5, 0x1f2a6b, 0x0f0f16, 0xa31515][kind % 4]), shirt = mat([0xffe14d, 0xff4fb4, 0xd9d9e6, 0xffffff][kind % 4]), skin = mat(0xe0a878), hair = mat([0x1a1410, 0xe8b020, 0x1a1410, 0x7a2a10][kind % 4]), bk = mat(0x0a0a0a);
    var hips = group(0, 0.9, 0, b), tor = group(0, 0, 0, hips); mesh(new T.BoxGeometry(0.66, 0.68, 0.36), suit, 0, 0.36, 0, tor); mesh(new T.BoxGeometry(0.22, 0.6, 0.05), shirt, 0, 0.4, 0.17, tor); mesh(new T.BoxGeometry(0.1, 0.1, 0.04), mat(0xffd35a), 0, 0.5, 0.2, tor);
    var head = group(0, 0.86, 0.06, tor); mesh(new T.SphereGeometry(0.24, 12, 9), skin, 0, 0.08, 0, head); var rg = mesh(new T.CapsuleGeometry(0.13, 0.3, 4, 8), hair, 0, 0.3, 0.2, head); rg.rotation.x = PI / 2 - 0.2; mesh(new T.SphereGeometry(0.25, 10, 6, 0, 2 * PI, 0, 1.5), hair, 0, 0.12, -0.03, head); mesh(new T.BoxGeometry(0.38, 0.1, 0.06), bk, 0, 0.1, 0.22, head); mesh(new T.BoxGeometry(0.16, 0.03, 0.04), mat(0x6a1010), 0, -0.07, 0.22, head);
    var arms = [1, -1].map(function (s) { var a = group(s * 0.4, 0.62, 0, tor); mesh(new T.BoxGeometry(0.18, 0.55, 0.2), suit, 0, -0.24, 0, a); mesh(new T.SphereGeometry(0.1, 8, 6), skin, 0, -0.56, 0, a); return a; });
    var legs = [1, -1].map(function (s) { var l = group(s * 0.18, 0, 0, hips); mesh(new T.CylinderGeometry(0.14, 0.21, 0.8, 8), suit, 0, -0.4, 0, l); mesh(new T.BoxGeometry(0.16, 0.12, 0.36), mat(0xf5f5f5), 0, -0.84, 0.08, l); l.rotation.z = s * 0.16; return l; });
    var blob = mesh(new T.CircleGeometry(0.5, 14), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.03, 0, root); blob.rotation.x = -PI / 2;
    var s1 = textSprite('あぁん？', '#ffffff', '#b0102a', 2.0), s2 = textSprite('オラァ！', '#ffffff', '#b0102a', 2.2); [s1, s2].forEach(function (s) { s.position.y = 2.65; root.add(s); }); root.scale.setScalar(1.05); var ph = kind;
    return { root: root, update: function (dt, p, t) {
      root.position.set(p.x, 0, p.z); root.rotation.y = p.a; var sp = Math.hypot(p.vx, p.vz); ph += dt * (2 + sp * 1.5); s1.visible = p.state === 'notice' || p.state === 'chase'; s2.visible = p.state === 'hassle';
      var w = sp > 0.3 ? 1 : 0; legs.forEach(function (l, i) { l.rotation.x = Math.sin(ph + i * PI) * 0.55 * w; }); tor.rotation.set(0.12, Math.sin(ph) * 0.2, Math.sin(ph) * 0.16); hips.position.y = 0.9 + Math.abs(Math.cos(ph)) * 0.05 * w; head.rotation.set(0.1, Math.sin(t * 3) * 0.1, 0.2);
      arms.forEach(function (a, i) { a.rotation.set(Math.sin(ph + (1 - i) * PI) * 0.5, 0, (i ? -1 : 1) * 0.35); });
      if (p.state === 'chase') arms.forEach(function (a, i) { a.rotation.set(-1.0 + Math.sin(ph * 2 + i) * 0.2, 0, (i ? -1 : 1) * 0.6); });
      if (p.state === 'hassle') { arms.forEach(function (a, i) { a.rotation.set(-1.5 + Math.sin(t * 32 + i * 2) * 0.8, 0, (i ? -1 : 1) * 0.2); }); tor.rotation.set(0.3 + Math.sin(t * 30) * 0.15, Math.sin(t * 26) * 0.3, 0); }
    } };
  }
  function textSprite(text, fill, stroke, w) {
    var t = canvasTex(256, 96, function (x) { x.font = '900 60px -apple-system,"Hiragino Sans","Noto Sans CJK JP",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 14; x.strokeStyle = stroke; x.strokeText(text, 128, 50); x.fillStyle = fill; x.fillText(text, 128, 50); });
    var s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false })); s.scale.set(w, w * 96 / 256, 1); s.renderOrder = 20; return s;
  }
  var carGeo = {};
  function makeCar(kind, colorT) {
    var cols = [0xe83b3b, 0x2f7de0, 0xf5f5f5, 0xffc82e, 0x36b37e, 0x8a94a6], root = group(), c = mat(cols[Math.floor(colorT * cols.length)]), gls = mat(0x35506b), bk = mat(0x1c1c22), wh = mat(0xfff6d0), rd = mat(0xd01818);
    var box = function (w, h, d, x, y, z, m) { var k = [w, h, d].join(); return mesh(carGeo[k] || (carGeo[k] = new T.BoxGeometry(w, h, d)), m, x, y, z, root); };
    if (kind === 0) { box(1.8, 0.6, 4.1, 0, 0.62, 0, c); box(1.6, 0.6, 2.2, 0, 1.18, -0.2, gls); box(1.55, 0.1, 2.0, 0, 1.5, -0.2, c); }
    else if (kind === 1) { box(1.85, 0.5, 4.2, 0, 0.6, 0, wh); box(1.85, 1.5, 2.6, 0, 1.55, -0.75, wh); box(1.87, 0.35, 2.4, 0, 1.6, -0.75, c); box(1.75, 1.0, 1.2, 0, 1.25, 1.25, c); box(1.6, 0.5, 0.1, 0, 1.45, 1.88, gls); }
    else if (kind === 2) { box(1.6, 0.45, 3.8, 0, 0.6, 0, c); box(1.55, 1.1, 1.3, 0, 1.2, 1.1, c); box(1.4, 0.5, 0.1, 0, 1.4, 1.78, gls); box(1.58, 0.4, 0.1, 0, 0.95, -1.85, c); [-1, 1].forEach(function (s) { box(0.1, 0.4, 2.3, s * 0.75, 0.95, -0.7, c); }); box(1.3, 0.4, 1.8, 0, 1.0, -0.7, mat(0xc88a3a)); }
    else { box(1.8, 0.6, 4.1, 0, 0.62, 0, mat(0xffc82e)); box(1.82, 0.16, 4.12, 0, 0.6, 0, mat(0x14804a)); box(1.6, 0.6, 2.2, 0, 1.18, -0.1, gls); box(1.55, 0.1, 2.0, 0, 1.5, -0.1, mat(0xffc82e)); box(0.5, 0.22, 0.25, 0, 1.66, 0, wh); }
    [-1, 1].forEach(function (s) { box(0.36, 0.2, 0.1, s * 0.6, 0.68, 2.08, wh); box(0.32, 0.18, 0.1, s * 0.62, 0.7, -2.08, rd); [1.3, -1.3].forEach(function (z) { var w = mesh(carGeo.wh || (carGeo.wh = new T.CylinderGeometry(0.34, 0.34, 0.24, 10)), bk, s * 0.82, 0.34, z, root); w.rotation.z = PI / 2; }); });
    var bl = mesh(carGeo.bl || (carGeo.bl = new T.PlaneGeometry(2.3, 4.7)), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.025, 0, root); bl.rotation.x = -PI / 2;
    var horn = textSprite('プップー！', '#ffffff', '#e0301e', 3.4); horn.position.y = 3.1; horn.visible = false; root.add(horn);
    return { root: root, horn: horn, update: function (c) { root.position.set(c.x, 0, c.z); root.rotation.y = Math.atan2(c.dx, c.dz); horn.visible = c.horn > 1.6; } };
  }
  return { makeMonk: makeMonk, makeDog: makeDog, makePunk: makePunk, makeCar: makeCar, textSprite: textSprite, canvasTex: canvasTex, mat: mat, mesh: mesh, group: group, ss: ss };
})();
