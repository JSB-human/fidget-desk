// 큐브: 줄을 밀면 손가락을 따라 돌다가 딸깍 물린다. 모서리를 둥글린 조각 스물일곱 개
import { T, clamp, damp, rand, rbox, rrect, mesh, metal, plastic, brushed, wood, WOODS, contact, canvasTex, Sparks } from './kit.js';

// 오른쪽, 왼쪽, 위, 아래, 앞, 뒤
const LOOK = {
  color: { c: ['#ee3b33', '#ff8a24', '#fbfaf5', '#ffd21f', '#23b566', '#2a74dc'], body: () => plastic('#15181b', { roughness: .4 }), snd: 'plastic', tile: { roughness: .22, clearcoat: 1 } },
  pastel: { c: ['#ff9db0', '#ffc59b', '#fffaf2', '#fbe58c', '#a4e0bb', '#a5c8f5'], body: () => plastic('#fff7ee', { roughness: .5 }), snd: 'thock', tile: { roughness: .5, clearcoat: .3 } },
  wood: { c: ['#8a3a22', '#c97b4c', '#f0d2a2', '#d9a14e', '#6f7f4a', '#452817'], body: () => wood({ ...WOODS.walnut, scale: 1.4, coat: .4 }), snd: 'wood', wood: 1, tile: {} },
  metal: { c: ['#d8593f', '#d99a3f', '#eef2f4', '#f2cc5e', '#4fae86', '#4a86c8'], body: () => metal('#3b4349', .32), snd: 'latch', tile: { metalness: 1, roughness: .24, clearcoat: .4 } },
  jelly: { c: ['#ff4f5e', '#ff9a3c', '#f3fbff', '#ffe04f', '#3fd68a', '#4f8cff'], body: () => new T.MeshPhysicalMaterial({ color: '#cfe4f2', roughness: .06, clearcoat: 1, transparent: true, opacity: .36, envMapIntensity: 1.6, depthWrite: false }), snd: 'ice', tile: { roughness: .05, clearcoat: 1, transparent: true, opacity: .88, envMapIntensity: 1.6 } }
};
const AX = ['x', 'y', 'z'], UNIT = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)];
const NR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((v) => new T.Vector3(...v));

