// 재료와 모양: 모든 도구가 같은 빛과 같은 재질을 쓰도록 한곳에 모아 둔다
import * as T from '../vendor/three.module.min.js';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- 그림 재료 ----------
const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
export const isShared = (tex) => { for (const v of cache.values()) if (v === tex) return true; return false; };

export function canvasTex(w, h, draw, { srgb = true, repeat, mip = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4; t.generateMipmaps = mip; if (!mip) t.minFilter = T.LinearFilter;
  return t;
}

// 높이 함수로 굴곡(노멀) 그림 만들기
function normalFrom(size, f, k) {
  return canvasTex(size, size, (g) => {
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = f(x, y);
    const d = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const a = h[y * size + ((x + size - 1) % size)], b = h[y * size + ((x + 1) % size)];
      const c = h[((y + size - 1) % size) * size + x], e = h[((y + 1) % size) * size + x];
      const nx = (a - b) * k, ny = (e - c) * k, l = 1 / Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
      d.data[i] = (nx * l * .5 + .5) * 255; d.data[i + 1] = (ny * l * .5 + .5) * 255; d.data[i + 2] = (l * .5 + .5) * 255; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  }, { srgb: false, repeat: [1, 1] });
}
const blurNoise = (size, r) => {
  let a = Float32Array.from({ length: size * size }, Math.random);
  for (let p = 0; p < r; p++) {
    const b = new Float32Array(a.length);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
      b[y * size + x] = (a[y * size + x] * 2 + a[y * size + ((x + 1) % size)] + a[y * size + ((x + size - 1) % size)] + a[((y + 1) % size) * size + x] + a[((y + size - 1) % size) * size + x]) / 6;
    a = b;
  }
  return a;
};
export const grainNormal = () => once('grain', () => { const n = blurNoise(256, 1); return normalFrom(256, (x, y) => n[y * 256 + x], 1.4); });
export const leatherNormal = () => once('leather', () => { const n = blurNoise(256, 6); return normalFrom(256, (x, y) => n[y * 256 + x], 9); });
export const feltNormal = () => once('felt', () => { const n = blurNoise(256, 2); return normalFrom(256, (x, y) => n[y * 256 + x], 3.4); });
export const brushedRough = () => once('brushed', () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const v = 90 + Math.random() * 130 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(Math.random() * w - 60, Math.random() * h, 60 + Math.random() * 220, 1); }
}, { srgb: false, repeat: [1, 1] }));

// ---------- 재질 ----------
export const plastic = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: .42, clearcoat: .35, clearcoatRoughness: .35, normalMap: o.grain === false ? null : grainNormal(), normalScale: new T.Vector2(.12, .12), ...strip(o) });
export const metal = (color, rough = .28, o = {}) => new T.MeshPhysicalMaterial({ color, metalness: 1, roughness: rough, ...o });
// 한 방향으로 곱게 간 쇠판: 넓은 빛띠가 비스듬히 지나간다
export const brushed = (color, rough = .42, o = {}) => {
  const m = new T.MeshPhysicalMaterial({ color, metalness: 1, roughness: rough * 1.7, roughnessMap: brushedRough(), anisotropy: .7, anisotropyRotation: 0, ...o });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 bL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbL = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 bL;float bh(float n){return fract(sin(n*91.7)*4375.5);}').replace('#include <opaque_fragment>', 'float bd = dot(vec2(bL.x, bL.z + bL.y), vec2(.86,.5)); float bn = bh(floor(bL.z*90. + bL.y*90.))-.5; outgoingLight *= .56 + .42*exp(-pow(bd*.42 + .75 + bn*.05, 2.)*2.2) + .16*exp(-pow(bd*.6 - 1.5, 2.)*3.) + bn*.05;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'brushed'; return m;
};
export const rubber = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .82, normalMap: leatherNormal(), normalScale: new T.Vector2(.18, .18), ...o });
// 돌려 깎은 쇠: 둥근 결을 따라 빛줄기가 부챗살로 선다. 물건이 돌아도 빛줄기는 제자리에 있다
export function spun(m, { pow = 46, amt = 1, base = .62, ring = 60 } = {}) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 sW,sC,sA,sL;').replace('#include <project_vertex>', '#include <project_vertex>\nsW=(modelMatrix*vec4(transformed,1.)).xyz;sC=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;sA=normalize((modelMatrix*vec4(0.,1.,0.,0.)).xyz);sL=transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 sW,sC,sA,sL;float sk(vec3 T_,vec3 V_,vec3 L_){vec3 H_=normalize(L_+V_);float d=dot(T_,H_);return pow(max(0.,1.-d*d),' + pow.toFixed(1) + ');}')
      .replace('#include <opaque_fragment>', `{ vec3 ax = normalize(sA), rd = sW - sC; rd -= ax*dot(rd, ax); float rl = length(rd); vec3 V_ = normalize(cameraPosition - sW), Tg = cross(ax, rd/max(rl,1e-4)), Nw = inverseTransformDirection(normal, viewMatrix); float up = smoothstep(.8, .97, dot(Nw, ax));
        float k = sk(Tg, V_, normalize(vec3(-.62,1.25,-.62))) + .55*sk(Tg, V_, normalize(vec3(.9,.7,.15))) + .3*sk(Tg, V_, normalize(vec3(.1,.9,.9)));
        float gr = fract(sin(floor(rl*${ring.toFixed(1)})*12.9898)*43758.5); gr = (gr-.5)*.13;
        outgoingLight *= mix(1., ${base.toFixed(2)} + gr + k*${(amt * .95).toFixed(3)}, up); }
        #include <opaque_fragment>`);
  };
  const key = m.customProgramCacheKey.bind(m), tag = `spun${pow}${amt}${base}${ring}`; m.customProgramCacheKey = () => key() + tag; return m;
}
const strip = ({ grain, ...o }) => o;

