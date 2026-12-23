// 모래 상자: 알갱이가 밀려 둑이 되고, 가파르면 스르르 흘러내린다
import { T, GLOW, NOISE, clamp, damp, lerp, rand, rbox, rrect, cyl, mesh, merge, metal, plastic, wood, WOODS, stone, contact, Sparks, spun } from './kit.js';

const LOOK = {
  river: ['#efd9ae', '#b98f58', 0, WOODS.walnut], white: ['#fbf6ec', '#c3b7a3', 0, WOODS.cherry], black: ['#6b6a70', '#2a2a30', .6, WOODS.maple], rose: ['#ffc9bd', '#c97a72', .25, WOODS.oak], star: ['#37448a', '#141a42', 1, WOODS.ebony]
};
const TOOLS = [['rake', '갈퀴'], ['hand', '손'], ['ball', '쇠구슬']];

export default (w) => {
  const as = w.aspect, W = as < 1 ? 6.4 : clamp(6.2 * as, 6.6, 11), D = as < 1 ? clamp(6.4 / as, 6.4, 9) : 6.2, GX = as < 1 ? 208 : 288, GZ = Math.round(GX * D / W), CS = W / GX, h = new Float32Array(GX * GZ), half = new Uint16Array(GX * GZ), REST = 0;
  const tex = new T.DataTexture(half, GX, GZ, T.RedFormat, T.HalfFloatType); tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true; const F16 = T.DataUtils.toHalfFloat;
  const ix = (x) => (x / W + .5) * GX, iz = (z) => (z / D + .5) * GZ; let dirty = [0, GZ], active = null, tool = w.store.get('tool', 0), sweep = null, hiss = w.foley.rub([[0, 1, .8, .8], [0, 2.2, 1.4, .5], [1, .35, .8, .5]], .15), noise = 0, sparkT = { value: 0 };
  for (let i = 0; i < h.length; i++) h[i] = (Math.random() - .5) * .012;
  { // 처음에는 잔잔한 물결 자국이 있다
    for (let z = 0; z < GZ; z++) for (let x = 0; x < GX; x++) { const X = (x / GX - .5) * W, Z = (z / GZ - .5) * D, r = Math.hypot(X - 1.1, Z - .7); h[z * GX + x] += r < 2.6 && r > .55 ? Math.cos(r * 13.4) * .05 * clamp((2.6 - r) * 2) : r >= 2.6 ? Math.cos(Z * 13.4 + Math.sin(X * .8) * .7) * .045 * clamp((r - 2.6) * 2) : 0; } }
  const u = { ht: { value: tex }, ca: { value: new T.Color() }, cb: { value: new T.Color() }, glt: { value: 0 }, tt: sparkT }, mat = new T.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform sampler2D ht;varying vec2 su;varying vec3 sp;').replace('#include <begin_vertex>', `su=vec2(position.x/${W.toFixed(3)}+.5,position.z/${D.toFixed(3)}+.5);vec3 transformed=position;transformed.y+=texture2D(ht,su).r;sp=(modelMatrix*vec4(transformed,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D ht;uniform vec3 ca,cb;uniform float glt,tt;varying vec2 su;varying vec3 sp;vec3 sN;${NOISE}`)
      .replace('#include <color_fragment>', `vec2 px=vec2(1./${GX}.,1./${GZ}.);float h0=texture2D(ht,su).r,hx=texture2D(ht,su+vec2(px.x,0.)).r-texture2D(ht,su-vec2(px.x,0.)).r,hz=texture2D(ht,su+vec2(0.,px.y)).r-texture2D(ht,su-vec2(0.,px.y)).r;
        vec2 gp=sp.xz*46.;float g1=hh(vec3(floor(gp),3.)),g2=hh(vec3(floor(gp*1.9),5.)),g3=nn(vec3(sp.xz*16.,1.));vec2 gj=vec2(g1-.5,g2-.5)*.42+vec2(nn(vec3(sp.xz*30.,2.))-.5,nn(vec3(sp.xz*30.,8.))-.5)*.5;
        sN=normalize(vec3(-hx/${(CS * 2).toFixed(5)}*.95+gj.x,1.,-hz/${(CS * 2).toFixed(5)}*.95+gj.y));
        float ao=0.;for(int i=0;i<6;i++){float a=float(i)*1.047;ao+=max(0.,texture2D(ht,su+vec2(cos(a),sin(a))*px*7.).r-h0);}ao=1.-clamp(ao*.95,0.,.55);
        float tone=clamp(.62+(g1-.5)*.34+(g2-.5)*.3+(g3-.5)*.25+h0*.5,0.,1.);diffuseColor.rgb=mix(cb,ca,tone)*ao;`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(sN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', `float sg=hh(vec3(floor(sp.xz*31.),9.));vec3 V_=normalize(cameraPosition-sp);float tw=pow(max(0.,sin(sg*600.+V_.x*30.+V_.y*22.+tt*(.6+sg))),24.);float dd=1.-smoothstep(.1,.45,length(fract(sp.xz*31.)-.5));totalEmissiveRadiance+=vec3(1.,.96,.88)*step(.93-glt*.05,sg)*tw*dd*(.35+glt*1.5);`); };
  const y0 = .55, plane = w.add(new T.Mesh(new T.PlaneGeometry(W, D, Math.min(GX, 208), Math.round(Math.min(GX, 208) * D / W)).rotateX(-Math.PI / 2), mat)); plane.position.y = y0; plane.receiveShadow = true; plane.frustumCulled = false;
  const frameM = new T.Shape(rrect(W + .62, D + .62, .3, 8).map(([x, z]) => new T.Vector2(x, z))); frameM.holes.push(new T.Path(rrect(W - .02, D - .02, .08, 4).map(([x, z]) => new T.Vector2(x, z)))); const rim = w.add(mesh(new T.ExtrudeGeometry(frameM, { depth: .86, bevelEnabled: true, bevelSize: .05, bevelThickness: .07, bevelSegments: 4 }).rotateX(Math.PI / 2).translate(0, .93, 0), wood())); w.add(contact(W + 2.4, D + 2.4, .6));
  const sparks = new Sparks(w, 80, { size: .13 });
  // 갈퀴와 쇠구슬
  const rakeM = wood({ ...WOODS.maple, scale: 1.5, axis: 'y', coat: .3 }), rake = w.add(new T.Group()); rake.add(mesh(rbox(1.66, .16, .2, .06), wood({ ...WOODS.maple, scale: 1.5 }), { pos: [0, .5, 0] }), mesh(merge(Array.from({ length: 6 }, (_, i) => new T.CylinderGeometry(.05, .025, .5, 10).translate((i - 2.5) * .28, .24, 0))), rakeM), mesh(cyl(.06, .07, 3.2, 14).translate(0, 1.6, 0).rotateX(.72).translate(0, .52, 0), rakeM)); rake.visible = false; let rakeA = 0;
  const ball = w.add(mesh(new T.SphereGeometry(.34, 40, 26), metal('#e3e8ea', .06))); const B = { x: -1.2, z: -1, vx: 0, vz: 0, idle: 0, auto: 0, q: new T.Quaternion() };
  // 조약돌과 묻힌 조개
  const pebbles = [[-1.95, 1.95, .56, '#7c8285', '#474c4e', .3], [1.1, .7, .46, '#a39a8c', '#6a6154', 1.2], [1.72, .42, .28, '#5f6a6c', '#2f3638', 2]].map(([x, z, r, a, b, rot], i) => { const g = new T.SphereGeometry(1, 40, 26), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const n = 1 + .07 * Math.sin(p.getX(k) * 2.7 + i * 2) + .05 * Math.sin(p.getZ(k) * 3.4 + i); p.setXYZ(k, p.getX(k) * n * r * 1.18, p.getY(k) * n * r * .66, p.getZ(k) * n * r); } g.computeVertexNormals(); const m = w.add(mesh(g, stone(a, b, { roughness: .55, normalScale: new T.Vector2(.12, .12) }))); m.rotation.y = rot; return { m, x, z, r, lift: 0, on: null, sh: null }; });
  const shellG = (() => { const g = new T.SphereGeometry(1, 40, 20, 0, 6.2832, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z + 1.02), r = Math.hypot(x, z + 1); p.setXYZ(i, x * .3 * (1 + .05 * Math.cos(a * 26)), y * .17 * (1 + .1 * Math.cos(a * 26) * clamp(r)), z * .28); } g.computeVertexNormals(); return g; })(), SC = ['#ffd9c8', '#fff2df', '#ffc2cf', '#e8dcff', '#d9f0e6'];
  let hidden = [], found = w.store.get('shells', 0); const hide = () => { hidden = Array.from({ length: 3 }, () => ({ x: rand(-W / 2 + .7, W / 2 - .7), z: rand(-D / 2 + .7, D / 2 - .7) })); }; hide(); const row = w.add(new T.Group());
  const shellMesh = (i) => mesh(shellG, new T.MeshPhysicalMaterial({ color: SC[i % 5], roughness: .28, clearcoat: 1, iridescence: .5 })); const shelf = () => { const n = Math.min(found, 12); while (row.children.length < n) { const i = row.children.length, m = shellMesh(i); m.scale.setScalar(.62); m.position.set(-W / 2 + .35 + i * .5, 1, D / 2 + .16); m.rotation.y = i; row.add(m); } }; shelf(); const out = [];

  const mark = (a, b) => { dirty = dirty ? [Math.min(dirty[0], a), Math.max(dirty[1], b)] : [a, b]; };
  // 한 점을 눌러 판다: 가운데 모래가 둘레로 밀린다
  function dig(x, z, r, depth, push = 1) {
    const cx = ix(x), cz = iz(z), R = r / CS, R2 = R * 1.9, x0 = Math.max(0, cx - R2 | 0), x1 = Math.min(GX - 1, cx + R2 + 1 | 0), z0 = Math.max(0, cz - R2 | 0), z1 = Math.min(GZ - 1, cz + R2 + 1 | 0); let moved = 0, ring = 0;
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const d = Math.hypot(i - cx, j - cz) / R; if (d < 1) { const k = j * GX + i, floor = -depth * Math.sqrt(1 - d * d); if (h[k] > floor) { const m = (h[k] - floor) * .7; h[k] -= m; moved += m; } } else if (d < 1.9) ring += (1.9 - d) * (d - .85); }
    if (moved > 0 && ring > 0) { const s = moved / ring * push; for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const d = Math.hypot(i - cx, j - cz) / R; if (d >= 1 && d < 1.9) { const k = j * GX + i; h[k] = Math.min(.5, h[k] + (1.9 - d) * (d - .85) * s); } } }
    mark(z0 - 2, z1 + 2); active = active ? [Math.min(active[0], x0 - 3), Math.max(active[1], x1 + 3), Math.min(active[2], z0 - 3), Math.max(active[3], z1 + 3), .5] : [x0 - 3, x1 + 3, z0 - 3, z1 + 3, .5]; return moved;
  }
  // 가파른 비탈은 무너진다
  function relax(n) {
    if (!active) return 0; const x0 = Math.max(1, active[0]), x1 = Math.min(GX - 2, active[1]), z0 = Math.max(1, active[2]), z1 = Math.min(GZ - 2, active[3]), lim = CS * .78; let fall = 0;
    for (let q = 0; q < n; q++) for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const k = j * GX + i, a = h[k]; for (const o of [1, GX, GX + 1, GX - 1]) { const d = a - h[k + o], L = o === 1 || o === GX ? lim : lim * 1.41; if (d > L) { const m = (d - L) * .24; h[k] -= m; h[k + o] += m; fall += m; } else if (d < -L) { const m = (-d - L) * .24; h[k] += m; h[k + o] -= m; fall += m; } } }
    mark(z0, z1 + 1); if (fall < .02) active = null; return fall;
  }
  const inside = (q, m = .15) => { q.x = clamp(q.x, -W / 2 + m, W / 2 - m); q.z = clamp(q.z, -D / 2 + m, D / 2 - m); return q; };
  function stroke(p, a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / .07)); let m = 0; if (d > .004) p.dir = lerpA(p.dir ?? Math.atan2(b.x - a.x, b.z - a.z), Math.atan2(b.x - a.x, b.z - a.z), clamp(d * 2.6));
    for (let i = 1; i <= n; i++) { const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n); if (TOOLS[tool][0] === 'rake') { const A = p.dir ?? 0, cx = Math.cos(A), sx = -Math.sin(A); for (let k = 0; k < 6; k++) { const o = (k - 2.5) * .28, X = x + cx * o, Z = z + sx * o; if (Math.abs(X) < W / 2 - .08 && Math.abs(Z) < D / 2 - .08) m += dig(X, Z, .1, .125, .95); } } else { m += dig(x, z, .3, .2 + clamp(p.held * .22, 0, .2)); for (const s of hidden) if (Math.hypot(s.x - x, s.z - z) < .3) reveal(s); } }
    return m; }
  const lerpA = (a, b, t) => { let d = (b - a) % 6.28318; if (d > Math.PI) d -= 6.28318; if (d < -Math.PI) d += 6.28318; if (Math.abs(d) > Math.PI / 2 && TOOLS[tool][0] === 'rake') d -= Math.sign(d) * Math.PI; return a + d * t; };
  function reveal(s) { hidden.splice(hidden.indexOf(s), 1); const m = shellMesh(found); w.add(m); out.push({ m, x: s.x, z: s.z, t: 0, r: rand(6) }); w.foley.hit('glass', .5, { pitch: .8, pan: w.pan(s.x) }); w.foley.note(1174.7, .4, { kind: 'glass', pan: w.pan(s.x) }); sparks.emit(s.x, y0 + .3, s.z, 12, 1.5, 2.6, '#fff0c8', .9); w.store.use(8); if (!hidden.length) setTimeout(hide, 9000); }
  function rollBall(dt) {
    B.idle += dt; const sp = Math.hypot(B.vx, B.vz); if (TOOLS[tool][0] !== 'ball') return 0;
    if (B.on) { const q = inside(B.on.at(y0 + .2), .36); B.vx = clamp((q.x - B.x) * 14, -16, 16); B.vz = clamp((q.z - B.z) * 14, -16, 16); B.idle = 0; B.auto = 0; } else if (B.idle > 2.6) { // 가만두면 혼자 무늬를 그린다
      B.auto += dt; const t = B.auto * .62, R = Math.min(W, D) * .43 * (.28 + .72 * Math.abs(Math.sin(t * .083 + .5))), a = t * 1.0, k = R * (.72 + .28 * Math.cos(a * 5.02)), tx = Math.cos(a) * k * (W > D ? Math.min(1.35, W / D) : 1), tz = Math.sin(a) * k * (D > W ? Math.min(1.25, D / W) : 1); B.vx = damp(B.vx, (tx - B.x) * 4, 5, dt); B.vz = damp(B.vz, (tz - B.z) * 4, 5, dt); } else { const f = Math.exp(-dt * 1.5); B.vx *= f; B.vz *= f; if (sp < .05) B.vx = B.vz = 0; }
    const ox = B.x, oz = B.z; B.x += B.vx * dt; B.z += B.vz * dt; const mx = W / 2 - .36, mz = D / 2 - .36; for (const [k, v, m] of [['x', 'vx', mx], ['z', 'vz', mz]]) if (Math.abs(B[k]) > m) { B[k] = Math.sign(B[k]) * m; if (Math.abs(B[v]) > 1) w.foley.hit('wood', clamp(Math.abs(B[v]) / 12), { pan: w.pan(B.x), pitch: 1.1 }); B[v] *= -.45; }
    for (const b of pebbles) { const dx = B.x - b.x, dz = B.z - b.z, d = Math.hypot(dx, dz), m = b.r * 1.02 + .3; if (d < m && !b.on) { const nx = dx / d, nz = dz / d, vn = B.vx * nx + B.vz * nz; B.x = b.x + nx * m; B.z = b.z + nz * m; if (vn < 0) { if (vn < -.8) w.foley.hit('stone', clamp(-vn / 10), { pan: w.pan(B.x) }); B.vx -= vn * 1.5 * nx; B.vz -= vn * 1.5 * nz; } } }
    const dx = B.x - ox, dz = B.z - oz, d = Math.hypot(dx, dz); if (d > .0005) { const n = Math.ceil(d / .08); for (let i = 1; i <= n; i++) dig(lerp(ox, B.x, i / n), lerp(oz, B.z, i / n), .23, .13); const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(dz / d, 0, -dx / d), d / .34); ball.quaternion.premultiply(q); } return d / dt;
  }
  const api = {
    frame: { w: W + .7, h: 1, d: D + .7, tilt: .34, fov: 22 },
    skins: [{ id: 'river', name: '강모래', sw: 'radial-gradient(circle at 36% 30%,#fff0cf,#e3c48f 50%,#b98f58)' }, { id: 'white', name: '흰 모래', sw: 'radial-gradient(circle at 36% 30%,#fff,#eee5d4 60%,#c3b7a3)' }, { id: 'rose', name: '분홍 모래', sw: 'radial-gradient(circle at 36% 30%,#ffe6df,#ffb9ac 55%,#c97a72)' }, { id: 'black', name: '검은 모래', sw: 'radial-gradient(circle at 36% 30%,#a5a4ab,#55545c 50%,#2a2a30)', need: 80 }, { id: 'star', name: '별모래', sw: 'radial-gradient(circle at 30% 30%,#fff 5%,transparent 8%),radial-gradient(circle at 66% 60%,#fff 4%,transparent 7%),radial-gradient(circle,#5a72cc,#1b2358)', need: 300 }],
    actions: [{ id: 'tool', label: () => TOOLS[tool][1], run() { tool = (tool + 1) % 3; w.store.set('tool', tool); B.idle = 0; B.auto = 0; w.foley.hit(tool === 2 ? 'chrome' : 'wood', .5); } }, { id: 'flat', label: '평평하게', run() { if (!sweep) sweep = { x: -W / 2 - .4 }; } }],
    setSkin(id) { const L = LOOK[id]; u.ca.value.set(L[0]); u.cb.value.set(L[1]); u.glt.value = L[2]; rim.material.dispose(); rim.material = wood({ ...L[3], scale: .8, coat: .4 }); },
    hint: [[-1.9, y0, -1.6], [-.4, y0, -2.2], [1, y0, -1.4], [2, y0, -2]],
    down(p) { for (const b of pebbles) { const [x, y] = w.px(new T.Vector3(b.x, y0 + .2, b.z)); if (Math.hypot(p.x - x, p.y - y) < Math.max(24, b.r / w.unit)) { b.on = p; p.b = b; const q = p.at(y0); p.o = [b.x - q.x, b.z - q.z]; w.foley.hit('stone', .3, { pan: p.pan }); return; } }
      if (TOOLS[tool][0] === 'ball') { B.on = p; return; } p.q = inside(p.at(y0)); p.s = 1; noise += .5 * p.force; stroke(p, p.q, p.q); w.foley.buzz(.3); },
    move(p) { if (p.b) { const q = inside(p.at(y0), .4); p.b.x = clamp(q.x + p.o[0], -W / 2 + .5, W / 2 - .5); p.b.z = clamp(q.z + p.o[1], -D / 2 + .5, D / 2 - .5); return; } if (!p.s) return; const c = p.path.length ? p.path : [[p.x, p.y]]; for (const [x, y] of c) { const q = inside(w.at(x, y, y0)); const m = stroke(p, p.q, q); p.len = (p.len || 0) + Math.hypot(q.x - p.q.x, q.z - p.q.z); noise += clamp(m * .06, 0, .3); p.q = q; } p.path.length = 0; if (p.len > 4) { p.len = 0; w.store.use(1); } if (p.speed > 200) w.foley.buzz(clamp(p.speed / 2600) * .22, 46); },
    up(p) { if (p.b) { const b = p.b; b.on = null; b.drop = 1; w.store.use(1); } if (B.on === p) { B.on = null; B.vx = clamp(p.vx * w.unit, -15, 15); B.vz = clamp(p.vy * w.unit, -15, 15); B.idle = 0; w.store.use(1); } },
    shake(s) { for (let i = 0; i < h.length; i++) h[i] *= 1 - s * .3; mark(0, GZ); w.foley.puff(1500, .2 * s, .3); },
    update(dt, t) {
      sparkT.value = t; const fall = relax(2), bs = rollBall(dt); noise = damp(noise, 0, 13, dt); let sp = 0, pan = 0, hand = null; for (const p of w.pointers.values()) if (p.s) { sp = Math.max(sp, p.speed); pan = p.pan; hand = p; }
      hiss.set(clamp(sp / 1500) ** .8 * .95 + clamp(noise) * .16 + clamp(bs / 12) * .4 + clamp(fall * .02) * .16, 1400 + sp * 1.6 + bs * 180, hand ? pan : w.pan(B.x));
      const rk = TOOLS[tool][0] === 'rake'; if (hand && rk) { rake.visible = true; const A = hand.dir ?? 0; rakeA = A; rake.position.set(hand.q.x, y0 - .1, hand.q.z); rake.rotation.y = A; rake.children[2].rotation.y = Math.cos(A) < 0 ? Math.PI : 0; } else if (rake.visible) { rake.position.y += dt * 9; rake.position.z += dt * 5; if (rake.position.y > 5) rake.visible = false; }
      ball.visible = TOOLS[tool][0] === 'ball'; const hb = sample(B.x, B.z); ball.position.set(B.x, y0 + .22 + clamp(hb, -.13, .1), B.z);
      for (const b of pebbles) { b.lift = damp(b.lift, b.on ? .75 : 0, b.on ? 12 : 16, dt); if (b.drop && b.lift < .05) { b.drop = 0; dig(b.x, b.z, b.r * 1.02, .16, .8); w.foley.hit('stone', .4, { pan: w.pan(b.x) }); w.foley.puff(1100, .14, .12, w.pan(b.x)); } b.m.position.set(b.x, y0 + b.r * .28 + b.lift, b.z); b.m.rotation.z = b.lift * .12; }
      for (let i = out.length - 1; i >= 0; i--) { const s = out[i]; s.t += dt; const a = clamp(s.t / .5), fly = clamp((s.t - 1.5) / .7), e = fly * fly * (3 - 2 * fly), n = Math.min(found, 11); s.m.position.set(lerp(s.x, -W / 2 + .35 + n * .5, e), y0 + .05 + Math.sin(a * Math.PI) * .8 + a * .1 + Math.sin(e * Math.PI) * 1.6, lerp(s.z, D / 2 + .16, e)); s.m.rotation.y = s.r + s.t * 1.5 * (1 - e); s.m.scale.setScalar(lerp(1.5, .62, e)); if (fly >= 1) { s.m.parent.remove(s.m); s.m.material.dispose(); out.splice(i, 1); w.store.set('shells', ++found); shelf(); w.foley.hit('wood', .4, { pitch: 1.6 }); } }
      if (sweep) { const x1 = sweep.x + dt * W * 1.05; const a = Math.max(0, ix(sweep.x) | 0), b = Math.min(GX, ix(x1) | 0); for (let i = a; i < b; i++) for (let j = 0; j < GZ; j++) h[j * GX + i] = (Math.random() - .5) * .012; mark(0, GZ); sweep.x = x1; board.visible = true; board.position.set(x1, y0 + .3, 0); hiss.set(.5, 2200, x1 / W * 1.4); if (x1 > W / 2 + .1) { sweep = null; board.visible = false; w.foley.hit('wood', .6, { pan: .6 }); w.store.use(3); for (const b of pebbles) dig(b.x, b.z, b.r * 1.02, .12, .8); } }
      if (dirty) { const a = clamp(dirty[0], 0, GZ) * GX, b = clamp(dirty[1] + 1, 0, GZ) * GX; for (let i = a; i < b; i++) half[i] = F16(h[i]); tex.needsUpdate = true; dirty = null; }
      const f = sparks.update(dt); return f || !!active || w.pointers.size > 0 || rake.visible || !!sweep || out.length > 0 || pebbles.some((b) => b.lift > .002) || (tool === 2 && (bs > .01 || B.idle < 4 || B.auto > 0)) || u.glt.value > .3;
    },
    dispose() { hiss.stop(); }
  };
  const board = w.add(mesh(merge([rbox(.16, .7, D - .1, .05), rbox(.26, .18, 1.6, .07).translate(0, .42, 0)]), wood({ ...WOODS.cherry, axis: 'z', scale: .9 }))); board.visible = false;
  const sample = (x, z) => h[clamp(iz(z) | 0, 0, GZ - 1) * GX + clamp(ix(x) | 0, 0, GX - 1)];
  for (const b of pebbles) dig(b.x, b.z, b.r * 1.02, .12, .8); return api;
};
