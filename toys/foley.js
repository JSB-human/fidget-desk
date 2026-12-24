// 부딪힘과 쓸림 소리. 세기 하나가 크기·밝기·진동을 함께 정하고, 매번 조금씩 다르게 난다
const S = () => window.fidgetSound;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const R = (a, b) => a + Math.random() * (b - a);

// f: 기본 음높이, m: 배음 비율, g: 배음 크기, d: 배음 길이(초), n: 부딪는 순간의 잡음 [높이, 폭, 크기, 길이], drop: 음이 내려앉는 정도
const BODY = {
  steel: { f: 2150, m: [1, 1.47, 2.09, 3.17, 4.32], g: [.3, .2, .16, .1, .06], d: [.34, .22, .15, .09, .05], n: [5200, .8, .3, .008] },
  chrome: { f: 2480, m: [1, 1.86, 2.95, 4.1], g: [.26, .17, .1, .05], d: [.16, .1, .06, .04], n: [6200, .7, .34, .006] },
  brass: { f: 1240, m: [1, 1.58, 2.24, 3.3, 4.7], g: [.28, .18, .13, .08, .05], d: [.5, .34, .2, .12, .07], n: [4100, .9, .22, .008] },
  iron: { f: 330, m: [1, 1.72, 2.6, 3.9, 6.1], g: [.42, .24, .15, .09, .05], d: [.17, .12, .08, .05, .03], n: [1900, 1, .34, .014], drop: .8 },
  latch: { f: 610, m: [1, 2.3, 3.7, 5.9], g: [.3, .22, .16, .1], d: [.06, .045, .03, .02], n: [3300, 1.1, .36, .009], drop: .75 },
  tick: { f: 2900, m: [1, 1.7], g: [.13, .08], d: [.014, .01], n: [5400, 2.6, .3, .006] },
  wood: { f: 520, m: [1, 2.42, 4.1], g: [.42, .18, .08], d: [.06, .035, .02], n: [1700, 1.2, .24, .01], drop: .72 },
  hollow: { f: 205, m: [1, 1.9, 3.2], g: [.5, .2, .08], d: [.12, .07, .04], n: [900, 1, .18, .016], drop: .7 },
  stone: { f: 1180, m: [1, 1.9, 2.7, 4.4], g: [.24, .16, .1, .06], d: [.045, .03, .022, .015], n: [2700, 1, .34, .01], drop: .86 },
  glass: { f: 2350, m: [1, 1.53, 2.31, 3.44, 4.9], g: [.22, .16, .12, .08, .05], d: [.42, .3, .2, .12, .08], n: [6800, 1, .16, .005] },
  ice: { f: 1650, m: [1, 2.13, 3.4], g: [.24, .14, .08], d: [.09, .06, .04], n: [5000, 1, .24, .008] },
  plastic: { f: 760, m: [1, 1.83, 2.9, 4.3], g: [.3, .16, .09, .05], d: [.035, .025, .018, .012], n: [2600, 1.1, .3, .009], drop: .7 },
  thock: { f: 172, m: [1, 2.1, 3.4, 6.2], g: [.62, .24, .1, .05], d: [.07, .042, .026, .014], n: [1250, .9, .26, .012], drop: .6 },
  rubber: { f: 118, m: [1, 1.7], g: [.6, .2], d: [.075, .04], n: [480, 1, .2, .02], drop: .55 },
  felt: { f: 96, m: [1, 1.6], g: [.5, .16], d: [.06, .04], n: [620, .8, .24, .022], drop: .6 },
  pop: { f: 235, m: [1], g: [.5], d: [.05], n: [2500, 1.6, .5, .014], drop: .38 },
  leaf: { f: 700, m: [1], g: [.03], d: [.02], n: [3600, .9, .22, .02], drop: .8 }
};

export class Foley {
  constructor() { this.live = 0; this.rigs = new Set(); this.lastBuzz = 0; this.buzzV = 0; this.buzzEnd = 0; }
  get ctx() { const s = S(); return s && s.enabled ? s.ensureContext() : null; }

  // 진동: 살짝 7ms, 보통 14ms, 세게 24ms, 아주 세면 두 번. 센 진동이 울리는 동안 약한 것이 끊지 않게 한다
  buzz(v, gap = 14) {
    const now = performance.now(); v = cl(v); if (v < .03 || now - this.lastBuzz < gap || (now < this.buzzEnd && v < this.buzzV + .12)) return;
    const p = v > .86 ? [26, 22, 12] : Math.round(6 + v ** 1.25 * 24); this.lastBuzz = now; this.buzzV = v; this.buzzEnd = now + (v > .86 ? 60 : p + 10); S().vibrate(p);
  }

