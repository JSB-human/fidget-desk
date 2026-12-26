// 핀 그림판: 촘촘한 쇠핀 천 개를 손끝으로 눌러 자국을 낸다. 뒤집으면 눌린 자리가 솟아오른다
import { T, clamp, damp, lerp, rand, rbox, lathe, mesh, metal, plastic, wood, WOODS, contact, Spring } from './kit.js';

const GAP = .215, TOP = 1.5, LOW = .5, BASE = .34;
const LOOK = {
  steel: { pin: () => metal('#fff', .24), rim: () => wood({ ...WOODS.walnut, scale: .8, coat: .4 }), base: '#1b2226', hi: '#eef3f5', lo: '#5d7583', snd: 'tick', pitch: 1 },
  rainbow: { pin: () => plastic('#fff', { roughness: .3, clearcoat: .8, grain: false }), rim: () => plastic('#f6f2e8', { roughness: .35, clearcoat: .7 }), base: '#23313a', hue: true, snd: 'plastic', pitch: 1.9 },
  wood: { pin: () => plastic('#fff', { roughness: .62, clearcoat: .1 }), rim: () => wood({ ...WOODS.cherry, scale: .8, coat: .4 }), base: '#4a2a18', hi: '#f2d7a8', lo: '#a4663a', snd: 'wood', pitch: 2 },
  gold: { pin: () => metal('#fff', .2), rim: () => plastic('#16181b', { roughness: .3, clearcoat: .8 }), base: '#0d0e10', hi: '#ffd98a', lo: '#8a4f1c', snd: 'brass', pitch: 1.9 },
  glow: { pin: () => new T.MeshStandardMaterial({ color: '#fff', roughness: .5, emissive: '#fff', emissiveIntensity: 0 }), rim: () => plastic('#1a2130', { roughness: .4, clearcoat: .6 }), base: '#080b14', hi: '#24304e', lo: '#5ef2ff', snd: 'glass', pitch: 1.6, glow: true }
};
// 도장 모양은 작은 그림으로 그려 두고 핀 자리마다 읽는다
const DRAW = {
  hand(g) { g.lineCap = 'round'; g.lineWidth = 11; for (const [x, y, u, v] of [[30, 52, 17, 27], [40, 48, 34, 12], [51, 48, 52, 8], [62, 50, 69, 14], [70, 62, 87, 45]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); } g.beginPath(); g.ellipse(50, 67, 24, 24, 0, 0, 7); g.fill(); },
  heart(g) { g.beginPath(); g.moveTo(50, 88); g.bezierCurveTo(-8, 48, 14, 6, 50, 30); g.bezierCurveTo(86, 6, 108, 48, 50, 88); g.fill(); },
  star(g) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 21 : 47; g.lineTo(50 + Math.cos(a) * r, 52 + Math.sin(a) * r); } g.fill(); },
  cat(g) { g.beginPath(); g.moveTo(14, 8); g.lineTo(42, 28); g.lineTo(58, 28); g.lineTo(86, 8); g.lineTo(88, 56); g.ellipse(50, 58, 38, 32, 0, 0, Math.PI); g.fill(); g.globalCompositeOperation = 'destination-out'; for (const x of [34, 66]) { g.beginPath(); g.ellipse(x, 52, 6.5, 8, 0, 0, 7); g.fill(); } g.beginPath(); g.ellipse(50, 69, 6, 4.5, 0, 0, 7); g.fill(); }
};
const MASK = {};
function maskOf(k) {
  if (MASK[k]) return MASK[k];
  const c = document.createElement('canvas'); c.width = c.height = 100; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = g.strokeStyle = '#000'; DRAW[k](g);
  const d = g.getImageData(0, 0, 100, 100).data; return (MASK[k] = (x, y) => x >= 0 && y >= 0 && x < 100 && y < 100 && d[((y | 0) * 100 + (x | 0)) * 4 + 3] > 128);
}
const TOOLS = [['tip', '손끝'], ['palm', '손바닥'], ['hand', '손 모양'], ['heart', '하트'], ['star', '별'], ['cat', '고양이']];

