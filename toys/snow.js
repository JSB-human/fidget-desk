// 스노볼: 잡고 흔들면 눈이 소용돌이치다 천천히 내려앉는다
import { T, clamp, damp, rand, rbox, lathe, mesh, plastic, metal, wood, WOODS, contact, cyl, canvasTex, Sparks, Spring } from './kit.js';

const R = 1.95, CY = 2.62, RI = R - .1, N = 620;
const LOOK = {
  cabin: { sky: ['#17315a', '#6f9cc9'], snow: '#ffffff', land: '#f3f8ff', base: () => wood({ ...WOODS.walnut, scale: 1.4, coat: .5 }) },
  snowman: { sky: ['#2d6f8f', '#c9ecef'], snow: '#ffffff', land: '#f7fbff', base: () => plastic('#b3271e', { roughness: .3, clearcoat: .9 }) },
  light: { sky: ['#0d1838', '#3c5a8c'], snow: '#e8f2ff', land: '#dfeaf6', base: () => plastic('#1f3a5c', { roughness: .3, clearcoat: .9 }) },
  cherry: { sky: ['#6fb3d9', '#fbe3e8'], snow: '#ffb3cb', land: '#a9c977', base: () => wood({ ...WOODS.maple, scale: 1.4, coat: .5 }) },
  castle: { sky: ['#2a1746', '#a05c86'], snow: '#ffd76a', land: '#efe3c6', base: () => metal('#d9a441', .24) }
};
// 태엽 가락: [반음, 박]
const TUNES = {
  cabin: ['고요한 밤', [[7, 1.5], [9, .5], [7, 1], [4, 3], [7, 1.5], [9, .5], [7, 1], [4, 3], [14, 2], [14, 1], [11, 3], [12, 2], [12, 1], [7, 3]]],
  snowman: ['징글벨', [[4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, .5], [4, 4], [5, 1], [5, 1], [5, 1.5], [5, .5], [5, 1], [4, 1], [4, 1], [4, .5], [4, .5], [7, 1], [7, 1], [5, 1], [2, 1], [0, 3]]],
  light: ['반짝반짝 작은 별', [[0, 1], [0, 1], [7, 1], [7, 1], [9, 1], [9, 1], [7, 2], [5, 1], [5, 1], [4, 1], [4, 1], [2, 1], [2, 1], [0, 2]]],
  cherry: ['사쿠라', [[9, 1], [9, 1], [11, 2], [9, 1], [9, 1], [11, 2], [9, 1], [11, 1], [12, 1], [11, 1], [9, 1], [11, .5], [9, .5], [5, 2]]],
  castle: ['환희의 송가', [[4, 1], [4, 1], [5, 1], [7, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 1], [0, 1], [2, 1], [4, 1], [4, 1.5], [2, .5], [2, 2]]]
};
const landY = (r) => CY - .78 - r * r * .13;

