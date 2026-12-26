// 풍경: 나뭇가지에 매단 막대 여덟 개. 손으로 쓸거나 바람을 불러 서로 부딪히게 한다
import { T, clamp, damp, rand, rbox, lathe, mesh, metal, plastic, wood, WOODS, contact, cyl, Sparks } from './kit.js';

const N = 8, BAR = 6.5, STEP = .6;
const SCALE = [['맑은 날', [523.25, 587.33, 659.26, 783.99, 880, 1046.5, 1174.66, 1318.51]], ['달밤', [440, 523.25, 587.33, 659.26, 783.99, 880, 1046.5, 1174.66]], ['먼 바다', [392, 466.16, 523.25, 587.33, 698.46, 783.99, 932.33, 1046.5]]];
const glass = (c) => new T.MeshPhysicalMaterial({ color: c, roughness: .05, clearcoat: 1, transparent: true, opacity: .74, envMapIntensity: 1.8, emissive: c, emissiveIntensity: .16 });
// 세워 둔 쇠막대는 어두운 벽만 비치기 쉬워 바탕 빛을 조금 섞는다
const shine = (c) => metal(c, .24, { metalness: .72, clearcoat: 1, clearcoatRoughness: .1, emissive: c, emissiveIntensity: .1 });
const LOOK = {
  steel: { mats: () => [shine('#f1f6f8')], r: .16, kind: 'comb', hit: 'steel', leaf: '#ffc2d6', wood: WOODS.walnut },
  bamboo: { mats: () => [plastic('#e3c878', { roughness: .5, clearcoat: .3 }), plastic('#c9ac58', { roughness: .5, clearcoat: .3 })], r: .21, kind: 'bamboo', hit: 'wood', leaf: '#a9c977', wood: WOODS.oak, node: true },
  glass: { mats: () => ['#8fd6ea', '#a6e3c5', '#f7c1cf', '#fbe39a'].map(glass), r: .17, kind: 'glass', hit: 'glass', leaf: '#fff', wood: WOODS.maple },
  copper: { mats: () => [shine('#ee9c68'), shine('#dd8450')], r: .17, kind: 'tine', hit: 'brass', leaf: '#f0a03c', wood: WOODS.ebony },
  star: { mats: () => [shine('#4c62a8'), shine('#ffdc8c')], r: .16, kind: 'glass', hit: 'chrome', leaf: '#ffe9a8', wood: WOODS.ebony }
};

