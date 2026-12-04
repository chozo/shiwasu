// WebAudio 合成のみ（音声ファイルなし）
var SFX = (function () {
  'use strict';
  var ac = null, master, sfx, bgmG, nb, muted = false, bgmOn = false, nextT = 0, step = 0, timer = 0;
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume(); return; }
    var Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    ac = new Ctx(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.8;
    var comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
    sfx = ac.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
    bgmG = ac.createGain(); bgmG.gain.value = 0.3; bgmG.connect(master);
    nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); var d = nb.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (ac.state !== 'running') ac.resume();
  }
  function env(g, t, a, v, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(f, t, d, type, v, f2, out) {
    var o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    env(g, t, 0.004, v, d); o.connect(g); g.connect(out || sfx); o.start(t); o.stop(t + d + 0.05);
  }
  function noise(t, d, type, f, q, v, f2, out) {
    var s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q;
    env(g, t, 0.003, v, d); s.connect(b); b.connect(g); g.connect(out || sfx); s.start(t, Math.random()); s.stop(t + d + 0.05);
  }
  function R(a, b) { return a + Math.random() * (b - a); }
  var M = {
    pachinko: function (t) { for (var i = 0; i < 46; i++) tone(R(2600, 5600), t + i * 0.026 + R(0, 0.02), 0.05, 'triangle', 0.16); noise(t, 1.2, 'highpass', 5000, 1, 0.12); [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, t + 0.1 + i * 0.09, 0.12, 'square', 0.1); }); },
    keiba: function (t) { [[392, 0, .14], [523, .16, .14], [659, .32, .14], [784, .48, .34], [659, .86, .12], [784, 1.0, .6]].forEach(function (n) { [1, 1.005, 0.5].forEach(function (k) { tone(n[0] * k, t + n[1], n[2] + 0.1, 'sawtooth', 0.09); }); }); for (var i = 0; i < 8; i++) tone(120, t + 1.1 + i * 0.07, 0.05, 'square', 0.1, 70); },
    snack: function (t) { [0, .1, .24, .5, .62].forEach(function (x, i) { tone([3100, 2500, 3600, 2800, 4100][i], t + x, 0.35, 'sine', 0.22); tone([5230, 4210, 6020, 4700, 6900][i], t + x, 0.15, 'sine', 0.09); }); noise(t + 0.3, 0.5, 'bandpass', 900, 3, 0.1, 1700); },
    cabaret: function (t) { [1047, 1319, 1568, 2093, 2637, 3136, 4186].forEach(function (f, i) { tone(f, t + i * 0.06, 0.5, 'triangle', 0.14); tone(f * 1.5, t + i * 0.06 + 0.4, 0.4, 'sine', 0.07); }); for (var i = 0; i < 16; i++) tone(R(4000, 8000), t + R(0.2, 1.1), 0.12, 'sine', 0.05); },
    mahjong: function (t) { [0, .16, .3, .42, .9].forEach(function (x, i) { var v = i === 4 ? 0.7 : 0.35; noise(t + x, 0.035, 'bandpass', R(2200, 3200), 2, v); tone(R(800, 1100), t + x, 0.04, 'triangle', v * 0.6, 500); }); for (var i = 0; i < 14; i++) noise(t + 0.5 + R(0, 0.3), 0.02, 'bandpass', R(2500, 4500), 3, 0.15); },
    yakiniku: function (t) { noise(t, 1.4, 'highpass', 3800, 0.7, 0.4, 6500); noise(t, 0.5, 'bandpass', 2200, 1, 0.3); for (var i = 0; i < 22; i++) noise(t + R(0.05, 1.2), 0.015, 'bandpass', R(1500, 6000), 4, 0.35); },
    karaoke: function (t) {
      var o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(2300, t + 0.45); l.frequency.value = 9; lg.gain.value = 60; l.connect(lg); lg.connect(o.frequency);
      env(g, t, 0.25, 0.2, 0.35); o.connect(g); g.connect(sfx); o.start(t); l.start(t); o.stop(t + 0.8); l.stop(t + 0.8);
      [[440, .7, .18], [523, .9, .18], [587, 1.1, .12], [523, 1.24, .5]].forEach(function (n) { tone(n[0], t + n[1], n[2] + 0.06, 'sawtooth', 0.12); tone(n[0] * 1.01, t + n[1], n[2] + 0.06, 'triangle', 0.15); });
    },
    arcade: function (t) { for (var i = 0; i < 12; i++) tone([523, 659, 784, 1047, 880, 1319][i % 6] * (i > 5 ? 1.5 : 1), t + i * 0.065, 0.055, 'square', 0.14); tone(300, t + 0.85, 0.35, 'square', 0.14, 1800); }
  };
  var PEN = [0, 2, 5, 7, 9, 12, 14];               // 陽音階系。旋律は自作の固定 16 音 ×2
  var MEL = [4, 4, 5, 3, 2, 3, 1, 2, 4, 5, 6, 5, 3, 1, 2, 0, 5, 5, 6, 4, 3, 4, 2, 3, 1, 2, 3, 4, 5, 3, 1, 0];
  function bgmTick() {
    if (!bgmOn || !ac) return;
    while (nextT < ac.currentTime + 0.25) {
      var s = step % 64, beat = 0.102;
      if (s % 2 === 0) { var n = MEL[(s / 2) % 32], f = 293.7 * Math.pow(2, PEN[n] / 12); tone(f, nextT, 0.16, 'sawtooth', 0.16, 0, bgmG); tone(f * 2, nextT, 0.06, 'square', 0.05, 0, bgmG); }
      if (s % 8 === 0 || s % 16 === 6) tone(130, nextT, 0.2, 'sine', 0.75, 52, bgmG);
      if (s % 8 === 4) { noise(nextT, 0.07, 'bandpass', 1500, 1, 0.3, 0, bgmG); }
      if (s % 4 === 2) tone(880, nextT, 0.03, 'triangle', 0.16, 760, bgmG);
      if (s % 8 === 0) tone([73.4, 73.4, 98, 110][(s >> 4) & 3], nextT, 0.3, 'triangle', 0.5, 0, bgmG);
      nextT += beat; step++;
    }
  }
  var api = {
    init: init,
    ready: function () { return !!ac; },
    info: function () { return { state: ac ? ac.state : 'none', time: ac ? ac.currentTime : 0, bgm: bgmOn, muted: muted, gain: master ? master.gain.value : null }; },
    mute: function (v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : 0.8, ac.currentTime, 0.02); },
    suspend: function () { if (ac && ac.state === 'running') ac.suspend(); },
    resume: function () { if (ac && ac.state !== 'running') ac.resume(); },
    bgm: function (on) { if (!ac) return; if (on && !bgmOn) { bgmOn = true; step = 0; nextT = ac.currentTime + 0.1; clearInterval(timer); timer = setInterval(bgmTick, 60); } else if (!on) { bgmOn = false; clearInterval(timer); } }
  };
  // 告知動画の撮影用（?promo=1）：capture 中は鳴らさずに呼び出しを記録し、render で任意の AudioContext（OfflineAudioContext）に同じ音を鳴らす
  var cap = false, capQ = [], FN = {};
  function def(name, f) { FN[name] = f; api[name] = function (a, b) { if (cap) { capQ.push({ name: name, args: [a, b] }); return; } if (ac) f(ac.currentTime + 0.01, a, b); }; }
  api.capture = function (on) { cap = !!on; if (!on) capQ = []; };
  api.drain = function () { var q = capQ; capQ = []; return q; };
  var rc = null;   // 書き出し先ごとの出力（マスター → コンプ → destination）
  api.render = function (ctx, name, args, when) {
    if (!FN[name]) return;
    if (!rc || rc.ctx !== ctx) {
      var m = ctx.createGain(); m.gain.value = 0.8; var cp = ctx.createDynamicsCompressor(); m.connect(cp); cp.connect(ctx.destination);
      var sg = ctx.createGain(); sg.gain.value = 0.9; sg.connect(m);
      var b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      rc = { ctx: ctx, sfx: sg, nb: b };
    }
    var keep = [ac, sfx, nb]; ac = ctx; sfx = rc.sfx; nb = rc.nb;
    try { FN[name](when, args && args[0], args && args[1]); } finally { ac = keep[0]; sfx = keep[1]; nb = keep[2]; }
  };
  def('mission', function (t, id) { M[id](t); tone(1320, t, 0.5, 'sine', 0.12); });
  def('step', function (t, alt) { tone(alt ? 520 : 430, t, 0.07, 'sine', 0.34, alt ? 440 : 360); tone(1300, t, 0.02, 'triangle', 0.08); });   // 木魚の足音
  def('horn', function (t, v, pan) { v = v === undefined ? 1 : v; [0, 0.2].forEach(function (x) { tone(415, t + x, 0.15, 'square', 0.13 * v); tone(523, t + x, 0.15, 'square', 0.13 * v); }); });
  def('bark', function (t) { [0, 0.17].forEach(function (x) { tone(620, t + x, 0.1, 'sawtooth', 0.28, 260); noise(t + x, 0.08, 'bandpass', 1200, 2, 0.25); }); });
  def('punk', function (t) { tone(140, t, 0.28, 'sawtooth', 0.28, 95); noise(t, 0.2, 'bandpass', 700, 3, 0.2); });
  def('hit', function (t, kind) {
    if (kind === 'car') { noise(t, 0.35, 'lowpass', 900, 1, 1, 120); tone(160, t, 0.4, 'sine', 0.9, 40); tone(300, t + 0.1, 0.8, 'triangle', 0.2, 1400); }
    else if (kind === 'punk') { for (var i = 0; i < 5; i++) { noise(t + i * 0.19, 0.09, 'lowpass', 1400, 1, 0.7); tone(180, t + i * 0.19, 0.1, 'sine', 0.5, 60); } }
    else { noise(t, 0.12, 'bandpass', 900, 1, 0.6); tone(330, t, 0.25, 'sawtooth', 0.22, 110); tone(120, t + 0.18, 0.25, 'sine', 0.8, 45); }
  });
  def('start', function (t) { tone(880, t, 0.9, 'sine', 0.35); tone(2420, t, 0.4, 'sine', 0.1); tone(130, t, 0.3, 'sine', 0.8, 50); });
  def('allDone', function (t) { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, t + 0.5 + i * 0.1, 0.5, 'triangle', 0.2); }); });
  def('bell', function (t) { [[86, .8, 6], [172, .5, 5], [207, .35, 4], [260, .3, 3.2], [346, .22, 2.4], [480, .15, 1.6], [735, .1, .9]].forEach(function (p) { tone(p[0], t, p[2], 'sine', p[1]); tone(p[0] * 1.006, t, p[2], 'sine', p[1] * 0.5); }); noise(t, 0.12, 'lowpass', 700, 1, 0.8); });
  def('over', function (t) { [392, 370, 349, 262].forEach(function (f, i) { tone(f, t + i * 0.24, 0.35, 'triangle', 0.3); }); tone(740, t + 1.1, 1.2, 'sine', 0.3); });
  return api;
})();
