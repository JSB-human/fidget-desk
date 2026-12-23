// 금고: 다이얼 끝에 걸리는 무게로 번호를 찾고, 열리면 작은 물건을 하나 얻는다
import { T, clamp, damp, rand, rbox, cyl, lathe, loft, mesh, merge, metal, brushed, plastic, spun, wood, WOODS, contact, canvasTex, Spring, Sparks, rubber } from './kit.js';

const LOOK = {
  green: { body: () => plastic('#49635a', { roughness: .5, clearcoat: .3 }), trim: '#d9b25e', dial: '#15191b', ink: '#f7f3e4', knob: '#d5dcdf' },
  cream: { body: () => plastic('#efe3c8', { roughness: .36, clearcoat: .8 }), trim: '#c98f3a', dial: '#7e2a1b', ink: '#fff3d8', knob: '#f1c873' },
  black: { body: () => plastic('#1c2024', { roughness: .22, clearcoat: 1, grain: false }), trim: '#e2e7ea', dial: '#eceff0', ink: '#1b2023', knob: '#cfd6da' },
  wood: { body: () => wood({ ...WOODS.walnut, scale: .8, coat: .7, rough: .35 }), trim: '#e0b158', dial: '#2b1a10', ink: '#f5dfb2', knob: '#e9bd62' },
  gold: { body: () => brushed('#e7b956', .3), trim: '#fff3cc', dial: '#3a2410', ink: '#ffe9ae', knob: '#fff0c0' }
};
const G = () => metal('#f0bd55', .16), Sv = () => metal('#dde4e7', .14);
// 금고에서 나오는 열두 가지
const TREASURE = [
  ['금반지', () => [mesh(new T.TorusGeometry(.34, .06, 16, 48), G(), { pos: [0, .4, 0] }), mesh(new T.OctahedronGeometry(.16, 1).scale(1, .8, 1), gem('#7fe0ff'), { pos: [0, .84, 0] })]],
  ['조개', () => [mesh(shell(), new T.MeshPhysicalMaterial({ color: '#ffd9c8', roughness: .3, clearcoat: 1, side: T.DoubleSide, iridescence: .6 }), { pos: [0, .06, 0] })]],
  ['도토리', () => [mesh(lathe([[0, 0], [.12, .04], [.3, .3], [.29, .5]], 32), plastic('#b5763a', { roughness: .3, clearcoat: .8 })), mesh(lathe([[.33, .46], [.36, .56], [.24, .72], [.05, .8], [.04, .92], [0, .92]], 32), rubber('#6b4526'))]],
  ['유리구슬', () => [mesh(new T.SphereGeometry(.42, 40, 24), gem('#5fd0c0'), { pos: [0, .42, 0] }), mesh(new T.TorusKnotGeometry(.14, .05, 60, 8, 2, 3), plastic('#ff7a4a', { emissive: '#7a2a10' }), { pos: [0, .42, 0] })]],
  ['열쇠', () => [mesh(merge([new T.TorusGeometry(.2, .06, 12, 32).translate(0, .82, 0), rbox(.1, .66, .1, .04).translate(0, .34, 0), rbox(.26, .08, .08, .02).translate(.14, .08, 0), rbox(.2, .08, .08, .02).translate(.11, .24, 0)]), G())]],
  ['엽전', () => { const s = new T.Shape(); s.absarc(0, 0, .42, 0, 6.28318); const h = new T.Path(); h.moveTo(-.1, -.1); h.lineTo(-.1, .1); h.lineTo(.1, .1); h.lineTo(.1, -.1); h.closePath(); s.holes.push(h); return [mesh(new T.ExtrudeGeometry(s, { depth: .05, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 40 }).translate(0, .46, 0), metal('#c98f45', .34))]; }],
  ['보석', () => [mesh(new T.OctahedronGeometry(.44, 0).scale(.8, 1, .8).toNonIndexed(), gem('#ff4f7a', true), { pos: [0, .46, 0] })]],
  ['별', () => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28318 + 1.5708, r = i % 2 ? .2 : .46; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return [mesh(new T.ExtrudeGeometry(s, { depth: .06, bevelSize: .05, bevelThickness: .07, bevelSegments: 3 }).translate(0, .46, 0), G())]; }],
  ['방울', () => [mesh(new T.SphereGeometry(.36, 32, 20), G(), { pos: [0, .4, 0] }), mesh(new T.TorusGeometry(.1, .035, 10, 24), G(), { pos: [0, .82, 0] }), mesh(rbox(.5, .05, .74, .02), new T.MeshBasicMaterial({ color: '#3a220a' }), { pos: [0, .24, 0], cast: false })]],
  ['찻잔', () => [mesh(lathe([[.0, .04], [.2, .02], [.2, .08], [.36, .26], [.42, .6], [.38, .6], [.32, .28], [0, .16]], 40, .02), new T.MeshPhysicalMaterial({ color: '#a9d6c4', roughness: .16, clearcoat: 1 })), mesh(new T.TorusGeometry(.15, .035, 10, 24, 4), new T.MeshPhysicalMaterial({ color: '#a9d6c4', roughness: .16, clearcoat: 1 }), { pos: [.44, .36, 0], rot: [0, 0, -2] })]],
  ['모래시계', () => [mesh(merge([cyl(.3, .3, .08, 32).translate(0, .04, 0), cyl(.3, .3, .08, 32).translate(0, .9, 0), cyl(.03, .03, .8, 10).translate(.25, .46, 0), cyl(.03, .03, .8, 10).translate(-.25, .46, 0)]), wood({ ...WOODS.cherry, scale: 3 })), mesh(lathe([[.22, .08], [.22, .26], [.03, .47], [.22, .68], [.22, .86]], 32), gem('#eafcff')), mesh(lathe([[0, .08], [.19, .08], [.19, .2], [0, .32]], 24), plastic('#f0b04a'))]],
  ['왕관', () => { const p = []; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28318; p.push(new T.ConeGeometry(.12, .36, 12).translate(Math.cos(a) * .34, .46, Math.sin(a) * .34), new T.SphereGeometry(.06, 14, 10).translate(Math.cos(a) * .34, .68, Math.sin(a) * .34)); } return [mesh(merge([new T.CylinderGeometry(.4, .37, .28, 40, 1, true).translate(0, .18, 0), new T.TorusGeometry(.39, .045, 10, 40).rotateX(Math.PI / 2).translate(0, .06, 0), ...p]), new T.MeshPhysicalMaterial({ color: '#f0bd55', metalness: 1, roughness: .16, side: T.DoubleSide }))]; }]
];
function gem(c, flat) { return new T.MeshPhysicalMaterial({ color: c, roughness: .04, clearcoat: 1, transparent: true, opacity: .82, envMapIntensity: 1.9, flatShading: !!flat }); }
function shell() { const g = new T.PlaneGeometry(1, 1, 60, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = (p.getX(i)) * 2.5, r = (p.getY(i) + .5), f = .035 * r * Math.cos(a * 20); p.setXYZ(i, Math.sin(a) * r * .8 * (.8 + .2 * r), r * .82 * Math.cos(a * .9) * (1 - .1 * a * a * .3) + .0, .3 * Math.sin(r * 2.6) + f); } g.computeVertexNormals(); return g; }