const NOISE = `
float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
export { NOISE };
// 빛만 더하고 밑그림은 가리지 않는다
export const GLOW = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };

// 통나무를 깎은 것처럼 어느 면에서 봐도 결이 이어지는 나무
export function wood({ a = '#d9a066', b = '#9a5f33', scale = 1, axis = 'x', rough = .5, coat = .25, ring = 1 } = {}) {
  const m = new T.MeshPhysicalMaterial({ color: '#fff', roughness: rough, clearcoat: coat, clearcoatRoughness: .32 });
  const u = { wa: { value: new T.Color(a) }, wb: { value: new T.Color(b) } };
  m.userData.wood = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position;');
    const sw = axis === 'x' ? 'vWp' : axis === 'z' ? 'vWp.zyx' : 'vWp.yxz';
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;uniform vec3 wa,wb;float gWood;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 p = ${sw} * ${scale.toFixed(3)};
          float warp = nn(vec3(p.x*.22, p.y*.9, p.z*.9))*1.7 + nn(vec3(p.x*.07+4., p.yz*.35))*2.6;
          float r = length(p.yz*vec2(1.,.62) + vec2(2.6, 1.9)) * ${(2.1 * ring).toFixed(3)} + warp;
          float ringv = fract(r); ringv = smoothstep(0., .72, ringv) * (1. - smoothstep(.82, 1., ringv));
          float fib = nn(vec3(p.x*1.6, p.y*34., p.z*34.));
          float pore = smoothstep(.74, .9, nn(vec3(p.x*3.2+9., p.y*52., p.z*52.)));
          float tone = clamp(.18 + ringv*.62 + (fib-.5)*.42 + (nn(p*.5)-.5)*.35, 0., 1.);
          diffuseColor.rgb *= mix(wa, wb, tone) * (1. - pore*.28);
          gWood = fib*.16 + pore*.2; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gWood, .05, 1.);');
  };
  m.customProgramCacheKey = () => `wood${axis}${scale}${ring}`;
  return m;
}
export const WOODS = {
  oak: { a: '#e2b27a', b: '#a66f3e' }, walnut: { a: '#8a5a3a', b: '#452817' }, cherry: { a: '#c97b4c', b: '#7e3b20' }, maple: { a: '#f0d2a2', b: '#cf9f66' }, ebony: { a: '#4a3a33', b: '#1d1512' }
};

// 화강암 같은 돌
export function stone(a = '#8d9490', b = '#4f5653', o = {}) {
  const m = new T.MeshStandardMaterial({ color: '#fff', roughness: .92, normalMap: leatherNormal(), normalScale: new T.Vector2(.5, .5), ...o });
  const u = { wa: { value: new T.Color(a) }, wb: { value: new T.Color(b) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;uniform vec3 wa,wb;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 mc = diffuseColor.rgb; float n = nn(vWp*1.4)*.6 + nn(vWp*4.)*.4; float sp = nn(vWp*26.); float sp2 = nn(vWp*31.+7.);
          diffuseColor.rgb = mix(wb, wa, clamp(n*1.15, 0., 1.)); diffuseColor.rgb *= 1. - smoothstep(.68,.8,sp)*.42; diffuseColor.rgb += smoothstep(.74,.84,sp2)*.16; diffuseColor.rgb *= mc; }`);
  };
  m.customProgramCacheKey = () => 'stone';
  return m;
}