export default (w) => {
  const land = w.aspect > 1, W = land ? clamp(5.4 * w.aspect, 6, 8.6) : 5.7, D = land ? 5.2 : 7;
  let look = LOOK.steel, tool = w.store.get('tool', 0) % TOOLS.length, flip = 0, wave = false, rise = 0, dirty = true, clicks = 0, busyT = 0;
  const cols = Math.floor((W - .5) / GAP), rows = Math.floor((D - .5) / (GAP * .866)), X = [], Z = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols - (r % 2); c++) { X.push((c - (cols - 1) / 2 + (r % 2) * .5) * GAP); Z.push((r - (rows - 1) / 2) * GAP * .866); }
  const N = X.length, h = new Float32Array(N).fill(1), to = new Float32Array(N).fill(1), rings = [];

  const board = new T.Group(); w.add(board);
  const baseM = new T.MeshStandardMaterial({ color: '#1b2226', roughness: .8 }), rim = [];
  board.add(mesh(rbox(W - .1, BASE, D - .1, .05, 1).translate(0, BASE / 2, 0), baseM));
  for (const [x, z, a, b] of [[0, -D / 2, W + .3, .3], [0, D / 2, W + .3, .3], [-W / 2, 0, .3, D - .3], [W / 2, 0, .3, D - .3]]) { const m = mesh(rbox(a, .95, b, .1, 3).translate(0, .475, 0), baseM, { pos: [x, 0, z] }); rim.push(m); board.add(m); }
  const sh = w.add(contact(W + 2.4, D + 2.4, .65));
  const pinG = lathe([[0, 0], [.03, -.004], [.066, -.022], [.088, -.06], [.09, -.12], [.055, -.15], [.055, -1.1]].reverse(), 9), pins = new T.InstancedMesh(pinG, LOOK.steel.pin(), N);
  pins.castShadow = pins.receiveShadow = true; pins.frustumCulled = false; board.add(pins); pins.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
  const M = pins.instanceMatrix.array; for (let i = 0; i < N; i++) { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1; M[i * 16 + 12] = X[i]; M[i * 16 + 14] = Z[i]; }
  const A = new T.Color(), B = new T.Color(), C = new T.Color(), rub = w.foley.rub([[0, 1, 1.6, 1], [0, 2.1, 3, .5]], .2), turn = new Spring(130, 17);
  function paint() {
    const c = pins.instanceColor.array; if (!look.hue) { A.set(look.hi); B.set(look.lo); }
    for (let i = 0; i < N; i++) { const k = h[i]; M[i * 16 + 13] = lerp(LOW, TOP, k); if (look.hue) C.setHSL(lerp(.94, .1, k) % 1, .82, .56); else C.copy(B).lerp(A, k); if (look.glow) C.multiplyScalar(1 + (1 - k) * 1.6); c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; }
    pins.instanceMatrix.needsUpdate = pins.instanceColor.needsUpdate = true;
  }
  const soft = () => { let n = 0; for (let i = 0; i < N; i++) if (to[i] < .55) n++; return n / N; };
  // 손끝이 지나간 만큼 핀이 내려간다. 내려간 개수만큼 소리가 난다
  function press(x, z, r, deep, pan, v) {
    let n = 0; for (let i = 0; i < N; i++) { const d = Math.hypot(X[i] - x, Z[i] - z) / r; if (d >= 1) continue; const q = 1 - deep * clamp((1 - d * d) * 1.5); if (q < to[i] - .02) { n += to[i] - q; to[i] = q; } }
    if (n > .4) { tickle(n, pan, v); w.store.use(Math.min(1, n * .04)); } return n;
  }
  function tickle(n, pan, v = .6) { const k = Math.min(4, 1 + n / 5 | 0); for (let i = 0; i < k; i++) { const at = i * rand(9, 18); setTimeout(() => { if (w.toy === api) w.foley.hit(look.snd, clamp(.2 + v * .4) * rand(.6, 1), { pan: pan + rand(-.1, .1), pitch: look.pitch * rand(.85, 1.2), buzz: !i }); }, at); } clicks += n; }
  function stamp(p) {
    const f = maskOf(TOOLS[tool][0]), q = p.at(TOP - .2), s = 3.3; let n = 0; const x = clamp(q.x, -W / 2 + 1.5, W / 2 - 1.5), z = clamp(q.z, -D / 2 + 1.5, D / 2 - 1.5);
    for (let i = 0; i < N; i++) if (f(((X[i] - x) / s + .5) * 100, ((Z[i] - z) / s + .5) * 100) && to[i] > .04) { to[i] = 0; n++; }
    if (n) { tickle(n, p.pan, .9); w.foley.hit('felt', .7, { pan: p.pan, pitch: 1.3 }); w.store.find('stamp'); w.store.use(3); }
  }
  function check() { if (!api.fullTold && soft() > .9) { api.fullTold = 1; w.store.find('all'); w.store.toast('핀을 모두 눌렀어요. 뒤집어 보세요'); w.store.use(10); } }
  const api = {
    keen: 6, frame: { w: W + .4, h: 1.4, d: D + .4, tilt: .42, fov: 22, key: [-.95, .95, -.75] },
    skins: [{ id: 'steel', name: '쇠핀', sw: 'radial-gradient(circle at 40% 35%,#fff 18%,#b9c7ce 40%,#4c6270)' }, { id: 'rainbow', name: '무지개', sw: 'linear-gradient(#ff9d2e,#ff4f7b 50%,#a14df0)' }, { id: 'wood', name: '나무못', sw: 'radial-gradient(circle at 40% 35%,#f8e2bb 20%,#dca86c 50%,#7e3b20)' }, { id: 'gold', name: '금핀', sw: 'radial-gradient(circle at 40% 35%,#fff0c4 18%,#e8b04c 45%,#5b3310)', need: 80 }, { id: 'glow', name: '야광', sw: 'radial-gradient(circle at 50% 50%,#d9ffff 14%,#5ef2ff 30%,#131a2e 58%)', need: 240 }],
    actions: [
      { id: 'tool', label: () => TOOLS[tool][1], run() { tool = (tool + 1) % TOOLS.length; w.store.set('tool', tool); w.foley.hit('latch', .4, { pitch: 1.4 }); } },
      { id: 'flip', label: '뒤집기', run() { if (flip) return; flip = .001; if (soft() > .04) w.store.find('relief'); w.foley.puff(500, .2, .4, 0, 1400, .9, true); w.store.use(2); } },
      { id: 'wave', label: '물결', on: () => wave, run() { wave = !wave; if (!wave) up(); else rings.length = 0; } },
      { id: 'up', label: '세우기', run() { wave = false; up(); w.store.sync(); } }
    ],
    setSkin(k) { look = LOOK[k]; pins.material.dispose(); pins.material = look.pin(); if (look.glow) { pins.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor * max(0., vColor.g - .35) * .9;'); }; pins.material.customProgramCacheKey = () => 'pinglow'; } const r = look.rim(); rim[0].material !== baseM && rim[0].material.dispose(); rim.forEach((m) => { m.material = r; }); baseM.color.set(look.base); dirty = true; },
    hint: [[-1.4, TOP, -.6], [0, TOP, .5], [1.4, TOP, -.6]],
    down(p) {
      if (flip) return; const q = p.at(TOP - .15); if (Math.abs(q.x) > W / 2 || Math.abs(q.z) > D / 2) { w.foley.hit('wood', .4 * p.force, { pan: p.pan }); return; } p.on = 1; p.q = q.clone(); if (wave) { rings.push([q.x, q.z, 0, p.force]); if (rings.length > 6) rings.shift(); tickle(6, p.pan, p.force); w.store.use(1); return; }
      if (tool > 1) { stamp(p); check(); return; } press(q.x, q.z, tool ? 1.35 : .62, .75, p.pan, p.force);
    },
    move(p) {
      if (flip) return; if (!p.on) { const q = p.at(TOP - .15); if (Math.abs(q.x) < W / 2 && Math.abs(q.z) < D / 2) api.down(p); return; } if (wave) { p.far = (p.far || 0) + Math.hypot(p.dx, p.dy); if (p.far > 46) { p.far = 0; const q = p.at(TOP - .15); rings.push([q.x, q.z, 0, .5]); if (rings.length > 6) rings.shift(); tickle(3, p.pan, .3); } return; }
      if (tool > 1) return; const v = new T.Vector3(); for (const [x, y] of p.path.splice(0)) { w.at(x, y, TOP - .15, v); const n = Math.max(1, Math.ceil(v.distanceTo(p.q) / .22)); for (let i = 1; i <= n; i++) press(lerp(p.q.x, v.x, i / n), lerp(p.q.z, v.z, i / n), tool ? 1.35 : .62, .92, p.pan, .4); p.q.copy(v); }
    },
    up(p) { if (p.on) check(); },
    shake() { up(); },
    key(e, on) { if (on && e.code === 'Space') { up(); e.preventDefault(); } },
    update(dt, t) {
      for (const p of w.pointers.values()) if (p.on && !wave && tool < 2 && !flip && p.held > .1) press(p.q.x, p.q.z, tool ? 1.35 : .62, Math.min(1, .75 + p.held * .8), p.pan, .3);
      if (rise) { rise += dt * 1.5; const z = -D / 2 + rise * D; let n = 0; for (let i = 0; i < N; i++) if (Z[i] < z && to[i] < 1) { n += 1 - to[i]; to[i] = 1; } if (n > .5) tickle(n * .5, rand(-.4, .4), .35); if (rise > 1.05) rise = 0; }
      if (wave) { for (const r of rings) r[2] += dt; while (rings[0]?.[2] > 3.2) rings.shift(); for (let i = 0; i < N; i++) { let k = .52 + .2 * Math.sin(X[i] * 1.1 + t * 1.5) * Math.cos(Z[i] * .8 - t * 1.1) + .1 * Math.sin((X[i] + Z[i]) * 1.9 - t * 2.1); for (const r of rings) { const d = Math.hypot(X[i] - r[0], Z[i] - r[1]) - r[2] * 2.7; k -= Math.exp(-d * d * 3.2) * Math.exp(-r[2] * 1.1) * r[3] * .95; } to[i] = clamp(k); } if ((busyT += dt) > .22) { busyT = 0; w.foley.hit(look.snd, .12, { pan: rand(-.5, .5), pitch: look.pitch * rand(.8, 1.2), buzz: false }); } }
      let mv = 0; const f = 1 - Math.exp(-(wave ? 12 : 26) * dt); for (let i = 0; i < N; i++) { const d = to[i] - h[i]; if (d > .002 || d < -.002) { h[i] += d * f; mv += Math.abs(d); } else h[i] = to[i]; }
      rub.set(clamp(mv / 140) * .09, 2600 + clamp(mv / 60) * 1600, 0);
      if (flip) { const was = flip; flip += dt / .62; const k = clamp(flip), e = k * k * (3 - 2 * k); if (was < .5 && flip >= .5) { const o = Float32Array.from(to), at = new Map(); for (let i = 0; i < N; i++) at.set(`${Math.round(X[i] * 100)},${Math.round(Z[i] * 100)}`, i); for (let i = 0; i < N; i++) { const j = at.get(`${Math.round(-X[i] * 100)},${Math.round(Z[i] * 100)}`) ?? i; to[i] = h[i] = 1 - o[j]; } mv = 1; api.fullTold = soft() > .9 ? 1 : 0; } board.rotation.z = e < .5 ? e * Math.PI : (e - 1) * Math.PI; board.position.y = Math.sin(k * Math.PI) * 2.2; sh.material.opacity = .65 - Math.sin(k * Math.PI) * .4; if (k >= 1) { flip = 0; board.rotation.z = board.position.y = 0; turn.v = 5; w.foley.hit('hollow', .8, { pitch: .9 }); } mv += 1; }
      turn.step(dt); if (!flip) board.position.y = Math.max(0, turn.x * .1); if (mv || dirty) { dirty = false; paint(); }
      return mv > 0 || wave || rise > 0 || !turn.still;
    },
    dispose() { rub.stop(); }, peek: () => ({ n: N, down: soft(), tool, flip, wave })
  };
  function up() { rise = .001; api.fullTold = 0; w.store.use(1); }
  return api;
};