export default (w) => {
  const S = 4.5, root = w.add(new T.Group()), pivot = new T.Group(), sparks = new Sparks(w, 160, { size: .18, gravity: -3 }), rub = w.foley.rub([[0, 1, 1.6, 1], [1, .3, 1, .5]], .15); root.add(pivot); root.position.y = 3.95;
  let n = w.store.get('n', 3), look = LOOK.color, subs = [], turn = null, hist = [], queue = [], mixed = false, orbit = null, joy = 0, solved = w.store.get('won', 0), body, tiles = [], spin = new T.Vector2(); const q0 = new T.Quaternion().setFromEuler(new T.Euler(.0, -.62, 0)), tq = q0.clone(); root.quaternion.copy(q0);
  const shade = w.add(contact(7, 7, .5));
  const grid = () => S / n, idx = (v) => Math.round(v / grid() + (n - 1) / 2);

  function build() {
    for (const c of subs) { c.parent?.remove(c); } subs = []; turn = null; queue = []; hist = []; mixed = false; const g = grid(), bg = rbox(g * .985, g * .985, g * .985, g * .13, 3), s = new T.Shape(rrect(g * .8, g * .8, g * .15, 5).map(([x, z]) => new T.Vector2(x, z))), tg = new T.ExtrudeGeometry(s, { depth: g * .02, bevelEnabled: true, bevelSize: g * .02, bevelThickness: g * .022, bevelSegments: 3 });
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) { const c = new T.Group(), o = (n - 1) / 2; c.position.set((x - o) * g, (y - o) * g, (z - o) * g); c.add(mesh(bg, body)); c.userData = { home: c.position.clone(), t: [] };
      NR.forEach((v, f) => { const a = f >> 1, e = [x, y, z][a]; if (e !== (f % 2 ? 0 : n - 1)) return; const m = mesh(tg, tiles[f], { cast: false }); m.position.copy(v).multiplyScalar(g * .488); m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), v); m.userData.f = f; c.add(m); c.userData.t.push(m); }); root.add(c); subs.push(c); }
    load();
  }
  // 저장: 조각마다 놓인 자리와 방향
  const dump = () => subs.map((c) => [...c.position.toArray().map(idx), ...c.quaternion.toArray().map((v) => +v.toFixed(3))]);
  const keep = () => { w.store.set('at' + n, mixed ? dump() : null); w.store.set('hist' + n, mixed ? hist.slice(-400) : null); };
  function load() { const d = w.store.get('at' + n, null); if (!d || d.length !== subs.length) return; const g = grid(), o = (n - 1) / 2; d.forEach((v, i) => { subs[i].position.set((v[0] - o) * g, (v[1] - o) * g, (v[2] - o) * g); subs[i].quaternion.set(v[3], v[4], v[5], v[6]).normalize(); }); mixed = true; hist = w.store.get('hist' + n, null) || []; }
  function mats() { body?.dispose(); tiles.forEach((m) => m.dispose()); body = look.body(); tiles = look.c.map((c) => (look.wood ? wood({ a: c, b: '#' + new T.Color(c).multiplyScalar(.62).getHexString(), scale: 1.6, coat: .6, rough: .35 }) : new T.MeshPhysicalMaterial({ color: c, clearcoatRoughness: .08, ...look.tile }))); }
  // 한 줄을 손에 쥔다
  function grab(axis, layer) { const t = turn = { axis, layer, a: 0, to: 0, list: subs.filter((c) => idx(c.position[AX[axis]]) === layer), v: 0, tick: 0 }; pivot.rotation.set(0, 0, 0); pivot.updateMatrix(); for (const c of t.list) pivot.attach(c); return t; }
  function settle(t, silent) {
    const k = Math.round(t.a / (Math.PI / 2)); pivot.rotation.set(0, 0, 0); pivot.rotation[AX[t.axis]] = k * Math.PI / 2; pivot.updateMatrixWorld(true); const g = grid(), o = (n - 1) / 2;
    for (const c of t.list) { root.attach(c); for (const a of AX) c.position[a] = (Math.round(c.position[a] / g + o) - o) * g; const m = new T.Matrix4().makeRotationFromQuaternion(c.quaternion), e = m.elements; for (let i = 0; i < 11; i++) e[i] = Math.round(e[i]); c.quaternion.setFromRotationMatrix(m); } turn = null; const r = ((k % 4) + 4) % 4;
    if (!silent) { w.foley.hit(look.snd, .6, { pan: 0, pitch: rand(.95, 1.05) }); w.foley.hit('latch', .32, { buzz: false, pitch: 1.2 }); }
    if (r && !t.auto) { w.store.use(1); hist.push([t.axis, t.layer, r]); if (hist.length > 1) { const [a, b] = hist.slice(-2); if (a[0] === b[0] && a[1] === b[1]) { hist.splice(-2); const s = (a[2] + b[2]) % 4; if (s) hist.push([a[0], a[1], s]); } } mixed = true; check(); keep(); w.store.sync(); }
    if (t.back) { if (!hist.length) mixed = false; check(true); keep(); w.store.sync(); }
  }
  function isSolved() { const seen = [null, null, null, null, null, null], v = new T.Vector3(); for (const c of subs) for (const m of c.userData.t) { v.copy(NR[m.userData.f]).applyQuaternion(c.quaternion); const f = NR.findIndex((q) => q.dot(v) > .9); if (seen[f] === null) seen[f] = m.userData.f; else if (seen[f] !== m.userData.f) return false; } return true; }
  function check(quiet) { if (!isSolved()) return; const big = api.scr; mixed = false; hist = []; api.scr = 0; if (quiet && !big) return; if (big) { joy = 2.4; w.store.set('won', ++solved); w.store.use(quiet ? 6 : 40); w.store.toast(quiet ? '처음 모습으로 돌아왔어요' : '다 맞췄어요'); [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => setTimeout(() => w.foley.note(f, .6, { kind: 'glass', pan: i * .2 - .4 }), i * 90)); sparks.emit(0, 4, 0, 70, 5, 6, '#ffe08a', 1.5); } }
  const ease = (axis, layer, k, o = {}) => queue.push({ axis, layer, k, ...o });

  const api = {
    frame: { w: 7.1, h: 7.1, d: 6.4, tilt: 1.02, fov: 24, y0: .6, key: [.18, 1.15, .95], env: .5 },
    skins: [{ id: 'color', name: '또렷한 색', sw: 'conic-gradient(#e2362f 25%,#fbfaf5 0 50%,#1e63c4 0 75%,#ffd21f 0)' }, { id: 'pastel', name: '연한 색', sw: 'conic-gradient(#ff9db0 25%,#fffaf2 0 50%,#a5c8f5 0 75%,#fbe58c 0)' }, { id: 'wood', name: '나무 조각', sw: 'conic-gradient(#8a3a22 25%,#f0d2a2 0 50%,#452817 0 75%,#d9a14e 0)' }, { id: 'metal', name: '쇠 조각', sw: 'conic-gradient(#d8593f 25%,#eef2f4 0 50%,#4a86c8 0 75%,#f2cc5e 0)', need: 80 }, { id: 'jelly', name: '젤리', sw: 'conic-gradient(#ff4f5e 25%,#f3fbff 0 50%,#4f8cff 0 75%,#ffe04f 0)', need: 300 }],
    actions: [{ id: 'mix', label: '섞기', run() { if (queue.length || turn) return; let last = -1; const k = n === 2 ? 9 : 18; for (let i = 0; i < k; i++) { let a; do a = Math.random() * 3 | 0; while (a === last); last = a; ease(a, Math.random() * n | 0, Math.random() < .5 ? 1 : 3, { mix: 1, sp: 26 }); } api.scr = 1; w.store.set('scr' + n, 1); } }, { id: 'back', label: '한 수 뒤로', when: () => mixed && hist.length > 0, run() { if (turn || queue.length || !hist.length) return; const [a, l, k] = hist.pop(); ease(a, l, 4 - k === 3 ? 3 : 4 - k, { back: 1, sp: 14 }); } }, { id: 'n', label: () => `${n}칸`, run() { if (turn || queue.length) return; keep(); n = n % 4 + 1; if (n < 2) n = 2; w.store.set('n', n); build(); api.scr = mixed ? w.store.get('scr' + n, 0) : 0; w.foley.hit('hollow', .7); joy = .5; w.store.sync(); } }],
    setSkin(id) { look = LOOK[id]; mats(); if (!subs.length) build(); else for (const c of subs) { c.children[0].material = body; for (const m of c.userData.t) m.material = tiles[m.userData.f]; } },
    hint: [[-1, 4.6, 2.6], [0, 4.6, 2.6], [1.2, 4.6, 2.6]],
    down(p) {
      const h = p.hit(subs, true); if (!h || turn || queue.length) { if (!h || turn?.p) { orbit ||= p; } return; }
      p.pt = root.worldToLocal(h.point.clone()); const o = S / 2, a = AX.map((k) => Math.abs(p.pt[k]) / o), f = a.indexOf(Math.max(...a)); p.face = f; p.sg = Math.sign(p.pt[AX[f]]); p.on = 1; w.foley.hit('leaf', .25, { pan: p.pan });
    },
    move(p) {
      if (orbit === p) { spin.set(p.vy, p.vx).multiplyScalar(.0065); const a = new T.Quaternion().setFromEuler(new T.Euler(p.dy * .0085, p.dx * .0085, 0, 'XYZ')); tq.premultiply(a); return; }
      if (!p.on) return; const f = p.face;
      if (!p.t) { // 처음 민 쪽으로 돌 축을 정한다
        const dx = p.x - p.x0, dy = p.y - p.y0; if (Math.hypot(dx, dy) < 9 || turn) return; let best = null; const c0 = root.localToWorld(p.pt.clone()), a0 = w.px(c0);
        for (let a = 0; a < 3; a++) { if (a === f) continue; const e = root.localToWorld(p.pt.clone().addScaledVector(UNIT[a], .5)), b0 = w.px(e), vx = b0[0] - a0[0], vy = b0[1] - a0[1], l = Math.hypot(vx, vy), d = (dx * vx + dy * vy) / l; if (!best || Math.abs(d) > Math.abs(best.d)) best = { d, a, vx: vx / l, vy: vy / l, l: l * 2 }; }
        const axis = 3 - f - best.a, layer = clamp(idx(p.pt[AX[axis]]), 0, n - 1), cr = UNIT[axis].clone().cross(UNIT[f]).dot(UNIT[best.a]) * p.sg; p.t = grab(axis, layer); p.t.p = p; p.dir = best; p.k = cr / (best.l * S * .5);  p.sx = p.x; p.sy = p.y; }
      const t = p.t; if (turn !== t) return; t.to = ((p.x - p.sx) * p.dir.vx + (p.y - p.sy) * p.dir.vy) * p.k; t.vel = (p.vx * p.dir.vx + p.vy * p.dir.vy) * p.k; const s = Math.floor(t.to / .26); if (s !== t.tick) { t.tick = s; w.foley.hit('tick', .18 + clamp(p.speed / 1500) * .3, { pan: p.pan, pitch: .7 }); }
    },
    up(p) { if (orbit === p) { orbit = null; return; } if (!p.t || turn !== p.t) return; const t = p.t, h = Math.PI / 2; let k = Math.round((t.to + clamp((t.vel || 0) * .16, -.7, .7)) / h); if (!k && Math.abs(t.to) > .42) k = Math.sign(t.to); t.p = null; t.goal = k * h; t.sp = 16; },
    shake(s) { if (!turn && !queue.length && s > .5) { api.actions[0].run(); } },
    update(dt, t) {
      let mv = !!orbit || joy > 0; if (!orbit) { const l = spin.length(); if (l > .02) { tq.premultiply(new T.Quaternion().setFromEuler(new T.Euler(spin.x * dt, spin.y * dt, 0))); spin.multiplyScalar(Math.exp(-dt * 3.4)); mv = true; } }
      tq.normalize(); root.quaternion.slerp(tq, 1 - Math.exp(-24 * dt)); if (root.quaternion.angleTo(tq) > .001) mv = true;
      if (!turn && queue.length) { const q = queue.shift(), g = grab(q.axis, q.layer), k = q.k === 3 ? -1 : q.k; g.goal = k * Math.PI / 2; g.sp = q.sp; g.back = q.back; g.auto = q.back; g.mix = q.mix; }
      if (turn) { mv = true; const o = turn; if (o.goal !== undefined) { const d = o.goal - o.a, st = Math.sign(d) * Math.min(Math.abs(d), (o.sp * .22 + Math.abs(d) * o.sp) * dt); o.a += st; o.to = o.a; rub.set(.05, 1400); if (Math.abs(o.goal - o.a) < .002) { rub.set(0, 1400); settle(o, o.mix && queue.length % 2); } } else { const b = o.a; o.a = damp(o.a, o.to, 34, dt); rub.set(clamp(Math.abs(o.a - b) / dt / 9) * .12, 900 + Math.abs(o.a - b) / dt * 160, 0); } if (turn) { pivot.rotation.set(0, 0, 0); pivot.rotation[AX[turn.axis]] = turn.a; } }
      joy = Math.max(0, joy - dt); root.position.y = 3.95 + (joy ? Math.abs(Math.sin(joy * 5)) * joy * .35 : 0); if (joy > .6) tq.premultiply(new T.Quaternion().setFromAxisAngle(UNIT[1], dt * joy * 2.2)); shade.material.opacity = .5;
      const f = sparks.update(dt); return mv || f;
    },
    dispose() { rub.stop(); }, peek: () => ({ n, mixed, hist: hist.length, solved: isSolved(), busy: !!turn || queue.length })
  };
  api.scr = w.store.get('scr' + n, 0); return api;
};
