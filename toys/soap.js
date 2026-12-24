// 비누 깎기: 칼이 지나간 자리만큼 비누가 얇게 말려 올라오고, 속에 숨은 작은 물건이 드러난다
import { T, NOISE, clamp, damp, lerp, rand, rbox, rrect, lathe, merge, mesh, metal, plastic, wood, WOODS, contact, Sparks } from './kit.js';

// 위에서부터 층층이 다른 색
const LOOK = {
  milk: { c: ['#fff1dc', '#ffc3ae', '#ff8f8a', '#c9485e'], rough: .42, marble: .5 },
  mint: { c: ['#e9fff4', '#a9ecd0', '#5fcbb0', '#2f9c98'], rough: .4, marble: .8 },
  candy: { c: ['#ff7fa8', '#ffd45e', '#7fd8e8', '#b79bf2'], rough: .36, marble: .15 },
  night: { c: ['#3a3f86', '#7a4fb0', '#e06aa8', '#ffc27a'], rough: .32, marble: 1, glit: 1 },
  honey: { c: ['#ffd76a', '#f7b23a', '#de8420', '#fff0b8'], rough: .2, marble: .6, glit: .4 }
};
const W = 5.4, H = 1.75, GX = 216, R = .55, CS = W / GX; let D = 3.9, GZ = 156;
const starShape = (r1, r2, n) => { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / n / 2 * 6.28318, r = i % 2 ? r2 : r1; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0); } return s; };
const thick = (s, d = .16) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .07, bevelThickness: .09, bevelSegments: 4, curveSegments: 20 }).rotateX(-Math.PI / 2).translate(0, .09, 0);
const gold = () => metal('#f0bd55', .18);
// 비누 속에 숨는 여덟 가지
const HIDE = [
  ['별', () => [mesh(thick(starShape(.46, .21, 5)), gold())]],
  ['하트', () => { const s = new T.Shape(); s.moveTo(0, -.4); s.bezierCurveTo(-.75, .1, -.36, .56, 0, .24); s.bezierCurveTo(.36, .56, .75, .1, 0, -.4); return [mesh(thick(s), plastic('#e8425a', { roughness: .16, clearcoat: 1 }))]; }],
  ['오리', () => { const y = plastic('#ffcf33', { roughness: .3, clearcoat: .9 }); return [mesh(merge([new T.SphereGeometry(.36, 28, 18).scale(1.15, .72, .86).translate(-.05, .26, 0), new T.SphereGeometry(.21, 24, 16).translate(.24, .58, 0), new T.ConeGeometry(.12, .3, 14).rotateZ(1.1).translate(-.46, .4, 0)]), y), mesh(rbox(.18, .06, .2, .03).translate(.46, .55, 0), plastic('#f2702a')), mesh(merge([new T.SphereGeometry(.034, 10, 8).translate(.36, .65, .13), new T.SphereGeometry(.034, 10, 8).translate(.36, .65, -.13)]), plastic('#16110c'), { cast: false })]; }],
  ['단추', () => { const s = new T.Shape(); s.absarc(0, 0, .42, 0, 6.28318); for (const [x, y] of [[-.11, -.11], [.11, -.11], [-.11, .11], [.11, .11]]) { const h = new T.Path(); h.absarc(x, y, .055, 0, 6.28318, true); s.holes.push(h); } return [mesh(thick(s, .06), plastic('#3f8fd6', { roughness: .22, clearcoat: 1 }))]; }],
  ['진주', () => [mesh(new T.SphereGeometry(.34, 36, 24).translate(0, .34, 0), new T.MeshPhysicalMaterial({ color: '#fbf3ee', roughness: .16, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.7 }))]],
  ['꽃', () => { const s = new T.Shape(); for (let i = 0; i <= 80; i++) { const a = i / 80 * 6.28318, r = .3 + .15 * Math.abs(Math.cos(a * 2.5)); i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0); } return [mesh(thick(s, .08), plastic('#ffffff', { roughness: .4 })), mesh(new T.SphereGeometry(.15, 20, 12).scale(1, .6, 1).translate(0, .28, 0), plastic('#ffc531'))]; }],
  ['달', () => { const s = new T.Shape(); s.absarc(0, 0, .44, .7, 5.58); s.absarc(.24, 0, .31, 5.05, 1.23, true); return [mesh(thick(s), metal('#e6ebee', .14))]; }],
  ['보석', () => [mesh(lathe([[0, 0], [.42, .34], [.3, .52], [0, .52]], 8).toNonIndexed(), (() => { const m = new T.MeshPhysicalMaterial({ color: '#39d0c0', roughness: .04, clearcoat: 1, flatShading: true, transparent: true, opacity: .9, envMapIntensity: 1.8 }); return m; })())]]
];
const BLADES = [['wide', '넓은 칼'], ['round', '둥근 칼'], ['cube', '네모 칼']];

