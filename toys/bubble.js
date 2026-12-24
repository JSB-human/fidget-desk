// 뽁뽁이: 방울마다 눌린 만큼 찌그러지고, 버티다 터진 자리는 제각각 구겨진다
import { T, clamp, damp, rand, contact, Sparks, mesh, plastic, rrect, NOISE, rbox } from './kit.js';

const MODE = {
  clear: { r: .5, gap: 1.07, h: .52, tint: '#eaf7ff', body: '#d8eef6', op: .3, kind: 'pop', pitch: 1 },
  big: { r: .86, gap: 1.84, h: .92, tint: '#eaf7ff', body: '#d8eef6', op: .3, kind: 'pop', pitch: .56 },
  popit: { r: .58, gap: 1.34, h: .4, rows: ['#f2583e', '#f79a3a', '#f7cf45', '#5dbb74', '#3f98d8', '#7a6fd6', '#d56bb0'], kind: 'dome', pitch: 1 },
  gold: { r: .5, gap: 1.07, h: .52, tint: '#ffd873', body: '#e9b949', op: .74, metal: .85, kind: 'pop', pitch: 1.12, spark: '#ffe08a' },
  pearl: { r: .5, gap: 1.07, h: .54, tint: '#ffe3f3', body: '#f4d9ee', op: .62, pearl: 1, kind: 'pop', pitch: 1.3, spark: '#ffd0f0' }
};

// 숨은 그림 (글자마다 색 하나)
const PIC = [['하트', '.rr.rr.|rrrrrrr|rrrrrrr|rrrrrrr|.rrrrr.|..rrr..|...r...'], ['웃는 얼굴', '.yyyyy.|yyyyyyy|ykyyyky|yyyyyyy|ykyyyky|yykkkyy|.yyyyy.'], ['고양이', 'o.....o|oo...oo|ooooooo|okoooko|ooorooo|ooooooo|.ooooo.'], ['버섯', '..rrr..|.rwrrr.|rrrrwrr|rwrrrrr|..www..|..www..|..www..'], ['물고기', '.......|b..bbb.|bbbbbbb|bbbbbkb|bbbbbbb|b..bbb.|.......'], ['꽃', '..p.p..|.ppppp.|..pyp..|.ppppp.|..pgp..|...g.g.|...gg..'], ['오리', '..yyy..|..ykyo.|..yyy..|y.yyyy.|yyyyyyy|yyyyyy.|bbbbbbb'], ['수박', '.......|.......|rrkrkrr|rrrrrrr|grkrkrg|.grrrg.|..ggg..']];
const INK = { r: '#f04a5a', y: '#ffc42e', k: '#2b2f38', o: '#f5943a', b: '#3d9be0', p: '#ff8fbd', g: '#45b066', w: '#fff4e2' };
const TUNES = [['작은 별', '0 0 4 4 5 5 4 3 3 2 2 1 1 0 4 4 3 3 2 2 1 4 4 3 3 2 2 1 0 0 4 4 5 5 4 3 3 2 2 1 1 0'], ['환희의 송가', '2 2 3 4 4 3 2 1 0 0 1 2 2 1 1 2 2 3 4 4 3 2 1 0 0 1 2 1 0 0'], ['징글벨', '2 2 2 2 2 2 2 4 0 1 2 3 3 3 3 3 2 2 2 2 1 1 2 1 4 2 2 2 2 2 2 2 4 0 1 2 3 3 3 3 3 2 2 2 4 4 3 1 0'], ['나비야', '4 2 2 3 1 1 0 1 2 3 4 4 4 4 2 2 2 3 1 1 0 2 4 4 2 2 2']], MAJ = [523.25, 587.33, 659.26, 698.46, 783.99, 880];
const PLAY = ['그냥 터뜨리기', '숨은 그림', '노래 방울'];