export default (w) => {
  const S = 4.6, H = 4.5, DP = 2.4, F = DP / 2, DW = 3.7, DH = 3.6, CY = H / 2 + .12; let look = LOOK.green, a = 0, om = 0, dir = 0, drag = null, pins = 0, open = 0, state = 'shut', spinIn = 0, tremble = 0, wheel = new Spring(60, 9), door = new Spring(26, 6.4), prize = null, prizeId = 0, got = w.store.get('got', []), rest = 0, lastN = 0, glint = 0;
  const combo = [0, 0, 0], fresh = () => { let q = Math.round(a) ; for (let i = 0; i < 3; i++) { q = (q + 14 + Math.random() * 62 | 0) % 100; combo[i] = q; } pins = 0; }; fresh();
  const body = w.add(new T.Group()), sparks = new Sparks(w, 120, { size: .16 }), shelf = w.add(new T.Group()), roll = w.foley.rub([[1, 1, 1.2, 1]], .3);
  // 몸통: 앞이 뚫린 상자
  const s = new T.Shape(roundPts(S, H, .28)); s.holes.push(new T.Path(roundPts(DW + .1, DH + .1, .16).reverse())); const shellG = new T.ExtrudeGeometry(s, { depth: DP - .1, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 4 }).translate(0, CY, -F + .05), inside = new T.MeshStandardMaterial({ color: '#7a2430', roughness: .95, side: T.BackSide }), hull = mesh(shellG, plastic('#fff')); body.add(hull, mesh(new T.BoxGeometry(DW + .1, DH + .1, DP - .3), inside, { pos: [0, CY, -.12], cast: false }));
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.add(mesh(cyl(.22, .26, .14, 24), rubber('#16191b'), { pos: [x * (S / 2 - .4), .06, z * (F - .35)] })); w.add(contact(S + 1.6, DP + 1.8, .65));
  const trim = metal('#d9b25e', .22), rim = mesh(frameGeo(DW + .34, DH + .34, .14, .07).translate(0, CY, F + .03), trim); body.add(rim);
  for (const y of [-1.1, 1.1]) body.add(mesh(cyl(.12, .12, .7, 20), trim, { pos: [-DW / 2 - .17, CY + y, F + .1] }));
  const lamp = new T.PointLight('#ffd08a', 0, 7, 1.4); lamp.position.set(0, CY + 1.3, .3); body.add(lamp);
  // 문
  const hinge = new T.Group(); hinge.position.set(-DW / 2, CY, F - .02); body.add(hinge); const doorG = new T.Group(); doorG.position.x = DW / 2; hinge.add(doorG);
  const leaf = mesh(rbox(DW, DH, .34, .09), plastic('#fff')); leaf.position.z = -.06; doorG.add(leaf, mesh(frameGeo(DW - .3, DH - .3, .05, .03).translate(0, 0, .115), trim)); const bolts = new T.Group(); for (const y of [-1.1, 0, 1.1]) bolts.add(mesh(cyl(.1, .1, .5, 20).rotateZ(Math.PI / 2), metal('#dfe5e8', .12), { pos: [DW / 2, y, -.08] })); doorG.add(bolts);
  // 다이얼
  const DX = 0, DY = .34, dial = new T.Group(); dial.position.set(DX, DY, .13); doorG.add(dial); const dg = new T.Group(); dg.rotation.x = Math.PI / 2; dial.add(dg);
  const dialMat = plastic('#111', { roughness: .32, clearcoat: .8, grain: false }), knobM = metal('#d5dcdf', .24); const num = mesh(lathe([[.62, .3], [1.18, .22], [1.2, .12], [1.2, 0], [0, 0]], 72, .03), dialMat); const top = num.geometry.attributes, uv = top.uv, ps = top.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / 2.5 + .5, .5 - ps.getZ(i) / 2.5);
  const knurl = []; for (let i = 0; i < 120; i++) { const q = i / 120 * 6.28318, r = .58 + (i % 4 < 2 ? .03 : 0); knurl.push(new T.Vector2(Math.cos(q) * r, Math.sin(q) * r)); }
  dg.add(num, mesh(new T.ExtrudeGeometry(new T.Shape(knurl), { depth: .42, bevelEnabled: true, bevelSize: .03, bevelThickness: .05, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, .2, 0), knobM), mesh(lathe([[0, .72], [.46, .72], [.54, .68]], 56, .02), spun(knobM.clone(), { base: .5, amt: 1.1 })));
  const ringG = mesh(lathe([[1.24, .1], [1.3, .16], [1.42, .1], [1.44, 0], [1.24, 0]], 72, .03), trim); const rg = new T.Group(); rg.rotation.x = Math.PI / 2; rg.position.copy(dial.position); rg.add(ringG); doorG.add(rg, mesh(new T.ConeGeometry(.09, .2, 3).rotateZ(Math.PI).rotateY(0), new T.MeshStandardMaterial({ color: '#e8442c', emissive: '#8a1d0c', roughness: .4 }), { pos: [DX, DY + 1.34, .32] }));
  // 핀 셋: 번호가 맞을 때마다 내려앉는다
  const pin = [-.42, 0, .42].map((x) => { const m = mesh(lathe([[0, .2], [.09, .2], [.13, .14], [.13, 0]], 24, .02).rotateX(Math.PI / 2), metal('#8f9a9f', .3), { pos: [x, -1.42, .1] }); m.material.emissive = new T.Color('#ffb52e'); m.material.emissiveIntensity = 0; doorG.add(mesh(new T.TorusGeometry(.17, .03, 10, 28), trim, { pos: [x, -1.42, .12] }), m); return { m, x: 0, v: 0 }; });

  function skinDial() { dialMat.map?.dispose(); dialMat.map = canvasTex(1024, 1024, (g) => { g.fillStyle = look.dial; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512); g.fillStyle = look.ink; g.font = '700 64px "Pretendard Variable",Pretendard,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 100; i++) { g.save(); g.rotate(i / 100 * 6.28318); const L = i % 10 ? (i % 5 ? 28 : 42) : 52; g.fillRect(i % 10 ? -2 : -4, -478, i % 10 ? 4 : 8, L); if (i % 10 === 0) g.fillText(i, 0, -382); g.restore(); } }); dialMat.color.set('#fff'); dialMat.needsUpdate = true; }
  function showShelf() { for (const o of [...shelf.children]) shelf.remove(o); got.forEach((id, k) => { const t = item(id); t.scale.setScalar(.62); t.position.set((k % 6 - 2.5) * .74, H + .12 + .06, k < 6 ? .55 : -.45); t.rotation.y = -.3 + (id * 1.7 % .7); shelf.add(t); }); }
  const item = (i) => { const g = new T.Group(); g.add(...TREASURE[i][1]()); return g; };
  function hitPin(p) { pin[pins].v = 9; pins++; w.foley.hit('iron', .95, { pan: 0, pitch: 1 + pins * .12 }); w.foley.hit('brass', .4, { pitch: .8 + pins * .15, buzz: false }); w.store.use(4); glint = 1; if (pins === 3) { state = 'unlock'; om = 0; setTimeout(() => { w.foley.hit('iron', 1.1, { pitch: .62 }); }, 260); setTimeout(() => { state = 'open'; door.to = 1; w.foley.hit('hollow', 1, { pitch: .7 }); w.foley.puff(380, .22, .8, -.2, 160, .8, true); const left = TREASURE.map((_, i) => i).filter((i) => !got.includes(i)); prizeId = left.length ? left[Math.random() * left.length | 0] : Math.random() * 12 | 0; prize = item(prizeId); prize.position.set(0, CY - DH / 2 + .1, -.15); prize.scale.setScalar(1.7); body.add(prize); }, 620); } }
  function take() { if (!prize) return; const nw = !got.includes(prizeId); sparks.emit(0, CY - .6, .6, 40, 3, 4.6, '#ffd76a', 1.2); [0, 80, 170].forEach((d, i) => setTimeout(() => w.foley.note([784, 1046.5, 1568][i], .7, { kind: 'glass', pan: (i - 1) * .3 }), d)); w.store.use(12); body.remove(prize); prize = null; w.store.toast(TREASURE[prizeId][0]); if (nw) { got = [...got, prizeId]; w.store.set('got', got); showShelf(); const n = shelf.children[got.length - 1]; n.userData.drop = new Spring(170, 9, 2.2); n.userData.drop.to = 0; } setTimeout(shut, 700); }
  function shut() { if (state !== 'open') return; state = 'closing'; door.to = 0; }
  // 다이얼 위에서 손끝이 도는 각도
  const angle = (p) => { const [cx, cy] = w.px(dial.getWorldPosition(new T.Vector3())); return [Math.atan2(p.x - cx, -(p.y - cy)), Math.hypot(p.x - cx, p.y - cy)]; };
  function turn(d) { // d: 눈금
    const b = a; a += d; const n0 = Math.floor(b), n1 = Math.floor(a); if (n0 === n1) return; const dirn = Math.sign(d); const cnt = Math.min(6, Math.abs(n1 - n0)), sp = clamp(Math.abs(om) / 160);
    for (let k = 1; k <= Math.abs(n1 - n0); k++) { const n = ((n0 + dirn * k + (dirn < 0 ? 1 : 0)) % 100 + 100) % 100; if (state === 'shut' && n === combo[pins]) { tremble = 1; near = performance.now(); w.foley.hit('latch', .75, { pitch: .62 }); w.foley.buzz(.9, 0); hot = true; } else if (k <= cnt) { const c = ((n - combo[pins] + 150) % 100) - 50; const w8 = state === 'shut' ? clamp(1 - Math.abs(c) / 9) : 0; w.foley.hit('tick', .3 + sp * .35 + w8 * .25, { pitch: (n % 10 ? 1 : .78) * (1 - w8 * .4), gain: 1.3, pan: Math.sin(a * .0628) * .2 }); } }
    if (++rest % 40 === 0) w.store.use(1);
  }
  let hot = false, near = 0;

  const api = {
    frame: () => ({ w: S + .3, h: H + .72, d: DP, y0: 0, tilt: 1.2, fov: 24, key: [-.75, 1.1, .95], env: .85 }),
    skins: [{ id: 'green', name: '초록 금고', sw: 'radial-gradient(circle,#15191b 38%,#d9b25e 40% 50%,#49635a 52%)' }, { id: 'cream', name: '크림 금고', sw: 'radial-gradient(circle,#7e2a1b 38%,#c98f3a 40% 50%,#efe3c8 52%)' }, { id: 'black', name: '검정 금고', sw: 'radial-gradient(circle,#eceff0 38%,#aab3b8 40% 50%,#1c2024 52%)' }, { id: 'wood', name: '나무 금고', sw: 'radial-gradient(circle,#2b1a10 38%,#e0b158 40% 50%,#7a4a2c 52%)', need: 60 }, { id: 'gold', name: '황금 금고', sw: 'radial-gradient(circle,#3a2410 38%,#fff3cc 40% 50%,#e7b956 52%)', need: 220 }],
    setSkin(id) { look = LOOK[id]; hull.material.dispose(); leaf.material.dispose(); hull.material = look.body(); leaf.material = look.body(); trim.color.set(look.trim); knobM.color.set(look.knob); dg.children[2].material.color.set(look.knob); skinDial(); if (!shelf.children.length) showShelf(); },
    hint: [[0, CY + DY + 1, 1.5], [.8, CY + DY + .6, 1.5], [1, CY + DY - .1, 1.5], [.7, CY + DY - .8, 1.5]],
    down(p) { if (state === 'open') { if (prize) take(); else shut(); return; } if (state !== 'shut') return; const [q, r] = angle(p); if (r > 1.75 / w.unit) { w.foley.hit('iron', .3 + p.force * .4, { pan: p.pan, pitch: .7 }); return; } drag = p; p.a = q; p.w = 0; om = 0; w.foley.hit('leaf', .25); },
    move(p) { if (drag !== p) return; const [q, r] = angle(p); if (r < 10) return; let d = q - p.a; if (d > Math.PI) d -= 6.28318; if (d < -Math.PI) d += 6.28318; p.a = q; p.d = (p.d || 0) + d; },
    up(p) { if (drag !== p) return; drag = null; om = clamp(p.w || 0, -260, 260); if (Math.abs(om) < 14) om = 0; },
    shake() { w.foley.hit('hollow', .8); wheel.v += 2; },
    update(dt, t) {
      let step = 0; if (drag) { step = (drag.d || 0) * 100 / 6.28318; drag.d = 0; drag.w = damp(drag.w, step / dt, 18, dt); om = drag.w; } else if (om) { step = om * dt; om -= om * 1.9 * dt + Math.sign(om) * 14 * dt; if (Math.abs(om) < 3) om = 0; }
      if (step) { hot = false; const s0 = Math.sign(step); turn(step); if (dir && s0 !== dir && state === 'shut') { const c = Math.abs((((a - combo[pins]) % 100) + 150) % 100 - 50); if (c < 3.4 && Math.abs(om) < 120) { hitPin(); } } if (state === 'shut') dir = s0; }
      // 맞는 자리에 멈추면 핀이 걸린다
      if (state === 'shut' && Math.abs(om) < 8) { const c = Math.abs(((a - .5 - combo[pins]) % 100 + 150) % 100 - 50); if (c < 1.3 && performance.now() - near < 1600) { spinIn += dt; if (spinIn > .22) { spinIn = 0; a += ((combo[pins] + .5) - (((a % 100) + 100) % 100)) * .5; hitPin(); } } else spinIn = 0; }
      tremble = damp(tremble, 0, 9, dt); glint = damp(glint, 0, 2, dt); dg.rotation.z = 0; dg.rotation.y = -a / 100 * 6.28318 + Math.sin(t * 90) * tremble * .012; roll.set(clamp(Math.abs(om) / 300) * .05, 300 + Math.abs(om) * 3, 0);
      pin.forEach((q, i) => { const to = i < pins ? 1 : 0; q.v += ((to - q.x) * 320 - q.v * 16) * dt; q.x += q.v * dt; q.m.position.z = .1 - q.x * .09; q.m.material.emissiveIntensity = clamp(q.x) * (.5 + glint); q.m.material.color.set(q.x > .5 ? '#ffcf6a' : '#8f9a9f'); });
      bolts.position.x = damp(bolts.position.x, state === 'shut' || state === 'closing' && door.x < .02 ? 0 : -.36, 14, dt); if (door.to) door.k = 26; else door.k = 40; door.step(dt); if (door.x < 0) { if (Math.abs(door.v) > .4) { w.foley.hit('iron', 1.1, { pitch: .55 }); w.foley.hit('hollow', .9, { pitch: .8, buzz: false }); } door.x = 0; door.v = 0; if (state === 'closing') { state = 'shut'; fresh(); } } hinge.rotation.y = -door.x * 1.95; lamp.intensity = damp(lamp.intensity, state === 'open' ? 9 : 0, 5, dt);
      if (prize) { prize.rotation.y = t * 1.1; prize.position.y = CY - DH / 2 + .14 + Math.sin(t * 2.2) * .07; } let fall = false; for (const o of shelf.children) if (o.userData.drop) { const d = o.userData.drop; d.step(dt); if (d.x < 0) { if (Math.abs(d.v) > .8) w.foley.hit('wood', clamp(Math.abs(d.v) / 9), { pitch: 1.3 }); d.x = 0; d.v *= -.35; } o.position.y = H + .18 + d.x; fall = true; if (Math.abs(d.v) < .1 && d.x < .01) o.userData.drop = null; }
      const f = sparks.update(dt); return f || fall || !!step || state !== 'shut' || tremble > .01 || glint > .01 || !!drag || !door.still || pin.some((q, i) => Math.abs(q.v) > .01);
    },
    dispose() { roll.stop(); },
    peek() { return { combo: [...combo], pins, a, state }; }
  };
  return api;
};
function roundPts(x, y, r) { const o = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= 6; i++) { const a = (q + i / 6) * Math.PI / 2; o.push(new T.Vector2((q === 0 || q === 3 ? 1 : -1) * (x / 2 - r) + Math.cos(a) * r, (q < 2 ? 1 : -1) * (y / 2 - r) + Math.sin(a) * r)); } return o; }
function frameGeo(x, y, t, d) { const s = new T.Shape(roundPts(x, y, .2)); s.holes.push(new T.Path(roundPts(x - t * 2, y - t * 2, .14).reverse())); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .015, bevelThickness: .02, bevelSegments: 2 }); }
