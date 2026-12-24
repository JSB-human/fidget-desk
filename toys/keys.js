// 키캡: 키마다 용수철이 있고, 축에 따라 걸리는 자리와 소리가 다르다
import { T, GLOW, clamp, damp, rand, rbox, rrect, loft, mesh, metal, plastic, rubber, wood, WOODS, contact, canvasTex, Spring, grainNormal, merge, Loop } from './kit.js';

const U = 1.02, ROWS = [['ㅂ', 'ㅈ', 'ㄷ', 'ㄱ'], ['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ'], ['ㅋ', 'ㅌ', 'ㅊ', 'ㅍ'], ['ㅏ', 'ㅣ', 'ㅐ', 'ㅎ']];
const CODE = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyK', 'KeyL', 'KeyO', 'KeyG', 'ShiftLeft', 'Space', 'Enter'];
const TR = .36; // 눌리는 깊이
const SET = {
  cream: { cap: ['#f3ead6', '#c9d6c8', '#e2573a'], ink: ['#4a4438', '#36463c', '#fff3e4'], case: () => metal('#cfd4d1', .36), plate: '#6f6a5a', sw: '#7fb8a4', sound: 'thock', led: 0 },
  blue: { cap: ['#30383f', '#46525b', '#3f8fd6'], ink: ['#dfe7ec', '#dfe7ec', '#ffffff'], case: () => plastic('#22282d', { roughness: .5 }), plate: '#15191c', sw: '#2f7fd0', sound: 'blue', led: 0 },
  peach: { cap: ['#ffd3c4', '#ffb3a1', '#fff4ea'], ink: ['#8d3f33', '#7d2e24', '#c04a37'], case: () => plastic('#fff1e6', { roughness: .34, clearcoat: .8 }), plate: '#a9705f', sw: '#e0483a', sound: 'red', led: 0 },
  wood: { wood: [WOODS.maple, WOODS.cherry, WOODS.walnut], cap: ['#fff', '#fff', '#fff'], ink: ['#4b2a14', '#fbe9cd', '#fbe9cd'], case: () => wood({ ...WOODS.walnut, scale: 1, coat: .5 }), plate: '#3a2417', sw: '#b98a3c', sound: 'wood', led: 0 },
  ice: { cap: ['#e8f7ff', '#e8f7ff', '#e8f7ff'], ink: ['#24506a', '#24506a', '#24506a'], case: () => metal('#3b4654', .3), plate: '#0b1016', sw: '#2c3845', sound: 'ice', led: 1 }
};

// 키캡 윗면 글자까지 한 장에 그린 그림
function atlas(set, list) {
  return canvasTex(1024, 1024, (g) => {
    list.forEach((k, i) => {
      const x = i % 4 * 256, y = (i / 4 | 0) * 204; g.fillStyle = set.cap[k.tone]; g.fillRect(x, y, 256, 204); g.fillStyle = set.ink[k.tone]; g.textBaseline = 'middle';
      if (k.icon) { g.strokeStyle = set.ink[k.tone]; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); if (k.icon === 'shift') { g.moveTo(x + 100, y + 104); g.lineTo(x + 128, y + 72); g.lineTo(x + 156, y + 104); g.moveTo(x + 128, y + 74); g.lineTo(x + 128, y + 132); } else if (k.icon === 'enter') { g.moveTo(x + 160, y + 76); g.lineTo(x + 160, y + 112); g.lineTo(x + 100, y + 112); g.moveTo(x + 118, y + 94); g.lineTo(x + 98, y + 112); g.lineTo(x + 118, y + 130); } else { g.moveTo(x + 104, y + 112); g.lineTo(x + 152, y + 112); } g.stroke(); }
      else { g.font = '700 64px "Pretendard Variable",Pretendard,sans-serif'; g.textAlign = 'left'; g.fillText(k.label, x + 66, y + 82); }
    });
  });
}

const VOICE = ['타자 소리', '피아노', '북소리'], SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];