  hit(kind, v = .6, { pan = 0, pitch = 1, send = .4, buzz = true, long = 1, gain = 1 } = {}) {
    v = cl(v, 0, 1.2); if (v < .012) return;
    if (buzz) this.buzz(v * .8);
    const c = this.ctx; if (!c || this.live > 46) return;
    const s = S(), b = BODY[kind], t = c.currentTime, out = s._out(pan, send);
    const amp = v ** 1.25 * gain, p = pitch * R(.975, 1.028), bright = .3 + .7 * v;
    b.m.forEach((m, i) => {
      const a = b.g[i] * amp * (i ? bright ** (i * .8) : 1) * R(.8, 1.15); if (a < .0015) return;
      const f = b.f * m * p * R(.994, 1.006); if (f > 15000) return;
      const o = c.createOscillator(), g = c.createGain(), d = b.d[i] * long * R(.88, 1.14);
      o.frequency.setValueAtTime(f, t); if (b.drop) o.frequency.exponentialRampToValueAtTime(f * b.drop, t + d * .8);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .0012); g.gain.exponentialRampToValueAtTime(.0004, t + d + .02);
      o.connect(g).connect(out); o.start(t); o.stop(t + d + .03); this.live++; o.onended = () => { this.live--; g.disconnect(); };
    });
    const [nf, nq, ng, nd] = b.n, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), dd = nd * R(.8, 1.4);
    src.buffer = s.noiseBuffer; bp.type = 'bandpass'; bp.frequency.value = nf * p * (.6 + .5 * v) * R(.9, 1.1); bp.Q.value = nq;
    g.gain.setValueAtTime(ng * amp * R(.8, 1.2), t); g.gain.exponentialRampToValueAtTime(.0004, t + dd + .01);
    src.connect(bp).connect(g).connect(out); src.start(t, Math.random() * 2.4, dd + .03); this.live++; src.onended = () => { this.live--; out.disconnect?.(); };
  }

  // 울림이 있는 음 (칼림바, 오르골, 종)
  note(freq, v = .7, { pan = 0, kind = 'tine', send = .7 } = {}) {
    this.buzz(v * .3);
    const c = this.ctx; if (!c) return;
    const K = {
      tine: { m: [1, 2.005, 3.01, 6.27], g: [.36, .1, .035, .03], d: [1.7, .8, .35, .09] },
      comb: { m: [1, 2.01, 4.03, 6.8], g: [.22, .12, .05, .04], d: [1.5, .8, .36, .07] },
      glass: { m: [1, 1.004, 2.76, 5.4], g: [.17, .15, .11, .05], d: [2.6, 2.4, 1, .4] },
      bamboo: { m: [1, 2.76, 5.2], g: [.42, .1, .03], d: [.5, .14, .06] }
    }[kind];
    const s = S(), t = c.currentTime, out = s._out(pan, send), amp = .35 + .65 * cl(v);
    K.m.forEach((m, i) => {
      const o = c.createOscillator(), g = c.createGain(), d = K.d[i] * R(.92, 1.08) * (freq > 700 ? .8 : 1);
      o.frequency.value = freq * m * R(.9985, 1.0015);
      const a = K.g[i] * amp * (i ? (.35 + .75 * v) : 1) * R(.85, 1.1);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .003); g.gain.exponentialRampToValueAtTime(.0004, t + d);
      o.connect(g).connect(out); o.start(t); o.stop(t + d + .02); o.onended = () => g.disconnect();
    });
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = s.noiseBuffer; bp.type = 'bandpass'; bp.frequency.value = R(2600, 3800); bp.Q.value = 2.4;
    g.gain.setValueAtTime(.1 * v, t); g.gain.exponentialRampToValueAtTime(.0004, t + .014);
    src.connect(bp).connect(g).connect(out); src.start(t, Math.random() * 2, .02);
    setTimeout(() => out.disconnect?.(), 4200);
  }

  // 물방울
  drop(size = .5, v = .5, pan = 0) {
    this.buzz(v * .35);
    const c = this.ctx; if (!c) return;
    const s = S(), t = c.currentTime, out = s._out(pan, .75), f = R(620, 980) * (1.35 - size * .9), o = c.createOscillator(), g = c.createGain(), d = .07 + size * .09;
    o.frequency.setValueAtTime(f * .72, t); o.frequency.exponentialRampToValueAtTime(f * R(1.8, 2.6), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * v, t + .008); g.gain.exponentialRampToValueAtTime(.0004, t + d + .06);
    o.connect(g).connect(out); o.start(t); o.stop(t + d + .08);
    this.puff(R(1800, 3000), .1 * v, .03, pan);
    setTimeout(() => out.disconnect?.(), 900);
  }

  // 짧은 바람 소리 덩어리: 물살, 천, 불길
  puff(freq, gain, dur = .2, pan = 0, to = freq, q = 1.1, pink = false) {
    const c = this.ctx; if (!c || this.live > 46) return;
    const s = S(), t = c.currentTime, out = s._out(pan, .3), src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = pink ? s.pinkBuffer : s.noiseBuffer; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(freq, t); bp.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * .22); g.gain.exponentialRampToValueAtTime(.0004, t + dur);
    src.connect(bp).connect(g).connect(out); src.start(t, Math.random() * 2, dur + .02); this.live++; src.onended = () => { this.live--; out.disconnect?.(); };
  }

  // 계속 나는 쓸림 소리. set(크기, 높이, 좌우)를 매 순간 불러 준다. layers: [[pink?, 배율, Q, 크기]]
  rub(layers = [[0, 1, 1.2, 1]], send = .3) {
    const f = this; let on = null;
    const rig = {
      set(gain, freq, pan = 0) {
        const c = f.ctx; if (!c) { rig.stop(); return; }
        if (gain < .002 && !on) return;
        if (!on) {
          const s = S(), out = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), w = c.createGain(); w.gain.value = send; out.connect(s.dryBus); out.connect(w); w.connect(s.wetBus);
          on = { out, w, L: layers.map(([pink, k, q, g]) => { const src = c.createBufferSource(), bp = c.createBiquadFilter(), a = c.createGain(); src.buffer = pink ? s.pinkBuffer : s.noiseBuffer; src.loop = true; bp.type = 'bandpass'; bp.Q.value = q; a.gain.value = 0; src.connect(bp).connect(a).connect(out); src.start(0, Math.random() * 2); return { src, bp, a, k, g }; }) };
          f.rigs.add(rig);
        }
        const t = c.currentTime; if (on.out.pan) on.out.pan.setTargetAtTime(cl(pan, -.8, .8), t, .04);
        for (const l of on.L) { l.a.gain.setTargetAtTime(gain * l.g, t, .028); l.bp.frequency.setTargetAtTime(cl(freq * l.k * R(.94, 1.06), 40, 14000), t, .03); }
      },
      stop() { if (!on) return; const o = on, c = S().ctx; on = null; f.rigs.delete(rig); for (const l of o.L) l.a.gain.setTargetAtTime(0, c.currentTime, .05); setTimeout(() => { for (const l of o.L) { try { l.src.stop(); } catch (_) {} } o.out.disconnect(); o.w.disconnect(); }, 400); }
    };
    return rig;
  }
  // 웅웅거리는 소리 (전기, 회전)
  hum(partials = [[1, 1]], type = 'sine') {
    const f = this; let on = null;
    const rig = {
      set(gain, freq, pan = 0) {
        const c = f.ctx; if (!c) { rig.stop(); return; }
        if (gain < .001 && !on) return;
        if (!on) { const out = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); out.connect(S().dryBus); on = { out, L: partials.map(([m, g]) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; a.gain.value = 0; o.frequency.value = freq * m; o.connect(a).connect(out); o.start(); return { o, a, m, g }; }) }; f.rigs.add(rig); }
        const t = c.currentTime; if (on.out.pan) on.out.pan.setTargetAtTime(cl(pan, -.8, .8), t, .05);
        for (const l of on.L) { l.a.gain.setTargetAtTime(gain * l.g, t, .05); l.o.frequency.setTargetAtTime(cl(freq * l.m, 20, 12000), t, .05); }
      },
      stop() { if (!on) return; const o = on, c = S().ctx; on = null; f.rigs.delete(rig); for (const l of o.L) l.a.gain.setTargetAtTime(0, c.currentTime, .05); setTimeout(() => { for (const l of o.L) { try { l.o.stop(); } catch (_) {} } o.out.disconnect(); }, 400); }
    };
    return rig;
  }
  quiet() { for (const r of [...this.rigs]) r.stop(); }
}
