// 칼림바: 쇠막대를 누르면 휘고, 놓는 순간의 휜 만큼 울린다
import { T, GLOW, clamp, damp, rbox, rrect, cyl, mesh, merge, metal, plastic, spun, lathe, wood, WOODS, contact, canvasTex, Sparks, Loop } from './kit.js';

const N = 9, C4 = 261.63, step = (n) => C4 * 2 ** (n / 12);
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14].map(step), PEN = [0, 2, 4, 7, 9, 12, 14, 16, 19].map(step);
const LOOK = {
  cherry: { body: () => wood({ ...WOODS.cherry, scale: .8, axis: 'z', coat: .8, rough: .32 }), tine: '#929da3', bar: '#aeb8bd', kind: 'tine', notes: MAJ },
  bamboo: { body: () => wood({ a: '#ecd39a', b: '#c79a57', scale: 1.5, axis: 'z', coat: .5, rough: .4, ring: 1.8 }), tine: '#e8c98a', bar: '#8a5f2c', kind: 'bamboo', notes: PEN, wood: 1 },
  glass: { body: () => new T.MeshPhysicalMaterial({ color: '#a8e4ee', roughness: .05, clearcoat: 1, transparent: true, opacity: .46, envMapIntensity: 1.5 }), tine: '#a9bcc6', bar: '#cfd9dd', kind: 'glass', notes: MAJ },
  night: { body: () => wood({ ...WOODS.ebony, scale: .8, axis: 'z', coat: 1, rough: .25 }), tine: '#c58a2c', bar: '#c8912f', kind: 'comb', notes: MAJ, stars: 1 },
  pearl: { body: () => { const m = new T.MeshPhysicalMaterial({ color: '#f7efe6', roughness: .22, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 700] }); return m; }, tine: '#d39a45', bar: '#e2a948', kind: 'tine', notes: PEN }
};
// 음 자리는 낮은 음부터 0..8 (도 레 미 파 솔 라 시 도 레)
const SONGS = [
  ['작은 별', '0 0 4 4 5 5 4 . 3 3 2 2 1 1 0 . 4 4 3 3 2 2 1 . 4 4 3 3 2 2 1 . 0 0 4 4 5 5 4 . 3 3 2 2 1 1 0'],
  ['환희의 송가', '2 2 3 4 4 3 2 1 0 0 1 2 2 1 1 . 2 2 3 4 4 3 2 1 0 0 1 2 1 0 0'],
  ['비행기', '2 1 0 1 2 2 2 . 1 1 1 . 2 4 4 . 2 1 0 1 2 2 2 . 1 1 2 1 0'],
  ['나비야', '4 2 2 . 3 1 1 . 0 1 2 3 4 4 4 . 4 2 2 2 3 1 1 . 0 2 4 4 2 2 2'],
  ['징글벨', '2 2 2 . 2 2 2 . 2 4 0 1 2 . 3 3 3 3 3 2 2 2 2 1 1 2 1 . 4 . 2 2 2 . 2 2 2 . 2 4 0 1 2 . 3 3 3 3 3 2 2 2 4 4 3 1 0'],
  ['런던 다리', '4 5 4 3 2 3 4 . 1 2 3 . 2 3 4 . 4 5 4 3 2 3 4 . 1 . 4 . 2 0']
];
const ORDER = [7, 5, 3, 1, 0, 2, 4, 6, 8]; // 가운데가 가장 낮다

