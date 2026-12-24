// 작업대 하나, 빛 하나, 화가 하나. 도구는 한 번에 하나만 올라오고 떠날 때 모두 치운다
import { T, clamp, lerp, isShared } from './kit.js';
import { Foley } from './foley.js';

const LIGHTS = {
  day: { key: '#fff4e2', keyI: 2.9, sky: '#dff3f2', ground: '#4c7a70', hemi: .42, env: .92, exp: 1.02 },
  night: { key: '#ffc98a', keyI: 2.7, sky: '#5a7f94', ground: '#1c2c30', hemi: .34, env: .5, exp: 1.08 },
  moss: { key: '#fff6dc', keyI: 3, sky: '#f0f7e0', ground: '#8aa66c', hemi: .5, env: .95, exp: 1.02 }
};

export class World {
  constructor(host, store) {
    this.host = host; this.store = store; this.foley = new Foley();
    const c = this.canvas = document.createElement('canvas'); c.className = 'gl'; c.setAttribute('aria-hidden', 'true'); host.append(c);
    const r = this.renderer = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, powerPreference: 'default' }); r.debug.checkShaderErrors = !!window.__dev;
    r.setClearColor(0, 0); r.toneMapping = T.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    // 그림 단계: 느리면 한 칸씩 내려가고, 이 폰에 맞는 단계를 이레 동안 기억한다
    const m = store.mem?.() || {}, weak = (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 4; this.level = Date.now() - (m.t || 0) < 6048e5 ? clamp(m.l | 0, 0, 3) : weak && this.maxDpr > 1.5 ? 1 : 0;
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(26, 1, .5, 200); this.ray = new T.Raycaster();
    this.key = new T.DirectionalLight('#fff', 3); this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.radius = 5; this.key.shadow.bias = -.0006; this.key.shadow.normalBias = .025;
    this.hemi = new T.HemisphereLight('#fff', '#666', .5); this.scene.add(this.key, this.key.target, this.hemi);
    this.scene.environment = this.makeEnv();
    this.floor = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: .34, color: '#021412' })); this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.pointers = new Map(); this.toy = null; this.running = false; this.t = 0; this.idle = 0; this.times = []; this.skip = 0; this.fn = 0; this.touched = performance.now(); r.shadowMap.autoUpdate = false; this.setLevel(this.level);
    this.bind(); this.setTheme(document.body.dataset.theme || 'day');
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.stop(); this.onlost?.(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.stop(); this.foley.quiet(); this.cancelAll(); } else if (this.toy) this.start(); });
  }

  get dpr() { return this._dpr ?? Math.min(this.maxDpr, [2, 1.6, 1.3, 1][this.level], this.toy?.soft || 9); }
  set dpr(v) { this._dpr = v; }
  setLevel(l) { this.level = l; const k = this.key.shadow, size = l > 1 ? 512 : 1024; if (k.mapSize.x !== size) { k.mapSize.set(size, size); k.map?.dispose(); k.map = null; } this.renderer.shadowMap.needsUpdate = true; }

  // 왼쪽 위 큰 창문, 오른쪽 긴 조명, 어두운 방. 쇠붙이에 비치는 것이 이것이다
  makeEnv() {
    const s = new T.Scene(), box = (w, h, x, y, z, i, col = '#fff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    const sky = new T.Mesh(new T.SphereGeometry(30, 32, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=p.y*.5+.5;vec3 c=mix(vec3(.17,.20,.18),vec3(.72,.77,.78),smoothstep(.25,.95,h));c*=.75+.25*smoothstep(-.6,.8,-p.x);gl_FragColor=vec4(c,1.);}' })); s.add(sky);
    box(9, 7, -11, 13, -9, 9, '#fff6e6'); box(9, .7, -11, 13.2, -8.8, .4, '#333'); box(.7, 7, -10.9, 13.1, -8.9, .4, '#333');
    box(3, 14, 15, 8, 2, 3.2, '#e6f2ff'); box(16, 3, 2, 9, 17, 1.6, '#ffe9d0'); box(12, 5, 0, 20, 4, 1.5, '#fff');
    const p = new T.PMREMGenerator(this.renderer), t = p.fromScene(s, .02).texture; p.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
  }

  setTheme(name) {
    const L = LIGHTS[name] || LIGHTS.day; this.theme = name;
    this.key.color.set(L.key); this.key.intensity = L.keyI; this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemi; this.scene.environmentIntensity = L.env; this.renderer.toneMappingExposure = L.exp;
    this.floor.material.opacity = name === 'moss' ? .26 : name === 'night' ? .5 : .36;
    this.toy?.theme?.(name); this.wake();
  }

  // 도구 바꾸기
  open(make, id) {
    this.close();
    this.group = new T.Group(); this.scene.add(this.group); this.floor.visible = true; this.id = id;
    this.toy = make(this); this.touched = performance.now(); this.times.length = 0; this.skip = 14; this.toy.theme?.(this.theme); this.resize(); this.warm(); this.start(); this.appear = 0;
    return this.toy;
  }
  // 아직 안 보이는 물건까지 미리 준비해 처음 꺼낼 때 멈칫하지 않게 한다
  warm() {
    const hid = []; this.group.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } });
    this.renderer.compile(this.scene, this.camera); for (const o of hid) o.visible = false; this.toy.warm?.(this.renderer);
  }
  close() {
    this.cancelAll(); this.foley.quiet(); this.stop();
    if (!this.toy) return; this.toy.dispose?.(); this.scene.remove(this.group);
    const seen = new Set();
    this.group.traverse((o) => { o.geometry?.dispose(); o.dispose?.(); for (const m of [].concat(o.material || [])) { if (seen.has(m)) continue; seen.add(m); for (const k in m) if (m[k]?.isTexture && !isShared(m[k])) m[k].dispose(); m.dispose(); } });
    this.renderer.setRenderTarget(null); this.renderer.clear(); this.toy = null; this.group = null;
  }

  // 도구가 화면 빈자리에 꽉 차도록 카메라를 맞춘다
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.w = w; this.h = h; this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
    if (!this.toy) return;
    const land = w > h * 1.25, i = this.inset?.(w, h) || { t: 8, r: 10, b: 70, l: 10 };
    const fw = Math.max(60, w - i.l - i.r), fh = Math.max(60, h - i.t - i.b), F = typeof this.toy.frame === 'function' ? this.toy.frame(fw / fh, land) : this.toy.frame, cam = this.camera;
    cam.fov = F.fov || 24; cam.aspect = fw / fh; cam.near = .05; cam.far = 1000; cam.clearViewOffset(); cam.updateProjectionMatrix();
    const tilt = F.tilt ?? .5, dir = new T.Vector3(F.side || 0, Math.cos(tilt), Math.sin(tilt)).normalize(), hw = F.w / 2, hd = F.d / 2, y0 = F.y0 || 0, y1 = F.h, look = new T.Vector3(F.x || 0, (y0 + y1) / 2, F.z || 0), v = new T.Vector3();
    const cx = F.x || 0, cz = F.z || 0;
    let lo = 1, hi = 160;
    const fits = (d) => { cam.position.copy(look).addScaledVector(dir, d); cam.up.set(0, tilt < .05 ? 0 : 1, tilt < .05 ? -1 : 0); cam.lookAt(look); cam.updateMatrixWorld(); let a = [9, -9, 9, -9]; for (const x of [-hw, hw]) for (const y of [y0, y1]) for (const z of [-hd, hd]) { v.set(cx + x, y, cz + z).project(cam); a = [Math.min(a[0], v.x), Math.max(a[1], v.x), Math.min(a[2], v.y), Math.max(a[3], v.y)]; } this._b = a; return a[1] - a[0] <= 2 && a[3] - a[2] <= 2 && v.z < 1; };
    for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; fits(m) ? hi = m : lo = m; }
    fits(hi); const b = this._b, ox = (b[0] + b[1]) / 2 * fw / 2, oy = -(b[2] + b[3]) / 2 * fh / 2;
    cam.setViewOffset(fw, fh, -i.l + ox, -i.t + oy, w, h); cam.near = Math.max(.2, hi * .3); cam.far = hi * 3; cam.updateProjectionMatrix();
    this.dist = hi; this.unit = 2 * Math.tan(cam.fov * Math.PI / 360) * hi / fh; // 1px이 작업대에서 얼마인지
    const s = Math.max(F.w, F.d) * .75 + y1; this.scene.environmentRotation.set(F.env || 0, 0, 0); this.key.position.copy(look).add(v.set(...(F.key || [-.62, 1.25, -.62])).normalize().multiplyScalar(s * 2.2)); this.key.target.position.copy(look); this.key.target.updateMatrixWorld();
    const sc = this.key.shadow.camera; sc.left = sc.bottom = -s; sc.right = sc.top = s; sc.near = .1; sc.far = s * 5; sc.updateProjectionMatrix(); this.key.shadow.normalBias = s * .003;
    this.renderer.shadowMap.needsUpdate = true; this.toy.resize?.(w, h); this.wake();
  }

  get aspect() { const w = this.host.clientWidth || 390, h = this.host.clientHeight || 520, i = this.inset?.(w, h) || { t: 8, r: 10, b: 70, l: 10 }; return Math.max(60, w - i.l - i.r) / Math.max(60, h - i.t - i.b); }
  wake() { this.idle = 0; if (this.nap) { clearTimeout(this.nap); this.nap = 0; if (this.running) { this.last = performance.now(); this.next(); } } }
  start() { if (this.running || this.lost || !this.toy) return; this.running = true; this.idle = 0; this.last = performance.now(); this.next(); }
  stop() { this.running = false; clearTimeout(this.nap); this.nap = 0; cancelAnimationFrame(this.raf); }
  next() { cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame((n) => this.loop(n)); }

  // 손을 뗀 채 오래 두면 1초에 서른 번, 더 두면 스무 번만 그린다. 멈춘 물건은 아예 그리지 않는다
  loop(now) {
    if (!this.running) return; const rest = now - this.touched, kn = this.toy.keen, slowAt = ((typeof kn === 'function' ? kn() : kn) || 5) * 1000, gap = rest < slowAt || this.pointers.size ? 0 : rest < 45000 + slowAt ? 30 : 46;
    if (gap && now - this.last < gap - 4) { this.next(); return; }
    const raw = Math.max(0, now - this.last) / 1000; this.last = now;
    for (const p of this.pointers.values()) { const q = now - p.lt > 60 ? 0 : 1; p.vx = q ? p.vx : p.vx * .6; p.vy = q ? p.vy : p.vy * .6; }
    // 그림이 늦어도 움직임의 빠르기는 그대로이도록 나눠서 셈한다
    const span = clamp(raw, .001, .067), n = span > .035 ? 2 : 1; let busy = this.pointers.size > 0; for (let i = 0; i < n; i++) { this.t += span / n; if (this.toy.update(span / n, this.t) !== false) busy = true; }
    for (const p of this.pointers.values()) p.path.length = 0;
    this.idle = busy ? 0 : this.idle + span; if (this.idle > .5) { this.skip = 6; this.nap = setTimeout(() => { this.nap = 0; if (this.running) this.next(); }, 125); return; }
    this.next(); this.fn++; if (this.fn % [1, 2, 2, 3][this.level] === 0 || this.pointers.size && this.level < 2) this.renderer.shadowMap.needsUpdate = true;
    if (this.toy.render) this.toy.render(this.renderer, this.scene, this.camera); else this.renderer.render(this.scene, this.camera);
    if (gap || raw > .2) { this.skip = 4; return; } if (this.skip-- > 0) return; this.measure(raw);
  }
  // 서른 장 가운데 가운데값이 느리면 곧바로 한 단계 가볍게. 두 단계를 낮춰도 그대로면 그림 탓이 아니니 (절전 모드 따위) 되돌린다
  measure(raw) {
    this.times.push(raw); if (this.times.length < 30) return; const m = this.times.sort((a, b) => a - b)[15]; this.avg = m; this.times.length = 0; if (this.fixed) return;
    const to = (l) => { this.setLevel(l); this.resize(); this.skip = 10; }, f = this.from;
    if (f && m < f.m * .8) { this.from = null; this.store.mem?.({ l: this.level, t: Date.now() }); }
    else if (f && (this.level >= f.l + 2 || this.level === 3)) { this.from = null; this.fixed = true; to(f.l); return; }
    if (m > .0215 && this.level < 3) { this.from ||= { l: this.level, m }; to(this.level + 1); }
  }

  // ---------- 손가락 ----------
  bind() {
    const c = this.canvas, tracked = (e) => this.pointers.get(e.pointerId);
    const xy = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', (e) => {
      if (!this.toy || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch (_) {}
      window.fidgetSound.ensureContext(); const [x, y] = xy(e), w = this;
      const real = e.pressure && e.pressure !== .5 && e.pressure !== 1, size = Math.max(e.width || 0, e.height || 0);
      const p = { id: e.pointerId, x, y, x0: x, y0: y, vx: 0, vy: 0, t0: performance.now(), lt: performance.now(), path: [[x, y]], dist: 0, touch: e.pointerType !== 'mouse', force: clamp((real ? e.pressure * 1.7 : size > 4 ? size / 46 : .62) * (.92 + Math.random() * .16), .3, 1.15),
        get speed() { return Math.hypot(this.vx, this.vy); }, get held() { return (performance.now() - this.t0) / 1000; }, get pan() { return (this.x / w.w - .5) * 1.5; },
        at(yy = 0, out) { return w.at(this.x, this.y, yy, out); }, hit(list, deep = true) { return w.hit(this.x, this.y, list, deep); } };
      this.pointers.set(e.pointerId, p); this.touched = performance.now(); this.wake(); this.store.touch(); this.toy.down?.(p);
    });
    c.addEventListener('pointermove', (e) => {
      const p = tracked(e); if (!p) return; const list = e.getCoalescedEvents?.() || []; for (const q of list.length ? list : [e]) p.path.push(xy(q));
      const [x, y] = xy(e), now = performance.now(), dt = Math.max(4, now - p.lt) / 1000, k = clamp(dt / .035, .25, 1);
      p.vx = lerp(p.vx, (x - p.x) / dt, k); p.vy = lerp(p.vy, (y - p.y) / dt, k); p.dx = x - p.x; p.dy = y - p.y; p.dist += Math.hypot(p.dx, p.dy); p.x = x; p.y = y; p.lt = now; this.wake(); this.toy.move?.(p);
    });
    const end = (e) => { const p = tracked(e); if (!p) return; if (performance.now() - p.lt > 70) p.vx = p.vy = 0; this.pointers.delete(e.pointerId); this.touched = performance.now(); this.wake(); this.toy?.up?.(p); };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('lostpointercapture', end);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  cancelAll() { for (const p of [...this.pointers.values()]) { this.pointers.delete(p.id); p.vx = p.vy = 0; this.toy?.up?.(p); } }
  aim(x, y) { this._n ||= new T.Vector2(); this._n.set(x / this.w * 2 - 1, 1 - y / this.h * 2); this.ray.setFromCamera(this._n, this.camera); return this.ray; }
  at(x, y, h = 0, out = new T.Vector3()) { const { origin: o, direction: d } = this.aim(x, y).ray, k = (h - o.y) / d.y; return out.copy(o).addScaledVector(d, k); }
  hit(x, y, list, deep) { this.aim(x, y); return (Array.isArray(list) ? this.ray.intersectObjects(list, deep) : this.ray.intersectObject(list, deep))[0] || null; }
  px(v) { const q = v.clone().project(this.camera); return [(q.x + 1) / 2 * this.w, (1 - q.y) / 2 * this.h]; }
  pan(x) { return clamp(this.px(new T.Vector3(x, 0, 0))[0] / this.w * 2 - 1, -1, 1) * .75; }
  add(...o) { this.group.add(...o); return o[0]; }
}

