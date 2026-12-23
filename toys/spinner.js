// 스피너: 손끝으로 튕긴 만큼 돌고, 베어링 소리가 회전을 따라간다
import { T, GLOW, spun, clamp, damp, mesh, metal, brushed, plastic, lathe, contact, canvasTex, merge, cyl, Sparks } from './kit.js';

const LOOK = {
  steel: { body: () => spun(metal('#b9c3c9', .3), { base: .5, amt: 1.1 }), cap: '#e8edf0', ring: '#aeb9bf', blur: '#aeb8be', arms: 3 },
  neon: { body: () => plastic('#1d2328', { roughness: .4, clearcoat: .8 }), cap: '#2a333a', ring: '#20272c', blur: '#1b2126', arms: 3, led: ['#ff3d6e', '#38e0ff', '#a6ff4d'] },
  brass: { body: () => spun(metal('#e3ab48', .26), { base: .5, amt: 1.15 }), cap: '#f7d083', ring: '#a8752a', blur: '#c9953e', arms: 6, gear: 1 },
  oil: { body: () => aurora(spun(metal('#ffffff', .2), { base: .62, amt: .9 })), cap: '#e4e6ff', ring: '#8d92bd', blur: '#7a83c4', arms: 3, blade: 1 },
  star: { body: () => spun(metal('#ffdf9a', .2), { base: .55, amt: 1.2, pow: 30 }), cap: '#fff6df', ring: '#c98a3a', blur: '#ffc677', arms: 5, star: 1, led: ['#ffd76a', '#ffb347', '#fff1b8', '#ffd76a', '#ffb347'] }
};
const R = 2.2;