export default (w) => {
  const X = (k) => (k - (N - 1) / 2) * .66, BR = -1.45, tines = [], sparks = new Sparks(w, 90, { size: .13, gravity: -2 }); let look = LOOK.cherry, song = -1, at = 0, notes = [], songN = w.store.get('song', 0), bodyV = 0, bodyX = 0, ring = 0; const loop = new Loop(w, ([k, v]) => pluck(tines[k], v, 0, 1));
  const g = w.add(new T.Group()); w.add(contact(8, 8.4, .6));
  const shape = new T.Shape(), H = 6.9, W1 = 6.1, W2 = 6.75; shape.moveTo(-W1 / 2 + .5, -H / 2); shape.quadraticCurveTo(0, -H / 2 - .22, W1 / 2 - .5, -H / 2); shape.quadraticCurveTo(W1 / 2, -H / 2, W1 / 2 + .03, -H / 2 + .5); shape.bezierCurveTo(W1 / 2 - .1, -.4, W2 / 2 + .02, .6, W2 / 2, H / 2 - 1); shape.quadraticCurveTo(W2 / 2 - .05, H / 2, W2 / 2 - 1, H / 2); shape.lineTo(-W2 / 2 + 1, H / 2); shape.quadraticCurveTo(-W2 / 2 + .05, H / 2, -W2 / 2, H / 2 - 1); shape.bezierCurveTo(-W2 / 2 - .02, .6, -W1 / 2 + .1, -.4, -W1 / 2 - .03, -H / 2 + .5); shape.quadraticCurveTo(-W1 / 2, -H / 2, -W1 / 2 + .5, -H / 2);
  const hole = new T.Path(); hole.absarc(0, 1.35, .86, 0, 7, true); shape.holes.push(hole);
  const body = mesh(new T.ExtrudeGeometry(shape, { depth: .62, bevelEnabled: true, bevelSize: .14, bevelThickness: .14, bevelSegments: 6, curveSegments: 40 }).rotateX(Math.PI / 2).translate(0, .76, 0), wood()); g.add(body);
  const dark = mesh(new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0c0705' }), { cast: false, pos: [0, .3, 1.35] }); g.add(dark);
  const inlay = mesh(new T.RingGeometry(1.05, 1.17, 64).rotateX(-Math.PI / 2), metal('#e4b85c', .25), { cast: false, pos: [0, .905, 1.35] }); g.add(inlay);
  const stars = g.add(new T.Group()) && new T.Group(); g.add(stars); { const s = (r) => { const q = new T.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28318, l = i % 2 ? r * .3 : r; i ? q.lineTo(Math.cos(a) * l, Math.sin(a) * l) : q.moveTo(l, 0); } return new T.ShapeGeometry(q).rotateX(-Math.PI / 2); }, m = metal('#ffe2a0', .12); [[-2.5, -2.8, .16], [-1.6, -3.05, .1], [2.4, -2.9, .13], [1.2, -3.1, .08], [-2.75, 2.7, .2], [-2, 3, .11], [2.7, 2.6, .14], [2.1, 3.02, .2], [2.85, 1.7, .08], [-2.9, 1.6, .09]].forEach(([x, z, r]) => stars.add(mesh(s(r), m, { cast: false, pos: [x, .906, z] }))); }
  // 받침과 누름쇠
  const barM = metal('#aeb8bd', .22); g.add(mesh(cyl(.13, .13, 6, 20).rotateZ(Math.PI / 2), barM, { pos: [0, 1, BR + .42] }), mesh(cyl(.13, .13, 6, 20).rotateZ(Math.PI / 2), barM, { pos: [0, 1, BR - .72] }), mesh(cyl(.09, .09, 6.05, 20).rotateZ(Math.PI / 2), barM, { pos: [0, 1.2, BR - .16] }));
  for (const x of [-2.2, 0, 2.2].map((v) => v + .33)) g.add(mesh(lathe([[0, .16], [.1, .15], [.14, .06], [.14, 0]], 20).translate(x, 1.24, BR - .16), barM));
  let tineM = metal('#d5dcdf', .2); const SEG = 34;
  for (let k = 0; k < N; k++) {
    const note = ORDER[k], L = 4.5 - note * .235, tip = BR - .1 + L, geo = new T.BoxGeometry(.42, .06, L + 1, 6, 1, SEG), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const s_ = p.getZ(i) / (L + 1) + .5; p.setZ(i, (1 - Math.pow(Math.max(0, 1 - s_), 2.1) - .5) * (L + 1)); } geo.translate(X(k), 1.06, BR - 1.1 + (L + 1) / 2);
    // 끝은 둥글게 눌러 편 숟가락 모양
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), u = clamp((z - (tip - .55)) / .55), e = clamp((z - (tip - .24)) / .24); const dx = (p.getX(i) - X(k)) / .21; if (p.getY(i) > 1.06) p.setY(i, p.getY(i) + .05 * (1 - dx * dx)); p.setX(i, X(k) + dx * .21 * (1 + u * .32) * Math.sqrt(1 - e * e * .96)); }
    const m = mesh(geo, tineM), base = Float32Array.from(p.array), glow = new T.Mesh(new T.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, ...GLOW, map: dot(), color: 0 })); glow.position.set(X(k), 1.4, tip - .32); glow.renderOrder = 5; g.add(m, glow);
    tines.push({ k, note, L, tip, m, p, base, geo, bend: 0, amp: 0, ph: 0, on: null, glow, lit: 0, last: 0 });
  }
  function shape_(t, y) { const z0 = BR + .42, p = t.p, b = t.base; for (let i = 0; i < p.count; i++) { const z = b[i * 3 + 2], u = clamp((z - z0) / (t.tip - z0)), rest = .1 * Math.min(1, u * 5) + u * u * .24; p.setY(i, b[i * 3 + 1] + rest + y * u * u * (1.5 - .5 * u)); } p.needsUpdate = true; t.geo.computeVertexNormals(); t.y = y; }
  tines.forEach((t) => shape_(t, 0));

  const near = (p) => { const q = p.at(1.3); if (q.z < BR + .1 || q.z > 4) return null; const k = Math.round(q.x / .66 + (N - 1) / 2); return k < 0 || k >= N || Math.abs(q.x - X(k)) > .35 ? null : tines[k]; };
  function pluck(t, v, pan, auto) {
    v = clamp(v, .12, 1.1); if (!auto) loop.add([t.k, v]); t.amp = Math.max(t.amp * .4, .05 + v * .16); t.ph = 0; t.last = w.t; bodyV += v * .9; ring = Math.max(ring, v); w.foley.note(look.notes[t.note], v, { pan: X(t.k) * .2, kind: look.kind }); w.store.use(1); t.lit = Math.max(t.lit, .3 * v);
    if (song >= 0 && !auto) { while (notes[at] === '.') at++; if (+notes[at] === t.note) { at++; while (notes[at] === '.') at++; t.lit = 1; if (at >= notes.length) finish(); } }
  }
  function finish() { song = -1; w.store.set('song', ++songN); w.store.use(14); w.store.sync(); tines.map((t) => t).sort((a, b) => a.note - b.note).forEach((t, i) => setTimeout(() => { t.amp = .12; t.lit = 1; w.foley.note(look.notes[t.note], .34, { pan: X(t.k) * .2, kind: look.kind }); sparks.emit(X(t.k), 1.5, t.tip, 5, 1.6, 2.6, '#ffe39a', 1); w.wake(); }, 260 + i * 70)); }
  const api = {
    keen: () => (loop.s > 0 || song >= 0 ? 600 : 8),
    frame: { w: 6.9, h: 1.3, d: 7, tilt: .34, fov: 22 },
    skins: [{ id: 'cherry', name: '벚나무', sw: 'linear-gradient(150deg,#d58955,#8a4426)' }, { id: 'bamboo', name: '대나무', sw: 'repeating-linear-gradient(90deg,#ecd39a 0 9px,#c79a57 9px 11px)' }, { id: 'glass', name: '유리', sw: 'radial-gradient(circle at 34% 28%,#fff,#a8e4ee 50%,#4f9fb0)' }, { id: 'night', name: '별밤', sw: 'radial-gradient(circle at 30% 30%,#ffe2a0 6%,transparent 8%),radial-gradient(circle at 66% 58%,#ffe2a0 8%,transparent 10%),#2a1d17', need: 130 }, { id: 'pearl', name: '자개', sw: 'conic-gradient(#ffe3f0,#d8f6ec,#fff6d8,#dfe0ff,#ffe3f0)', need: 480 }],
    actions: [{ id: 'song', label: () => (song >= 0 ? '그만' : '따라 치기'), run() { if (song >= 0) { song = -1; return; } song = songN % SONGS.length; notes = SONGS[song][1].split(' '); at = 0; w.store.toast(SONGS[song][0]); } }, { id: 'loop', label: () => loop.label, on: () => loop.s > 0, run() { loop.tap(); } }],
    setSkin(id) { look = LOOK[id]; body.material.dispose(); body.material = look.body(); const old = tineM; tineM = look.wood ? wood({ a: '#f0d79f', b: '#c08f4c', scale: 2.4, axis: 'z', coat: .4 }) : metal(look.tine, .3); tines.forEach((t) => { t.m.material = tineM; }); old.dispose(); barM.color.set(look.bar); stars.visible = !!look.stars; inlay.visible = !look.wood; dark.visible = id !== 'glass'; },
    hint: [[X(2), 1.3, 1.6], [X(4), 1.3, 2.4], [X(6), 1.3, 1.6]],
    down(p) { const t = p.t = near(p); if (t) { t.on = p; p.tz = p.at(1.3).z; t.amp *= .2; w.foley.buzz(.12); } else { const q = p.at(.9); if (Math.abs(q.x) < 3.4 && Math.abs(q.z) < 3.5) { w.foley.hit(look.kind === 'glass' ? 'glass' : 'hollow', .3 + p.force * .5, { pan: p.pan, pitch: Math.hypot(q.x, q.z - 1.35) < .9 ? .8 : 1.5 }); bodyV += .8; } } },
    move(p) { const t = near(p); if (t === p.t) return; const o = p.t; if (o && o.on === p) { o.on = null; pluck(o, .25 + clamp(p.speed / 1300) * .8, p.pan); } p.t = t; if (t) { t.on = p; p.tz = p.at(1.3).z; } },
    up(p) { const t = p.t; if (t && t.on === p) { t.on = null; pluck(t, p.held < .12 ? p.force * .85 : .35 + clamp(t.bend / .5) * .65, p.pan); } },
    key(e, d) { const k = 'asdfghjkl'.indexOf(e.key); if (d && k >= 0) { w.wake(); w.store.touch(); pluck(tines[k], .7, 0); } },
    shake(s) { const t = tines[Math.random() * N | 0]; pluck(t, s * .6, 0); },
    update(dt, t) {
      let mv = loop.update() || song >= 0; const next = song >= 0 ? +notes[at] : -1;
      for (const q of tines) { const to = q.on ? clamp(.2 + q.on.held * 1.2, 0, .5) : 0; q.bend = q.on ? damp(q.bend, to, 20, dt) : damp(q.bend, 0, 60, dt); q.amp *= Math.exp(-dt * (look.wood ? 7 : 2.1)); q.ph += dt * (92 - q.L * 9); const y = -q.bend + q.amp * Math.sin(q.ph) * (1 + q.L * .1); if (Math.abs(y - (q.y || 0)) > .0008) { shape_(q, y); mv = true; }
        q.lit = damp(q.lit, 0, 3, dt); const target = q.note === next ? .62 + .3 * Math.sin(t * 5) : 0; q.g = damp(q.g || 0, target, 10, dt); const v = q.lit + q.g; q.glow.material.color.set(q.g > .05 ? '#ffc94a' : '#fff1c4').multiplyScalar(v); q.glow.position.y = 1.42 + (q.g > .05 ? .1 * Math.abs(Math.sin(t * 2.5)) : 0); if (v > .004) mv = true; }
      bodyV += (-bodyX * 420 - bodyV * 16) * dt; bodyX += bodyV * dt; g.position.y = -bodyX * .3; const f = sparks.update(dt); return mv || f || Math.abs(bodyV) > .004;
    }, peek: () => ({ song, at, loop: loop.s, ev: loop.ev.length })
  };
  return api;
};
const dot = () => canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.4, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
