// v4 テスト共通：2m 格子の A*（二分ヒープ）。Node では require、ブラウザでは文字列で注入して makeRouter(L) を呼ぶ
function makeRouter(L) {
  const P = 2, M = Math.floor(L.OUT / P), W = 2 * M + 1, free = new Uint8Array(W * W);
  for (let i = 0; i < W; i++) for (let j = 0; j < W; j++) free[i * W + j] = L.isFree((j - M) * P, (i - M) * P, 1.0) ? 1 : 0;
  const cell = p => { let bi = -1, bd = 1e9; const cx = Math.round(p.x / P) + M, cz = Math.round(p.z / P) + M; for (let r = 0; r < 6 && bi < 0; r++) for (let i = Math.max(0, cz - r); i <= Math.min(W - 1, cz + r); i++) for (let j = Math.max(0, cx - r); j <= Math.min(W - 1, cx + r); j++) { const n = i * W + j; if (!free[n]) continue; const d = Math.hypot((j - M) * P - p.x, (i - M) * P - p.z); if (d < bd) { bd = d; bi = n; } } return bi; };
  return function route(a, b, allow) {
    const s = cell(a), e = cell(b), dist = new Float64Array(W * W).fill(1e18), from = new Int32Array(W * W).fill(-1), ex = e % W, ez = Math.floor(e / W);
    const h = []; const push = (f, n) => { h.push([f, n]); let i = h.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (h[q][0] <= h[i][0]) break; [h[q], h[i]] = [h[i], h[q]]; i = q; } };
    const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
    dist[s] = 0; push(0, s);
    while (h.length) {
      const [f, c] = pop(); if (c === e) break; const x = c % W, z = Math.floor(c / W); if (f - Math.hypot(x - ex, z - ez) > dist[c] + 1e-9) continue;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { if (!dx && !dz) continue; const X = x + dx, Z = z + dz, n = Z * W + X; if (X < 0 || Z < 0 || X >= W || Z >= W || !free[n]) continue; if (dx && dz && (!free[z * W + X] || !free[Z * W + x])) continue; if (allow && !allow((X - M) * P, (Z - M) * P)) continue; const d = dist[c] + Math.hypot(dx, dz); if (d < dist[n] - 1e-9) { dist[n] = d; from[n] = c; push(d + Math.hypot(X - ex, Z - ez), n); } }
    }
    const out = []; for (let c = e; c >= 0; c = from[c]) out.push({ x: (c % W - M) * P, z: (Math.floor(c / W) - M) * P }); return out.reverse();
  };
}
if (typeof module !== 'undefined') module.exports = makeRouter;