// 불에 달군 쇠처럼 자리마다 색이 도는 겉면
function aurora(m) {
  const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { prev(s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= .74 + .4*cos(6.283*(length(sL.xz)*.23 + atan(sL.z,sL.x)*.159*2. + dot(normal,normalize(vViewPosition))*.8 + vec3(.0,.33,.62)));\n#include <opaque_fragment>'); };
  const k = m.customProgramCacheKey; m.customProgramCacheKey = () => k() + 'au'; return m;
}
function outline(L) {
  const s = new T.Shape(), n = L.arms, P = [];
  for (let i = 0; i <= 240; i++) { const a = i / 240 * Math.PI * 2; let r;
    if (L.star) { const k = Math.abs(((a * n / 6.28318 + .5) % 1) * 2 - 1); r = 1.62 / Math.max(.52, 1.02 - .56 * (1 - k)) ; r = Math.min(r * 1.02, 3.02); r = 1.5 + (r - 1.5) * 1.06; }
    else if (L.gear) { const t = (a * 18 / 6.28318) % 1; r = 2.72 + (t < .5 ? .28 : 0) * clamp(Math.min(t, .5 - t) * 14); }
    else if (L.blade) { const t = (a * n / 6.28318) % 1; r = 1.2 + 1.9 * Math.pow(Math.sin(Math.PI * Math.pow(t, .55)), 1.2); }
    else { r = 0; for (let k = 0; k < n; k++) { const c = k / n * 6.28318, x = Math.cos(a - c), d = R * x, h = R * R - d * d, q = 1.08 * 1.08 - h; if (x > 0 && q > 0) r = Math.max(r, d + Math.sqrt(q)); } let sm = 1.22; r = Math.log(Math.exp(r * 5) + Math.exp(sm * 5)) / 5; }
    P.push([Math.cos(a) * r, Math.sin(a) * r]); }
  P.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s;
}

export default (w) => {
  const top = w.add(new T.Group()), spin = new T.Group(); top.add(spin); top.position.y = .62;
  let look = LOOK.steel, ang = 0, om = 0, tx = 0, tz = 0, vx = 0, vz = 0, hold = null, acc = 0, best = w.store.get('best', 0), lastTick = 0;
  const whirr = w.foley.rub([[0, 1, 3.2, 1], [1, .35, 1.4, 1.2]], .2), tone = w.foley.hum([[1, .6], [2, .25], [3.01, .12]]), wind = w.foley.rub([[1, 1, .8, 1]], .2);
  const shade = w.add(contact(7, 7, .55)), foot = w.add(mesh(lathe([[0, 0], [.95, 0], [.95, .12], [.62, .22], [.5, .5], [0, .5]], 48, .05), metal('#7c878d', .35)));
  const streak = canvasTex(512, 512, (g) => { for (let r = 40; r < 250; r += 1.5) { g.strokeStyle = `rgba(255,255,255,${.35 + Math.random() * .65})`; g.lineWidth = 1.6; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); } const e = g.createRadialGradient(256, 256, 150, 256, 256, 254); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(.55, 'rgba(0,0,0,.35)'); e.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = e; g.fillRect(0, 0, 512, 512); });
  const disc = mesh(new T.CircleGeometry(3.3, 64).rotateX(-Math.PI / 2), new T.MeshPhysicalMaterial({ map: streak, transparent: true, roughness: .3, metalness: .8, depthWrite: false, side: T.DoubleSide }), { cast: false, recv: false }); disc.position.y = .3; disc.renderOrder = 3; top.add(disc);
  // 불빛이 지나간 자리
  const trail = new T.Mesh(new T.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, ...GLOW, uniforms: { a: { value: 0 }, len: { value: 0 }, n: { value: 3 }, c: { value: [new T.Color(), new T.Color(), new T.Color(), new T.Color(), new T.Color()] }, on: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float a,len,n,on;uniform vec3 c[5];void main(){float r=length(u);float th=atan(-u.y,u.x);vec3 o=vec3(0.);for(int i=0;i<5;i++){if(float(i)>=n)break;float d=mod(a+float(i)*6.28318/n-th,6.28318);float rr=2.62-float(i)*.13*step(3.5,n);float g=exp(-pow((r-rr)*13.,2.))+.35*exp(-pow((r-rr)*4.,2.));o+=c[i]*g*smoothstep(len+.12,0.,d)*step(d,len+.12);}gl_FragColor=vec4(o*on*1.5,1.);\n#include <colorspace_fragment>\n}' })); trail.position.y = .36; trail.renderOrder = 4; top.add(trail);
  const sparks = new Sparks(w, 120, { size: .13, gravity: -1, drag: 2 });
  let leds = [];
  function build() {
    for (const o of [...spin.children]) { spin.remove(o); o.geometry.dispose(); o.material.dispose(); } leds = [];
    const L = look, s = outline(L), hole = (x, y, r) => { const h = new T.Path(); h.absarc(x, y, r, 0, 6.2832, true); s.holes.push(h); }; hole(0, 0, .8); const arm = []; if (!L.gear && !L.star && !L.blade) for (let i = 0; i < L.arms; i++) { const a = i / L.arms * 6.28318; arm.push([Math.cos(a) * R, Math.sin(a) * R]); hole(...arm[i], .78); } if (L.gear) for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * 6.28318; hole(Math.cos(a) * 1.72, Math.sin(a) * 1.72, .47); } if (L.blade) for (let i = 0; i < 3; i++) { const a = (i / 3 + .13) * 6.28318; hole(Math.cos(a) * 1.75, Math.sin(a) * 1.75, .34); }
    spin.add(mesh(new T.ExtrudeGeometry(s, { depth: .34, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 4, curveSegments: 40, steps: 1 }).rotateX(-Math.PI / 2).translate(0, -.17, 0), L.body()));
    const bear = lathe([[.44, -.24], [.44, .24], [.5, .26], [.5, .2], [.62, .2], [.62, .26], [.8, .26], [.8, -.24]], 48, .02), balls = new T.SphereGeometry(.075, 12, 8);
    for (const [x, y] of [[0, 0], ...arm]) { spin.add(mesh(bear.clone().translate(x, 0, -y), metal(L.ring, .22))); spin.add(mesh(merge(Array.from({ length: 9 }, (_, i) => balls.clone().translate(x + Math.cos(i * .698) * .56, .2, -y + Math.sin(i * .698) * .56))), metal('#f3f6f7', .06), { cast: false })); if (x || y) spin.add(mesh(lathe([[0, .3], [.3, .3], [.43, .24], [.43, -.2]], 32, .04).translate(x, 0, -y), spun(metal(L.cap, .22), { base: .6, amt: .8 }))); }
    if (L.led) for (let i = 0; i < L.arms; i++) { const a = i / L.arms * 6.28318, l = mesh(new T.SphereGeometry(.11, 16, 10), new T.MeshBasicMaterial({ color: L.led[i % L.led.length] }), { cast: false }); const rr = 2.62 - i * .13 * (L.arms > 3.5 ? 1 : 0); l.position.set(Math.cos(a) * rr, .3, -Math.sin(a) * rr); spin.add(l); leds.push(l); }
    trail.visible = !!L.led; trail.material.uniforms.n.value = L.arms; if (L.led) trail.material.uniforms.c.value = Array.from({ length: 5 }, (_, i) => new T.Color(L.led[i % L.led.length]));
    disc.material.color.set(L.blur); disc.material.metalness = L === LOOK.neon ? .2 : .85; cap.material.dispose(); cap.material = spun(metal(L.cap, .2), { base: .6, amt: .8 });
  }
  const cap = mesh(lathe([[0, .42], [.5, .4], [.7, .33], [.74, .26], [.6, .22]], 48, .03), metal('#fff')); top.add(cap);

  const angAt = (p) => { const q = p.at(.6); return [Math.atan2(-q.z, q.x), Math.hypot(q.x, q.z), q]; };
  const api = {
    frame: { w: 6.7, h: 1, d: 6.7, tilt: .5, fov: 24 },
    skins: [{ id: 'steel', name: '은빛', sw: 'conic-gradient(#f5f8f9,#8e9aa1,#eef2f4,#7d8a91,#f5f8f9)' }, { id: 'neon', name: '불빛', sw: 'conic-gradient(#ff3d6e 25%,#1d2328 33%,#38e0ff 58%,#1d2328 66%,#a6ff4d 92%,#1d2328)' }, { id: 'brass', name: '황동 톱니', sw: 'conic-gradient(#fff0b8,#b87a22,#f7cf7a,#8e5a14,#fff0b8)' }, { id: 'oil', name: '오로라 날개', sw: 'conic-gradient(#7fe3d0,#7a83e8,#e07fd0,#f2c56b,#7fe3d0)', need: 250 }, { id: 'star', name: '별', sw: 'radial-gradient(circle,#fff6d0,#ffc65a 50%,#ff8a2a)', need: 900 }],
    setSkin(id) { look = LOOK[id]; build(); },
    hint: [[1.6, .8, -1.6], [2.2, .8, 0], [1.3, .8, 1.9], [-.6, .8, 2.2]],
    down(p) { const [a, r] = angAt(p); if (r > 4) return; p.a = a; p.r = r; p.w = 0; p.mode = r < .85 ? 'cap' : 'arm'; if (p.mode === 'cap') { hold = p; w.foley.hit('latch', .3, { pan: p.pan }); } else { const hitv = Math.abs(om) * .06; if (hitv > .15) { w.foley.hit('tick', clamp(hitv), { pan: p.pan, gain: 1.6 }); w.foley.buzz(clamp(hitv)); vz += (p.x - p.x0) * .01; } om *= .5; p.drag = true; } },
    move(p) { if (p.mode !== 'arm') return; const [a, r] = angAt(p); let d = a - p.a; if (d > Math.PI) d -= 6.28318; if (d < -Math.PI) d += 6.28318; p.a = a; p.d = (p.d || 0) + d; p.r = r; vx += p.dy * .0009; vz += -p.dx * .0009; },
    up(p) { if (hold === p) hold = null; if (p.mode === 'arm') { const v = clamp(p.w * 1.35, -75, 75); if (Math.abs(v) > 1.5) { om = Math.abs(v) > Math.abs(om) || Math.sign(v) !== Math.sign(om) ? v : om + v * .4; w.foley.puff(900, clamp(Math.abs(v) / 60) * .3, .22, p.pan, 2200); w.foley.buzz(clamp(Math.abs(v) / 50)); } p.drag = false; } },
    shake(s) { om += (om < 0 ? -1 : 1) * s * 24; },
    update(dt, t) {
      let dragging = null; for (const p of w.pointers.values()) if (p.mode === 'arm') dragging = p;
      if (dragging) { const d = dragging.d || 0; dragging.d = 0; dragging.w = damp(dragging.w, d / dt, 22, dt); ang += d; om = dragging.w; }
      else { om -= (Math.sign(om) * .22 + om * .028 + (hold ? om * .02 : 0)) * dt * (Math.abs(om) < .4 ? 3 : 1); if (Math.abs(om) < .05) om = 0; ang += om * dt; }
      const s = Math.abs(om); acc += s * dt; if (acc > 6.28318 * 4) { acc = 0; w.store.use(1); } if (s > best) { best = s; w.store.set('best', Math.round(best)); }
      // 베어링에 얹힌 몸이 흔들린다
      const tilt = hold ? [(hold.y - hold.y0) * .0022, -(hold.x - hold.x0) * .0022] : [0, 0]; vx += ((clamp(tilt[0], -.4, .4) - tx) * 90 - vx * 7) * dt; vz += ((clamp(tilt[1], -.4, .4) - tz) * 90 - vz * 7) * dt; tx = clamp(tx + vx * dt, -.45, .45); tz = clamp(tz + vz * dt, -.45, .45); top.rotation.set(tx + Math.sin(ang) * s * .00016, 0, tz + Math.cos(ang) * s * .00016);
      spin.rotation.y = ang; const b = clamp((s - 9) / 26); disc.material.opacity = b * .8; disc.visible = b > .01; disc.rotation.y = ang * .13; spin.children.forEach((c) => { if (!leds.includes(c)) c.visible = true; }); trail.material.uniforms.a.value = ang % 6.28318; trail.material.uniforms.len.value = clamp(s * .05, 0, 2.2 * 3 / look.arms + .5); trail.material.uniforms.on.value = w.theme === 'night' ? 1.5 : 1; if (om < 0) trail.scale.z = 1;
      const q = clamp(s / 60); whirr.set(q ** .8 * .1, 700 + s * 62, 0); tone.set(q * .05, 40 + s * 5.5); wind.set(q ** 2 * .22, 240 + s * 16);
      const tick = Math.floor(ang * look.arms * 3 / 6.28318); if (tick !== lastTick) { if (s < 26 && s > .3) w.foley.hit('tick', .08 + clamp(s / 26) * .22, { buzz: s < 12, pitch: .8 + clamp(s / 30) * .5 }); lastTick = tick; }
      if (look.star && s > 14 && Math.random() < s * dt * .6) { const a = Math.random() * 6.28; sparks.emit(Math.cos(a) * 2.9, .8, Math.sin(a) * 2.9, 1, 2, 1.4, '#ffd76a', .9); }
      const f = sparks.update(dt); return s > 0 || f || !!hold || Math.abs(tx) + Math.abs(tz) + Math.abs(vx) + Math.abs(vz) > .002;
    },
    dispose() { whirr.stop(); tone.stop(); wind.stop(); }
  };
  return api;
};