export default (w) => {
  D = w.aspect < 1 ? 5 : 3.9; GZ = Math.round(D / CS); // 세로 화면에서는 더 큰 덩어리
  const h = new Float32Array(GX * GZ), half = new Uint16Array(GX * GZ), F16 = T.DataUtils.toHalfFloat, tex = new T.DataTexture(half, GX, GZ, T.RedFormat, T.HalfFloatType); tex.minFilter = tex.magFilter = T.LinearFilter;
  let look = LOOK.candy, tool = w.store.get('tool', 0), dirty = 1, cutting = null, out = 0, gem = null, gemId = 0, gemT = 0, got = w.store.get('got', []), noise = 0, left = 1, hint = 0, lift = 0;
  const sparks = new Sparks(w, 90, { size: .14 }), scrape = w.foley.rub([[0, 1, 1.4, .8], [0, 2.6, 2.2, .5], [1, .3, 1, .5]], .15);
  const u = { ht: { value: tex }, cc: { value: [0, 1, 2, 3].map(() => new T.Color()) }, mar: { value: .5 }, glit: { value: 0 }, sd: { value: 1 } };

  // ---------- 비누 덩어리: 윗면은 높이 그림을 따라 내려앉는다 ----------
  const round = (x, z) => { const cx = W / 2 - R, cz = D / 2 - R, dx = Math.abs(x) - cx, dz = Math.abs(z) - cz; if (dx <= 0 || dz <= 0) return [x, z]; const a = dx / R, b = dz / R; return [Math.sign(x) * (cx + R * a * Math.sqrt(1 - b * b / 2)), Math.sign(z) * (cz + R * b * Math.sqrt(1 - a * a / 2))]; };
  const geo = (() => {
    const nx = 170, nz = 122, pos = [], side = [], idx = [], id = (i, j) => j * (nx + 1) + i;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const [x, z] = round((i / nx - .5) * W, (j / nz - .5) * D); pos.push(x, 1, z); side.push(0); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) idx.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1));
    const ring = []; for (let i = 0; i < nx; i++) ring.push(id(i, nz)); for (let j = nz; j > 0; j--) ring.push(id(nx, j)); for (let i = nx; i > 0; i--) ring.push(id(i, 0)); for (let j = 0; j < nz; j++) ring.push(id(0, j));
    const s0 = pos.length / 3; for (const r of ring) { for (const y of [1, 0]) { pos.push(pos[r * 3], y, pos[r * 3 + 2]); side.push(1); } }
    for (let i = 0; i < ring.length; i++) { const a = s0 + i * 2, b = s0 + (i + 1) % ring.length * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('side', new T.Float32BufferAttribute(side, 1)); g.setIndex(idx);
    const nr = new Float32Array(pos.length); for (let i = 0; i < pos.length / 3; i++) { if (!side[i]) { nr[i * 3 + 1] = 1; continue; } const x = pos[i * 3], z = pos[i * 3 + 2], cx = clamp(x, -W / 2 + R, W / 2 - R), cz = clamp(z, -D / 2 + R, D / 2 - R), l = Math.hypot(x - cx, z - cz) || 1; nr[i * 3] = (x - cx) / l; nr[i * 3 + 2] = (z - cz) / l; } g.setAttribute('normal', new T.BufferAttribute(nr, 3)); return g;
  })();
  const head = `uniform sampler2D ht;varying vec3 vL;varying float vS;`, disp = `vec2 huv=vec2(position.x/${W.toFixed(3)}+.5,position.z/${D.toFixed(3)}+.5);vec3 transformed=vec3(position.x,position.y*max(.02,texture2D(ht,clamp(huv,.004,.996)).r),position.z);`;
  const mat = new T.MeshPhysicalMaterial({ roughness: .4, clearcoat: .25, clearcoatRoughness: .4, sheen: .3 });
  // 층 색과 결: 덩어리와 깎인 조각이 같은 셈을 쓴다
  const paint = `${NOISE} uniform vec3 cc[4];uniform float mar,sd; vec3 soap(vec3 p){float y=p.y+(nn(vec3(p.xz*.9,sd))-.5)*mar*.9+(nn(vec3(p.xz*2.6,sd+3.))-.5)*mar*.28;float k=clamp((${H.toFixed(2)}-y)/${H.toFixed(2)}*4.2,0.,2.999);int i=int(k);float f=smoothstep(.42,.58,fract(k));vec3 a=cc[0],b=cc[1];if(i==1){a=cc[1];b=cc[2];}if(i==2){a=cc[2];b=cc[3];}return mix(a,b,f)*(.96+.08*nn(p*14.));}`;
  mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float side;${head}`).replace('#include <begin_vertex>', `${disp}vL=transformed;vS=side;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${head}${paint}uniform float glit;`)
      .replace('#include <color_fragment>', `vec2 px=vec2(1./${GX}.,1./${GZ}.),su=vec2(vL.x/${W.toFixed(3)}+.5,vL.z/${D.toFixed(3)}+.5);diffuseColor.rgb=soap(vL);vec3 sN=vec3(0.,1.,0.);float ao=0.;if(vS<.5){float h0=texture2D(ht,su).r;float hx=texture2D(ht,su+vec2(px.x,0.)).r-texture2D(ht,su-vec2(px.x,0.)).r,hz=texture2D(ht,su+vec2(0.,px.y)).r-texture2D(ht,su-vec2(0.,px.y)).r;sN=normalize(vec3(-hx/${(CS * 2).toFixed(5)},1.,-hz/${(CS * 2).toFixed(5)})+vec3(nn(vL*24.)-.5,0.,nn(vL*24.+7.)-.5)*.05);for(int i=0;i<6;i++){float a=float(i)*1.047;ao+=max(0.,texture2D(ht,su+vec2(cos(a),sin(a))*px*7.).r-h0);}ao=clamp(ao*.55,0.,.5);}diffuseColor.rgb*=1.-ao;`)
      .replace('#include <normal_fragment_maps>', 'if(vS<.5)normal=normalize((viewMatrix*vec4(sN,0.)).xyz);')
      .replace('#include <opaque_fragment>', `float bk=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);outgoingLight+=diffuseColor.rgb*(.07+bk*.18);if(glit>.01){vec3 g=floor(vL*34.);float r=hh(g);vec3 gn=normalize(vec3(hh(g+1.),hh(g+2.),hh(g+3.))-.5);outgoingLight+=vec3(1.,.9,.75)*pow(abs(dot(gn,normalize(vViewPosition))),20.)*step(.72,r)*glit*1.6*smoothstep(.45,.2,length(fract(vL*34.)-.5));}\n#include <opaque_fragment>`); };
  const block = w.add(mesh(geo, mat)); block.frustumCulled = false; block.position.y = .16; const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); dm.onBeforeCompile = (s) => { s.uniforms.ht = u.ht; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform sampler2D ht;').replace('#include <begin_vertex>', disp); }; block.customDepthMaterial = dm;
  const tray = w.add(mesh(rbox(W + .7, .16, D + .7, .07), wood({ ...WOODS.maple, scale: .9 }), { pos: [0, .08, 0] })); w.add(contact(W + 2.2, D + 2.2, .6));

  // ---------- 말려 올라온 조각 ----------
  const chipM = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, side: T.DoubleSide, sheen: .3 }), SEG = 44, chips = [], cubes = [], WC = 6;
  function chip() { let c = chips.length < 16 ? null : chips.shift(); if (!c) { const g = new T.BufferGeometry(), n = (SEG + 1) * (WC + 1), idx = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3)); for (let i = 0; i < SEG; i++) for (let k = 0; k < WC; k++) { const a = i * (WC + 1) + k, b = a + WC + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } g.setIndex(idx); c = { m: w.add(mesh(g, chipM)) }; c.m.frustumCulled = false; } chips.push(c); Object.assign(c, { L: 0, state: 0, v: new T.Vector3(), r: new T.Vector3(), y: 0 }); c.m.scale.setScalar(1); c.m.visible = true; c.m.rotation.order = 'YXZ'; return c; }
  // 칼날에서 떠나 위로 감기는 나선. 먼저 깎인 쪽이 안쪽으로 말린다
  function curl(c, L, wd, col) {
    c.L = L = Math.min(L, 5.2); c.w = wd; const p = c.m.geometry.attributes.position, q = c.m.geometry.attributes.color, du = L / SEG; let a = .55, x = 0, y = .02; const wob = c.wob ??= rand(6);
    for (let i = 0; i <= SEG; i++) { const s = i / SEG, r = .13 + .075 * (L * (1 - s)) ** .8, half_ = wd / 2 * (.86 + .14 * Math.sin(i * 1.7 + wob) * .6) * (i > SEG - 4 ? (SEG - i + 1) / 5 : 1); for (let k = 0; k <= WC; k++) { const j = i * (WC + 1) + k, e = k / WC * 2 - 1; p.setXYZ(j, x + e * e * .04, y + e * s * .16 * Math.sin(wob) + e * e * .03, e * half_); const f = .9 + .1 * Math.sin(i * 2.1 + k); q.setXYZ(j, col.r * f, col.g * f, col.b * f); } x -= Math.cos(a) * du; y += Math.sin(a) * du; a += du / r; }
    p.needsUpdate = q.needsUpdate = true; c.m.geometry.computeVertexNormals(); }
  // 네모 칼로 쪼개진 작은 조각
  const cubeN = 150, cubeM = new T.InstancedMesh(rbox(.2, .2, .2, .03, 1), new T.MeshPhysicalMaterial({ roughness: .45, clearcoat: .2 }), cubeN); cubeM.castShadow = true; cubeM.receiveShadow = true; cubeM.frustumCulled = false; w.add(cubeM); { const z = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < cubeN; i++) { cubeM.setMatrixAt(i, z); cubeM.setColorAt(i, new T.Color('#fff')); cubes.push({ on: 0, p: new T.Vector3(), v: new T.Vector3(), r: new T.Euler(), w: new T.Vector3(), s: 1 }); } } let ci = 0;
  const tone = (y, x, z) => { const k = clamp((H - y) / H * 4.2, 0, 2.99), i = k | 0, f = k % 1 > .5 ? 1 : 0; return new T.Color().copy(u.cc.value[i + f]); };
  function crumb(x, y, z) { const i = ci = (ci + 1) % cubeN, c = cubes[i]; c.on = 1; c.p.set(x, y + .2, z); c.v.set(rand(-1.6, 1.6), rand(1.5, 4), rand(-1.2, 2.2)); c.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); c.r.set(rand(6), rand(6), rand(6)); c.s = rand(.75, 1.15); cubeM.setColorAt(i, tone(y)); cubeM.instanceColor.needsUpdate = true; }

  // ---------- 칼 ----------
  const knife = w.add(new T.Group()), steel = metal('#dfe5e8', .16), heads = [
    (() => { const g = new T.Group(); g.add(mesh(rbox(.05, .8, 1.3, .02).translate(0, .4, 0), steel), mesh(rbox(.2, .22, 1.36, .06).translate(0, .86, 0), metal('#d9a94c', .24))); return g; })(),
    (() => { const g = new T.Group(); g.add(mesh(new T.CylinderGeometry(.36, .3, .8, 32, 1, true, Math.PI * .02, Math.PI * .96).translate(0, .4, 0), metal('#dfe5e8', .16, { side: T.DoubleSide })), mesh(lathe([[0, .8], [.36, .8], [.24, .98], [.14, 1.02], [0, 1.02]], 32), metal('#d9a94c', .24))); return g; })(),
    (() => { const g = new T.Group(), b = []; for (let i = -2; i <= 2; i++) b.push(rbox(.03, .74, .03, .01, 1).translate(0, .38, i * .26)); b.push(rbox(.05, .05, 1.1, .02).translate(0, .05, 0)); g.add(mesh(merge(b), steel), mesh(rbox(.2, .22, 1.36, .06).translate(0, .82, 0), metal('#d9a94c', .24))); return g; })()];
  heads.forEach((g) => knife.add(g)); knife.add(mesh(lathe([[0, .9], [.12, .9], [.2, 1.25], [.2, 2], [.15, 2.5], [.19, 2.75], [0, 2.85]], 32, .04), wood({ ...WOODS.cherry, axis: 'y', scale: 1.4, coat: .7 }))); knife.visible = false; let kv = 0;
  const pickTool = () => heads.forEach((g, i) => { g.visible = i === tool; });

  // ---------- 깎기 ----------
  const HW = () => [.62, .34, .56][tool], inside = (x, z) => Math.abs(x) < W / 2 && Math.abs(z) < D / 2;
  const sample = (x, z) => h[clamp((z / D + .5) * GZ | 0, 0, GZ - 1) * GX + clamp((x / W + .5) * GX | 0, 0, GX - 1)];
  function edgeTop(x, z) { const e = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z)), cx = Math.abs(x) - (W / 2 - R), cz = Math.abs(z) - (D / 2 - R), q = cx > 0 && cz > 0 ? R - Math.hypot(cx, cz) : e; const k = clamp(1 - q / .24); return H - .2 * k * k; }
  function fresh() { for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) h[j * GX + i] = edgeTop(((i + .5) / GX - .5) * W, ((j + .5) / GZ - .5) * D); dirty = 1; left = 1; u.sd.value = rand(20);
    if (gem) w.group.remove(gem); const rest = HIDE.map((_, i) => i).filter((i) => !got.includes(i)); gemId = rest.length ? rest[Math.random() * rest.length | 0] : Math.random() * 8 | 0; gem = new T.Group(); gem.add(...HIDE[gemId][1]()); gem.position.set(rand(-1.6, 1.6), .16 + .3, rand(-.95, .95)); gem.rotation.y = rand(6.28); gem.scale.setScalar(1.05); w.add(gem); gemT = 0; }
  // 칼이 지나간 띠를 cut 높이까지 낮춘다. 돌려주는 값은 떨어져 나온 양
  function slice(p, x0, z0, x1, z1) {
    const hw = HW(), dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < 1e-4) return 0; const ux = dx / L, uz = dz / L; let got_ = 0;
    const a = Math.max(0, ((Math.min(x0, x1) - hw) / W + .5) * GX | 0), b = Math.min(GX - 1, ((Math.max(x0, x1) + hw) / W + .5) * GX | 0), c = Math.max(0, ((Math.min(z0, z1) - hw) / D + .5) * GZ | 0), d = Math.min(GZ - 1, ((Math.max(z0, z1) + hw) / D + .5) * GZ | 0);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const x = ((i + .5) / GX - .5) * W - x0, z = ((j + .5) / GZ - .5) * D - z0, t = x * ux + z * uz, s = -x * uz + z * ux; if (t < -.03 || t > L + .03 || Math.abs(s) > hw) continue;
      let y = p.cut; const e = s / hw; if (tool === 0) y += .035 * Math.max(0, Math.abs(e) - .8) * 5 + Math.sin((p.run + t) * 21) * .004; else if (tool === 1) y += (1 - Math.sqrt(Math.max(0, 1 - e * e))) * .3; else { const gx = Math.floor((x + x0) / .26), gz = Math.floor((z + z0) / .26); y -= ((gx * 7 + gz * 13) & 3) * .035; }
      const k = j * GX + i; y = Math.max(.08, y); if (h[k] > y) { got_ += (h[k] - y) * CS * CS; h[k] = y; } }
    dirty = 1; return got_;
  }
  // 칼 밑의 높이를 따라가며 늘 한 겹씩 벗긴다. 이미 파인 곳도 지날 때마다 더 깊어진다
  const under = (x, z) => { const hw = HW() * .8, a = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (inside(x + i * hw / 2, z + j * hw / 2)) a.push(sample(x + i * hw / 2, z + j * hw / 2)); return a.length ? a.sort((q, r) => q - r)[a.length * .3 | 0] : H; };
  function begin(p, x, z) { p.deep = [.2, .28, .26][tool] * (.75 + p.force * .5); p.cut = Math.max(.08, under(x, z) - p.deep); p.x_ = x; p.z_ = z; p.run = 0; p.vol = 0; p.on = 1; }
  function finish(p) { if (!p.on) return; p.on = 0; const c = p.chip; p.chip = null; cutting = null; if (c) { c.state = 1; const a = p.ang || 0; c.v.set(Math.cos(a) * 1.4 + rand(-.6, .6), 3.2, -Math.sin(a) * 1.4 + 1.2); c.r.set(rand(-3, 3), rand(-2, 2), rand(-4, 4)); w.foley.hit('leaf', .5, { pan: p.pan, pitch: .8 }); w.store.use(1); } let s = 0; for (let i = 0; i < h.length; i += 7) s += h[i]; left = s / (h.length / 7) / H; if (left < .14) { w.store.toast('한 덩어리를 다 깎았어요'); w.store.use(12); setTimeout(() => { if (w.toy === api) { fresh(); lift = 1; w.wake(); } }, 900); left = 1; } }
  // 물건 둘레가 충분히 파이면 톡 튀어나온다
  function checkGem() { if (!gem || gemT) return; let n = 0, f = 0; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = .15 + (i % 2) * .22; n++; if (sample(gem.position.x + Math.cos(a) * r, gem.position.z + Math.sin(a) * r) < .46) f++; } if (f / n > .62) { gemT = .001; const nw = !got.includes(gemId); if (nw) { got = [...got, gemId]; w.store.set('got', got); } w.foley.hit('pop', .9, { pan: w.pan(gem.position.x) }); [880, 1174.7, 1760].forEach((q, i) => setTimeout(() => w.foley.note(q, .5, { kind: 'glass' }), 120 + i * 90)); sparks.emit(gem.position.x, 1, gem.position.z, 26, 2.6, 4.2, '#ffe08a', 1.1); w.store.use(12); w.store.toast(nw ? `${HIDE[gemId][0]} 발견 (${got.length} / ${HIDE.length})` : `${HIDE[gemId][0]} 발견`); } }

  const api = {
    frame: { w: W + 1.5, h: H + .7, d: D + 2.5, tilt: .5, fov: 23, z: .5 },
    skins: [{ id: 'candy', name: '사탕 비누', sw: 'linear-gradient(180deg,#ff7fa8 30%,#ffd45e 30% 55%,#7fd8e8 55% 78%,#b79bf2 78%)' }, { id: 'mint', name: '박하 비누', sw: 'linear-gradient(180deg,#e9fff4 30%,#a9ecd0 30% 55%,#5fcbb0 55% 78%,#2f9c98 78%)' }, { id: 'milk', name: '우유 비누', sw: 'linear-gradient(180deg,#fff1dc 30%,#ffc3ae 30% 55%,#ff8f8a 55% 78%,#c9485e 78%)' }, { id: 'night', name: '밤하늘 비누', sw: 'linear-gradient(180deg,#3a3f86 30%,#7a4fb0 30% 55%,#e06aa8 55% 78%,#ffc27a 78%)', need: 60 }, { id: 'honey', name: '꿀 비누', sw: 'linear-gradient(180deg,#ffd76a 30%,#f7b23a 30% 55%,#de8420 55% 78%,#fff0b8 78%)', need: 220 }],
    actions: [{ id: 'tool', label: () => BLADES[tool][1], run() { tool = (tool + 1) % 3; w.store.set('tool', tool); pickTool(); w.foley.hit('steel', .4); } }, { id: 'new', label: '새 비누', run() { fresh(); lift = 1; for (const c of chips) c.m.visible = false; for (const c of cubes) c.on = 0; w.foley.puff(1400, .14, .25, 0, 600); } }],
    setSkin(id) { look = LOOK[id]; look.c.forEach((c, i) => u.cc.value[i].set(c)); u.mar.value = look.marble; u.glit.value = look.glit || 0; mat.roughness = look.rough; },
    hint: [[-2, H, -.4], [0, H, -.4], [2, H, -.4]],
    down(p) { if (cutting) return; const q = p.at(.16 + H * .8); cutting = p; p.x_ = q.x; p.z_ = q.z; if (inside(q.x, q.z)) begin(p, q.x, q.z); w.foley.hit('steel', .22, { pan: p.pan }); },
    move(p) {
      if (cutting !== p) return; const list = p.path.length ? p.path : [[p.x, p.y]], y = .16 + (p.on ? p.cut : H * .8);
      for (const [px, py] of list) { const q = w.at(px, py, y), d = Math.hypot(q.x - p.x_, q.z - p.z_); if (d < .03) continue; const a = Math.atan2(-(q.z - p.z_), q.x - p.x_);
        if (p.on && p.ang !== undefined && p.chip && Math.cos(a - p.ang) < .2) { finish(p); cutting = p; begin(p, p.x_, p.z_); } // 방향을 꺾으면 새 조각
        p.ang = p.ang === undefined ? a : p.ang + Math.atan2(Math.sin(a - p.ang), Math.cos(a - p.ang)) * .5;
        if (!p.on) { if (inside(q.x, q.z)) begin(p, q.x, q.z); else { p.x_ = q.x; p.z_ = q.z; continue; } }
        { const k = .16, fx = q.x + (q.x - p.x_) / d * k, fz = q.z + (q.z - p.z_) / d * k; if (inside(fx, fz)) p.cut = lerp(p.cut, Math.max(.08, under(fx, fz) - p.deep), Math.min(1, d * 2.6)); } const v = slice(p, p.x_, p.z_, q.x, q.z); p.x_ = q.x; p.z_ = q.z; p.vol += v; if (v > .0004) { p.run += d; noise = Math.min(1, noise + .3);
          if (tool === 2) { const n = Math.min(5, v * 90 + Math.random() | 0); for (let k = 0; k < n; k++) crumb(q.x + rand(-.4, .4), p.cut + .16, q.z + rand(-.4, .4)); if (n) w.foley.hit('leaf', rand(.4, .9), { pan: p.pan, pitch: rand(1.4, 2.8), gain: 1.5 }); }
          else { if (!p.chip) { p.chip = chip(); p.col = tone(p.cut + .1); } p.col.lerp(tone(p.cut + .1), .1); p.need = 1; } if (Math.random() < .35) w.foley.hit('leaf', rand(.2, .5), { pan: p.pan, pitch: rand(1, 2.2) }); }
        if (!inside(q.x, q.z) && p.on) { finish(p); cutting = p; } }
      p.path.length = 0; if (p.speed > 100) w.foley.buzz(clamp(p.speed / 1800) * .25, 40);
    },
    up(p) { if (cutting === p) { finish(p); cutting = null; } },
    shake() { for (const c of cubes) if (c.on) { c.on = 1; c.v.y = rand(2, 5); } w.foley.hit('leaf', .8); },
    update(dt, t) {
      let mv = !!cutting; const p = cutting; noise = damp(noise, 0, 8, dt); scrape.set(p ? noise * clamp(p.speed / 900, .1, 1) * .34 : 0, 1500 + (p ? p.speed : 0) * [1.1, .7, 1.8][tool], p ? p.pan : 0);
      if (p) { knife.visible = true; const y = p.on ? p.cut : H * .9; knife.position.set(p.x_, damp(knife.position.y, .16 + y, 30, dt), p.z_); let d = (p.ang || 0) - kv; d = Math.atan2(Math.sin(d), Math.cos(d)); kv += d * Math.min(1, dt * 14); knife.rotation.set(0, kv, 0); knife.rotateZ(-.5); if (p.chip && p.need) { p.need = 0; curl(p.chip, Math.max(.2, p.run), HW() * (tool === 1 ? 1.5 : 1.94), p.col); } if (p.chip) { p.chip.m.position.set(p.x_, .16 + p.cut + .04, p.z_); p.chip.m.rotation.set(0, kv, 0); } }
      else if (knife.visible) { knife.position.y += dt * 10; knife.position.z += dt * 6; if (knife.position.y > 6) knife.visible = false; mv = true; }
      for (const c of chips) if (c.state === 1) { mv = true; c.v.y -= 15 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.r.x * dt; c.m.rotation.y += c.r.y * dt; c.m.rotation.z += c.r.z * dt; const o = c.m.position, on = Math.abs(o.x) < W / 2 && Math.abs(o.z) < D / 2, f = on ? .16 + sample(o.x, o.z) : Math.abs(o.x) < W / 2 + .3 && Math.abs(o.z) < D / 2 + .3 ? .2 : .06; const o2 = .12; if (o.y < f + o2) { o.y = f + o2; if (c.v.y < -1.2) { w.foley.hit('leaf', .4, { pan: w.pan(o.x), pitch: .9 }); c.v.y *= -.25; } else c.v.y = 0; c.v.x *= .9; c.v.z = on ? damp(c.v.z, 2.6, 6, dt) : c.v.z * .88; c.r.multiplyScalar(.86); const k = 1 - Math.exp(-7 * dt); c.m.rotation.x += (Math.round(c.m.rotation.x / 3.1416) * 3.1416 - c.m.rotation.x) * k; if (!on && Math.hypot(c.v.x, c.v.z) < .06 && c.r.length() < .06) c.state = 2; } o.x = clamp(o.x, -W / 2 - .5, W / 2 + .5); o.z = clamp(o.z, -D / 2 - .4, D / 2 + 1.3); }
      let ch = false; const M = api.M ||= new T.Matrix4(), Q = api.Q ||= new T.Quaternion(), V = api.V ||= new T.Vector3(); cubes.forEach((c, i) => { if (!c.on) { if (c.was) { c.was = 0; cubeM.setMatrixAt(i, M.makeScale(0, 0, 0)); ch = true; } return; } c.was = 1; if (c.on === 2) return; ch = true; c.v.y -= 18 * dt; c.p.addScaledVector(c.v, dt); c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt; const on = Math.abs(c.p.x) < W / 2 && Math.abs(c.p.z) < D / 2, f = (on ? .16 + sample(c.p.x, c.p.z) : Math.abs(c.p.x) < W / 2 + .35 && Math.abs(c.p.z) < D / 2 + .35 ? .16 : 0) + .1 * c.s; if (c.p.y < f) { c.p.y = f; if (c.v.y < -2) w.foley.hit('leaf', .2, { pan: w.pan(c.p.x), pitch: rand(1.6, 3) }); c.v.y *= -.3; c.v.x *= .7; c.v.z = c.v.z * .7 + (on ? .25 : 0); c.w.multiplyScalar(.7); if (Math.abs(c.v.y) < .5) { c.r.x = Math.round(c.r.x / 1.5708) * 1.5708; c.r.z = Math.round(c.r.z / 1.5708) * 1.5708; if (Math.abs(c.v.x) + Math.abs(c.v.z) < .3) c.on = 2; } } c.p.x = clamp(c.p.x, -W / 2 - .7, W / 2 + .7); c.p.z = clamp(c.p.z, -D / 2 - .5, D / 2 + 1.5); cubeM.setMatrixAt(i, M.compose(c.p, Q.setFromEuler(c.r), V.setScalar(c.s))); }); if (ch) { cubeM.instanceMatrix.needsUpdate = true; mv = true; }
      if (dirty) { dirty = 0; for (let i = 0; i < h.length; i++) half[i] = F16(h[i]); tex.needsUpdate = true; checkGem(); mv = true; }
      if (gem && gemT) { if (gemT < 1) { gemT = Math.min(1, gemT + dt * .8); const k = gemT, e = k * k * (3 - 2 * k); gem.userData.o ||= gem.position.clone(); const o = gem.userData.o, tx = clamp(o.x, -1.9, 1.9), tz = D / 2 + 1.1; gem.position.set(lerp(o.x, tx, e), lerp(o.y, .02, e) + Math.sin(k * Math.PI) * 2.4, lerp(o.z, tz, e)); gem.rotation.y += dt * 9 * (1 - k); if (k >= 1) w.foley.hit('wood', .5, { pan: w.pan(tx), pitch: 1.4 }); mv = true; } }
      if (lift) { lift = Math.max(0, lift - dt * 2.4); block.position.y = .16 + lift * lift * 2.2; gem.visible = lift < .02; if (!lift) w.foley.hit('felt', .8); mv = true; }
      const f = sparks.update(dt); return mv || f || noise > .02;
    },
    dispose() { scrape.stop(); dm.dispose(); }, peek: () => ({ left, gem: gemT, got, gx: gem.position.x, gz: gem.position.z })
  };
  fresh(); pickTool(); return api;
};