// ---------- 모양 ----------
export function rbox(w, h, d, r = .1, s = 3) {
  const n = s * 2 + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), p = g.attributes.position, nr = g.attributes.normal, uv = g.attributes.uv;
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r, half = .5 / n, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const fx = Math.abs(nr.getX(i)) > .5, fy = Math.abs(nr.getY(i)) > .5;
    v.fromBufferAttribute(p, i); const sx = Math.sign(v.x), sy = Math.sign(v.y), sz = Math.sign(v.z);
    v.set(v.x - sx * half, v.y - sy * half, v.z - sz * half).normalize();
    const X = sx * bx + v.x * r, Y = sy * by + v.y * r, Z = sz * bz + v.z * r;
    p.setXYZ(i, X, Y, Z); nr.setXYZ(i, v.x, v.y, v.z);
    if (fx) uv.setXY(i, Z / d * -sx + .5, Y / h + .5); else if (fy) uv.setXY(i, X / w + .5, Z / d * -sy + .5); else uv.setXY(i, X / w * sz + .5, Y / h + .5);
  }
  return g;
}

// 둥근 네모 테두리 점들
export function rrect(w, d, r, seg = 6) {
  const out = []; r = Math.min(r, w / 2, d / 2);
  for (let q = 0; q < 4; q++) {
    const cx = (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r), cz = (q < 2 ? 1 : -1) * (d / 2 - r);
    for (let i = 0; i <= seg; i++) { const a = (q + i / seg) * Math.PI / 2; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  }
  return out;
}
// 층층이 쌓은 테두리를 이어 붙인 모양. rings: [{w,d,r,y}] 아래에서 위로. dish: 윗면을 얼마나 오목하게
export function loft(rings, { seg = 6, dish = 0, cap = true, base = false, capRings = 5, saddle = 0 } = {}) {
  const pos = [], uv = [], idx = [], N = (seg + 1) * 4;
  const W = Math.max(...rings.map((r) => r.w)), D = Math.max(...rings.map((r) => r.d));
  const add = (pts, y) => { for (const [x, z] of pts) { pos.push(x, typeof y === 'function' ? y(x, z) : y, z); uv.push(x / W + .5, .5 - z / D); } };
  const stitch = (a, b) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(a + i, b + i, b + j, a + i, b + j, a + j); } };
  let row = 0;
  rings.forEach((r, i) => { add(rrect(r.w, r.d, r.r, seg), r.y); if (i) stitch((row - 1) * N, row * N); row++; });
  const top = rings[rings.length - 1];
  if (cap) {
    const f = (x, z) => { const q = clamp(1 - Math.max((2 * x / top.w) ** 2, (2 * z / top.d) ** 2) * .5 - ((2 * x / top.w) ** 2 + (2 * z / top.d) ** 2) * .25); return top.y - dish * q - saddle * (1 - (2 * x / top.w) ** 2); };
    for (let k = 1; k <= capRings; k++) { const s = 1 - k / (capRings + .15); add(rrect(top.w * s, top.d * s, top.r * s, seg), f); stitch((row - 1) * N, row * N); row++; }
    const c = pos.length / 3; pos.push(0, f(0, 0), 0); uv.push(.5, .5); const a = (row - 1) * N; for (let i = 0; i < N; i++) idx.push(a + i, c, a + (i + 1) % N);
  }
  if (base) { const c = pos.length / 3; pos.push(0, rings[0].y, 0); uv.push(.5, .5); for (let i = 0; i < N; i++) idx.push(c, i, (i + 1) % N); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// 물레로 깎은 모양. pts: [[r,y],...] 모서리는 자동으로 조금 굴린다
export function lathe(pts, seg = 48, bevel = 0) {
  let P = pts.map(([x, y]) => new T.Vector2(x, y)), area = 0;
  P.forEach((a, i) => { const b = P[(i + 1) % P.length]; area += a.x * b.y - b.x * a.y; }); if (area < 0) P.reverse(); // 바깥쪽이 언제나 바깥을 보게
  if (bevel) {
    const Q = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1], la = a.distanceTo(b), lc = c.distanceTo(b), k = Math.min(bevel, la * .45, lc * .45);
      const p1 = b.clone().lerp(a, k / la), p2 = b.clone().lerp(c, k / lc);
      for (let j = 0; j <= 3; j++) { const t = j / 3; Q.push(p1.clone().multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(p2, t * t)); }
    }
    Q.push(P[P.length - 1]); P = Q;
  }
  return new T.LatheGeometry(P, seg);
}
export function merge(geos) {
  const list = geos.map((g) => (g.index ? g.toNonIndexed() : g)); const names = ['position', 'normal', 'uv']; const out = new T.BufferGeometry();
  for (const n of names) { let len = 0; for (const g of list) len += g.attributes[n].array.length; const arr = new Float32Array(len); let o = 0; for (const g of list) { arr.set(g.attributes[n].array, o); o += g.attributes[n].array.length; } out.setAttribute(n, new T.BufferAttribute(arr, n === 'uv' ? 2 : 3)); }
  return out;
}
export const mesh = (g, m, { cast = true, recv = true, pos, rot } = {}) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); return o; };
export const cyl = (r1, r2, h, s = 32) => new T.CylinderGeometry(r1, r2, h, s);