export default (w) => {
  let look = LOOK.steel, mats = [], tune = w.store.get('tune', 0) % SCALE.length, wind = false, gust = 0, gustTo = 0, gustT = 0, blown = 0, sweep = [], leafT = 0, rang = 0;
  const wide = N * STEP, woodM = wood({ ...WOODS.walnut, scale: 1.1, coat: .3 }), cordM = new T.MeshStandardMaterial({ color: '#efe6d2', roughness: .9 });
  // 받침과 기둥, 위쪽 가지
  w.add(mesh(rbox(wide + 1.1, .26, 1.7, .11, 3).translate(0, .13, 0), woodM), contact(wide + 3, 3.4, .62));
  for (const s of [-1, 1]) w.add(mesh(cyl(.1, .13, BAR, 16), woodM, { pos: [s * (wide / 2 + .3), BAR / 2 + .2, 0] }));
  w.add(mesh(lathe([[0, -wide / 2 - .85], [.12, -wide / 2 - .82], [.17, -wide / 2 - .5], [.15, -.6], [.18, .4], [.15, wide / 2 + .5], [.11, wide / 2 + .82], [0, wide / 2 + .85]], 18).rotateZ(-Math.PI / 2), woodM, { pos: [0, BAR + .2, 0] }));
  const tubes = Array.from({ length: N }, (_, i) => {
    const len = 4.35 - i * .33, g = new T.Group(); g.position.set((i - (N - 1) / 2) * STEP, BAR + .08, 0); w.add(g); const body = new T.Group(); g.add(body);
    for (const s of [-1, 1]) g.add(mesh(cyl(.014, .014, .62, 5), cordM, { recv: false, pos: [0, -.31, s * .06] })); return { i, len, g, body, a: 0, v: 0, z: 0, zv: 0, glow: 0, t: 0, x: g.position.x };
  });
  const petals = new Sparks(w, 70, { size: .2, gravity: -.5, drag: .4, add: false }), breeze = w.foley.rub([[1, 1, .7, 1], [0, 2.4, 1.2, .16]], .5);
  function build() {
    tubes.forEach((o) => { o.body.children.forEach((m) => m.geometry.dispose()); o.body.clear(); const m = mats[o.i % mats.length], r = look.r, top = -.6; o.body.add(mesh(lathe([[r * .72, top - .02], [r * .72, top], [r, top], [r, top - o.len], [r * .72, top - o.len], [r * .72, top - o.len + .5]], 22, .02), m)); if (look.node) for (let k = 1; k < 4; k++) o.body.add(mesh(new T.TorusGeometry(r * 1.01, .018, 6, 20).rotateX(Math.PI / 2), mats[1], { pos: [0, top - o.len * k / 4, 0] })); });
  }
  function ring(o, v, byHand) {
    const now = performance.now(); if (byHand) { sweep = sweep.filter((s) => now - s[1] < 1400 && s[0] !== o.i); sweep.push([o.i, now]); if (sweep.length === N) { sweep = []; w.store.find('sweep'); shed(10); } } if (now - o.t < 70) return; o.t = now; const pan = w.pan(o.x); w.foley.note(SCALE[tune][1][o.i], clamp(v), { kind: look.kind, pan, send: .85 }); w.foley.hit(look.hit, clamp(v) * .28, { pan, pitch: 1 + o.i * .07, buzz: false, gain: .7 }); rang++;
    if (byHand) { w.store.use(.6); } else if (wind && ++blown === 30) { w.store.find('song'); w.store.toast('바람이 한 곡을 다 연주했어요'); w.store.use(12); }
  }
  function shed(n) { for (let i = 0; i < n; i++) petals.emit(rand(-wide / 2, wide / 2), BAR + rand(0, .5), rand(-.4, .8), 1, .8, .5, look.leaf, 3.4); }
  // 손끝에서 가장 가까운 막대. 줄 위쪽을 잡아도 된다
  const V = new T.Vector3(), near = (x, y) => { let b = null, bd = Math.max(22, STEP / w.unit * .55); for (const o of tubes) { const mid = .6 + o.len, sx = Math.sin(o.a), [ax, ay] = w.px(V.set(o.x + sx * .5, BAR - .4, 0)), [bx, by] = w.px(V.set(o.x + sx * mid, BAR - Math.cos(o.a) * mid, 0)), l = (bx - ax) ** 2 + (by - ay) ** 2, k = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l), d = Math.hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k); if (d < bd) { bd = d; b = o; } } return b; };
  const api = {
    keen: 14, frame: { w: wide + 1.3, h: BAR + .5, d: 1.8, tilt: 1.28, fov: 22, key: [-.7, 1.05, .95] },
    skins: [{ id: 'steel', name: '은빛 막대', sw: 'linear-gradient(90deg,#8fa0a8,#fff 45%,#9fb0b8)' }, { id: 'bamboo', name: '대나무', sw: 'linear-gradient(#c9b266 30%,#8f7a36 30% 36%,#c9b266 36% 66%,#8f7a36 66% 72%,#c9b266 72%)' }, { id: 'glass', name: '유리', sw: 'linear-gradient(90deg,#8fd6ea 25%,#a6e3c5 25% 50%,#f7c1cf 50% 75%,#fbe39a 75%)' }, { id: 'copper', name: '구리', sw: 'linear-gradient(90deg,#7d4226,#f2b48c 45%,#9c5632)', need: 70 }, { id: 'star', name: '별밤', sw: 'linear-gradient(90deg,#2c3a66 50%,#f0cf86 50%)', need: 220 }],
    actions: [{ id: 'wind', label: '바람', on: () => wind, run() { wind = !wind; blown = 0; gustT = 0; if (wind) { gust = .5; shed(6); } } }, { id: 'tune', label: () => SCALE[tune][0], run() { tune = (tune + 1) % SCALE.length; w.store.set('tune', tune); [0, 2, 4].forEach((k, n) => setTimeout(() => w.toy === api && ring(tubes[k], .45), n * 130)); } }],
    setSkin(k) { look = LOOK[k]; mats.forEach((m) => m.dispose()); mats = look.mats(); woodM.userData.wood.wa.value.set(look.wood.a); woodM.userData.wood.wb.value.set(look.wood.b); build(); },
    hint: [[-wide / 2 + .3, 2.8, .2], [wide / 2 - .3, 2.8, .2]],
    down(p) { const o = near(p.x, p.y); p.o = o; p.px = p.x; if (o) { o.v += rand(-.5, .5); o.zv -= 1.6 * p.force; ring(o, .3 + p.force * .55, true); } else p.o = null; },
    move(p) {
      const pts = p.path.splice(0); for (const [x, y] of pts.length ? pts : [[p.x, p.y]]) { const d = x - p.px, n = Math.max(1, Math.ceil(Math.abs(d) / 9)); for (let i = 1; i <= n; i++) { const o = near(p.px + d * i / n, y); if (o && o !== p.o) { o.v += clamp(p.vx / 500, -2.6, 2.6); ring(o, clamp(.28 + p.speed / 1500, .25, 1), true); p.o = o; } } p.px = x; }
      // 천천히 끌면 막대가 손을 따라온다
      if (p.o && p.speed < 420) p.o.v += clamp(p.dx * .02, -.4, .4);
    },
    up() {},
    shake(s) { for (const o of tubes) o.v += rand(-4, 4) * s; shed(4); },
    key(e, on) { const k = +e.key - 1; if (on && k >= 0 && k < N) { tubes[k].v += rand(-1, 1); ring(tubes[k], .7, true); } },
    update(dt, t) {
      if (wind) { if ((gustT -= dt) < 0) { gustT = rand(1.4, 3.8); gustTo = rand(.15, 1); } gust = damp(gust, gustTo, .9, dt); if ((leafT -= dt) < 0) { leafT = rand(.25, .9) / (.4 + gust); petals.emit(-wide / 2 - 1, rand(2, BAR + .6), rand(-.5, .9), 1, .3, .4, look.leaf, 4.2); } } else gust = damp(gust, 0, 1.4, dt);
      breeze.set(gust * .11, 330 + gust * 420, Math.sin(t * .4) * .4); let busy = wind || gust > .01;
      const n = 3, q = dt / n; for (let s = 0; s < n; s++) {
        for (const o of tubes) { const L = .6 + o.len * .55, push = gust * (Math.sin(t * 2.3 + o.i * .9) * 2.2 + Math.sin(t * 5.1 + o.i * 2.3) * 2.6 + 1.1); o.v += (-Math.sin(o.a) * 10 / L * 1.5 - o.v * .5 + push) * q; o.a = clamp(o.a + o.v * q, -.8, .8); o.zv += (-o.z * 26 - o.zv * 1.6 + gust * Math.sin(t * 3.7 + o.i * 1.7) * 1.4) * q; o.z += o.zv * q; }
        // 이웃 막대가 맞닿으면 빠르기를 주고받으며 운다
        for (let i = 0; i < N - 1; i++) { const a = tubes[i], b = tubes[i + 1], y = .6 + b.len * .9, gap = STEP + (b.a - a.a) * y - look.r * 2, rel = (a.v - b.v) * y; if (gap < 0) { const fix = -gap / y / 2; a.a -= fix; b.a += fix; if (rel > 0) { const m = (a.v - b.v) * .86; a.v -= m; b.v += m; if (rel > .22) { ring(a, clamp(.12 + rel * .24, 0, .8)); ring(b, clamp(.1 + rel * .2, 0, .7)); } } } }
        // 양 끝 막대는 기둥에 닿으면 되돌아온다
        for (const [o, s] of [[tubes[0], -1], [tubes[N - 1], 1]]) { const y = .6 + o.len, over = (o.x + Math.sin(o.a) * y) * s + look.r + .13 - (wide / 2 + .3); if (over > 0) { o.a -= s * over / y; if (o.v * s > 0) { if (o.v * s * y > .4) w.foley.hit('wood', clamp(o.v * s * .12), { pan: w.pan(o.x), pitch: 1.4 }); o.v *= -.45; } } }
      }
      for (const o of tubes) { o.g.rotation.set(o.z * .5, 0, o.a); if (Math.abs(o.v) > .012 || Math.abs(o.a) > .004 || Math.abs(o.zv) > .02) busy = true; }
      for (let i = 0; i < petals.n; i++) if (petals.l[i] > 0) { petals.v[i * 3] += (gust * 3.2 + .3 + Math.sin(t * 3 + i) * .8 - petals.v[i * 3]) * dt * 1.4; petals.v[i * 3 + 1] += Math.sin(t * 2.6 + i * 1.7) * dt * 1.2; }
      return petals.update(dt) || busy;
    },
    mood() { wind = true; }, dispose() { breeze.stop(); }, peek: () => ({ rang, blown, wind, tune, px: tubes.map((o) => w.px(new T.Vector3(o.x, BAR - 1.8, 0))) })
  };
  return api;
};