export default (w) => {
  const list = [], W = 4 * U, D = 5 * U; let set = SET.cream, mats = [], caps = [], laugh = 0, lastPress = 0, lead = 0, ha = 0, voice = w.store.get('voice', 0); const loop = new Loop(w, (i) => { const k = list[i]; press(k, .6, k.x * .2, 1); k.ghost = .13; }, '친 것 담기');
  ROWS.forEach((r, z) => r.forEach((label, x) => list.push({ label, x: (x - 1.5) * U, z: (z - 2) * U, w: 1, tone: label === 'ㅎ' ? 2 : (z === 0 || z === 2) && x === 3 ? 1 : 0 })));
  list.push({ icon: 'shift', x: -1.5 * U, z: 2 * U, w: 1, tone: 1 }, { icon: 'space', x: 0, z: 2 * U, w: 2, tone: 0 }, { icon: 'enter', x: 1.5 * U, z: 2 * U, w: 1, tone: 2 });
  const capGeo = (k, i) => { const kw = k.w * U - .1, kd = U - .1, tilt = [-.05, 0, .05, .09, .12][Math.round(k.z / U) + 2];
    const g = loft([{ w: kw, d: kd, r: .1, y: 0 }, { w: kw, d: kd, r: .1, y: .05 }, { w: kw - .1, d: kd - .09, r: .14, y: .34 }, { w: kw - .19, d: kd - .19, r: .19, y: .6 }, { w: kw - .22, d: kd - .22, r: .2, y: .635 }, { w: kw - .27, d: kd - .27, r: .2, y: .65 }], { seg: 6, dish: k.w > 1 ? -.05 : .075, capRings: 6 });
    const p = g.attributes.position, uv = g.attributes.uv; for (let j = 0; j < p.count; j++) { const x = p.getX(j), z = p.getZ(j); if (p.getY(j) > .3) p.setY(j, p.getY(j) + z * tilt); const u = clamp(x / kw + .5, .01, .99), v = clamp(z / kd + .5, .01, .99), s = k.w > 1 ? .5 + (u - .5) * 1 : u; uv.setXY(j, (i % 4 + s) / 4, 1 - ((i / 4 | 0) + v) * 204 / 1024); } g.computeVertexNormals(); const ao = new Float32Array(p.count * 3); for (let j = 0; j < p.count; j++) ao.fill(.34 + .66 * clamp((p.getY(j) + .04) / .52) ** .8, j * 3, j * 3 + 3); g.setAttribute('color', new T.BufferAttribute(ao, 3)); return g; };
  const pad = w.add(new T.Group()), body = mesh(new T.BufferGeometry(), plastic('#fff')); pad.add(body);
  { // 가운데가 파인 몸통
    const o = rrect(W + .62, D + .62, .42, 8), i = rrect(W + .06, D + .06, .1, 8), s = new T.Shape(o.map(([x, z]) => new T.Vector2(x, z))); s.holes.push(new T.Path(i.map(([x, z]) => new T.Vector2(x, z))));
    body.geometry = new T.ExtrudeGeometry(s, { depth: .62, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 4, curveSegments: 4 }).rotateX(Math.PI / 2).translate(0, .78, 0);
  }
  const plate = mesh(new T.BoxGeometry(W + .2, .1, D + .2), new T.MeshStandardMaterial({ roughness: .6 }), { pos: [0, .25, 0] }); pad.add(plate);
  const swGeo = merge([rbox(.62, .3, .62, .07, 1).translate(0, .1, 0), rbox(.3, .16, .3, .05, 1).translate(0, .3, 0)]), swMat = new T.MeshPhysicalMaterial({ roughness: .35, clearcoat: .5 }), sws = new T.InstancedMesh(swGeo, swMat, list.length); list.forEach((k, i) => sws.setMatrixAt(i, new T.Matrix4().setPosition(k.x, .3, k.z))); sws.receiveShadow = true; pad.add(sws);
  pad.add(contact(W + 2, D + 2, .6)); pad.position.y = .02; pad.rotation.x = .0;
  const glow = new T.InstancedMesh(new T.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, ...GLOW, depthWrite: false, map: canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }) }), list.length); list.forEach((k, i) => { glow.setMatrixAt(i, new T.Matrix4().makeScale(k.w, 1, 1).setPosition(k.x, .36, k.z)); glow.setColorAt(i, new T.Color(0)); }); pad.add(glow);
  list.forEach((k, i) => { k.s = new Spring(900, 34); k.g = capGeo(k, i); k.m = mesh(k.g, plastic('#fff')); k.m.userData.i = i; k.heat = 0; k.tx = k.tz = 0; k.m.position.set(k.x, .62, k.z); pad.add(k.m); caps.push(k.m); });

  function press(k, f, pan, auto) {
    if (k.on) return; if (!auto) loop.add(list.indexOf(k)); k.ghost = 0; k.on = true; k.s.to = 1; k.s.v += 9 + f * 16; k.f = f; k.done = false; k.heat = 1; k.pan = pan;
  }
  function release(k) { if (!k.on) return; k.on = false; k.s.to = 0; k.up = true; }
  // 피아노는 아래 줄이 낮은 음, 북소리는 줄마다 다른 악기
  function play(k) { const i = list.indexOf(k), F = w.foley, v = .4 + k.f * .5, o = { pan: k.pan }; if (voice === 1) { const n = i > 15 ? [-12, -5, 12][i - 16] : SCALE[(3 - (i >> 2)) * 4 + i % 4]; F.note(261.63 * 2 ** (n / 12), v, { ...o, kind: set.sound === 'ice' ? 'glass' : set.sound === 'wood' ? 'bamboo' : 'tine' }); return; }
    const r = i > 15 ? 3 : i >> 2, c = i > 15 ? i - 15 : i % 4; if (i === 17) { F.hit('hollow', 1, { ...o, pitch: .5 }); F.hit('felt', 1, { ...o, pitch: .5, buzz: false }); } else if (r === 0) F.hit(['glass', 'brass', 'chrome', 'steel'][c], v * .7, { ...o, pitch: 1.5 }); else if (r === 1) { F.puff(4200 + c * 1500, v * .3, .05 + c * .05, k.pan, 7000); F.hit('tick', v * .5, { ...o, pitch: 1.4 }); } else if (r === 2) { F.hit('wood', v, { ...o, pitch: [.8, 1.1, 1.5, 2][c] }); } else { F.hit('hollow', v, { ...o, pitch: .6 + c * .22 }); F.hit('felt', v * .7, { ...o, pitch: .7, buzz: false }); } }
  function sound(k, down) {
    if (voice) { if (down) { play(k); w.foley.hit('thock', .2, { pan: k.pan }); } return; }
    const F = w.foley, big = k.w > 1, o = { pan: k.pan, pitch: (big ? .74 : 1) * (1 + (k.x * .012)) }, v = clamp(.35 + k.f * .6);
    if (set.sound === 'thock') { F.hit('thock', down ? v : v * .42, { ...o, pitch: o.pitch * (down ? 1 : 1.7) }); if (down) F.hit('plastic', v * .3, { ...o, buzz: false }); }
    else if (set.sound === 'blue') { F.hit('tick', down ? v * 1.1 : v * .7, { ...o, gain: 1.8 }); F.hit('plastic', down ? v * .8 : v * .4, { ...o, buzz: false }); }
    else if (set.sound === 'red') { F.hit('plastic', down ? v * .62 : v * .26, { ...o, pitch: o.pitch * .72 }); }
    else if (set.sound === 'wood') { F.hit('wood', down ? v : v * .34, { ...o, pitch: o.pitch * 1.15 }); F.hit('hollow', down ? v * .4 : 0, { ...o, buzz: false }); }
    else { F.hit('ice', down ? v * .8 : v * .3, { ...o, pitch: o.pitch * .8 }); if (down) F.note([523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5][list.indexOf(k) % 8] / 2, v * .5, { pan: k.pan, kind: 'glass' }); }
  }
  function type(k) {
    const now = performance.now(); ha = k.label === 'ㅋ' ? (now - lastPress < 900 ? ha + 1 : 1) : 0; lastPress = now; w.store.use(1);
    if (ha === 5) { laugh = 1.6; w.foley.hit('rubber', .9); ha = 0; }
  }
  const api = {
    keen: () => (loop.s > 0 ? 600 : 5),
    frame: (a, land) => ({ w: W + .8, h: 1.3, d: D + .75, tilt: land ? .5 : .46, fov: 22 }),
    skins: [{ id: 'cream', name: '크림 조약돌', sw: 'linear-gradient(140deg,#f3ead6 48%,#e2573a 50%)' }, { id: 'blue', name: '짤깍 청축', sw: 'linear-gradient(140deg,#30383f 48%,#3f8fd6 50%)' }, { id: 'peach', name: '조용한 적축', sw: 'linear-gradient(140deg,#ffd3c4 48%,#ffb3a1 50%)' }, { id: 'wood', name: '나무 키캡', sw: 'linear-gradient(140deg,#f0d2a2 34%,#c97b4c 36% 66%,#5d3620 68%)', need: 160 }, { id: 'ice', name: '얼음 키캡', sw: 'linear-gradient(140deg,#fff,#a9e4ff 45%,#c7a6ff)', need: 600 }],
    actions: [{ id: 'voice', label: () => VOICE[voice], run() { voice = (voice + 1) % 3; w.store.set('voice', voice); w.foley.hit('plastic', .4); } }, { id: 'loop', label: () => loop.label, on: () => loop.s > 0, run() { loop.tap(); } }],
    setSkin(id) {
      set = SET[id]; mats.forEach((m) => { m.map?.dispose(); m.dispose(); }); body.material.dispose(); body.material = set.case(); plate.material.color.set(set.plate); swMat.color.set(set.sw); const map = atlas(set, list);
      mats = [0, 1, 2].map((t) => {
        if (set.wood) { const m = wood({ ...set.wood[t], scale: 2.2, coat: .3, rough: .5, ring: .42 }), base = m.onBeforeCompile; m.map = map; m.vertexColors = true; m.onBeforeCompile = (s, r) => { base(s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'float inkA = 0.; vec3 inkC = vec3(' + new T.Color(set.ink[t]).toArray().map((v) => v.toFixed(3)) + '); { vec4 q = texture2D(map, vMapUv); vec3 dq = abs(q.rgb - vec3(1.)); inkA = smoothstep(.05, .35, max(dq.r, max(dq.g, dq.b))); }').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, inkC, inkA);'); }; m.customProgramCacheKey = () => 'woodkey' + t; return m; }
        if (set.led) return new T.MeshPhysicalMaterial({ map, color: '#cfeaff', roughness: .1, clearcoat: 1, transparent: true, opacity: .5, envMapIntensity: 1.3, vertexColors: true, clearcoatRoughness: .05, side: T.FrontSide });
        return plastic('#fff', { map, vertexColors: true, roughness: .5, clearcoat: .18 });
      });
      list.forEach((k) => { k.m.material = set.led ? mats[k.tone].clone() : mats[k.tone]; if (set.led) mats.push(k.m.material); k.m.castShadow = !set.led; }); w.wake(); lead = .6;
    },
    hint: [[-.5 * U, 1, 0], [-.5 * U, .6, 0], [-.5 * U, 1, 0]],
    down(p) { api.touch(p, p.force); },
    move(p) { api.touch(p, clamp(.3 + p.speed / 2400)); },
    touch(p, f) { const h = p.hit(caps, false), k = h ? list[h.object.userData.i] : null; if (k !== p.k) { if (p.k && ![...w.pointers.values()].some((q) => q !== p && q.k === p.k)) release(p.k); p.k = k; if (k) press(k, f, p.pan); } if (k) { k.ax = clamp((h.point.x - k.x) / .5, -1, 1); k.az = clamp((h.point.z - k.z) / .5, -1, 1); } },
    up(p) { if (p.k) release(p.k); p.k = null; },
    key(e, d) { const i = CODE.indexOf(e.code); if (i < 0) return; if (i > 15) e.preventDefault(); w.wake(); d ? (w.store.touch(), press(list[i], rand(.55, .85), list[i].x * .2)) : release(list[i]); },
    mood() {},
    update(dt, t) {
      let live = loop.update() || laugh > 0 || lead > 0; lead -= dt; laugh = Math.max(0, laugh - dt);
      list.forEach((k, i) => {
        const s = k.s, x0 = s.x; if (k.ghost > 0) { k.ghost -= dt; if (k.ghost <= 0) release(k); }
        // 축마다 다른 느낌: 청축·나무는 중간에 한 번 걸렸다 넘어간다
        s.k = k.on ? (s.x < .42 && (set.sound === 'blue' || set.sound === 'wood') ? 620 : 1500) : 760; s.c = k.on ? 46 : 30; s.step(dt); if (s.x > 1) { s.x = 1; s.v = -s.v * .18; }
        if (k.on && !k.done && s.x > .86) { k.done = true; sound(k, true); type(k); if (set.led) list.forEach((q) => { const d = Math.hypot(q.x - k.x, q.z - k.z); if (d) setTimeout(() => { q.heat = Math.max(q.heat, .75 - d * .14); w.wake(); }, d * 55); }); }
        if (k.up && s.x < .3) { k.up = false; if (k.done) sound(k, false); }
        k.tx = damp(k.tx, k.on ? k.az * .035 : 0, 26, dt); k.tz = damp(k.tz, k.on ? -k.ax * (k.w > 1 ? .02 : .035) : 0, 26, dt);
        const wob = laugh ? Math.sin(t * 34 + k.x * 2.2) * .13 * laugh : 0; k.m.position.y = .62 - s.x * TR + Math.max(0, wob); k.m.rotation.set(k.tx, 0, k.tz + (laugh ? Math.sin(t * 30 + i) * .05 * laugh : 0));
        k.heat = Math.max(0, k.heat - dt * (k.on ? 0 : 1.5)); if (set.led) { glow.setColorAt(i, C.setHSL((t * .05 + k.x * .09 + k.z * .06 + 1) % 1, .85, .34 + k.heat * .4)); k.m.material.emissive.copy(C).multiplyScalar(.28 + k.heat * .9); live = true; } else glow.setColorAt(i, C.set(0));
        if (!s.still || k.heat > 0) live = true;
      });
      glow.instanceColor.needsUpdate = true; glow.visible = !!set.led; return live;
    }, peek: () => ({ voice, loop: loop.s, ev: loop.ev.length })
  };
  const C = new T.Color(); return api;
};