// 물체 바로 밑의 짙은 그늘
export const blobTex = () => once('blob', () => canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.45, 'rgba(0,0,0,.42)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }));
export function contact(w, d, a = .5, y = .004) {
  const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: blobTex(), transparent: true, opacity: a, depthWrite: false, color: 0 }));
  m.position.y = y; m.renderOrder = -1; return m;
}

// 용수철 하나
export class Spring {
  constructor(k = 300, c = 18, x = 0) { this.k = k; this.c = c; this.x = x; this.v = 0; this.to = x; }
  step(dt) { const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
  get still() { return Math.abs(this.v) < .002 && Math.abs(this.to - this.x) < .0006; }
}

// 작은 반짝이 알갱이들
export class Sparks {
  constructor(w, n = 120, { size = .06, color = '#ffe9a8', gravity = -6, drag = 1.2, add = true } = {}) {
    this.n = n; this.i = 0; this.g = gravity; this.drag = drag; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.l = new Float32Array(n); this.c = new Float32Array(n * 3); this.life = new Float32Array(n).fill(1);
    const g = this.geo = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('color', new T.BufferAttribute(this.c, 3)); this.col = new T.Color(color);
    this.m = new T.Points(g, new T.PointsMaterial({ size, vertexColors: true, transparent: true, depthWrite: false, map: Sparks.dot(), sizeAttenuation: true, ...(add ? GLOW : {}) })); this.m.frustumCulled = false; w.add(this.m); this.p.fill(-99); this.live = 0;
  }
  static dot() { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c); }
  emit(x, y, z, n = 8, speed = 2, up = 2, color, life = .8) {
    for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n, a = Math.random() * 6.28, s = speed * Math.random(); this.p.set([x, y, z], i * 3); this.v.set([Math.cos(a) * s, up * (.4 + Math.random()), Math.sin(a) * s], i * 3); this.l[i] = this.life[i] = life * (.5 + Math.random()); const c = color ? Sparks.tmp.set(color) : this.col; this.base ||= new Float32Array(this.n * 3); this.base.set([c.r, c.g, c.b], i * 3); }
    this.live = 1;
  }
  update(dt) {
    if (!this.live) return false; let any = 0;
    for (let i = 0; i < this.n; i++) { if (this.l[i] <= 0) continue; any = 1; const j = i * 3; this.l[i] -= dt; const f = Math.exp(-this.drag * dt); this.v[j] *= f; this.v[j + 1] = this.v[j + 1] * f + this.g * dt; this.v[j + 2] *= f; for (let k = 0; k < 3; k++) this.p[j + k] += this.v[j + k] * dt; if (this.p[j + 1] < .02 && this.g < 0) { this.p[j + 1] = .02; this.v[j + 1] *= -.35; } const q = clamp(this.l[i] / this.life[i] * 1.6); for (let k = 0; k < 3; k++) this.c[j + k] = this.base[j + k] * q; if (this.l[i] <= 0) this.p[j + 1] = -99; }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true; this.live = any; return !!any;
  }
}
Sparks.tmp = new T.Color();
export { T };

// 친 것을 담아 되풀이한다: 누르면 담기 시작, 다시 누르면 처음부터 되풀이, 또 누르면 멈춤
export class Loop {
  constructor(w, play, name = '연주 담기') { this.w = w; this.play = play; this.name = name; this.s = 0; this.ev = []; this.n = 0; }
  get label() { return [this.name, '되풀이', '멈추기'][this.s]; }
  tap() { const w = this.w; if (this.s === 0) { this.s = 1; this.ev = []; this.t0 = 0; w.store.toast('지금부터 치는 것을 담아요'); } else if (this.s === 1) { if (!this.ev.length) { this.s = 0; w.store.toast('담은 것이 없어요'); return; } this.len = Math.max(.8, w.t - this.t0); const g = this.ev.length > 1 ? (this.ev[this.ev.length - 1][0]) / (this.ev.length - 1) : .5; if (this.len - this.ev[this.ev.length - 1][0] > g * 2.5) this.len = this.ev[this.ev.length - 1][0] + g; this.s = 2; this.at = w.t; this.n = 0; w.store.use(5); } else this.s = 0; }
  add(e) { if (this.s !== 1) return; if (!this.ev.length) this.t0 = this.w.t; if (this.ev.length < 400) this.ev.push([this.w.t - this.t0, e]); }
  update() { if (this.s !== 2) return this.s === 1; const p = this.w.t - this.at; while (this.n < this.ev.length && this.ev[this.n][0] <= p) this.play(this.ev[this.n++][1]); if (p >= this.len) { this.at += this.len; this.n = 0; } return true; }
}
