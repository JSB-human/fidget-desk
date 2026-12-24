// 오르골: 원통의 핀이 쇠빗을 튕긴다. 감은 만큼 태엽이 남아 손을 떼도 이어진다
import { T, clamp, damp, rand, rbox, rrect, cyl, lathe, mesh, merge, metal, brushed, plastic, spun, wood, WOODS, contact, Spring, Sparks, canvasTex } from './kit.js';

const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24], FMAJ = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16, 17, 19, 21, 22, 24];
const ch = { C: [0, 4, 2, 4], F: [0, 5, 3, 5], G: [1, 6, 4, 6], A: [0, 5, 2, 5], E: [2, 6, 4, 6] };
const arp = (s) => s.split('').map((c) => ch[c].join(' ')).join(' ');
// 음 이름 대신 빗살 번호, '-' 는 빈 박
const SONGS = {
  star: { base: 392, bpm: 184, scale: MAJ, a: '7 - 7 - 11 - 11 - 12 - 12 - 11 - - - 10 - 10 - 9 - 9 - 8 - 8 - 7 - - - 11 - 11 - 10 - 10 - 9 - 9 - 8 - - - 11 - 11 - 10 - 10 - 9 - 9 - 8 - - - 7 - 7 - 11 - 11 - 12 - 12 - 11 - - - 10 - 10 - 9 - 9 - 8 - 8 - 7 - - -', b: arp('CCFCFCGCCFCGCFCGCCFCFCGC') },
  canon: { base: 370, bpm: 232, scale: MAJ, a: '9 - - - - - - - 8 - - - - - - - 7 - - - - - - - 6 - - - - - - - 5 - - - - - - - 4 - - - - - - - 5 - - - - - - - 6 - - - - - - - 9 - - - 11 - - - 8 - - - 11 - - - 7 - - - 9 - - - 6 - - - 9 - - - 5 - - - 7 - - - 4 - - - 9 - - - 5 - - - 7 - - - 6 - - - 8 - - - 11 - 9 10 11 - 9 10 11 4 5 6 7 8 9 10 9 - 7 8 9 - 2 3 4 5 4 3 4 7 6 7 5 - 7 6 5 - 4 3 4 3 2 3 4 5 6 7 5 - 7 6 7 - 6 5 6 7 8 7 6 7 5 6', b: ['C', 'G', 'A', 'E', 'F', 'C', 'F', 'G'].map((c) => ch[c].join(' - ') + ' -').join(' ').concat(' ').repeat(3).trim() },
  arirang: { base: 349.2 * .7492, bpm: 168, scale: FMAJ, a: '7 - - 8 7 8 10 - - 11 10 11 12 - 11 12 10 8 7 - - 8 7 8 10 - - 11 10 11 12 11 10 8 7 8 10 - - 11 10 - 10 - - - - - 14 - - - 14 - 14 - 12 - 11 - 12 - 11 12 10 8 7 - - 8 7 8 10 - - 11 10 11 12 11 10 8 7 8 10 - - 11 10 - 10 - - - - -', b: '0 - 3 - 5 - 3 - 5 - 3 - 3 - 5 - 3 - 0 - 3 - 5 - 3 - 5 - 3 - 1 - 3 - 4 - 0 - 3 - 4 - 3 - 5 - 3 - 3 - 5 - 0 - 3 - 5 - 1 - 4 - 0 - 3 - 5 - 3 - 0 - 3 - 5 - 3 - 5 - 3 - 1 - 3 - 4 - 0 - 3 - 4 - 3 - 5 - 3 -' },
  lullaby: { base: 392, bpm: 150, scale: MAJ, a: '11 - - 9 9 - 11 - - - 9 11 14 - 13 - - 12 12 - 11 - 8 9 10 - 8 - 8 9 10 - - - 8 10 13 12 11 - 13 - 14 - - - 7 7 14 - - - 12 10 11 - - - 9 7 10 - 11 - 12 - 11 - - - 7 7 14 - - - 12 10 11 - - - 9 7 10 - 9 - 8 - 7 - - - 9 9', b: '0 - 4 - 2 - 0 - 4 - 2 - 0 - 4 - 2 - 0 - 4 - 2 - 1 - 4 - 6 - 1 - 4 - 6 - 1 - 4 - 6 - 0 - 4 - 2 - 3 - 5 - 3 - 0 - 4 - 2 - 1 - 6 - 4 - 0 - 4 - 2 - 3 - 5 - 3 - 0 - 4 - 2 - 1 - 6 - 4 - 0 - 4 - 2 -' },
  night: { base: 349.2, bpm: 300, scale: MAJ, a: ['11 - - 12 11 - 9 - - - - -', '11 - - 12 11 - 9 - - - - -', '15 - - - 15 - 13 - - - - -', '14 - - - 14 - 11 - - - - -', '12 - - - 12 - 14 - - 13 12 -', '11 - - 12 11 - 9 - - - - -', '12 - - - 12 - 14 - - 13 12 -', '11 - - 12 11 - 9 - - - - -', '15 - - - 15 - 17 - - 15 13 -', '14 - - - - - 16 - - - - -', '14 - 11 - 9 - 11 - - 10 8 -', '7 - - - - - - - - - - -'].join(' '), b: 'CCGCFCFCGCCC'.split('').map((c) => { const q = ch[c]; return `${q[0]} - - - ${q[2]} - ${q[1]} - - - ${q[2]} -`; }).join(' ') }
};
SONGS.night.scale = [...MAJ, 26, 28, 29];
const LOOK = {
  star: { box: { ...WOODS.oak, coat: .5 }, brass: '#e8b655', velvet: '#2c4d44', knob: '#f3e6cf' }, canon: { box: { ...WOODS.cherry, coat: .9 }, brass: '#f0c676', velvet: '#5a1f2a', knob: '#2a1712' }, arirang: { box: { ...WOODS.ebony, coat: 1 }, brass: '#e4ae48', velvet: '#8a2f22', knob: '#c8321f', inlay: 1 },
  lullaby: { box: { a: '#c9d8e6', b: '#a9bdd2', coat: 1 }, brass: '#dfe5e8', velvet: '#3a4766', knob: '#ffffff' }, night: { box: { a: '#8e2b22', b: '#6b1c16', coat: 1 }, brass: '#ffd27a', velvet: '#1f4a34', knob: '#f6f0df' }
};
const LN = 18, LX = (i) => (i - (LN - 1) / 2) * .235;

