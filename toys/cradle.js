// 뉴턴 진자: 다섯 구슬의 부딪힘을 차례로 풀어 힘이 끝까지 건너간다
import { T, clamp, rbox, cyl, mesh, metal, wood, WOODS, contact, merge } from './kit.js';

const N = 5, R = .62, L = 4.1, H = 5.25, G = 26, GAP = R * 2 + .004;
const LOOK = {
  steel: { ball: () => metal('#dfe5e8', .035), frame: () => metal('#cfd6da', .2), base: { a: '#4a3a33', b: '#1d1512' }, snd: 'chrome', rest: .996 },
  brass: { ball: () => metal('#f3c266', .07), frame: () => metal('#e0aa50', .2), base: WOODS.walnut, snd: 'brass', rest: .993 },
  glass: { ball: (i) => new T.MeshPhysicalMaterial({ color: ['#ff6b4a', '#ffc53d', '#3fb98a', '#3f8fd6', '#9a6ad6'][i], roughness: .03, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, transparent: true, opacity: .86, envMapIntensity: 1.6 }), frame: () => metal('#eef1f2', .12), base: WOODS.maple, snd: 'glass', rest: .988 },
  wood: { ball: (i) => wood({ ...[WOODS.cherry, WOODS.oak, WOODS.maple, WOODS.walnut, WOODS.cherry][i], scale: 2.6, coat: .6, rough: .35 }), frame: () => wood({ ...WOODS.oak, scale: 1.4 }), base: WOODS.oak, snd: 'wood', rest: .975 },
  planet: { ball: (i) => new T.MeshPhysicalMaterial({ color: '#fff', map: planet(i), roughness: .55, clearcoat: .5, clearcoatRoughness: .3 }), frame: () => metal('#3a4250', .3), base: { a: '#2b3040', b: '#12141d' }, snd: 'stone', rest: .994 }
};
// 옆 구슬과 받침이 쇠구슬에 비치게: 반사된 빛줄기를 따라가 무엇에 닿는지 셈한다
function mirror(m, u, self) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWw;').replace('#include <project_vertex>', '#include <project_vertex>\nvWw = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWw;uniform vec3 cen[${N}];uniform vec3 baseC,floorC;`)
      .replace('#include <opaque_fragment>', `{
        vec3 P = vWw, D = normalize(reflect(P - cameraPosition, inverseTransformDirection(normal, viewMatrix)));
        float best = 1e3; vec3 col = vec3(0.); float hitK = 0.;
        for (int j = 0; j < ${N}; j++) { if (j == ${self}) continue; vec3 o = P - cen[j]; float b = dot(o, D), c = dot(o, o) - ${(R * R).toFixed(4)}, q = b*b - c; if (q > 0.) { float t = -b - sqrt(q); if (t > .001 && t < best) { best = t; vec3 h = P + D*t, n = (h - cen[j]) / ${R.toFixed(3)}, d2 = reflect(D, n); vec3 e = textureCubeUV(envMap, envMapRotation * d2, .12).rgb * envMapIntensity; float dn = smoothstep(-.1, -.7, d2.y); e = mix(e, baseC * .5 * envMapIntensity, dn); col = e * (.35 + .65 * smoothstep(0., .5, t + .2)); hitK = smoothstep(0., .02, q); } } }
        if (D.y < 0.) { float t = (.5 - P.y) / D.y; vec3 h = P + D*t; if (t < best && abs(h.x) < 3.7 && abs(h.z) < 1.7) { best = t; float sh = 1.; for (int j = 0; j < ${N}; j++) { vec2 dd = h.xz - cen[j].xz - vec2(.2, .2); sh *= 1. - .6 * exp(-dot(dd, dd) * 2.4); } col = baseC * (envMapIntensity * 1.5 + .9) * sh; hitK = 1.; }
          else if (t < best) { t = -P.y / D.y; h = P + D*t; col = floorC * (envMapIntensity + .25) * mix(1., .35, exp(-dot(h.xz*vec2(.22,.5), h.xz*vec2(.22,.5)))); hitK = max(hitK, smoothstep(0., .12, -D.y)); if (best > t) best = t; } }
        outgoingLight = mix(outgoingLight, col * diffuseColor.rgb, hitK * .94);
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'mirror' + self;
}
function planet(i) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), P = [['#c9b8a0', '#8f7a60'], ['#e8c98a', '#c08a48'], ['#2f6fb0', '#e9f3f6'], ['#c4552f', '#7c2d18'], ['#e0b98c', '#a8693f']][i];
  g.fillStyle = P[0]; g.fillRect(0, 0, 256, 128); g.fillStyle = P[1];
  if (i === 4 || i === 1) for (let y = 0; y < 128; y += 9) { g.globalAlpha = .2 + Math.random() * .6; g.fillRect(0, y + Math.random() * 4, 256, 2 + Math.random() * 6); }
  else for (let k = 0; k < 90; k++) { g.globalAlpha = .15 + Math.random() * .5; g.beginPath(); g.ellipse(Math.random() * 256, 14 + Math.random() * 100, 3 + Math.random() * 20, 2 + Math.random() * 6, 0, 0, 7); g.fill(); }
  if (i === 2) { g.globalAlpha = .9; g.fillStyle = '#4f8f4a'; for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(Math.random() * 256, 30 + Math.random() * 70, 8 + Math.random() * 18, 6 + Math.random() * 10, Math.random(), 0, 7); g.fill(); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

const FEEL = ['딱딱하게', '찰흙처럼', '음계로'], NOTE = [523.25, 587.33, 659.26, 783.99, 880];

export default (w) => {
  const a = new Float32Array(N), v = new Float32Array(N), grab = new Map(), balls = [], strings = [], shades = [], px = (i) => (i - (N - 1) / 2) * GAP;
  let look = LOOK.steel, frame, base, energy = 0, hot = 0, feel = w.store.get('feel', 0), slow = false, drawn = 0, glued = 0;
  const bg = new T.SphereGeometry(R, 40, 28), sg = cyl(.014, .014, 1, 6);
  const D = 1.15, rail = (z) => cyl(.085, .085, 6.7, 20).rotateZ(Math.PI / 2).translate(0, H, z), post = (x, z) => cyl(.085, .085, H - .2, 20).translate(x, H / 2 + .1, z), knob = (x, z) => new T.SphereGeometry(.15, 20, 14).translate(x, H, z);
  const fg = merge([rail(-D), rail(D), ...[-3.35, 3.35].flatMap((x) => [-D, D].flatMap((z) => [post(x, z), knob(x, z), cyl(.16, .19, .12, 24).translate(x, .5, z)]))]);
  const cen = Array.from({ length: N }, () => new T.Vector3()), mir = { cen: { value: cen }, baseC: { value: new T.Color() }, floorC: { value: new T.Color('#2F6F6B') } };
  frame = w.add(mesh(fg, metal('#fff'))); base = w.add(mesh(rbox(7.5, .5, 3.5, .15), wood(), { pos: [0, .25, 0] })); w.add(contact(9, 5, .55));
  for (let i = 0; i < N; i++) { balls.push(w.add(mesh(bg, metal('#fff')))); balls[i].userData.i = i; for (const z of [-D, D]) { const s = w.add(mesh(sg, new T.MeshStandardMaterial({ color: '#d7dcd8', roughness: .6 }), { cast: true, recv: false })); s.userData = { i, z }; strings.push(s); } const c = w.add(contact(1.8, 1.4, .4, .505)); shades.push(c); }

  function place() {
    const up = new T.Vector3(0, 1, 0), q = new T.Vector3();
    for (let i = 0; i < N; i++) { const x = px(i) + Math.sin(a[i]) * L, y = H - Math.cos(a[i]) * L; balls[i].position.set(x, y, 0); cen[i].set(x, y, 0); balls[i].rotation.z = a[i] * 1.0; shades[i].position.x = x + .25 * (y - 1.1); shades[i].material.opacity = clamp(.5 - (y - 1.15) * .22); }
    for (const s of strings) { const b = balls[s.userData.i].position, tx = px(s.userData.i), z = s.userData.z; q.set(b.x - tx, b.y + R * .55 - H, -z * .8); const l = q.length(); s.position.set(tx + q.x / 2, H + q.y / 2, z + q.z / 2); s.scale.y = l; s.quaternion.setFromUnitVectors(up, q.divideScalar(l)); }
  }
  function solve(dt) {
    const n = 8, h = dt / n;
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < N; i++) { const g = grab.get(i); if (g !== undefined) { const to = g; v[i] = (to - a[i]) / Math.max(h * 5, .004); v[i] = clamp(v[i], -7, 7); } else { v[i] += -G / L * Math.sin(a[i]) * h; v[i] *= 1 - .05 * h; } a[i] += v[i] * h; const lim = 1.12; if (Math.abs(a[i]) > lim) { a[i] = Math.sign(a[i]) * lim; if (a[i] * v[i] > 0) v[i] *= -.18; } }
      // 닿은 구슬끼리 속도를 주고받는다
      for (let r = 0; r < 6; r++) for (let j = 0; j < N - 1; j++) { const i = r & 1 ? N - 2 - j : j, gap = a[i + 1] - a[i], rel = v[i] - v[i + 1];
        if (gap < 0) { const gi = grab.has(i), gj = grab.has(i + 1), fix = -gap; if (gi && !gj) a[i + 1] += fix; else if (gj && !gi) a[i] -= fix; else { a[i] -= fix / 2; a[i + 1] += fix / 2; }
          if (rel > 0) { const e = feel === 1 ? 0 : rel > .12 ? look.rest : .4; if (feel === 1 && !gi && !gj) glued = 1; if (gi && !gj) v[i + 1] = v[i] + rel * e * .2; else if (gj && !gi) v[i] = v[i + 1] - rel * e * .2; else { const m = (v[i] + v[i + 1]) / 2, d = rel * e / 2; v[i] = m - d; v[i + 1] = m + d; }
            if (rel > .1) clack = Math.max(clack, rel), clackAt = i + .5; } } }
      if (energy < .02 && !grab.size) for (let i = 0; i < N; i++) v[i] *= .98;
    }
  }
  let clack = 0, clackAt = 2, lastClack = 0;
  const damp_ = (q, to, k, dt) => q + (to - q) * (1 - Math.exp(-k * dt));
  const api = {
    keen: 25,
    frame: (a, land) => ({ w: land ? 11 : 7.6, h: 5.4, d: 3.4, tilt: land ? 1.3 : 1.12, fov: 24 }),
    skins: [{ id: 'steel', name: '쇠구슬', sw: 'radial-gradient(circle at 34% 28%,#fff,#aab4ba 45%,#4d585e)' }, { id: 'brass', name: '황동 구슬', sw: 'radial-gradient(circle at 34% 28%,#fff3c4,#d9a03c 50%,#7a4f12)' }, { id: 'glass', name: '유리 구슬', sw: 'radial-gradient(circle at 34% 28%,#fff,#5fb7e0 40%,#8a5fd0)' }, { id: 'wood', name: '나무 구슬', sw: 'radial-gradient(circle at 34% 28%,#f3d3a4,#b06f3b 60%,#6d3c1c)', need: 120 }, { id: 'planet', name: '행성', sw: 'radial-gradient(circle at 34% 28%,#bfe4ff,#2f6fb0 45%,#4f8f4a 60%,#10233c)', need: 420 }],
    setSkin(id) { look = LOOK[id]; balls.forEach((b, i) => { b.material.dispose(); b.material = look.ball(i); if (id === 'steel' || id === 'brass') mirror(b.material, mir, i); }); mir.baseC.value.set(look.base.b).lerp(new T.Color(look.base.a), .4); frame.material.dispose(); frame.material = look.frame(); base.material.dispose(); base.material = wood({ ...look.base, scale: .9, coat: .5, rough: .4 }); hot = 3; },
    actions: [{ id: 'feel', label: () => FEEL[feel], run() { feel = (feel + 1) % 3; w.store.set('feel', feel); w.foley.hit(feel === 1 ? 'felt' : look.snd, .6); w.store.toast(['튕기는 구슬', '부딪히면 한 덩어리로 움직여요', '구슬마다 다른 음이 나요'][feel]); } }, { id: 'slow', label: '느리게', on: () => slow, run() { slow = !slow; w.foley.puff(slow ? 900 : 300, .2, .4, 0, slow ? 250 : 1100); } }],
    hint: [[-2.5, 1.15, 0], [-4, 1.7, 0]],
    down(p) { let i = -1, best = 62; balls.forEach((b, k) => { const [x, y] = w.px(b.position), d = Math.hypot(x - p.x, (y - p.y) * .8); if (d < best) { best = d; i = k; } }); if (i < 0) return; p.ball = i; p.off = null; w.foley.hit('leaf', .3, { pan: p.pan }); api.move(p); },
    move(p) { if (p.ball === undefined) return; const ry = w.aim(p.x, p.y).ray, k = -ry.origin.z / ry.direction.z, x = ry.origin.x + ry.direction.x * k; p.off ??= x - balls[p.ball].position.x; grab.set(p.ball, Math.asin(clamp((x - p.off - px(p.ball)) / L, -.9, .9))); },
    up(p) { if (p.ball === undefined) return; grab.delete(p.ball); const V = p.vx * w.unit / L; v[p.ball] = clamp(V, -3.6, 3.6); if (Math.abs(a[p.ball]) > .15) { w.store.use(3); const n = a.filter((q) => Math.sign(q) === Math.sign(a[p.ball]) && Math.abs(q) > .15).length, S = w.store.get('n', []); if (feel === 0 && n > 1 && n < 5 && !S.includes(n)) { w.store.set('n', [...S, n]); w.store.toast(`${n}개를 당기면 반대쪽도 ${n}개`); } } },
    shake(s) { v[Math.random() < .5 ? 0 : N - 1] += (Math.random() < .5 ? -1 : 1) * s * 4; },
    update(dt, t) {
      clack = 0; drawn = damp_(drawn, slow ? 1 : 0, 5, dt); solve(dt * (1 - drawn * .78)); energy = 0; for (let i = 0; i < N; i++) energy += v[i] * v[i] + (1 - Math.cos(a[i])) * 2 * G / L;
      if (clack > .1 && t - lastClack > .035) { const c = clamp(clack / 6); if (feel === 1) w.foley.hit('felt', .15 + c, { pan: w.pan(px(clackAt)), pitch: 1.3 }); else w.foley.hit(look.snd, (.12 + c * .9) * (feel === 2 ? .35 : 1), { pan: w.pan(px(clackAt)), pitch: (look.snd === 'wood' ? 1.5 : 1) * (1 - drawn * .45) }); if (feel === 2 && clack > .25) { const L = a[0] < -.02 || v[0] < -.1 ? 0 : 4; let i = L; for (let k = 0; k < N; k++) if (Math.abs(v[k]) > Math.abs(v[i])) i = k; w.foley.note(NOTE[i], .3 + c * .6, { pan: w.pan(px(i)), kind: look.snd === 'wood' ? 'bamboo' : 'glass' }); } if (clack > .8) w.store.use(1); lastClack = t; }
      place(); const mv = energy > .0008 || grab.size; if (mv) hot = 2; else hot--;
      return hot > 0;
    },
    peek: () => ({ feel, slow, a: [...a].map((q) => +q.toFixed(2)) }),
    theme(n) { mir.floorC.value.set({ day: '#2F6F6B', night: '#0d1c22', moss: '#8fac74' }[n]); }
  };
  return api;
};