export default (w) => {
  let mode = MODE.clear, mode_ = 'clear', items = [], inst, sheet, mat, left = 0, swap = 0, sheets = w.store.get('sheets', 0), geoD, press, seed, live = 1, combo = 0, lastPop = 0, play = w.store.get('play', 0), picN = w.store.get('pic', 0), tune = w.store.get('tune', 0), at = 0, dots = null, picLeft = 0;
  const root = w.add(new T.Group()), sparks = new Sparks(w, 160, { size: .16, gravity: -5 }), M = new T.Matrix4(), C = new T.Color();

  let W = 7, D = 7; const api = {};
  const size = (a) => { const s = Math.sqrt(50); a = clamp(a, .62, 2.2); return [s * Math.sqrt(a), s / Math.sqrt(a) / .93]; };
  const surface = (m, dome) => {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 aP; attribute float aS; varying float vPop; varying vec3 vLoc; ${NOISE}
        // aP.x 눌림, aP.y 터짐
        vec3 bub(vec2 q){ float r = length(q), k = 1. - r*r; float round = k <= 0. ? 0. : pow(k, .56);
          float dent = aP.x * exp(-r*r*3.2); float full = round * (1. - aP.x*.16) - dent * .62 * round + aP.x*.1*smoothstep(.45,.8,r)*(1.-smoothstep(.8,1.,r));
          ${dome ? 'float y = mix(full, -round*.92 + .0, aP.y);' : `float wr = nn(vec3(q*2.3, aS*19.))*.6 + nn(vec3(q*3.9, aS*31.))*.2; float cr = abs(nn(vec3(q*3.4 + 3., aS*47.)) - .5)*2.; float flatb = round * (.05 + wr*.36 + (1.-cr)*.2) * (.55 + .45*fract(aS*7.3));
          float y = mix(full, flatb, aP.y);`} return vec3(q.x, y, q.y); }`)
        .replace('#include <beginnormal_vertex>', `vec2 q0 = position.xz; vec3 b0 = bub(q0), bx = bub(q0 + vec2(.012, 0.)) - b0, bz = bub(q0 + vec2(0., .012)) - b0; vec3 objectNormal = normalize(cross(vec3(bz.x, bz.y*H_, bz.z), vec3(bx.x, bx.y*H_, bx.z))); vPop = aP.y; vLoc = b0;`.replace(/H_/g, (m.userData.h / m.userData.r).toFixed(3)))
        .replace('#include <begin_vertex>', 'vec3 transformed = b0;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPop; varying vec3 vLoc;')
        // 터진 비닐은 번쩍이지 않고 뿌옇게 구겨진다
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          ${dome ? '' : 'material.roughness = mix(material.roughness, .5, vPop); material.clearcoat *= 1. - vPop*.8; material.clearcoatRoughness = mix(material.clearcoatRoughness, .4, vPop);'}`)
        .replace('#include <opaque_fragment>', dome ? `outgoingLight *= mix(1., .55 + .45*smoothstep(0., 1., length(vLoc.xz)), vPop); outgoingLight *= .78 + .22*smoothstep(1., .82, length(vLoc.xz));\n#include <opaque_fragment>` : `
          float fr = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.4), rl = length(vLoc.xz), rim = smoothstep(.76, .99, rl);
          ${m.userData.metal ? 'diffuseColor.a = .96; outgoingLight *= mix(1., .55, rim); outgoingLight *= .62 + .7*smoothstep(-.9,.9,dot(vLoc.xz, vec2(-.7)));' : `
          vec3 spec = max(outgoingLight - totalDiffuse, 0.) * 1.5; float st = dot(vLoc.xz, vec2(.707));
          float glow = smoothstep(.3, .82, st) * (1. - smoothstep(.84, .99, rl)) * (1. - vPop*.8);
          float shade = (smoothstep(.2, .95, -st) * .16 + rim*.3) * (1. - vPop*.5);
          float A = ${m.userData.pearl ? '.5' : '.1'} + fr*.16 + vPop*.2; vec3 col = totalDiffuse;
          ${m.userData.pearl ? 'col *= .84 + .3*cos(6.283*(fr*1.1 + rl*.35 + vLoc.x*.16 + vec3(0.,.33,.67)));' : ''}
          vec3 pm = col*A + spec + vec3(.86,.97,1.)*glow*.34; float A2 = clamp(A + shade + max(spec.r, max(spec.g, spec.b))*.8 + glow*.3, 0.02, 1.);
          outgoingLight = pm / A2; diffuseColor.a = A2;`}
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'bub' + mode_;
  };
  function layout() {
    const out = [], g = mode.gap, dome = mode.kind === 'dome', rowH = dome ? g : g * .87, cols = Math.max(3, Math.round((W - .2) / g)), rows = Math.max(3, Math.round((D - .2 - (mode.r * 2 - rowH)) / rowH));
    api.dim = [cols * g + .3, (rows - 1) * rowH + mode.r * 2 + (dome ? .7 : .34)]; for (let z = 0; z < rows; z++) { const off = !dome && z % 2, n = cols - (off ? 1 : 0); for (let x = 0; x < n; x++) out.push({ x: (x - (n - 1) / 2) * g, z: (z - (rows - 1) / 2) * rowH, row: z, p: 0, pv: 0, o: 0, on: null, wait: 0, lucky: 0 }); }
    if (mode.spark || mode_ === 'clear') out[Math.random() * out.length | 0].lucky = 1; picLeft = 0;
    if (play === 1) { const q = PIC[picN % PIC.length][1].split('|'), S = Math.min(cols * g, rows * rowH) / 7, big = cols < 6 || rows < 6; for (const b of out) { const c = big ? 'rybpgo'[(b.row + (b.x / g + 9 | 0)) % 6] : q[Math.floor(b.z / S + 3.5)]?.[Math.floor(b.x / S + 3.5)]; if (INK[c]) { b.pic = INK[c]; picLeft++; } } } return out;
  }
  function build() {
    root.clear(); inst?.geometry.dispose(); inst?.dispose(); mat?.dispose(); if (sheet) { sheet.geometry.dispose(); sheet.material.dispose(); }
    const dome = mode.kind === 'dome'; items = layout(); const [w0, d0] = api.dim; [W, D] = [w0, d0]; left = items.length;
    const rings = 13, seg = 30, pos = [0, 0, 0], idx = []; // 촘촘한 원판을 세워 방울로 만든다
    for (let r = 1; r <= rings; r++) for (let k = 0; k < seg; k++) { const a = k / seg * 6.28319, q = Math.sin(r / rings * Math.PI / 2); pos.push(Math.cos(a) * q, 0, Math.sin(a) * q); }
    for (let k = 0; k < seg; k++) { idx.push(0, 1 + (k + 1) % seg, 1 + k); for (let r = 0; r < rings - 1; r++) { const a = 1 + r * seg + k, b = 1 + r * seg + (k + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); } }
    geoD = new T.BufferGeometry(); geoD.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geoD.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geoD.setIndex(idx);
    press = new T.InstancedBufferAttribute(new Float32Array(items.length * 2), 2); press.setUsage(T.DynamicDrawUsage); seed = new T.InstancedBufferAttribute(Float32Array.from(items, () => Math.random()), 1); geoD.setAttribute('aP', press); geoD.setAttribute('aS', seed);
    mat = dome ? new T.MeshPhysicalMaterial({ color: '#fff', roughness: .5, clearcoat: .25, clearcoatRoughness: .5, sheen: .4, sheenRoughness: .5, side: T.DoubleSide }) : new T.MeshPhysicalMaterial({ color: mode.tint, roughness: mode.metal ? .24 : .07, metalness: mode.metal || 0, clearcoat: mode.metal ? 0 : 1, clearcoatRoughness: .06, transparent: true, opacity: mode.op, depthWrite: false, envMapIntensity: 1.5 });
    mat.userData = { h: mode.h, r: mode.r, pearl: mode.pearl, metal: mode.metal }; surface(mat, dome); inst = new T.InstancedMesh(geoD, mat, items.length); inst.frustumCulled = false; inst.receiveShadow = dome; inst.castShadow = false; inst.renderOrder = 2;
    items.forEach((b, i) => { M.makeScale(mode.r * (dome ? 1 : .985), mode.h, mode.r * (dome ? 1 : .985)).setPosition(b.x, dome ? .5 : .05, b.z); inst.setMatrixAt(i, M); inst.setColorAt(i, dome ? C.set(mode.rows[b.row % mode.rows.length]) : C.set('#fff')); });
    if (dome) { // 실리콘 판: 방울 자리마다 뚫린 두툼한 판
      const s = new T.Shape(rrect(W, D, .75, 8).map(([x, z]) => new T.Vector2(x, -z))); for (const b of items) { const h = new T.Path(); h.absarc(b.x, -b.z, mode.r * .995, 0, 6.2832, true); s.holes.push(h); }
      const pg = new T.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelSize: .05, bevelThickness: .08, bevelSegments: 3, curveSegments: 20 }).rotateX(-Math.PI / 2).translate(0, .13, 0); const rows = items[items.length - 1].row + 1, pm = new T.MeshPhysicalMaterial({ roughness: .55, clearcoat: .2, clearcoatRoughness: .5 }), cols = { value: Array.from({ length: 12 }, (_, i) => new T.Color(mode.rows[Math.min(i, rows - 1) % 7])) };
      pm.onBeforeCompile = (q) => { q.uniforms.rc = cols; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying float vZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = position.z;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vZ;uniform vec3 rc[12];').replace('#include <color_fragment>', `float zz = clamp(vZ/${mode.gap.toFixed(3)} + ${((rows - 1) / 2).toFixed(2)}, 0., ${(rows - 1).toFixed(1)}); int zi = int(floor(zz)); vec3 ca = rc[0], cb = rc[0]; for (int i = 0; i < 12; i++) { if (i == zi) ca = rc[i]; if (i == zi + 1) cb = rc[i]; } diffuseColor.rgb = mix(ca, cb, smoothstep(.4, .6, fract(zz)));`); };
      sheet = mesh(pg, pm);
    } else {
      const N = 46, pg = new T.PlaneGeometry(W, D, N, N).rotateX(-Math.PI / 2), n = pg.attributes.position; for (let i = 0; i < n.count; i++) { const x = n.getX(i), z = n.getZ(i), e = Math.max(Math.abs(x) / W, Math.abs(z) / D) * 2; n.setY(i, .035 + Math.max(0, e - .86) ** 2 * (2.4 + Math.sin(x * 2.1 + z * 1.3) * 2.2) + Math.sin(x * 5 + z * 3) * .006); } pg.computeVertexNormals();
      const pm = new T.MeshPhysicalMaterial({ color: mode.body, roughness: mode.metal ? .32 : .16, metalness: mode.metal ? .6 : 0, transparent: true, opacity: mode.metal ? .62 : mode.pearl ? .44 : .2, clearcoat: 1, clearcoatRoughness: .1, depthWrite: false, side: T.DoubleSide, envMapIntensity: 1.3 }); sheet = mesh(pg, pm, { cast: false }); sheet.renderOrder = 1;
      const shade = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), contact(1, 1, .3).material, items.length); items.forEach((b, i) => shade.setMatrixAt(i, M.makeScale(mode.r * 2.6, 1, mode.r * 2.6).setPosition(b.x + mode.r * .24, .012, b.z + mode.r * .24))); shade.renderOrder = 0; root.add(shade);
    }
    dots = null; if (play === 1 && !dome) { dots = new T.InstancedMesh(new T.CircleGeometry(mode.r * .93, 28).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ roughness: .7 }), items.length); items.forEach((b, i) => { dots.setMatrixAt(i, M.makeScale(0, 0, 0)); dots.setColorAt(i, C.set(b.pic || '#ffffff')); }); dots.receiveShadow = true; dots.frustumCulled = false; dots.renderOrder = 1; root.add(dots); }
    root.add(sheet, inst); const c = contact(W + 1.4, D + 1.4, dome ? .6 : .26); root.add(c); live = 1;
  }

  let want = size(w.aspect); [W, D] = want;
  const near = (p) => { const q = p.at(mode.kind === 'dome' ? .5 : mode.h * .5); let best = null, bd = mode.r * 1.04; for (const b of items) { const d = Math.hypot(b.x - q.x, b.z - q.z); if (d < bd) { bd = d; best = b; } } return best; };
  function found(b, on, pan) { // 터진 자리에서 색이 드러난다
    const i = items.indexOf(b); if (dots) { dots.setMatrixAt(i, M.makeScale(b.pic ? 1 : 0, 1, b.pic ? 1 : 0).setPosition(b.x, .045, b.z)); dots.instanceMatrix.needsUpdate = true; } else { inst.setColorAt(i, C.set(on ? b.pic || '#e9e4da' : mode.rows[b.row % mode.rows.length])); inst.instanceColor.needsUpdate = true; }
    if (!b.pic) return; picLeft += on ? -1 : 1; if (on) w.foley.note(MAJ[(b.row * 2 + i) % 6], .25, { pan, kind: 'glass' }); if (picLeft === 0) { const nm = PIC[picN % PIC.length][0]; w.store.toast(items.length > 34 ? `숨은 그림: ${nm}` : '알록달록 다 찾았어요'); w.store.use(12); w.store.set('pic', ++picN); for (const q of items) if (q.pic) sparks.emit(q.x, .4, q.z, 2, 1.6, 3, q.pic, 1.1); [784, 988, 1175, 1568].forEach((f, k) => setTimeout(() => w.foley.note(f, .5, { kind: 'glass', pan: k * .2 - .3 }), 120 + k * 90)); if (mode.kind === 'dome') setTimeout(() => { if (w.toy === api) { for (const q of items) q.o = 0; build(); w.wake(); } }, 2200); }
  }
  function sing(pan) { const s = TUNES[tune % TUNES.length], n = s[1].split(' '); w.foley.note(MAJ[+n[at]], .62, { pan, kind: 'tine' }); if (++at >= n.length) { at = 0; w.store.toast(`한 곡 끝: ${s[0]}`); w.store.set('tune', ++tune); w.store.use(10); } }
  function pop(b, v, pan) {
    const now = w.t; combo = now - lastPop < .5 ? combo + 1 : 0; lastPop = now; const F = w.foley;
    if (mode.kind === 'dome') { b.o = b.o ? 0 : 1; b.pv = 0; if (play === 1) found(b, !!b.o, pan); if (play === 2) sing(pan); F.hit('pop', .4 + v * .5, { pan, pitch: (b.o ? .92 : 1.25) * rand(.94, 1.06), gain: .8 }); F.hit('rubber', .3 + v * .5, { pan, pitch: b.o ? 1.7 : 2.1, buzz: false }); w.store.use(1); left += b.o ? -1 : 1; if (!left && play !== 1) setTimeout(() => { for (const q of items) { q.o = 0; } left = items.length; w.wake(); F.hit('hollow', .9, { pitch: .8 }); w.store.use(6); live = 1; }, 420); return; }
    if (b.o) { F.hit('leaf', .25 + v * .3, { pan, pitch: rand(.8, 1.5) }); return; }
    b.o = 1; b.wait = 0; left--; if (play === 1) found(b, true, pan); if (play === 2) sing(pan); F.hit('pop', .42 + v * .6, { pan, pitch: mode.pitch * (1 + Math.min(combo, 12) * .012) * rand(.9, 1.12) }); if (mode.kind === 'pop') F.hit('leaf', .3 + v * .3, { pan, pitch: mode.pitch * 1.3, buzz: false }); w.store.use(mode === MODE.big ? 2 : 1);
    if (mode.spark) sparks.emit(b.x, .3, b.z, 5, 1.6, 2.4, mode.spark, .7); if (b.lucky) { sparks.emit(b.x, .4, b.z, 34, 3.4, 5, mode.spark || '#ffd76a', 1.2); F.note(1318.5, .6, { pan, kind: 'glass' }); F.note(1760, .4, { pan, kind: 'glass' }); w.store.use(5); }
    // 옆 방울이 움찔한다
    for (const q of items) { const d = Math.hypot(q.x - b.x, q.z - b.z); if (q !== b && !q.o && d < mode.gap * 1.2) q.pv += 2.4 * v; }
    if (!left) setTimeout(() => fresh(), play === 1 ? 1700 : 520);
  }
  function fresh() { if (swap) return; swap = .001; w.store.set('sheets', ++sheets); for (let i = 0; i < 5; i++) setTimeout(() => w.foley.puff(rand(2600, 5200), .16, .12, (i - 2) * .3), i * 45); w.wake(); }

  Object.assign(api, {
    frame: (a) => { const [x, z] = size(a); if (Math.abs(x - want[0]) > .3) { want = [x, z]; [W, D] = want; if (items.length) build(); } return { w: W + .1, h: .5, d: D, tilt: .36, fov: 20 }; },
    skins: [{ id: 'clear', name: '보통 방울', sw: 'radial-gradient(circle at 36% 30%,#fff 8%,#d5edf7 30%,#6fabc6 80%)' }, { id: 'big', name: '큰 방울', sw: 'radial-gradient(circle at 36% 30%,#fff 14%,#bfe2f1 50%,#3f7f9d)' }, { id: 'popit', name: '실리콘 팝잇', sw: 'linear-gradient(180deg,#f2583e 20%,#f7cf45 20% 40%,#5dbb74 40% 60%,#3f98d8 60% 80%,#7a6fd6 80%)' }, { id: 'gold', name: '금빛 방울', sw: 'radial-gradient(circle at 36% 30%,#fffbe0,#e9b63f 55%,#8a5a12)', need: 150 }, { id: 'pearl', name: '진주 방울', sw: 'radial-gradient(circle at 36% 30%,#fff,#ffd3ec 35%,#c9d3ff 65%,#c4f0e4)', need: 500 }],
    actions: [{ id: 'play', label: () => PLAY[play], run() { play = (play + 1) % 3; at = 0; w.store.set('play', play); fresh(); if (play === 1) w.store.toast('터뜨리면 그림이 드러나요'); if (play === 2) w.store.toast('터뜨릴 때마다 다음 음이 나와요'); } }, { id: 'new', label: '새 시트', run: fresh }],
    setSkin(id) { mode = MODE[id]; mode_ = id; [W, D] = want; build(); if (w.toy) w.resize(); swap = .5; api.s2 = 1; },
    hint: [[-1.6, .4, -1.4], [-1.6, .4, .2], [1.6, .4, .2], [1.6, .4, 1.8]],
    down(p) { const b = near(p); p.b = b; if (b) { b.on = p; b.v0 = p.force; if (b.o) pop(b, p.force, p.pan); else { w.foley.buzz(.12); if (mode.kind !== 'dome') w.foley.hit('leaf', .16, { pan: p.pan, pitch: .7, buzz: false }); } } },
    move(p) { const b = near(p); if (b === p.b) return; if (b?.o && mode.kind !== 'dome') w.foley.hit('leaf', .18 + clamp(p.speed / 1600) * .5, { pan: p.pan, pitch: 1.1 + Math.random() * .9, gain: 1.5 }); if (p.b) { const o = p.b; o.on = null; if (!o.o && o.p > .3 && mode.kind !== 'dome') pop(o, clamp(p.speed / 1500 + .2), p.pan); } p.b = b; if (b) { b.on = p; const v = clamp(.25 + p.speed / 1500); b.v0 = v; b.p = Math.max(b.p, .35); if (mode.kind === 'dome' ? !b.o : !b.o && p.speed > 160) pop(b, v, p.pan); } },
    up(p) { const b = p.b; if (!b) return; b.on = null; p.b = null; if (mode.kind === 'dome') { pop(b, p.force, p.pan); return; } if (!b.o && b.p > .16) pop(b, clamp(p.force * .8 + b.p * .3), p.pan); },
    shake() { fresh(); },
    update(dt) {
      let mv = sparks.update(dt) || live > 0; live -= dt;
      if (swap) { swap += dt * 1.7; const t = swap; if (t < .5) { root.position.x = -((t * 2) ** 2) * 11; root.rotation.y = t * .5; } else { if (!api.s2) { api.s2 = 1; [W, D] = want; build(); } const k = clamp((t - .5) * 2), e = 1 - (1 - k) ** 3; root.position.set(0, 0, -(1 - e) * 13); root.rotation.y = (1 - e) * .12; } if (t >= 1) { swap = 0; api.s2 = 0; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); } mv = true; } else api.s2 = 0;
      items.forEach((b, i) => {
        const to = b.on ? clamp(.45 + b.on.held * 1.6 + b.v0 * .2) : 0, soft = b.on ? 24 : 8;
        b.pv += ((to - b.p) * (b.on ? 420 : 300) - b.pv * soft) * dt; b.p = clamp(b.p + b.pv * dt, -.18, 1); if (b.o && mode.kind !== 'dome') b.p *= .8;
        if (b.on && !b.o && mode.kind !== 'dome' && b.p > .93) { pop(b, clamp(.55 + b.on.held), b.on.pan); b.pop = 0; }
        b.pop = damp(b.pop || 0, b.o, mode.kind === 'dome' ? 22 : 38, dt); if (Math.abs(b.p - to) > .003 || Math.abs(b.pop - b.o) > .003 || Math.abs(b.pv) > .02) mv = true; press.setXY(i, b.p, b.pop);
      }); press.needsUpdate = true; return mv;
    }, peek: () => ({ play, left, picLeft, at, n: items.length, items: items.map((b) => [b.x, b.z, b.o]) })
  });
  return api;
};