export default (w) => {
  let song, notes = [], total = 1, th = 0, om = 0, E = 0, crank = 0, om_c = 0, drag = null, look = LOOK.star, last = -1, turns = 0, back = 0, making = null, mine = w.store.get('mine', null), own = false, sid = 'star'; const ratio = .32, R = .82, CZ = -1.62, CY = 1.36, sparks = new Sparks(w, 90, { size: .12, gravity: -1.4 });
  const box = mesh(new T.BufferGeometry(), wood()), velvet = new T.MeshPhysicalMaterial({ color: '#2c4d44', roughness: 1, sheen: 1, sheenRoughness: .4 }); w.add(box, contact(8.2, 8, .62));
  const BW = 6.5, BD = 6.3, deckZ = .5; { const s = new T.Shape(rrect(BW, BD, .34, 8).map(([x, z]) => new T.Vector2(x, z))); s.holes.push(new T.Path(rrect(BW - .6, 3.12, .16, 6).map(([x, z]) => new T.Vector2(x, z - BD / 2 + .3 + 1.56)))); box.geometry = new T.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 4 }).rotateX(Math.PI / 2).translate(0, 1.6, 0); }
  w.add(mesh(new T.PlaneGeometry(BW - .5, 3.2).rotateX(-Math.PI / 2), velvet, { cast: false, pos: [0, .22, -BD / 2 + 1.86] }));
  const brass = metal('#e8b655', .2), steel = metal('#cfd7db', .22), bed = brushed('#d9a94c', .34); w.add(mesh(rbox(5.3, .16, 2.6, .05), bed, { pos: [0, .34, -1.42] }));
  // 원통
  const drum = new T.Group(); drum.position.set(0, CY, CZ); const grooves = canvasTex(512, 8, (g) => { for (let i = 0; i < 512; i++) { const v = i % 4 < 1 ? 150 : 225 + Math.random() * 30; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i, 0, 1, 8); } }); const drumM = metal('#fff', .3, { map: grooves }); drum.add(mesh(cyl(R, R, 4.4, 56).rotateZ(Math.PI / 2), drumM)); { const g = drum.children[0].geometry, p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 4.4 + .5, .5); }
  const gear = (r, n, t, hole = 0) => { const pts = []; for (let i = 0; i < n * 8; i++) { const a = i / (n * 8) * 6.28318, k = i % 8, q = k < 3 ? 1 : k === 3 || k === 7 ? .5 : 0; pts.push(new T.Vector2(Math.cos(a) * (r + q * .11), Math.sin(a) * (r + q * .11))); } const s = new T.Shape(pts); if (hole) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28318, h = new T.Path(); h.absarc(Math.cos(a) * r * .56, Math.sin(a) * r * .56, r * .2, 0, 6.28318, true); s.holes.push(h); } return new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: .012, bevelThickness: .015, bevelSegments: 1, curveSegments: 10 }); };
  const dg = mesh(gear(.86, 36, .12, 1).rotateY(Math.PI / 2).translate(2.3, 0, 0), brass); drum.add(dg, mesh(cyl(.1, .1, 5.6, 16).rotateZ(Math.PI / 2), steel)); w.add(drum);
  for (const x of [-2.72, 2.72]) w.add(mesh(rbox(.14, 1.3, .6, .05), brass, { pos: [x, .95, CZ] }));
  const pinG = cyl(.022, .035, .1, 7).translate(0, R + .04, 0); let pins = null;
  // 쇠빗
  const teeth = []; for (let i = 0; i < LN; i++) { const L = 1.12 - i * .026, t = mesh(rbox(.165, .05, L, .02, 1).translate(0, 0, -L / 2), steel); t.position.set(LX(i), CY + .02, CZ + R + .1 + L); w.add(t); const sp = new Spring(5200, 14); teeth.push({ t, sp, k: 0 }); }
  w.add(mesh(rbox(LN * .235 + .2, .16, .62, .04), steel, { pos: [0, CY - .02, CZ + R + 1.42] }), mesh(rbox(LN * .235 + .3, .9, .4, .05), brass, { pos: [0, .84, CZ + R + 1.42] })); for (const x of [-1.6, 0, 1.6]) w.add(mesh(lathe([[0, .1], [.11, .1], [.15, .04], [.15, 0]], 24), spun(metal('#e8b655', .25)), { pos: [x, CY + .06, CZ + R + 1.42] }), mesh(rbox(.24, .02, .04, .01, 1), new T.MeshBasicMaterial({ color: '#4a3210' }), { cast: false, pos: [x, CY + .165, CZ + R + 1.42], rot: [0, rand(3), 0] }));
  // 바람개비 조절기
  const fan = new T.Group(); fan.position.set(-2.3, 1.45, CZ + 1.45); fan.add(mesh(merge([rbox(.7, .22, .02, .008, 1), rbox(.02, .22, .7, .008, 1), cyl(.035, .035, .8, 10).translate(0, -.2, 0)]), brass)); w.add(fan);
  // 손잡이
  const PZ = 1.72; const plate = mesh(lathe([[0, .1], [.62, .1], [.7, .04], [.7, 0]], 56, .02), spun(metal('#e8b655', .24))); plate.position.set(0, 1.68, PZ); w.add(plate); const cg = new T.Group(); cg.position.set(0, 1.78, PZ); w.add(cg); const knobM = plastic('#f3e6cf', { roughness: .16, clearcoat: 1, grain: false });
  cg.add(mesh(lathe([[0, .26], [.2, .26], [.24, .2], [.24, 0]], 36, .02), brass), mesh(rbox(.24, .1, 1.18, .05).translate(0, .16, -.5), brass), mesh(cyl(.06, .06, .3, 14), steel, { pos: [0, .3, -1.02] })); const knob = mesh(lathe([[0, .72], [.16, .7], [.27, .56], [.27, .4], [.15, .16], [.17, .02], [0, .02]], 40, .03), knobM); knob.position.set(0, .22, -1.02); cg.add(knob);
  const inlay = new T.Group(); w.add(inlay); { const pearl = new T.MeshPhysicalMaterial({ color: '#eafff6', roughness: .1, metalness: .6, iridescence: 1, iridescenceIOR: 2, iridescenceThicknessRange: [200, 800] }), petal = new T.Shape(); petal.moveTo(0, 0); petal.bezierCurveTo(.16, .1, .14, .34, 0, .42); petal.bezierCurveTo(-.14, .34, -.16, .1, 0, 0); for (const [x, z, s] of [[-2.5, 1.2, .8], [2.5, 2.4, .8], [-2.45, 2.6, .55], [2.45, 1, .55]]) for (let i = 0; i < 5; i++) { const m = mesh(new T.ShapeGeometry(petal).rotateX(-Math.PI / 2), pearl, { cast: false }); m.position.set(x, 1.685, z); m.rotation.y = i / 5 * 6.28318; m.scale.setScalar(s); inlay.add(m); } }

  function load(id) {
    sid = id; song = SONGS[id]; notes = []; if (own && mine) { song = { ...song, a: '', b: '', bpm: mine.bpm }; notes = mine.n.map(([b, k, v]) => [b, k, v]); total = 96; pinUp(); return; } const A = song.a.split(' '), B = song.b.split(' '); total = A.length; A.forEach((n, i) => { if (n !== '-') notes.push([i, +n, 1]); if (B[i] && B[i] !== '-') notes.push([i, +B[i], .5]); });
    pinUp();
  }
  function pinUp() {
    if (pins) { drum.remove(pins); pins.dispose(); } pins = new T.InstancedMesh(pinG, steel, notes.length); const m = new T.Matrix4(), q = new T.Quaternion(), X = new T.Vector3(1, 0, 0); notes.forEach(([b, n], i) => { q.setFromAxisAngle(X, Math.PI / 2 + b / total * 6.28318); pins.setMatrixAt(i, m.compose(new T.Vector3(LX(n), 0, 0), q, new T.Vector3(1, 1, 1))); }); drum.add(pins); last = -1; const beat = Math.floor((th / 6.28318 % 1) * total); last = beat;
  }
  function pluck(n, v) { const t = teeth[n]; t.sp.x = .11 * v; t.sp.v = 0; t.k = 1; w.foley.note(song.base * 2 ** (song.scale[n] / 12), v, { kind: 'comb', pan: LX(n) * .22, send: .8 }); if (v > .55 && Math.random() < .5) sparks.emit(LX(n), CY + .3, CZ + R + .2, 1, .5, 1.5, '#ffe7ad', 1.3); }
  // 빗을 튕기면 그 박자 그대로 원통에 핀이 박힌다
  function engrave(k, v) { if (!making) return; if (!making.n.length) making.t0 = w.t; if (making.n.length > 90) return; making.n.push([w.t - making.t0, k, v]); const i = making.n.length - 1; notes = making.n.map(([, q, z], j) => [j * 3, q, z]); total = 96; pinUp(); th = (i * 3) / total * 6.28318; last = i * 3; w.foley.hit('latch', .3, { pitch: 1.8 }); }
  function finish() { const m = making; making = null; if (m.n.length < 3) { w.store.toast('세 음 이상 튕겨 주세요'); load(sid); return; } const T0 = m.n[m.n.length - 1][0], gap = T0 / (m.n.length - 1), len = Math.max(3.2, T0 + Math.min(2.4, gap * 2)); mine = { bpm: 96 / len * 60, n: m.n.map(([t, k, v]) => [Math.min(95, Math.round(t / len * 96)), k, +v.toFixed(2)]) }; w.store.set('mine', mine); own = true; th = 0; load(sid); last = -1; E = Math.max(E, .6); w.store.use(10); w.store.toast('내 곡이 원통에 새겨졌어요'); w.store.sync(); }
  const ang = (p) => { const [cx, cy] = w.px(new T.Vector3(0, 2, PZ)); return [Math.atan2(p.x - cx, -(p.y - cy) * 1.12), Math.hypot(p.x - cx, p.y - cy)]; };
  const api = {
    keen: 600,
    frame: { w: BW + .1, h: 2.1, d: BD, tilt: .46, fov: 22 },
    skins: [{ id: 'star', name: '작은 별', sw: 'linear-gradient(150deg,#e2b27a,#a66f3e)' }, { id: 'canon', name: '캐논', sw: 'linear-gradient(150deg,#d98a59,#7e3b20)' }, { id: 'arirang', name: '아리랑', sw: 'radial-gradient(circle at 40% 36%,#d8fff0 12%,#ffd8f0 20%,transparent 24%),linear-gradient(150deg,#4a3a33,#1d1512)' }, { id: 'lullaby', name: '자장가', sw: 'linear-gradient(150deg,#e6eff8,#9db4cc)', need: 70 }, { id: 'night', name: '고요한 밤', sw: 'linear-gradient(150deg,#b83a2c,#5a1510 60%,#ffd27a 62%)', need: 260 }],
    setSkin(id) { look = LOOK[id]; box.material.dispose(); box.material = wood({ ...look.box, scale: .85, rough: .34 }); brass.color.set(look.brass); drumM.color.set(look.brass); bed.color.set(look.brass).multiplyScalar(.85); plate.material.color.set(look.brass); velvet.color.set(look.velvet); velvet.sheenColor.set(look.velvet).lerp(new T.Color('#fff'), .4); knobM.color.set(look.knob); inlay.visible = !!look.inlay; load(id); },
    actions: [{ id: 'make', label: () => (making ? '다 새겼어요' : '내 곡 새기기'), on: () => !!making, run() { if (making) { finish(); return; } making = { n: [] }; E = 0; om = 0; notes = []; pinUp(); w.store.toast('위쪽 쇠빗을 튕겨 연주하세요'); w.store.sync(); } }, { id: 'own', label: () => (own ? '원래 곡' : '내 곡 듣기'), when: () => !!mine && !making, run() { own = !own; th = 0; load(sid); last = -1; E = Math.max(E, .5); } }],
    hint: [[0, 2.3, PZ - 1], [.9, 2.3, PZ], [0, 2.3, PZ + 1], [-.9, 2.3, PZ], [0, 2.3, PZ - 1]],
    mood() { E = 1; },
    down(p) { const [a, r] = ang(p), q = p.at(CY); if (r > 1.45 / w.unit && q.z < CZ + R + 1.5 && Math.abs(q.x) < 2.4) { p.comb = Math.round(q.x / .235 + (LN - 1) / 2); if (p.comb >= 0 && p.comb < Math.min(LN, song.scale.length)) { pluck(p.comb, .35 + p.force * .4); engrave(p.comb, .35 + p.force * .4); } return; } if (r > 2.1 / w.unit) return; if (making) finish(); drag = p; p.a = a; p.d = 0; w.foley.hit('leaf', .25, { pan: p.pan }); },
    move(p) { if (p.comb !== undefined) { const k = Math.round(p.at(CY).x / .235 + (LN - 1) / 2); if (k !== p.comb) { p.comb = k; if (k >= 0 && k < Math.min(LN, song.scale.length)) { pluck(k, clamp(.3 + p.speed / 1500, .3, .9)); engrave(k, clamp(.3 + p.speed / 1500, .3, .9)); } } return; } if (drag !== p) return; const [a, r] = ang(p); if (r < 12) return; let d = a - p.a; if (d > Math.PI) d -= 6.28318; if (d < -Math.PI) d += 6.28318; p.a = a; p.d += d; },
    up(p) { if (drag === p) drag = null; },
    update(dt, t) {
      const unit = song.bpm / 60 / total * 6.28318; let push = 0;
      if (drag) { const d = drag.d; drag.d = 0; if (d < 0) { back -= d; crank += d * .25; if (back > .3) { back = 0; w.foley.hit('latch', .4, { pitch: 1.5, pan: 0 }); } } else { crank += d; push = d / dt; E = clamp(E + d / 6.28318 * .085); const n = Math.floor(crank / .42); if (n !== turns) { turns = n; w.foley.hit('tick', .2 + clamp(push / 14) * .4, { pitch: .7, gain: 1.2 }); if (n % 5 === 0) w.store.use(1); } } }
      // 태엽이 풀리는 빠르기: 막바지에 느려진다
      const free = E > 0 && !making ? unit * clamp(E * 7, .16, 1) ** .6 : 0, goal = Math.max(free, clamp(push * ratio * .55, 0, unit * 1.7)); om = damp(om, goal, drag ? 9 : 5, dt); if (!drag) { E = Math.max(0, E - dt * .021); crank += om * .5 * dt; } if (om < .0004 && !goal) om = 0; th += om * dt;
      const beat = Math.floor(th / 6.28318 * total); if (beat !== last) { for (let b = last + 1; b <= beat && b - last < 6; b++) for (const n of notes) if (n[0] === b % total) pluck(n[1], n[2] * (.62 + clamp(om / unit) * .3) * rand(.88, 1.08)); last = beat; }
      drum.rotation.x = -th; cg.rotation.y = -crank; fan.rotation.y += om / unit * 17 * dt; let mv = false; for (const q of teeth) { if (!q.sp.still) { q.sp.step(dt); q.t.rotation.x = -q.sp.x * .55; mv = true; } }
      const f = sparks.update(dt); return mv || f || om > 0 || !!drag || !!making;
    },
    peek: () => ({ th, E, om, making: making?.n.length, mine: mine?.n.length, own, pins: notes.length })
  };
  return api;
};
