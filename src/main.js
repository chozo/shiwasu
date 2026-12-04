(function () {
  'use strict';
  var L = MonkLogic, C = L.C, T = THREE, $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search), DEBUG = params.has('debug'), PROMO = params.has('promo'), pev = PROMO ? [] : null;   // promo：告知動画の撮影用の入口（tools/promo/）
  var g = L.createGame({ seed: params.has('seed') ? +params.get('seed') : undefined });
  var app = $('app'), AW = 360, AH = 640;
  var renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: true, stencil: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DEBUG && params.has('lowres') ? 0.5 : 2));
  var scene = new T.Scene(), cam = new T.PerspectiveCamera(66, 9 / 16, 0.3, 900);
  scene.fog = new T.Fog(0xb9e2fb, 110, 430);
  scene.add(new T.HemisphereLight(0xe4f3ff, 0xc9a878, 1.75)); var sun = new T.DirectionalLight(0xfff2d6, 2.1); sun.position.set(-0.62, 1, 0.42); scene.add(sun);
  var town = Town.build(scene), monk = Models.makeMonk(); scene.add(monk.root);
  var dogs = [], punks = [], cars = [];
  function buildActors() {                       // 車の種類は seed で決まるので開始時に作り直さない（数と並びは固定）
    g.dogs.forEach(function () { var d = Models.makeDog(); dogs.push(d); scene.add(d.root); });
    g.punks.forEach(function (p, i) { var k = Models.makePunk(i); punks.push(k); scene.add(k.root); });
    g.cars.forEach(function (c) { var k = Models.makeCar(c.kind, c.color); cars.push(k); scene.add(k.root); });
  }
  buildActors();
  // ---- パーティクル ----
  var PN = 90, pm = new T.InstancedMesh(new T.IcosahedronGeometry(0.2, 0), new T.MeshLambertMaterial({ flatShading: true }), PN), parts = [], pi = 0, M4 = new T.Matrix4(), QT = new T.Quaternion(), V3 = new T.Vector3(), SC = new T.Vector3(), CC = new T.Color();
  for (var i = 0; i < PN; i++) { parts.push({ l: 0 }); pm.setColorAt(i, CC.set('#ffffff')); } pm.frustumCulled = false; scene.add(pm);
  function emit(x, y, z, vx, vy, vz, life, s, color, grav) { var p = parts[pi]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.l = p.L = life; p.s = s; p.g = grav; pm.setColorAt(pi, CC.set(color)); pm.instanceColor.needsUpdate = true; pi = (pi + 1) % PN; }
  function rnd(a) { return (Math.random() - 0.5) * 2 * a; }
  function burst(x, y, z, n, colors, sp) { for (var i = 0; i < n; i++) emit(x, y, z, rnd(sp), Math.random() * sp + 2, rnd(sp), 0.6 + Math.random() * 0.6, 0.25 + Math.random() * 0.35, colors[i % colors.length], 12); }
  function stepParts(dt) { parts.forEach(function (p, i) { if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3; } } var s = p.l > 0 ? p.s * Math.min(1, p.l / p.L * 1.6) : 0; M4.compose(V3.set(p.x || 0, p.y || 0, p.z || 0), QT, SC.set(s, s, s)); pm.setMatrixAt(i, M4); }); pm.instanceMatrix.needsUpdate = true; }

  // ---- レイアウト ----
  function layout() { var w = window.innerWidth, h = window.innerHeight; if (w / h > 9 / 16) { AH = h; AW = Math.round(h * 9 / 16); } else { AW = w; AH = Math.min(h, Math.round(w * 16 / 9)); if (h / w < 2.3) AH = h; } app.style.width = AW + 'px'; app.style.height = AH + 'px'; renderer.setSize(AW, AH, false); cam.aspect = AW / AH; cam.updateProjectionMatrix(); app.style.fontSize = AW / 24 + 'px'; placeStick(); }
  // ---- 入力 ----
  var stick = $('stick'), knob = $('knob'), drag = null, swipe = null, keys = {};
  function placeStick(x, y) { if (x === undefined) { x = AW * 0.24; y = AH - AW * 0.25; } stick.style.left = x + 'px'; stick.style.top = y + 'px'; }
  function setKnob(x, y) { knob.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
  app.addEventListener('pointerdown', function (e) {
    SFX.init(); if (e.target.closest && e.target.closest('button')) return;
    if (g.phase !== 'play') return; var r = app.getBoundingClientRect();
    if (cut) { var onStick = L.inStick(e.clientX - r.left, e.clientY - r.top, AW, AH); if (cut.t >= CUT_GUARD) closeCut(); if (!onStick) { e.preventDefault(); return; } }   // カットイン中：タップで閉じる。スティック領域ならそのまま操作開始
    if (!L.inStick(e.clientX - r.left, e.clientY - r.top, AW, AH)) {      // v2 スティック領域の外：向きだけ変えるスワイプ
      if (swipe) return; e.preventDefault(); swipe = { id: e.pointerId, x: e.clientX }; try { app.setPointerCapture(e.pointerId); } catch (_) { } return;
    }
    if (drag) return; e.preventDefault();
    drag = { id: e.pointerId, bx: e.clientX - r.left, by: e.clientY - r.top, x: 0, y: 0 }; try { app.setPointerCapture(e.pointerId); } catch (_) { }
    placeStick(drag.bx, drag.by); stick.classList.remove('idle'); setKnob(0, 0);
  });
  window.addEventListener('pointermove', function (e) {
    if (swipe && e.pointerId === swipe.id) { var sa = L.swipeAngle(e.clientX - swipe.x, AW); swipe.x = e.clientX; if (!cut && g.turn(sa)) camS.lag += sa; return; }
    if (!drag || e.pointerId !== drag.id) return; var r = app.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, dx = x - drag.bx, dy = y - drag.by, l = Math.hypot(dx, dy), MAX = 56;
    if (l > MAX + 22) { var k = (l - MAX - 22) / l; drag.bx += dx * k; drag.by += dy * k; placeStick(drag.bx, drag.by); dx = x - drag.bx; dy = y - drag.by; l = Math.hypot(dx, dy); }
    drag.x = dx; drag.y = dy; var c = Math.min(1, MAX / (l || 1)); setKnob(dx * c, dy * c);
  });
  function endDrag(e) { if (swipe && (!e || e.pointerId === swipe.id)) swipe = null; if (drag && (!e || e.pointerId === drag.id)) { drag = null; setKnob(0, 0); stick.classList.add('idle'); placeStick(); } }
  window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag); window.addEventListener('blur', function () { endDrag(); keys = {}; });
  ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'contextmenu'].forEach(function (n) { document.addEventListener(n, function (e) { if (!(e.target.closest && e.target.closest('button'))) e.preventDefault(); if (n === 'touchend') SFX.init(); }, { passive: false }); });
  window.addEventListener('keydown', function (e) { keys[e.code] = true; if (cut && /^(Enter|Space)$/.test(e.code) && !e.repeat && cut.t >= CUT_GUARD) closeCut(); if (/^Arrow|Space/.test(e.code)) e.preventDefault(); if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && g.phase !== 'play') { SFX.init(); if (g.phase === 'title' || g.phase === 'over' || g.phase === 'clear') begin(); } });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { endDrag(); keys = {}; SFX.suspend(); } else { SFX.resume(); last = 0; } });
  function readInput() {
    var x = 0, y = 0;
    if (drag) { if (Math.hypot(drag.x, drag.y) > 9) { x = drag.x; y = drag.y; } }
    else { x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); }
    if (!x && !y) return null; var l = Math.hypot(x, y); x /= l; y /= l;
    // カメラ基準：前 = (sin yaw, cos yaw)、右 = (-cos yaw, sin yaw)
    // スワイプ直後でカメラが回り込み中でも、回り込み終えた後のカメラを基準にする
    var s = Math.sin(camS.yaw + camS.lag), c = Math.cos(camS.yaw + camS.lag); return { x: s * -y - c * x, z: c * -y + s * x };
  }
  // ---- UI ----
  var best = 0; try { best = +localStorage.getItem('shiwasuMonkBest') || 0; } catch (_) { }
  for (i = 0; i < 3; i++) $('lives').innerHTML += '<svg viewBox="0 0 28 26"><path d="M14 25C4 17 1 12.500 1 8.200 1 4 4.200 1 8 1c2.600 0 4.800 1.400 6 3.600C15.200 2.400 17.400 1 20 1c3.800 0 7 3 7 7.200 0 4.300-3 8.800-13 16.800z" fill="#ff3247" stroke="#fff" stroke-width="2"/></svg>';
  function show(id) { ['title', 'over', 'clear'].forEach(function (k) { $(k).classList.toggle('hide', k !== id); }); $('hud').classList.toggle('hide', !!id); $('mute').classList.toggle('top', !!id); $('bestT').textContent = best ? 'ベスト ' + L.fmt(best) : ''; }
  function anim(el) { el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
  function telop(name, main, sub, color, long) { $('tn').textContent = name; $('tn').style.display = name ? '' : 'none'; $('tn').style.background = color; $('tn').style.color = color === '#ffe24d' ? '#3a1a08' : '#fff'; $('tm').textContent = main; $('tm').style.fontSize = Math.min(50, AW * 0.92 / main.length) + 'px'; $('ts').textContent = sub; $('telop').classList.toggle('long', !!long); $('telop').classList.remove('cut'); anim($('telop')); }
  // ---- v3 達成イラストのカットイン ----
  // イラストがあるミッションだけ。表示中は tick() が g.step を呼ばないので、タイマー・移動・障害物が全部止まる
  var CUT_T = 2.5, CUT_GUARD = 0.25, cut = null, art = {};   // CUT_GUARD：到着の瞬間に触れていた指で即閉じないための猶予（秒）
  L.MISSIONS.forEach(function (m) { if (!CLEAR_ART[m.id]) return; var im = new Image(); im.decoding = 'sync'; im.draggable = false; im.alt = ''; im.src = CLEAR_ART[m.id]; $('photo').appendChild(im); art[m.id] = im; });
  function openCut(m) {                           // 戻り値＝表示したか（絵が無い・読めないときは false → 従来のテロップ）
    var im = art[m.id]; if (!im || !im.complete || !im.naturalWidth) return false;
    cut = { t: 0, id: m.id, after: null }; im.classList.add('on'); $('cutin').classList.remove('hide'); $('snap').appendChild($('telop')); $('telop').classList.add('cut'); anim($('telop')); return true;
  }
  function closeCut(quiet) {
    if (!cut) return; var c = cut; cut = null; art[c.id].classList.remove('on'); $('cutin').classList.add('hide'); $('telop').classList.remove('show', 'cut'); $('hud').insertBefore($('telop'), stick); if (c.after && !quiet) c.after();
  }
  function begin() {
    closeCut(true);
    g.start(); endDrag(); show(null); camS.yaw = g.m.a; camS.fx = g.m.x; camS.fz = g.m.z; camS.lift = 0; camS.short = 1; camS.snap = true; camS.lag = 0; shake = 0; resetVis(); SFX.bgm(true);
  }
  function resetVis() { town.pillars.forEach(function (p) { p.g.visible = true; }); town.bellP.g.visible = false; monk.root.visible = true; parts.forEach(function (p) { p.l = 0; }); red = 0; $('telop').classList.remove('show'); $('ouch').classList.remove('show'); town.log.rotation.x = 0; town.bell.rotation.x = 0; }
  $('startBtn').addEventListener('click', function () { SFX.init(); begin(); }); $('retryBtn').addEventListener('click', function () { SFX.init(); begin(); }); $('againBtn').addEventListener('click', function () { SFX.init(); begin(); });
  // 音の ON/OFF：ボタンか M キー。設定は localStorage に保存し、次に開いたときも引き継ぐ
  var muted = false; try { muted = localStorage.getItem('shiwasuMonkMute') === '1'; } catch (_) { }
  function setMute(v) { muted = v; SFX.mute(v); $('muteT').textContent = v ? '音 OFF' : '音 ON'; $('mute').classList.toggle('off', v); $('mute').setAttribute('aria-pressed', String(v)); try { localStorage.setItem('shiwasuMonkMute', v ? '1' : '0'); } catch (_) { } }
  setMute(muted); $('mute').addEventListener('click', function (e) { setMute(!muted); e.currentTarget.blur(); });
  window.addEventListener('keydown', function (e) { if (e.code === 'KeyM' && !e.repeat && !cut) setMute(!muted); });

  // ---- ミニマップ（北が上） ----
  // v4：格子の通り。自分の印は大きな矢印（白縁＋紺の外縁）、脈打つリング、向いている方向の扇形
  var mcv = $('map'), mc = mcv.getContext('2d'), MS = mcv.width, U = MS / 260, mk = MS / (2 * (L.OUT + 12)), base = document.createElement('canvas'); base.width = base.height = MS;
  function mp(x) { return MS / 2 + x * mk; }
  (function () {
    var x = base.getContext('2d'), H = C.H, R = C.ROAD; x.fillStyle = '#e9dfc6'; x.fillRect(0, 0, MS, MS);
    x.fillStyle = '#8d939b'; L.LINES.forEach(function (v) { x.fillRect(mp(v - R), mp(-H - R), 2 * R * mk, (2 * H + 2 * R) * mk); x.fillRect(mp(-H - R), mp(v - R), (2 * H + 2 * R) * mk, 2 * R * mk); });
    x.fillStyle = '#c3ae86'; L.PIECES.forEach(function (p) { x.beginPath(); p.pts.forEach(function (q, i) { i ? x.lineTo(mp(q.x), mp(q.z)) : x.moveTo(mp(q.x), mp(q.z)); }); x.fill(); });
    x.fillStyle = '#e6dcc0'; x.fillRect(mp(-30), mp(-30), 60 * mk, 60 * mk);
  })();
  function drawMap(t) {
    mc.drawImage(base, 0, 0); mc.textAlign = 'center'; mc.textBaseline = 'middle';
    var all = g.count === 8; mc.save(); mc.translate(MS / 2, MS / 2); mc.scale(U, U); mc.fillStyle = all ? '#ffb300' : '#a3321f'; if (all) { var k = 1.2 + Math.sin(t * 8) * 0.25; mc.scale(k, k); } mc.beginPath(); mc.arc(0, 0, 17, 0, 7); mc.fill(); mc.fillStyle = '#fff'; mc.font = '900 22px sans-serif'; mc.fillText('寺', 0, 1); mc.restore();
    drawMe(mp(g.m.x), mp(g.m.z), g.m.a, t, 'fan');   // 扇形はミッションの印の下
    L.MISSIONS.forEach(function (m, i) { var x = mp(m.x), y = mp(m.z); mc.beginPath(); mc.arc(x, y, (g.done[i] ? 6 : 13) * U, 0, 7); mc.fillStyle = g.done[i] ? '#9a948a' : m.color; mc.fill(); if (!g.done[i]) { mc.lineWidth = 4 * U; mc.strokeStyle = '#fff'; mc.stroke(); mc.lineWidth = 1.5 * U; mc.strokeStyle = '#3a1a08'; mc.beginPath(); mc.arc(x, y, 15 * U, 0, 7); mc.stroke(); } });
    drawMe(mp(g.m.x), mp(g.m.z), g.m.a, t, 'marker');
  }
  function drawMe(px, py, a, t, part) {   // part：'fan'＝扇形だけ、'marker'＝リングと矢印だけ、省略＝全部
    mc.save(); mc.translate(px, py); mc.scale(U, U);
    var fw = Math.atan2(Math.sin(a), Math.cos(a)), dir = Math.PI / 2 - fw;      // 向き a（(sin a, cos a)＝東・南が +）をキャンバスの角度へ
    // 視線の扇形（向いている方向）
    var gr = mc.createRadialGradient(0, 0, 10, 0, 0, 70); gr.addColorStop(0, 'rgba(255,90,0,.8)'); gr.addColorStop(0.6, 'rgba(255,140,0,.45)'); gr.addColorStop(1, 'rgba(255,170,0,0)');
    if (part !== 'marker') { mc.beginPath(); mc.moveTo(0, 0); mc.arc(0, 0, 70, dir - 0.6, dir + 0.6); mc.closePath(); mc.fillStyle = gr; mc.fill(); }
    if (part === 'fan') { mc.restore(); return; }
    // 脈打つリング（1.1 秒周期で広がって消える）×2
    for (var k = 0; k < 2; k++) { var ph = (t / 1.1 + k * 0.5) % 1, r = 15 + ph * 30; mc.beginPath(); mc.arc(0, 0, r, 0, 7); mc.lineWidth = 8 * (1 - ph) + 2; mc.strokeStyle = 'rgba(255,255,255,' + (0.95 * (1 - ph)).toFixed(3) + ')'; mc.stroke(); mc.lineWidth = 3.5 * (1 - ph) + 0.8; mc.strokeStyle = 'rgba(255,61,0,' + (0.9 * (1 - ph)).toFixed(3) + ')'; mc.stroke(); }
    // 台座（紺の縁の白丸）＋矢印（オレンジ、白縁、紺の外縁）
    mc.beginPath(); mc.arc(0, 0, 14, 0, 7); mc.fillStyle = '#fff'; mc.fill(); mc.lineWidth = 3; mc.strokeStyle = '#13213f'; mc.stroke();
    mc.rotate(dir + Math.PI / 2); mc.beginPath(); mc.moveTo(0, -27); mc.lineTo(17, 15); mc.lineTo(0, 7); mc.lineTo(-17, 15); mc.closePath(); mc.lineJoin = 'round';
    mc.lineWidth = 10; mc.strokeStyle = '#13213f'; mc.stroke(); mc.lineWidth = 5.5; mc.strokeStyle = '#fff'; mc.stroke(); mc.fillStyle = '#ff3d00'; mc.fill();
    mc.restore();
  }

  // ---- カメラ ----
  var LAGR = 4.5, camS = { lag: 0, yaw: 0, fx: 0, fz: 0, lift: 0, short: 1, snap: true }, shake = 0, red = 0, slow = 0, CAMD = 6.1, CAMH = 3.8, look = new T.Vector3(), tmp = new T.Vector3();
  function camPlay(dt) {
    var m = g.m, df = L.wrap(m.a + m.turn - camS.yaw - camS.lag), moving = m.state === 'run' && m.v > 1, r = moving ? (Math.abs(df) > 2.3 ? 0.7 : 2.1) : 0.5; if (m.state !== 'run') r = 0;
    var lg = camS.lag * (1 - Math.exp(-LAGR * dt)); camS.lag = Math.abs(camS.lag) < 1e-4 ? 0 : camS.lag - lg;   // v2 スワイプぶんの回り込み（lag＝まだ回り込んでいない角度）
    camS.yaw = L.wrap(camS.yaw + lg + df * (1 - Math.exp(-r * dt)));
    var k = camS.snap ? 1 : 1 - Math.exp(-9 * dt); camS.fx += (m.x - camS.fx) * k; camS.fz += (m.z - camS.fz) * k;
    var s = Math.sin(camS.yaw), c = Math.cos(camS.yaw), cx = camS.fx - s * CAMD, cz = camS.fz - c * CAMD, o = L.occlude(m.x, m.z, cx, cz), lift = 0, sh = 1;
    if (o) { var need = 1.6 + (o.h + 0.9 - 1.6) / Math.max(0.05, o.t); if (need <= 11) lift = Math.max(0, need - CAMH); else { sh = Math.max(0.42, o.t * 0.92); lift = 1.8 + (1 - sh) * 3; } }
    camS.lift += (lift - camS.lift) * (camS.snap ? 1 : 1 - Math.exp(-(lift > camS.lift ? 9 : 2.2) * dt)); camS.short += (sh - camS.short) * (camS.snap ? 1 : 1 - Math.exp(-(sh < camS.short ? 12 : 2.2) * dt)); camS.snap = false;
    var D = CAMD * camS.short, px = camS.fx - s * D, pz = camS.fz - c * D, py = CAMH + camS.lift + m.y * 0.4, HB = L.HALL;
    if (px > HB.x0 - 3.4 && px < HB.x1 + 3.4 && pz > HB.z0 - 3.1 && pz < HB.z1 + 3.1) py = Math.min(py, 4.6);   // v4：本堂の軒（高さ 5.1m〜）の下ではカメラを軒より低く（屋根の中に入らない）
    cam.position.set(px, py, pz); look.set(camS.fx + s * 3.4, 1.55, camS.fz + c * 3.4);
    if (shake > 0) { cam.position.x += rnd(shake * 0.3); cam.position.y += rnd(shake * 0.3); look.x += rnd(shake * 0.15); }
    cam.lookAt(look);
  }
  // ---- 1 フレーム ----
  var t = 0, last = 0, titleZ = 60, bellHit = 0, TITLE_X = L.LINES[3];   // v4：タイトルは南北の通り x=42 を走る
  function frame(now) { requestAnimationFrame(frame); if (api && api.manual) return; var dt = last ? Math.min(0.25, (now - last) / 1000) : 1 / 60; last = now; tick(dt); }
  function tick(dt) {
    if (cut) { cut.t += dt; if (cut.t >= CUT_T) closeCut(); return; }
    t += dt; var input = g.phase === 'play' ? readInput() : null; if (api && api.bot && g.phase === 'play') input = api.bot(g);
    g.step(dt, input); handle();
    var m = g.m, st = { v: m.v / C.SPEED, state: m.state, t: m.st, y: m.y, swing: 0 };
    if (g.phase === 'title') {
      titleZ += 11 * dt; if (titleZ > 140) titleZ = 52; st.state = 'run'; st.v = 1; monk.root.position.set(TITLE_X, 0, titleZ); monk.root.rotation.y = 0; monk.root.visible = true;
      var sway = Math.sin(t * 0.5) * 0.35; cam.position.set(TITLE_X + 1.7 + sway, 1.7, titleZ + 5.0); cam.lookAt(TITLE_X + 0.05, 0.92, titleZ);
    } else if (g.phase === 'goal' || g.phase === 'clear') {
      var B = L.BELL, gt = g.phase === 'goal' ? g.phaseT : C.GOAL_T + g.phaseT, cyc = gt < 1 ? gt : 1 + (gt - 1) % 5, sw = 0;
      if (gt < 1) sw = Math.sin(Math.min(1, gt / 0.75) * Math.PI / 2) * (gt < 0.75 ? 1 : 1 - (gt - 0.75) / 0.25 * 1.1); else { var q = cyc - 1; sw = q < 3.6 ? -0.1 * Math.exp(-q * 2) * Math.cos(q * 5) : q < 4.6 ? Math.sin((q - 3.6) * Math.PI / 2) : 1 - (q - 4.6) / 0.4 * 1.1; }
      town.log.rotation.x = -sw * 0.5; var hits = gt < 1 ? 0 : 1 + Math.floor((gt - 1) / 5); if (hits > bellHit) { bellHit = hits; SFX.bell(); burst(B.x, 2.8, B.z + 0.9, 14, ['#ffe45c', '#ffb300', '#ffffff'], 4); shake = 0.5; }
      town.bell.rotation.x = gt > 1 ? -0.1 * Math.exp(-(cyc - 1) * 1.1) * Math.cos((cyc - 1) * 5) : 0;
      st.state = 'bell'; st.swing = sw; st.y = 0; monk.root.position.set(B.x + 0.55, 0.6, B.z + 2.15); monk.root.rotation.y = Math.PI; monk.root.visible = true;
      var sx = Math.sin(t * 0.3) * 0.25, up = g.phase === 'clear' ? Math.min(1, g.phaseT * 2) : 0; cam.position.set(B.x + 8.2, 2.3, B.z - 3.0 + sx); if (shake > 0) cam.position.y += rnd(shake * 0.15); cam.lookAt(B.x + 0.1, 2.2 - up * 1.1, B.z + 1.25);
    } else {
      monk.root.position.set(m.x, 0, m.z); monk.root.rotation.y = m.a; if (m.state !== 'run' || g.invuln <= 0) monk.root.visible = true; else monk.root.visible = Math.floor(t * 14) % 2 === 0;
      camPlay(dt);
    }
    var stp = monk.update(dt, st), mr = monk.root.position;
    if (stp && (g.phase === 'play' || g.phase === 'title')) { if (g.phase === 'play') SFX.step(stp === 2); var an = monk.root.rotation.y; emit(mr.x + rnd(0.2), 0.15, mr.z + rnd(0.2), -Math.sin(an) * 2 + rnd(1), 1.5, -Math.cos(an) * 2 + rnd(1), 0.4, 0.55, '#f1e4c8', 2); emit(mr.x + rnd(0.3), 2.5, mr.z, rnd(2.4) - Math.sin(an) * 2, 2.6, rnd(2.4) - Math.cos(an) * 2, 0.5, 0.3, '#bfe9ff', 9); }
    if (m.state === 'hassle' && g.phase !== 'title') { for (var i = 0; i < 2; i++) emit(m.x + rnd(0.9), 0.4 + Math.random() * 1.4, m.z + rnd(0.9), rnd(3), 1.5, rnd(3), 0.35, 0.95, i ? '#f5ecd8' : '#d8cbb0', 1); }
    g.dogs.forEach(function (d, i) { dogs[i].root.visible = near(d, 130); dogs[i].update(dt, d, t + i); });
    g.punks.forEach(function (p, i) { punks[i].root.visible = near(p, 150); punks[i].update(dt, p, t + i); });
    g.cars.forEach(function (c, i) { cars[i].root.visible = near(c, 260) && !(g.phase === 'title' && Math.hypot(c.x - cam.position.x, c.z - cam.position.z) < 5); cars[i].update(c); });
    stepParts(dt); town.update(t, cam.position); town.sky.position.copy(cam.position);
    shake = Math.max(0, shake - dt * 1.6); red = Math.max(0, red - dt * 1.8); $('red').style.opacity = red;
    if (g.phase === 'play' || g.phase === 'dying' || g.phase === 'goal') hud(dt);
    renderer.render(scene, cam);
  }
  function near(o, d) { return Math.hypot(o.x - cam.position.x, o.z - cam.position.z) < d; }
  var hudT = '';
  function hud() {
    var s = L.fmt(g.time); if (s !== hudT) { $('time').textContent = s; hudT = s; }
    var h = $('lives').children; for (var i = 0; i < 3; i++) h[i].classList.toggle('lost', i >= g.lives); $('lives').classList.toggle('blink', g.invuln > 0 && g.phase === 'play'); $('cnt').textContent = g.count; drawMap(t);
    // 画面外から来る車の警告
    var w = [0, 0, 0]; if (g.phase === 'play') g.cars.forEach(function (c) {
      var rx = g.m.x - c.x, rz = g.m.z - c.z, d = Math.hypot(rx, rz); if (d > 34) return; var al = rx * c.dx + rz * c.dz, la = Math.abs(rx * c.dz - rz * c.dx); if (al < -1 || la > 7) return;
      tmp.set(c.x, 1, c.z).project(cam); var v = -(c.x - cam.position.x) * Math.sin(camS.yaw) - (c.z - cam.position.z) * Math.cos(camS.yaw); if (v < 0 && Math.abs(tmp.x) < 0.95) return;
      var side = (c.x - g.m.x) * -Math.cos(camS.yaw) + (c.z - g.m.z) * Math.sin(camS.yaw), fw = (c.x - g.m.x) * Math.sin(camS.yaw) + (c.z - g.m.z) * Math.cos(camS.yaw), k = Math.abs(side) < -fw ? 2 : side < 0 ? 0 : 1; w[k] = Math.max(w[k], 1 - d / 44);
    });
    ['wL', 'wR', 'wB'].forEach(function (id, k) { $(id).style.opacity = w[k] ? (0.45 + 0.55 * Math.abs(Math.sin(t * 12))) : 0; });
  }
  function dist(e) { return Math.hypot(e.x - g.m.x, e.z - g.m.z); }
  function handle() {
    var evs = g.events.splice(0); if (pev) evs.forEach(function (e) { pev.push(Object.assign({ id: e.type === 'mission' ? L.MISSIONS[e.i].id : undefined }, e)); });
    evs.forEach(function (e) {
      if (e.type === 'start') SFX.start();
      else if (e.type === 'mission') { var m = L.MISSIONS[e.i]; SFX.mission(m.id); town.pillars[e.i].g.visible = false; telop(m.name, '煩悩達成！', e.count + ' / 8', m.color); burst(g.m.x, 1.6, g.m.z, 34, [m.color, '#ffffff', '#ffe45c'], 6); openCut(m); }   // 紙吹雪は止まった状態で待ち、閉じると舞う
      else if (e.type === 'allDone') { var fin = function () { SFX.allDone(); telop('八つの煩悩、完遂', '煩悩達成！', '寺に戻って鐘を撞け！', '#c2281a', true); }; town.bellP.g.visible = true; if (cut) cut.after = fin; else fin(); }
      else if (e.type === 'hit') { SFX.hit(e.kind); shake = e.kind === 'car' ? 1.2 : 0.7; red = 0.85; $('ouch').textContent = { car: 'ドーン！！', dog: 'ガブッ！！', punk: '絡まれた！' }[e.kind]; anim($('ouch')); burst(g.m.x, 1.4, g.m.z, 18, ['#ffe45c', '#ff7a2e', '#ffffff'], 6); }
      else if (e.type === 'horn') { var d = dist(e); if (d < 70) SFX.horn(Math.max(0.15, 1 - d / 75)); }
      else if (e.type === 'bark') { if (dist(e) < 40) SFX.bark(); }
      else if (e.type === 'punk') { if (dist(e) < 40) SFX.punk(); }
      else if (e.type === 'dying') { SFX.bgm(false); }
      else if (e.type === 'over') { SFX.over(); $('oCnt').textContent = g.count; $('oTime').textContent = L.fmt(g.time); endDrag(); show('over'); }
      else if (e.type === 'goal') { SFX.bgm(false); town.bellP.g.visible = false; bellHit = 0; endDrag(); hud(); $('hud').classList.add('hide'); }
      else if (e.type === 'clear') {
        var nb = !best || e.time < best; if (nb) { best = e.time; try { localStorage.setItem('shiwasuMonkBest', String(best)); } catch (_) { } }
        $('rTime').textContent = L.fmt(e.time); $('rank').textContent = e.rank; $('rBest').textContent = nb ? 'ベスト更新！' : 'ベスト ' + L.fmt(best); show('clear');
      }
    });
  }
  window.addEventListener('resize', layout); layout(); show('title'); resetVis();
  var api = null;
  if (DEBUG) { api = window.__game = { g: g, L: L, manual: false, bot: null, tick: tick, cam: cam, camS: camS, monk: monk, scene: scene, renderer: renderer, SFX: SFX, begin: begin, closeCut: closeCut, drawMe: drawMe, mapK: function () { return { MS: MS, mk: mk }; }, cut: function () { return cut && { id: cut.id, t: cut.t }; },
    advance: function (sec, f) { f = f || 1 / 30; for (var n = Math.round(sec / f); n > 0; n--) tick(f); },
    skip: function (sec) { var r = renderer.render; renderer.render = function () { }; this.advance(sec); renderer.render = r; tick(1e-4); },
    state: function () { return { phase: g.phase, time: g.time, lives: g.lives, count: g.count, x: g.m.x, z: g.m.z, a: g.m.a, v: g.m.v, st: g.m.state, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; } }; }
  // ---- 告知動画の撮影用（?promo=1 のときだけ。tools/promo/ の record.mjs が 1 コマずつ進める）----
  // 遊び方・見た目は変えない。移動は本物と同じ api.bot の経路（tests と共通）で入れ、そのときはスティックの絵も同じ向きに動かす
  if (PROMO) {
    if (!api) api = { manual: false, bot: null };
    var lastIn = null;
    window.__game = {
      manual: function (on) { api.manual = !!on; last = 0; },
      step: function (dt) {
        tick(dt); if (cut) renderer.render(scene, cam);   // カットイン中は tick が描かないので、ここで描く
        if (api.bot && lastIn && g.phase === 'play' && !cut) {
          var sx = -lastIn.x * Math.cos(camS.yaw) + lastIn.z * Math.sin(camS.yaw), fw = lastIn.x * Math.sin(camS.yaw) + lastIn.z * Math.cos(camS.yaw), l = Math.hypot(sx, fw) || 1;
          stick.classList.remove('idle'); setKnob(sx / l * 44, -fw / l * 44);
        } else if (!drag) { stick.classList.add('idle'); setKnob(0, 0); }
      },
      state: function () { return { phase: g.phase, time: g.time, count: g.count, lives: g.lives, x: g.m.x, z: g.m.z, a: g.m.a, st: g.m.state, invuln: g.invuln, cut: cut ? cut.id : null }; },
      start: function () { begin(); },
      closeCut: closeCut,
      setBot: function (f) { api.bot = f ? function (gg) { lastIn = f(gg); return lastIn; } : null; lastIn = null; },
      g: g, L: L, camS: camS,
      drainEvents: function () { var e = pev; pev = []; return e; },
      audio: { capture: SFX.capture, drain: SFX.drain, render: SFX.render }
    };
  }
  requestAnimationFrame(frame);
})();