export default (w) => {
  const globe = new T.Group(), inside = new T.Group(); w.add(globe); globe.add(inside);
  let look = LOOK.cabin, id = 'cabin', baseM = null, scene = null, lamp = false, grab = null, energy = 1.1, swirl = 2.2, storm = 0, still = 0, tune = null, turn = 0, born = false, glows = [], beam = null, lastRub = 0;
  const px = new Spring(140, 13), pz = new Spring(140, 13), py = new Spring(190, 17), rz = new Spring(90, 8), rx = new Spring(90, 8), rub = w.foley.rub([[0, 1, .9, 1], [0, 2.6, 1.6, .5]], .5), sparks = new Sparks(w, 40, { size: .14, gravity: -3 });

  // 받침
  const base = mesh(lathe([[0, 0], [1.72, 0], [1.72, .16], [1.6, .26], [1.56, .62], [1.4, .78], [1.36, 1], [0, 1]], 72, .05), plastic('#888')); globe.add(base);
  const band = mesh(lathe([[1.38, .82], [1.5, .84], [1.52, .93], [1.4, 1.02], [1.34, 1.02]], 72, .03), metal('#d9b25f', .25)); globe.add(band);
  const key = new T.Group(); key.add(mesh(cyl(.07, .07, .5, 14).rotateZ(Math.PI / 2), metal('#d9b25f', .3)), mesh(new T.TorusGeometry(.19, .06, 10, 24).translate(.42, .19, 0), metal('#d9b25f', .3)), mesh(new T.TorusGeometry(.19, .06, 10, 24).translate(.42, -.19, 0), metal('#d9b25f', .3))); key.position.set(1.72, .42, 0); globe.add(key);
  const sh = w.add(contact(5, 5, .7));

  // 유리 안쪽 하늘과 바깥 유리
  const u = { a: { value: new T.Color() }, b: { value: new T.Color() }, dim: { value: 0 } };
  const back = new T.Mesh(new T.SphereGeometry(R - .03, 48, 32), new T.ShaderMaterial({ side: T.BackSide, uniforms: u, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b;uniform float dim;void main(){float h=smoothstep(-.5,1.5,p.y);vec3 c=mix(b,a,h);c*=mix(1.,.34,dim);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); back.position.y = CY; globe.add(back);
  const glass = new T.Mesh(new T.SphereGeometry(R, 64, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 n,v;void main(){vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-q.xyz);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying vec3 n,v;float box(vec2 p,vec2 s){vec2 d=abs(p)-s;return 1.-smoothstep(-.012,.02,max(d.x,d.y));}void main(){vec3 N=normalize(n);float f=pow(1.-max(0.,dot(N,normalize(v))),2.6);vec2 q=N.xy-vec2(-.5,.52);q=vec2(q.x*.86+q.y*.5,q.y*.86-q.x*.5);float win=box(q,vec2(.17,.12))*(1.-box(q,vec2(.007,.13)))*(1.-box(q,vec2(.18,.006)));float low=smoothstep(.10,.0,abs(length(N.xy-vec2(-.05,.06))-.82))*smoothstep(.1,.9,N.x-N.y*.9);float al=clamp(f*.62+win*.8+low*.42,0.,.95);gl_FragColor=vec4(mix(vec3(.80,.92,1.),vec3(1.),win+low),al);}' })); glass.position.y = CY; glass.renderOrder = 5; globe.add(glass);

  // 눈밭
  const landM = new T.MeshStandardMaterial({ color: '#fff', roughness: .95 }), LP = []; for (let i = 0; i <= 14; i++) { const r = i / 14 * 1.7; LP.push([r, landY(r)]); } LP.push([1.62, CY - 1.24], [0, CY - 1.24]); inside.add(mesh(lathe(LP, 48), landM, { cast: false }));

  // 떠다니는 눈
  const P = new Float32Array(N * 3), V = new Float32Array(N * 3), rest = new Uint8Array(N), sz = new Float32Array(N), sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(P, 3));
  for (let i = 0; i < N; i++) { const r = Math.cbrt(Math.random()) * RI * .95, t = rand(6.283), c = rand(-1, 1), s = Math.sqrt(1 - c * c); P.set([Math.cos(t) * s * r, Math.max(-.7, c * r) + CY, Math.sin(t) * s * r], i * 3); sz[i] = rand(.6, 1.4); }
  const snowM = new T.PointsMaterial({ size: .2, map: Sparks.dot(), transparent: true, depthWrite: false, color: '#fff' }), snow = new T.Points(sg, snowM); snow.frustumCulled = false; snow.renderOrder = 3; globe.add(snow);
  const glowT = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,225,150,.95)'); q.addColorStop(.3, 'rgba(255,190,90,.4)'); q.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });

  // ---------- 풍경 ----------
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .8, ...o }), roof = (wd, h, d) => { const s = new T.Shape([new T.Vector2(-wd / 2, 0), new T.Vector2(wd / 2, 0), new T.Vector2(0, h)]); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }).translate(0, 0, -d / 2); };
  function build() {
    if (scene) { inside.remove(scene); scene.traverse((o) => { o.geometry?.dispose(); if (o.material && !o.isSprite) o.material.dispose(); else o.material?.dispose(); }); } scene = new T.Group(); inside.add(scene); glows = []; beam = null;
    const add = (g, m, x, y, z, o = {}) => { const q = mesh(g, m, { cast: true, recv: false, pos: [x, y, z] }); if (o.ry) q.rotation.y = o.ry; if (o.rz) q.rotation.z = o.rz; if (o.rx) q.rotation.x = o.rx; (o.to || scene).add(q); return q; };
    const lit = (g, x, y, z, s = .9, to = scene, ry = 0) => { const m = new T.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffb84a', emissiveIntensity: 0, roughness: .5 }), q = add(g, m, x, y, z, { to, ry }), sp = new T.Sprite(new T.SpriteMaterial({ map: glowT, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); sp.scale.setScalar(s); sp.position.set(x, y, z + .06); sp.renderOrder = 4; to.add(sp); glows.push([m, sp]); return q; };
    const tree = (x, z, k) => { const y = landY(Math.hypot(x, z)), g = mat(['#2f6b4c', '#3a7a55', '#275a44'][glows.length % 3]), c = mat('#f6fbff'); add(cyl(.06 * k, .08 * k, .3 * k, 8), mat('#5b3a22'), x, y + .1 * k, z); for (let i = 0; i < 3; i++) { const r = (.42 - i * .1) * k, h = .5 * k; add(new T.ConeGeometry(r, h, 14), g, x, y + (.42 + i * .3) * k, z); add(new T.ConeGeometry(r * .62, h * .6, 14), c, x, y + (.51 + i * .3) * k, z); } };
    const y0 = (x, z) => landY(Math.hypot(x, z));
    if (id === 'cabin') {
      const h = new T.Group(); h.position.set(.12, y0(0, 0) - .05, -.1); h.rotation.y = -.42; scene.add(h); add(rbox(1.05, .66, .84, .04, 2), wood({ ...WOODS.cherry, scale: 3, coat: 0 }), 0, .33, 0, { to: h }); add(roof(1.4, .58, 1.02), mat('#8d3324'), 0, .64, 0, { to: h }); add(roof(1.46, .5, 1.08), mat('#f8fcff'), 0, .78, 0, { to: h }); add(rbox(.2, .5, .2, .03, 1), mat('#9b5a44'), .36, 1.12, -.12, { to: h }); add(rbox(.26, .09, .26, .04, 1), mat('#f8fcff'), .36, 1.4, -.12, { to: h });
      add(rbox(.24, .42, .04, .02, 1), mat('#4a2a18'), 0, .22, .43, { to: h }); lit(rbox(.2, .2, .04, .02, 1), -.33, .38, .43, .8, h); lit(rbox(.2, .2, .04, .02, 1), .33, .38, .43, .8, h); tree(-.98, .1, 1.05); tree(-.62, -.72, .9); tree(1.06, -.5, 1.1); tree(1.05, .55, .62);
    } else if (id === 'snowman') {
      const s = mat('#fbfdff', { roughness: .9 }), k = mat('#1d2326'), y = y0(0, 0), so = (r, x, yy, z, m = s) => add(new T.SphereGeometry(r, 28, 20), m, x, y + yy, z); so(.56, 0, .42, 0); so(.42, 0, 1.14, 0); so(.31, 0, 1.68, 0); for (const x of [-.11, .11]) so(.04, x, 1.75, .285, k); for (let i = 0; i < 3; i++) so(.045, 0, 1.3 - i * .17, .39 + (i ? .02 : -.02), k);
      add(new T.ConeGeometry(.05, .34, 12), mat('#ef7a21'), 0, y + 1.66, .44, { rx: Math.PI / 2 }); add(new T.TorusGeometry(.27, .085, 12, 28).rotateX(Math.PI / 2), mat('#c8321f'), 0, y + 1.44, 0); add(rbox(.16, .46, .08, .04, 2), mat('#c8321f'), .2, y + 1.2, .36, { rz: .18, rx: -.12 }); add(cyl(.33, .33, .04, 28), k, 0, y + 1.93, 0); add(cyl(.21, .23, .34, 28), k, 0, y + 2.1, 0); add(cyl(.232, .236, .08, 28), mat('#c8321f'), 0, y + 2, 0);
      for (const d of [-1, 1]) add(cyl(.024, .035, .72, 8), mat('#5b3a22'), d * .66, y + 1.3, .05, { rz: d * -1.05 }); tree(-1.08, -.45, .95); tree(1.08, -.5, .8); const l = [.95, .55]; add(cyl(.03, .04, .72, 10), k, l[0], y0(...l) + .34, l[1]); lit(new T.SphereGeometry(.11, 16, 12), l[0], y0(...l) + .78, l[1], 1);
    } else if (id === 'light') {
      const y = y0(0, 0); add(new T.DodecahedronGeometry(.62, 1), mat('#6d7780'), -.1, y - .1, 0); add(new T.DodecahedronGeometry(.36, 0), mat('#5b656e'), .58, y - .06, .2); for (let i = 0; i < 4; i++) add(cyl(.33 - i * .035, .365 - i * .035, .32, 28), mat(i % 2 ? '#d2382b' : '#fbfbf6', { roughness: .5 }), -.1, y + .5 + i * .32, 0); add(cyl(.33, .3, .07, 28), mat('#2a3238'), -.1, y + 1.65, 0); lit(cyl(.15, .15, .24, 20), -.1, y + 1.8, 0, 1.5); add(new T.ConeGeometry(.27, .24, 24), mat('#d2382b'), -.1, y + 2.04, 0);
      beam = new T.Group(); beam.position.set(-.1, y + 1.8, 0); const bm = new T.MeshBasicMaterial({ color: '#ffe7a8', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); beam.add(new T.Mesh(new T.CylinderGeometry(.26, .06, 1.25, 20, 1, true).rotateZ(-Math.PI / 2).translate(.7, 0, 0), bm)); beam.children[0].renderOrder = 4; beam.m = bm; scene.add(beam); const h = new T.Group(); h.position.set(.86, y0(.86, -.35), -.35); h.rotation.y = -.5; scene.add(h); add(rbox(.5, .34, .4, .03, 1), mat('#f1e4cc'), 0, .15, 0, { to: h }); add(roof(.64, .28, .5), mat('#f8fcff'), 0, .31, 0, { to: h }); lit(rbox(.12, .12, .03, .01, 1), 0, .17, .2, .5, h);
    } else if (id === 'cherry') {
      const y = y0(0, 0), b = mat('#5a3a2c'); add(cyl(.1, .17, .95, 12), b, -.1, y + .42, 0, { rz: .08 }); add(cyl(.05, .09, .7, 10), b, -.42, y + 1.05, 0, { rz: .85 }); add(cyl(.05, .09, .66, 10), b, .16, y + 1.08, .05, { rz: -.7 }); const c = ['#ffc2d6', '#ffaecb', '#ffd5e2', '#ff9cc0'], bl = [[-.75, 1.35, 0, .42], [-.3, 1.68, .08, .5], [.28, 1.62, .1, .46], [.62, 1.28, 0, .4], [-.1, 1.36, .42, .38], [-.12, 1.4, -.42, .44], [.3, 1.2, .38, .3], [-.55, 1.12, .32, .3]]; bl.forEach(([x, yy, z, r], i) => { const g = new T.IcosahedronGeometry(r, 3), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const k = 1 + .1 * Math.sin(p.getX(j) * 21 + i) * Math.sin(p.getY(j) * 19) * Math.sin(p.getZ(j) * 23); p.setXYZ(j, p.getX(j) * k, p.getY(j) * k, p.getZ(j) * k); } g.computeVertexNormals(); add(g, mat(c[i % 4], { roughness: 1 }), x, y + yy, z); });
      add(rbox(.7, .05, .22, .02, 1), mat('#a36a3e'), .72, y0(.72, .62) + .22, .62, { ry: -.3 }); for (const d of [-.25, .25]) add(rbox(.05, .2, .18, .01, 1), mat('#7b4b2a'), .72 + d, y0(.72, .62) + .1, .62 + d * .3, { ry: -.3 }); add(cyl(.03, .04, .6, 10), mat('#38413e'), -.95, y0(.95, .5) + .28, .5); lit(rbox(.16, .2, .16, .03, 2), -.95, y0(.95, .5) + .66, .5, 1);
    } else {
      const y = y0(0, 0), s = mat('#f3ead6', { roughness: .6 }), r = metal('#d9a441', .3), t = (x, z, rad, h) => { const yy = y0(x, z) - .1; add(cyl(rad, rad * 1.08, h, 24), s, x, yy + h / 2, z); add(cyl(rad * 1.2, rad * 1.05, .1, 24), s, x, yy + h, z); add(new T.ConeGeometry(rad * 1.28, rad * 2.7, 24), r, x, yy + h + rad * 1.4, z); lit(rbox(.09, .15, .04, .02, 1), x, yy + h * .72, z + rad, .5); }; t(0, -.25, .3, 1.62); t(-.62, .05, .22, 1.12); t(.62, .05, .22, 1.12); t(-.98, -.3, .16, .8); t(.98, -.3, .16, .8); add(rbox(1.1, .62, .3, .03, 1), s, 0, y + .26, .16); add(cyl(.17, .17, .34, 20).rotateX(Math.PI / 2), mat('#5a3420'), 0, y + .2, .17);
    }
    glowOn = -1;
  }
  let glowOn = -1; const setGlow = () => { const k = lamp ? 1 : 0; if (glowOn === k) return; glowOn = k; glows.forEach(([m, s]) => { m.emissiveIntensity = k * 2.2; s.material.opacity = k * .75; }); };
  const cp = new T.Vector3(), onGlobe = (p) => { cp.set(0, CY, 0).add(globe.position); const [x, y] = w.px(cp), r = R / w.unit; return Math.hypot(p.x - x, p.y - y) < r * 1.12 ? 1 : Math.abs(p.x - x) < r && p.y > y && p.y < y + r * 1.9 ? 2 : 0; };
  const stir = (k, dx = 0) => { const e = energy; energy = Math.min(1.9, energy + k); swirl = clamp(swirl + dx, -7, 7); if (energy > 1.6 && e <= 1.6) { storm++; w.store.find('storm'); w.foley.puff(420, .22, .9, 0, 1500, .8, true); } still = 0; };

  const api = {
    keen: 14, frame: { w: 4.45, x: .14, h: 4.75, d: 2.8, tilt: 1.2, fov: 22 },
    skins: [{ id: 'cabin', name: '오두막', sw: 'radial-gradient(circle at 50% 60%,#ffd27a 14%,#8d3324 17% 34%,#6f9cc9 37%,#17315a)' }, { id: 'snowman', name: '눈사람', sw: 'radial-gradient(circle at 50% 60%,#ef7a21 10%,#fff 13% 45%,#2d6f8f 48%)' }, { id: 'light', name: '등대', sw: 'linear-gradient(90deg,#0d1838 32%,#fff 32% 68%,#0d1838 68%)' }, { id: 'cherry', name: '벚꽃', sw: 'radial-gradient(circle at 50% 45%,#ff9cc0 20%,#ffd5e2 48%,#a9c977 52%)', need: 60 }, { id: 'castle', name: '금빛 성', sw: 'radial-gradient(circle at 50% 50%,#ffe9a0 20%,#d9a441 48%,#2a1746 52%)', need: 200 }],
    actions: [{ id: 'lamp', label: () => (lamp ? '불 끄기' : '불 켜기'), on: () => lamp, run() { lamp = !lamp; w.foley.hit('latch', .5, { pitch: lamp ? 1.3 : 1 }); if (lamp) { w.foley.note(1046.5, .3, { kind: 'glass' }); w.store.find('lamp'); } w.store.use(2); } }, { id: 'tune', label: '태엽 감기', on: () => !!tune, run() { if (tune) { tune = null; return; } const [nm, s] = TUNES[id]; tune = { s, i: 0, t: .7 }; for (let i = 0; i < 5; i++) setTimeout(() => w.toy === api && w.foley.hit('tick', .4, { pitch: .8 + i * .05 }), i * 90); w.store.toast(nm); w.store.use(3); } }],
    setSkin(k) { id = k; look = LOOK[k]; u.a.value.set(look.sky[0]); u.b.value.set(look.sky[1]); snowM.color.set(look.snow); landM.color.set(look.land); base.material.dispose(); base.material = baseM = look.base(); snowM.size = k === 'cherry' ? .27 : k === 'castle' ? .17 : .2; build(); if (tune) tune = null; if (born) { stir(.9, 2); w.foley.hit('glass', .4, { pitch: .8 }); } born = true; w.store.sync(); },
    hint: [[-1, CY, 1], [1, CY, 1], [-1, CY, 1], [1, CY, 1]],
    down(p) { p.on = onGlobe(p); if (!p.on || grab) return; grab = p; p.sx = p.x; p.sy = p.y; py.to = .22; },
    move(p) { if (p !== grab) return; const dx = (p.x - p.sx) * w.unit, dy = (p.y - p.sy) * w.unit; px.to = clamp(dx, -1.3, 1.3); py.to = clamp(.22 - dy, .1, 1.1); rz.to = clamp(-dx * .28, -.5, .5); const k = Math.hypot(p.dx, p.dy) * w.unit; stir(k * .1 * clamp(p.speed / 500, .3, 1.6), p.dx * w.unit * .35); if (Math.random() < k * .14) w.store.use(.5); },
    up(p) { if (p !== grab) return; grab = null; px.to = py.to = rz.to = 0; if (p.dist < 12 && p.held < .5) { rz.v += (p.x < w.w / 2 ? -1 : 1) * 1.6 * p.force; if (p.on === 1) { w.foley.hit('glass', .35 + p.force * .4, { pan: p.pan, pitch: .72 }); stir(.22 * p.force, rand(-1, 1)); } else w.foley.hit('hollow', .5, { pan: p.pan, pitch: 1.2 }); w.store.use(1); } else setTimeout(() => { if (w.toy === api && !grab) w.foley.hit('hollow', .45, { pitch: .8 }); }, 170); },
    shake(s) { stir(.3 + s * .5, rand(-3, 3)); rz.v += rand(-3, 3) * s; w.store.use(1); },
    key(e, on) { if (on && e.code === 'Space') { api.shake(.8); e.preventDefault(); } },
    update(dt, t) {
      px.step(dt); py.step(dt); rz.step(dt); if (py.x < 0) { py.x = 0; py.v *= -.2; } if (tune) turn += dt * .5; globe.position.set(px.x, py.x, 0); globe.rotation.z = rz.x; inside.rotation.y = turn; key.rotation.x -= tune ? dt * 2.2 : 0; sh.position.x = px.x; sh.material.opacity = .7 - py.x * .35; sh.scale.setScalar(1 + py.x * .18);
      energy *= Math.exp(-(grab ? .5 : .62) * dt); swirl = damp(swirl, 0, .5, dt); u.dim.value = damp(u.dim.value, lamp ? 1 : 0, 4, dt); setGlow(); if (beam) { beam.rotation.y = t * 1.1; beam.m.opacity = u.dim.value * .3; }
      const f = clamp(energy * .5 + Math.abs(swirl) * .06), s = Math.sin(rz.x), n = N; rub.set(clamp(energy - .25) * .05 + (grab ? clamp(grab.speed / 1500) * .05 : 0), 700 + energy * 900, 0); let up = 0;
      for (let i = 0; i < n; i++) { const j = i * 3; let x = P[j], y = P[j + 1] - CY, z = P[j + 2]; if (rest[i]) { if (energy > .3 && Math.random() < energy * dt * 5) { rest[i] = 0; V[j] = rand(-1, 1) * energy; V[j + 1] = rand(.8, 2.6) * energy; V[j + 2] = rand(-1, 1) * energy; } else continue; } up++;
        const q = energy * 1.5, a = i * 1.7, tx = -z * swirl * .55 + Math.sin(y * 3.1 + t * 1.7 + a) * q + Math.sin(t * .9 + a) * .07, ty = -.34 * sz[i] + Math.sin(x * 2.7 - t * 1.3 + a * .7) * q * .95 + energy * .16, tz = x * swirl * .55 + Math.cos(x * 2.3 + t * 1.1 + a) * q; const k = 1 - Math.exp(-3.4 * dt); V[j] += (tx - V[j] + s * .4) * k; V[j + 1] += (ty - V[j + 1]) * k; V[j + 2] += (tz - V[j + 2]) * k; x += V[j] * dt; y += V[j + 1] * dt; z += V[j + 2] * dt;
        const r = Math.hypot(x, y, z); if (r > RI) { const g = RI / r; x *= g; y *= g; z *= g; const o = (V[j] * x + V[j + 1] * y + V[j + 2] * z) / (RI * RI); if (o > 0) { V[j] -= x * o; V[j + 1] -= y * o; V[j + 2] -= z * o; } } const gy = landY(Math.hypot(x, z)) - CY + .03; if (y < gy) { y = gy; if (energy < .34) rest[i] = 1; else V[j + 1] = Math.abs(V[j + 1]) * .4; } P[j] = x; P[j + 1] = y + CY; P[j + 2] = z; }
      if (up) sg.attributes.position.needsUpdate = true; if (!up && !still) { still = 1; if (storm) { storm = 0; w.store.find('calm'); w.store.use(6); w.foley.note(1318.5, .3, { kind: 'glass' }); w.store.toast('눈이 다 내려앉았어요'); } }
      if (tune) { tune.t -= dt; if (tune.t <= 0) { if (tune.i >= tune.s.length) { tune = null; w.store.find('tune'); w.store.sync(); } else { const [m, b] = tune.s[tune.i++], slow = 1 + tune.i / tune.s.length * .3; w.foley.note(523.25 * 2 ** (m / 12), .5, { kind: 'comb' }); tune.t = b * .4 * slow; } } }
      sparks.update(dt); return up > 0 || !!grab || !!tune || energy > .05 || !(px.still && py.still && rz.still) || Math.abs(u.dim.value - (lamp ? 1 : 0)) > .01 || (lamp && !!beam);
    },
    mood() { lamp = true; }, dispose() { rub.stop(); glowT.dispose(); }, peek: () => ({ energy, rest: rest.reduce((a, b) => a + b, 0), lamp, id })
  };
  return api;
};
