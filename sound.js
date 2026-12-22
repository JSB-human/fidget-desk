// Studio-Grade Procedural Web Audio ASMR Engine v3
// Features: Stereo Panning, Procedural Wooden-Room Convolution Reverb, Warmth EQ,
// Soft-Knee Dynamics Compressor, Multi-Layer Physical Sound Synthesis, and Living 4-Channel Ambience.

class FidgetSoundEngine {
  constructor() {
    this.ctx = null;
    this.dryBus = null;
    this.wetBus = null;
    this.convolver = null;
    this.analyser = null;
    this.waveData = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.pinkBuffer = null;

    this.roomMode = 'desk'; // 'desk' | 'hall' | 'close'
    this.toneMode = 'balanced'; // 'warm' | 'balanced' | 'tingle'
    this.lowShelf = null;
    this.highShelf = null;
    this.sleepTimerId = null;

    // Gapless ASMR Loop Recorder
    this.recordDest = null;
    this.mediaRecorder = null;
    this.recordChunks = [];
    this.loopSource = null;
    this.loopGain = null;
    this.loopState = 'idle'; // 'idle' | 'recording' | 'playing'
    this.recordTimerId = null;

    this.enabled = true;
    this.masterVolume = 0.88;
    this.hapticEnabled = true;

    // 4-channel ambient mixer: rain, brown, fire, wind (0..1)
    this.ambientLevels = { rain: 0, brown: 0, fire: 0, wind: 0 };
    this.ambientChannels = {};
    this.fireCrackleTimer = null;
    this.rainDropTimer = null;

    // Continuous velocity-reactive synths
    this.sandRig = null;
    this.tearRig = null;
    this.brushRig = null;
    this.slimeRig = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master chain: dry/wet -> warmth EQ -> compressor -> masterGain -> destination
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.masterVolume : 0;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.14;

      // Subtle warm acoustic desk EQ (dynamically tunable via ASMR Tone EQ)
      this.lowShelf = this.ctx.createBiquadFilter();
      this.lowShelf.type = 'lowshelf';
      this.lowShelf.frequency.value = 180;
      this.lowShelf.gain.value = 2.4;

      this.highShelf = this.ctx.createBiquadFilter();
      this.highShelf.type = 'highshelf';
      this.highShelf.frequency.value = 4200;
      this.highShelf.gain.value = 0;

      const airRoll = this.ctx.createBiquadFilter();
      airRoll.type = 'lowpass';
      airRoll.frequency.value = 13500;
      airRoll.Q.value = 0.6;

      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.value = 0.92;

      // Short cozy wooden-room stereo convolution reverb with subtle Haas stereo widening
      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = this._createRoomImpulse(
        this.roomMode === 'hall' ? 1.55 : 0.42,
        this.roomMode === 'hall' ? 1.85 : 2.8
      );
      this.wetBus = this.ctx.createGain();
      this.wetBus.gain.value = this.roomMode === 'close' ? 0.04 : this.roomMode === 'hall' ? 0.42 : 0.24;

      const wetHighPass = this.ctx.createBiquadFilter();
      wetHighPass.type = 'highpass';
      wetHighPass.frequency.value = 140;

      this.dryBus.connect(this.lowShelf);
      this.wetBus.connect(this.convolver);
      this.convolver.connect(wetHighPass);
      wetHighPass.connect(this.lowShelf);

      // Live waveform analyser
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.72;
      this.waveData = new Uint8Array(this.analyser.frequencyBinCount);

      this.lowShelf.connect(this.highShelf);
      this.highShelf.connect(airRoll);

      // Analog warmth soft-saturation waveshaper (removes sterile digital edges)
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = this._createWarmCurve(1.35);
      shaper.oversample = '2x';

      airRoll.connect(shaper);
      shaper.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      if (typeof this.ctx.createMediaStreamDestination === 'function') {
        this.recordDest = this.ctx.createMediaStreamDestination();
        this.compressor.connect(this.recordDest);
      }
      this._applyToneEq();

      this.noiseBuffer = this._createWhiteNoise(3.0);
      this.pinkBuffer = this._createPinkNoise(3.5);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _createWarmCurve(drive = 1.35) {
    const n = 2048;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
    }
    return curve;
  }

  _createWhiteNoise(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _createPinkNoise(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    return buf;
  }

  _createRoomImpulse(duration, decay) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.65 + raw * 0.35; // warm wooden absorption
        d[i] = lp;
      }
    }
    return buf;
  }

  // Create a stereo-panned output node connected to dry + reverb send
  _out(pan = 0, reverbSend = 0.55) {
    const clampedPan = Math.max(-0.85, Math.min(0.85, pan));
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      panner.connect(this.dryBus);
      if (reverbSend > 0) {
        const send = this.ctx.createGain();
        send.gain.value = reverbSend;
        panner.connect(send);
        send.connect(this.wetBus);
      }
      return panner;
    }
    return this.dryBus;
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(on ? this.masterVolume : 0, this.ctx.currentTime, 0.025);
    }
  }

  setMasterVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.025);
    }
  }

  setHaptic(on) {
    this.hapticEnabled = on;
  }

  setRoomMode(mode) {
    this.roomMode = mode;
    if (!this.ctx || !this.convolver || !this.wetBus) return;
    if (mode === 'close') {
      this.wetBus.gain.setTargetAtTime(0.04, this.ctx.currentTime, 0.08);
    } else if (mode === 'hall') {
      this.convolver.buffer = this._createRoomImpulse(1.55, 1.85);
      this.wetBus.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.1);
    } else {
      this.convolver.buffer = this._createRoomImpulse(0.42, 2.8);
      this.wetBus.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.1);
    }
  }

  setToneMode(mode) {
    this.toneMode = mode;
    this._applyToneEq();
  }

  _applyToneEq() {
    if (!this.ctx || !this.lowShelf || !this.highShelf) return;
    const t = this.ctx.currentTime;
    if (this.toneMode === 'warm') {
      this.lowShelf.gain.setTargetAtTime(5.2, t, 0.06);
      this.highShelf.gain.setTargetAtTime(-4.5, t, 0.06);
    } else if (this.toneMode === 'tingle') {
      this.lowShelf.gain.setTargetAtTime(1.0, t, 0.06);
      this.highShelf.gain.setTargetAtTime(5.5, t, 0.06);
    } else {
      this.lowShelf.gain.setTargetAtTime(2.4, t, 0.06);
      this.highShelf.gain.setTargetAtTime(0.5, t, 0.06);
    }
  }

  setSleepTimer(minutes, onDone) {
    if (this.sleepTimerId) {
      clearTimeout(this.sleepTimerId);
      this.sleepTimerId = null;
    }
    if (!minutes || minutes <= 0) return;
    this.sleepTimerId = setTimeout(() => {
      this.sleepTimerId = null;
      ['rain', 'brown', 'fire', 'wind'].forEach((k) => this.setAmbientLevel(k, 0));
      if (onDone) onDone();
    }, minutes * 60 * 1000);
  }

  getWaveformData() {
    if (!this.analyser || !this.waveData) return null;
    this.analyser.getByteTimeDomainData(this.waveData);
    return this.waveData;
  }

  // ===========================
  // GAPLESS ASMR LOOP RECORDER (up to 6s)
  // ===========================
  toggleLoop(onStateChange) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.loopState === 'playing') {
      this.stopLoop(onStateChange);
      return;
    }

    if (this.loopState === 'recording') {
      this._finishRecording(onStateChange);
      return;
    }

    if (!this.recordDest || typeof MediaRecorder === 'undefined') {
      if (onStateChange) onStateChange('unsupported');
      return;
    }

    try {
      this.recordChunks = [];
      this.mediaRecorder = new MediaRecorder(this.recordDest.stream);
      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.recordChunks.push(e.data);
      };
      this.mediaRecorder.onstop = async () => {
        if (!this.recordChunks.length) {
          this.loopState = 'idle';
          if (onStateChange) onStateChange('idle');
          return;
        }
        try {
          const blob = new Blob(this.recordChunks, { type: this.mediaRecorder.mimeType || 'audio/webm' });
          const arr = await blob.arrayBuffer();
          const audioBuf = await this.ctx.decodeAudioData(arr);
          this._startLoopPlayback(audioBuf, onStateChange);
        } catch (_) {
          this.loopState = 'idle';
          if (onStateChange) onStateChange('idle');
        }
      };
      this.mediaRecorder.start();
      this.loopState = 'recording';
      if (onStateChange) onStateChange('recording');
      this.recordTimerId = setTimeout(() => {
        if (this.loopState === 'recording') this._finishRecording(onStateChange);
      }, 6000);
    } catch (_) {
      this.loopState = 'idle';
      if (onStateChange) onStateChange('unsupported');
    }
  }

  _finishRecording(onStateChange) {
    if (this.recordTimerId) {
      clearTimeout(this.recordTimerId);
      this.recordTimerId = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
    } else {
      this.loopState = 'idle';
      if (onStateChange) onStateChange('idle');
    }
  }

  _startLoopPlayback(audioBuf, onStateChange) {
    this.stopLoop();
    const src = this.ctx.createBufferSource();
    src.buffer = audioBuf;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.85;
    src.connect(gain);
    gain.connect(this.masterGain);
    src.start();
    this.loopSource = src;
    this.loopGain = gain;
    this.loopState = 'playing';
    if (onStateChange) onStateChange('playing');
  }

  stopLoop(onStateChange) {
    if (this.recordTimerId) {
      clearTimeout(this.recordTimerId);
      this.recordTimerId = null;
    }
    if (this.loopSource) {
      try { this.loopSource.stop(); this.loopSource.disconnect(); } catch (_) {}
      this.loopSource = null;
    }
    if (this.loopGain) {
      try { this.loopGain.disconnect(); } catch (_) {}
      this.loopGain = null;
    }
    this.loopState = 'idle';
    if (onStateChange) onStateChange('idle');
  }

  // ===========================
  // 11. WOODEN ABACUS BEAD CLACK
  // ===========================
  playAbacusClack(intensity = 1, pan = 0) {
    this.vibrate(Math.min(14, Math.round(5 + intensity * 7)));
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.45);
    const v = Math.max(0.2, Math.min(1, intensity));
    const base = 780 + Math.random() * 190;

    // Carved hardwood bead resonance (two wood formants)
    [1, 2.18].forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(base * mult, t);
      osc.frequency.exponentialRampToValueAtTime(base * mult * 0.68, t + 0.028);
      g.gain.setValueAtTime((idx === 0 ? 0.34 : 0.14) * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (idx === 0 ? 0.036 : 0.02));
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.042);
    });

    // Crisp wood-on-wood transient
    const n = ctx.createBufferSource();
    n.buffer = this.pinkBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200 + Math.random() * 600;
    bp.Q.value = 2.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.26 * v, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.015);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    n.start(t, Math.random() * 2, 0.02);
  }

  // ===========================
  // 12. SOFT SLIME SQUISH & CRUNCH BEADS
  // ===========================
  playSlimePoke(texture = 'butter', pan = 0) {
    this.vibrate(texture === 'crunch' ? 14 : 10);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.38);

    // Wet squishy formant sweep
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const f = texture === 'clear' ? 320 : 210;
    osc.frequency.setValueAtTime(f * 0.6, t);
    osc.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(f * 0.85, t + 0.11);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.26, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.13);

    if (texture === 'crunch') {
      // Foam-bead crunchy crackles
      for (let i = 0; i < 4; i++) {
        const off = i * 0.018 + Math.random() * 0.012;
        const n = ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2800 + Math.random() * 2600;
        bp.Q.value = 3.2;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.22, t + off);
        ng.gain.exponentialRampToValueAtTime(0.001, t + off + 0.014);
        n.connect(bp);
        bp.connect(ng);
        ng.connect(out);
        n.start(t + off, Math.random() * 2, 0.018);
      }
    } else if (texture === 'clear') {
      // Micro air-bubble pops inside clear jelly
      setTimeout(() => this.playBubblePop('normal', pan), 35);
    }
  }

  playSlimeSquishMove(speedPx, texture = 'butter', pan = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const c = Math.min(1, speedPx / 24);
    if (c < 0.15) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.3);

    const n = ctx.createBufferSource();
    n.buffer = texture === 'crunch' ? this.noiseBuffer : this.pinkBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = texture === 'crunch' ? 3200 + Math.random() * 2200 : 750 + c * 950;
    bp.Q.value = texture === 'crunch' ? 3.5 : 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14 * c, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (texture === 'crunch' ? 0.018 : 0.045));
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(t, Math.random() * 2, 0.05);
  }

  vibrate(pattern) {
    if (!this.hapticEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  playUiTap() {
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(0, 0.15);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580, t);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.024);
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.026);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.03);
  }

  // ===========================
  // 1. BUBBLE WRAP & SILICONE POP-IT
  // ===========================
  playBubblePop(variant = 'normal', pan = 0) {
    this.vibrate(variant === 'giant' ? 24 : variant === 'popit' ? 16 : 13);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.35);

    if (variant === 'popit') {
      // Authentic silicone dome inversion: hollow upward suction-plop + rubbery thump
      const base = 190 + Math.random() * 75;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 0.62, t);
      osc.frequency.exponentialRampToValueAtTime(base * 2.35, t + 0.024);
      osc.frequency.exponentialRampToValueAtTime(base * 0.85, t + 0.068);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.46, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.08);

      // Soft silicone skin snap
      const n = ctx.createBufferSource();
      n.buffer = this.pinkBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150 + Math.random() * 350;
      bp.Q.value = 2.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.22, t + 0.004);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(out);
      n.start(t + 0.004, Math.random() * 1.5, 0.03);
      return;
    }

    const isGiant = variant === 'giant';
    const baseFreq = isGiant ? 105 + Math.random() * 45 : 185 + Math.random() * 135;
    const dur = isGiant ? 0.092 : 0.052;

    // Layer 1: Micro pre-burst plastic tension squeak (8ms)
    const pre = ctx.createOscillator();
    const pg = ctx.createGain();
    pre.type = 'sine';
    pre.frequency.setValueAtTime(baseFreq * 1.4, t);
    pre.frequency.exponentialRampToValueAtTime(baseFreq * 2.8, t + 0.008);
    pg.gain.setValueAtTime(0.11, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.009);
    pre.connect(pg);
    pg.connect(out);
    pre.start(t);
    pre.stop(t + 0.01);

    // Layer 2: Air cavity pressure drop thump
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 2.1, t + 0.005);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, t + 0.005 + dur);
    og.gain.setValueAtTime(0.001, t + 0.005);
    og.gain.linearRampToValueAtTime(isGiant ? 0.58 : 0.44, t + 0.009);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.005 + dur + 0.012);
    osc.connect(og);
    og.connect(out);
    osc.start(t + 0.005);
    osc.stop(t + dur + 0.022);

    // Layer 3: Crisp polyethylene membrane rupture snap
    const snap = ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (isGiant ? 1350 : 2400) + Math.random() * 1100;
    bp.Q.value = isGiant ? 1.8 : 2.8;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(isGiant ? 0.48 : 0.36, t + 0.005);
    sg.gain.exponentialRampToValueAtTime(0.001, t + (isGiant ? 0.032 : 0.018));
    snap.connect(bp);
    bp.connect(sg);
    sg.connect(out);
    snap.start(t + 0.005, Math.random() * 1.8, 0.038);
  }

  playSheetCrinkle() {
    this.vibrate([10, 18, 10]);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 5; i++) {
      const delay = i * 0.038 + Math.random() * 0.012;
      const out = this._out((i - 2) * 0.25, 0.3);
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 3200 + i * 550 + Math.random() * 400;
      hp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t + delay);
      g.gain.linearRampToValueAtTime(0.14, t + delay + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.075);
      n.connect(hp);
      hp.connect(g);
      g.connect(out);
      n.start(t + delay, Math.random() * 2, 0.085);
    }
  }

  // ===========================
  // 2. MECHANICAL KEYCAPS (3-Stage Acoustic Model)
  // ===========================
  playKey(type, isRelease = false, options = {}) {
    const { isSpace = false, pitchHz = null, pan = 0 } = options;
    if (!isRelease) {
      this.vibrate(isSpace ? 20 : type === 'blue' ? 16 : 11);
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.42);
    const jitter = 0.95 + Math.random() * 0.1;
    const spaceScale = isSpace ? 0.68 : 1.0;

    // Optional Pentatonic Musical Overlay (Warm Marimba)
    if (pitchHz && !isRelease) {
      [1, 2.0].forEach((mult, idx) => {
        const tone = ctx.createOscillator();
        const tg = ctx.createGain();
        tone.type = 'sine';
        tone.frequency.setValueAtTime(pitchHz * mult, t);
        tg.gain.setValueAtTime(0.001, t);
        tg.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : 0.06, t + 0.005);
        tg.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 0 ? 0.45 : 0.16));
        tone.connect(tg);
        tg.connect(out);
        tone.start(t);
        tone.stop(t + 0.48);
      });
    }

    if (type === 'thock') {
      // Creamy Marble Thock (Poron foam + thick PBT keycap + deep case resonance)
      const body = ctx.createOscillator();
      const bg = ctx.createGain();
      body.type = 'triangle';
      const f = (isRelease ? 275 : 158) * jitter * spaceScale;
      body.frequency.setValueAtTime(f * 1.95, t);
      body.frequency.exponentialRampToValueAtTime(f * 0.58, t + (isSpace ? 0.068 : 0.044));
      bg.gain.setValueAtTime(0.001, t);
      bg.gain.linearRampToValueAtTime(isRelease ? 0.18 : isSpace ? 0.56 : 0.46, t + 0.003);
      bg.gain.exponentialRampToValueAtTime(0.001, t + (isSpace ? 0.08 : 0.056));
      body.connect(bg);
      bg.connect(out);
      body.start(t);
      body.stop(t + 0.085);

      // Creamy marble click transient
      const n = ctx.createBufferSource();
      n.buffer = this.pinkBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = (isRelease ? 1850 : 1080) * jitter * spaceScale;
      bp.Q.value = 2.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(isRelease ? 0.16 : isSpace ? 0.42 : 0.34, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(out);
      n.start(t, Math.random() * 2, 0.03);
    } else if (type === 'blue') {
      // Authentic Clicky Blue: dual high-Q click-jacket snap + crisp bottom-out
      const clicks = isRelease ? [0] : [0, 0.007];
      clicks.forEach((off, idx) => {
        const c = ctx.createBufferSource();
        c.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = (isRelease ? 5200 : idx === 0 ? 4400 : 6100) * jitter;
        bp.Q.value = 4.2;
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(isRelease ? 0.24 : idx === 0 ? 0.44 : 0.3, t + off);
        cg.gain.exponentialRampToValueAtTime(0.001, t + off + 0.012);
        c.connect(bp);
        bp.connect(cg);
        cg.connect(out);
        c.start(t + off, Math.random() * 2, 0.018);
      });

      if (!isRelease) {
        const thud = ctx.createOscillator();
        const tg = ctx.createGain();
        thud.type = 'sine';
        thud.frequency.setValueAtTime(250 * jitter * spaceScale, t + 0.01);
        thud.frequency.exponentialRampToValueAtTime(88, t + 0.048);
        tg.gain.setValueAtTime(isSpace ? 0.36 : 0.25, t + 0.01);
        tg.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
        thud.connect(tg);
        tg.connect(out);
        thud.start(t + 0.01);
        thud.stop(t + 0.06);
      }
    } else if (type === 'red') {
      // Silky Lubed Linear Red: soft stem whisper + muted warm bottom-out
      const slide = ctx.createBufferSource();
      slide.buffer = this.pinkBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = (isRelease ? 1400 : 880) * jitter;
      bp.Q.value = 1.2;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(isRelease ? 0.09 : 0.14, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
      slide.connect(bp);
      bp.connect(sg);
      sg.connect(out);
      slide.start(t, Math.random() * 2, 0.028);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime((isRelease ? 290 : 185) * jitter * spaceScale, t + 0.004);
      osc.frequency.exponentialRampToValueAtTime(78, t + 0.042);
      g.gain.setValueAtTime(isRelease ? 0.12 : isSpace ? 0.38 : 0.26, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
      osc.connect(g);
      g.connect(out);
      osc.start(t + 0.004);
      osc.stop(t + 0.055);
    } else {
      // Tactile Silent Brown: subtle mid-travel tactile bump + cushioned thud
      const bump = ctx.createBufferSource();
      bump.buffer = this.pinkBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = (isRelease ? 2200 : 1750) * jitter;
      bp.Q.value = 2.6;
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(isRelease ? 0.14 : 0.24, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.016);
      bump.connect(bp);
      bp.connect(bg);
      bg.connect(out);
      bump.start(t, Math.random() * 2, 0.022);

      if (!isRelease) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(195 * jitter * spaceScale, t + 0.011);
        osc.frequency.exponentialRampToValueAtTime(92, t + 0.046);
        g.gain.setValueAtTime(isSpace ? 0.34 : 0.24, t + 0.011);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
        osc.connect(g);
        g.connect(out);
        osc.start(t + 0.011);
        osc.stop(t + 0.058);
      }
    }
  }

  // ===========================
  // 3. SWITCHBOARD
  // ===========================
  playToggle(isOn, pan = 0) {
    this.vibrate(15);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.45);

    // Metallic bat snap
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isOn ? 3600 : 2700;
    bp.Q.value = 4.2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.4, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.016);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    n.start(t, Math.random() * 2, 0.02);

    // Brass spring housing resonance
    [isOn ? 1280 : 960, isOn ? 2840 : 2180].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.68, t + 0.032);
      g.gain.setValueAtTime(idx === 0 ? 0.18 : 0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.036);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.04);
    });
  }

  playGuardFlip(isOpen) {
    this.vibrate(12);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(0, 0.4);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isOpen ? 420 : 380, t);
    osc.frequency.exponentialRampToValueAtTime(isOpen ? 920 : 170, t + 0.06);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.068);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.072);

    // Acrylic lid latch click
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isOpen ? 3100 : 1900;
    bp.Q.value = 3.0;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24, t + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    n.start(t + 0.02, Math.random() * 2, 0.025);
  }

  playRocker(isOn, pan = 0) {
    this.vibrate(18);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.4);

    // Chunky two-stage Bakelite rocker clack
    [0, 0.015].forEach((off, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const f = (isOn ? 320 : 250) * (idx === 0 ? 0.85 : 1.15);
      osc.frequency.setValueAtTime(f, t + off);
      osc.frequency.exponentialRampToValueAtTime(92, t + off + 0.042);
      g.gain.setValueAtTime(idx === 0 ? 0.24 : 0.36, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.048);
      osc.connect(g);
      g.connect(out);
      osc.start(t + off);
      osc.stop(t + off + 0.052);
    });

    const n = ctx.createBufferSource();
    n.buffer = this.pinkBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isOn ? 2100 : 1550;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, t + 0.012);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    n.start(t + 0.012, Math.random() * 2, 0.026);
  }

  playDetent(step, maxStep) {
    this.vibrate(8);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const ratio = step / Math.max(1, maxStep);
    const out = this._out((ratio - 0.5) * 0.7, 0.35);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380 + ratio * 320, t);
    osc.frequency.exponentialRampToValueAtTime(190 + ratio * 140, t + 0.02);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.028);
  }

  // ===========================
  // 4. RATCHET DIAL & CERAMIC SPINNER
  // ===========================
  playDialTick(material, speed = 1) {
    this.vibrate(material === 'spinner' ? 4 : 7);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(0, 0.4);
    const vol = Math.min(1, 0.52 + speed * 0.28);

    if (material === 'watch') {
      // Luxury diver watch 120-click bezel pawl
      [5200, 8400].forEach((freq, idx) => {
        const n = ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq + Math.random() * 350;
        bp.Q.value = 6.5;
        const g = ctx.createGain();
        g.gain.setValueAtTime((idx === 0 ? 0.34 : 0.16) * vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.009);
        n.connect(bp);
        bp.connect(g);
        g.connect(out);
        n.start(t, Math.random() * 2, 0.014);
      });
    } else if (material === 'safe') {
      // Heavy steel safe tumbler drop
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, t);
      osc.frequency.exponentialRampToValueAtTime(125, t + 0.028);
      g.gain.setValueAtTime(0.34 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.036);

      const pin = ctx.createOscillator();
      const pg = ctx.createGain();
      pin.type = 'triangle';
      pin.frequency.setValueAtTime(1920, t);
      pg.gain.setValueAtTime(0.14 * vol, t);
      pg.gain.exponentialRampToValueAtTime(0.001, t + 0.016);
      pin.connect(pg);
      pg.connect(out);
      pin.start(t);
      pin.stop(t + 0.02);
    } else if (material === 'spinner') {
      const n = ctx.createBufferSource();
      n.buffer = this.pinkBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1600 + speed * 1100;
      bp.Q.value = 4.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
      n.connect(bp);
      bp.connect(g);
      g.connect(out);
      n.start(t, Math.random() * 2, 0.024);
    } else {
      // Warm rosewood cog click
      const base = 660 + Math.random() * 70;
      [1, 2.04].forEach((mult, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(base * mult, t);
        osc.frequency.exponentialRampToValueAtTime(base * mult * 0.62, t + 0.024);
        g.gain.setValueAtTime((idx === 0 ? 0.26 : 0.1) * vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.032);
      });
    }
  }

  // ===========================
  // 5. ZEN SAND (Dual-Layer Granular Silica + Wood Rake Resonance)
  // ===========================
  startSandScrape() {
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled || this.sandRig) return;

    const out = this._out(0, 0.35);

    const fineSrc = ctx.createBufferSource();
    fineSrc.buffer = this.noiseBuffer;
    fineSrc.loop = true;
    const fineBp = ctx.createBiquadFilter();
    fineBp.type = 'bandpass';
    fineBp.frequency.value = 3400;
    fineBp.Q.value = 1.2;
    const fineGain = ctx.createGain();
    fineGain.gain.value = 0.0001;
    fineSrc.connect(fineBp);
    fineBp.connect(fineGain);
    fineGain.connect(out);

    const bodySrc = ctx.createBufferSource();
    bodySrc.buffer = this.pinkBuffer;
    bodySrc.loop = true;
    const bodyBp = ctx.createBiquadFilter();
    bodyBp.type = 'bandpass';
    bodyBp.frequency.value = 520;
    bodyBp.Q.value = 1.8;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.0001;
    bodySrc.connect(bodyBp);
    bodyBp.connect(bodyGain);
    bodyGain.connect(out);

    fineSrc.start();
    bodySrc.start();

    this.sandRig = { fineSrc, fineBp, fineGain, bodySrc, bodyBp, bodyGain };
  }

  updateSandScrape(speedPx) {
    if (!this.sandRig || !this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const c = Math.min(1, speedPx / 26);
    this.sandRig.fineGain.gain.setTargetAtTime(c * 0.17, t, 0.025);
    this.sandRig.fineBp.frequency.setTargetAtTime(2400 + c * 2800, t, 0.03);
    this.sandRig.bodyGain.gain.setTargetAtTime(c * 0.22, t, 0.025);
    this.sandRig.bodyBp.frequency.setTargetAtTime(380 + c * 420, t, 0.03);
  }

  stopSandScrape() {
    if (!this.sandRig || !this.ctx) return;
    const rig = this.sandRig;
    this.sandRig = null;
    const t = this.ctx.currentTime;
    rig.fineGain.gain.setTargetAtTime(0.0001, t, 0.04);
    rig.bodyGain.gain.setTargetAtTime(0.0001, t, 0.04);
    setTimeout(() => {
      try { rig.fineSrc.stop(); rig.bodySrc.stop(); } catch (_) {}
    }, 200);
  }

  playSandBrush() {
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(0, 0.45);
    const n = ctx.createBufferSource();
    n.buffer = this.pinkBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1200, t);
    bp.frequency.linearRampToValueAtTime(2800, t + 0.18);
    bp.frequency.linearRampToValueAtTime(1100, t + 0.38);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(t, 0, 0.45);
  }

  playStoneSettle(pan = 0) {
    this.vibrate(14);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.4);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.exponentialRampToValueAtTime(64, t + 0.065);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  // ===========================
  // 6. ZIPPER & MAGNETIC SLIDER
  // ===========================
  playZipTooth(goingDown) {
    this.vibrate(5);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(-0.22, 0.3);
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (goingDown ? 3600 : 4400) + Math.random() * 550;
    bp.Q.value = 5.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.011);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(t, Math.random() * 2, 0.015);
  }

  playMagnetSnap(heavy = true) {
    this.vibrate(heavy ? 18 : 10);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(0.24, 0.45);

    // Neodymium ceramic-brass clack
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 920 : 1320, t);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 220 : 420, t + 0.026);
    g.gain.setValueAtTime(heavy ? 0.38 : 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.036);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(heavy ? 0.26 : 0.14, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.012);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(out);
    n.start(t, Math.random() * 2, 0.016);
  }

  // ===========================
  // 7. WATER DROPLET (Minnaert Bubble Resonance + Stereo Pan)
  // ===========================
  playWaterDrop(size = 1, pan = 0) {
    this.vibrate(8);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.78);

    const base = (480 + Math.random() * 240) / Math.max(0.7, Math.min(1.5, size));

    // Tiny surface impact splash
    const sp = ctx.createBufferSource();
    sp.buffer = this.noiseBuffer;
    const spBp = ctx.createBiquadFilter();
    spBp.type = 'bandpass';
    spBp.frequency.value = 2600;
    spBp.Q.value = 2.0;
    const spG = ctx.createGain();
    spG.gain.setValueAtTime(0.07, t);
    spG.gain.exponentialRampToValueAtTime(0.001, t + 0.012);
    sp.connect(spBp);
    spBp.connect(spG);
    spG.connect(out);
    sp.start(t, Math.random() * 2, 0.016);

    // Classic rising Minnaert air-bubble chirp
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * 0.68, t + 0.005);
    osc.frequency.exponentialRampToValueAtTime(base * 2.15, t + 0.075);
    g.gain.setValueAtTime(0.001, t + 0.005);
    g.gain.linearRampToValueAtTime(0.32, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.13);
    osc.connect(g);
    g.connect(out);
    osc.start(t + 0.005);
    osc.stop(t + 0.14);
  }

  playKoiSwirl(pan = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.72);
    const n = ctx.createBufferSource();
    n.buffer = this.pinkBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, t);
    bp.frequency.exponentialRampToValueAtTime(1650, t + 0.12);
    bp.frequency.exponentialRampToValueAtTime(480, t + 0.28);
    bp.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(t, Math.random() * 2, 0.32);
  }

  // ===========================
  // 8. POCKET KALIMBA & GLASS WIND CHIME
  // ===========================
  playKalimba(freq, chimeMode = false, pan = 0) {
    this.vibrate(9);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, chimeMode ? 0.9 : 0.68);

    const partials = chimeMode ? [1, 1.0025, 2.756, 5.404] : [1, 2.0, 2.98];
    const gains = chimeMode ? [0.18, 0.14, 0.12, 0.055] : [0.34, 0.11, 0.045];
    const decay = chimeMode ? 2.3 : 1.35;

    partials.forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(gains[idx], t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, t + decay / (idx * 0.9 + 1));
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + decay + 0.06);
    });

    // Warm mahogany box resonance thump (kalimba mode only)
    if (!chimeMode) {
      const box = ctx.createOscillator();
      const bg = ctx.createGain();
      box.type = 'sine';
      box.frequency.setValueAtTime(165, t);
      box.frequency.exponentialRampToValueAtTime(98, t + 0.045);
      bg.gain.setValueAtTime(0.14, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      box.connect(bg);
      bg.connect(out);
      box.start(t);
      box.stop(t + 0.06);
    }

    // Crisp thumbnail pluck
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = chimeMode ? 5200 : 3400;
    bp.Q.value = 3.0;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.09, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.012);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    n.start(t, Math.random() * 2, 0.018);
  }

  // ===========================
  // 9. CHROME BALL CLACK
  // ===========================
  playChromeClack(intensity = 1, pan = 0) {
    this.vibrate(Math.min(18, Math.round(7 + intensity * 9)));
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.55);
    const v = Math.max(0.15, Math.min(1, intensity));

    [2340, 4580, 7120].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 45, t);
      g.gain.setValueAtTime((idx === 0 ? 0.3 : idx === 1 ? 0.16 : 0.08) * v, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 0 ? 0.095 : 0.042));
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.11);
    });

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.28 * v, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.01);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(out);
    n.start(t, Math.random() * 2, 0.014);
  }

  // ===========================
  // 10. PAPER TEAR & FILM PEEL
  // ===========================
  startTear(material = 'paper') {
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled || this.tearRig) return;
    const out = this._out(0, 0.35);

    const src = ctx.createBufferSource();
    src.buffer = material === 'film' ? this.noiseBuffer : this.pinkBuffer;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = material === 'film' ? 4400 : 2100;
    bp.Q.value = material === 'film' ? 2.8 : 0.95;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(bp);
    bp.connect(gain);
    gain.connect(out);
    src.start();

    this.tearRig = { src, bp, gain, out };
  }

  updateTear(speedPx, material = 'paper') {
    if (!this.tearRig || !this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const c = Math.min(1, speedPx / 18);
    this.tearRig.gain.gain.setTargetAtTime(c * (material === 'film' ? 0.22 : 0.34), t, 0.016);
    const baseFreq = material === 'film' ? 3800 : 1650;
    this.tearRig.bp.frequency.setTargetAtTime(baseFreq + c * 2800 + Math.random() * 450, t, 0.018);

    // Micro fiber-rip / adhesive static crackles
    if (c > 0.25 && Math.random() < 0.45) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = (material === 'film' ? 6200 : 2900) + Math.random() * 1800;
      bp.Q.value = 3.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12 * c, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.012);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.tearRig.out);
      n.start(t, Math.random() * 2, 0.016);
      if (Math.random() < 0.4) this.vibrate(5);
    }
  }

  stopTear() {
    if (!this.tearRig || !this.ctx) return;
    const rig = this.tearRig;
    this.tearRig = null;
    rig.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
    setTimeout(() => { try { rig.src.stop(); } catch (_) {} }, 160);
  }

  // ===========================
  // 4-CHANNEL LIVING AMBIENT MIXER
  // ===========================
  _ensureAmbientChannel(name) {
    if (this.ambientChannels[name]) return this.ambientChannels[name];
    const ctx = this.ensureContext();
    if (!ctx) return null;

    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (name === 'brown') {
          last = (last + 0.018 * w) / 1.018;
          d[i] = last * 3.4;
        } else if (name === 'rain') {
          last = (last + 0.085 * w) / 1.085;
          d[i] = last * 1.45 + w * 0.13;
        } else if (name === 'fire') {
          last = (last + 0.014 * w) / 1.014;
          d[i] = last * 2.8;
        } else {
          last = (last + 0.04 * w) / 1.04;
          d[i] = last * 2.1;
        }
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = name === 'wind' ? 'bandpass' : 'lowpass';
    if (name === 'brown') filter.frequency.value = 320;
    else if (name === 'rain') filter.frequency.value = 1650;
    else if (name === 'fire') filter.frequency.value = 240;
    else { filter.frequency.value = 520; filter.Q.value = 1.6; }

    // Gentle LFO breathing on wind channel
    if (name === 'wind') {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 210;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
    }

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryBus);
    src.start();

    this.ambientChannels[name] = { src, filter, gain };
    return this.ambientChannels[name];
  }

  setAmbientLevel(name, level) {
    const val = Math.max(0, Math.min(1, level));
    this.ambientLevels[name] = val;
    if (val > 0) {
      const ch = this._ensureAmbientChannel(name);
      if (ch && this.ctx) {
        const scale = name === 'brown' ? 0.24 : name === 'rain' ? 0.15 : name === 'fire' ? 0.22 : 0.14;
        ch.gain.gain.setTargetAtTime(Math.max(0.0001, val * scale), this.ctx.currentTime, 0.14);
      }
    } else if (this.ambientChannels[name] && this.ctx) {
      this.ambientChannels[name].gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.14);
    }
    this._syncAmbientGenerators();
  }

  _syncAmbientGenerators() {
    // Stereo Campfire Crackles
    if (this.ambientLevels.fire > 0.05 && !this.fireCrackleTimer) {
      const nextFire = () => {
        if (this.ambientLevels.fire <= 0.05) { this.fireCrackleTimer = null; return; }
        if (this.enabled && this.ctx && this.ctx.state === 'running') {
          this._playFireCrackle(this.ambientLevels.fire);
        }
        this.fireCrackleTimer = setTimeout(nextFire, 120 + Math.random() * 480);
      };
      this.fireCrackleTimer = setTimeout(nextFire, 220);
    } else if (this.ambientLevels.fire <= 0.05 && this.fireCrackleTimer) {
      clearTimeout(this.fireCrackleTimer);
      this.fireCrackleTimer = null;
    }

    // Stereo Window Raindrop Patters
    if (this.ambientLevels.rain > 0.15 && !this.rainDropTimer) {
      const nextDrop = () => {
        if (this.ambientLevels.rain <= 0.15) { this.rainDropTimer = null; return; }
        if (this.enabled && this.ctx && this.ctx.state === 'running') {
          this._playRainWindowTap(this.ambientLevels.rain);
        }
        this.rainDropTimer = setTimeout(nextDrop, 180 + Math.random() * 620);
      };
      this.rainDropTimer = setTimeout(nextDrop, 300);
    } else if (this.ambientLevels.rain <= 0.15 && this.rainDropTimer) {
      clearTimeout(this.rainDropTimer);
      this.rainDropTimer = null;
    }
  }

  _playFireCrackle(level) {
    const t = this.ctx.currentTime;
    const out = this._out((Math.random() - 0.5) * 1.1, 0.35);
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400 + Math.random() * 3800;
    bp.Q.value = 3.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime((0.05 + Math.random() * 0.13) * level, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.011 + Math.random() * 0.014);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(t, Math.random() * 2, 0.03);
  }

  _playRainWindowTap(level) {
    const t = this.ctx.currentTime;
    const out = this._out((Math.random() - 0.5) * 1.3, 0.5);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const f = 900 + Math.random() * 900;
    osc.frequency.setValueAtTime(f * 0.8, t);
    osc.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.025);
    g.gain.setValueAtTime(0.028 * level, t);
    g.gain.exponentialRampToValueAtTime(0.0006, t + 0.035);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  getActiveAmbientCount() {
    return Object.values(this.ambientLevels).filter((v) => v > 0.02).length;
  }

  // ===========================
  // 13. CALLIGRAPHY BRUSH ON HANJI PAPER
  // ===========================
  startBrush() {
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled || this.brushRig) return;
    const out = this._out(0, 0.35);

    const src = ctx.createBufferSource();
    src.buffer = this.pinkBuffer;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(bp);
    bp.connect(gain);
    gain.connect(out);
    src.start();

    this.brushRig = { src, bp, gain };
  }

  updateBrush(speedPx, isWater = false) {
    if (!this.brushRig || !this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const c = Math.min(1, speedPx / 24);
    this.brushRig.gain.gain.setTargetAtTime(c * (isWater ? 0.14 : 0.21), t, 0.025);
    this.brushRig.bp.frequency.setTargetAtTime((isWater ? 1900 : 1150) + c * 1800, t, 0.03);
  }

  stopBrush() {
    if (!this.brushRig || !this.ctx) return;
    const rig = this.brushRig;
    this.brushRig = null;
    rig.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.045);
    setTimeout(() => { try { rig.src.stop(); } catch (_) {} }, 180);
  }

  // ===========================
  // 14. DICE BOUNCE & FELT TRAY CLATTER
  // ===========================
  playDiceHit(material = 'wood', intensity = 1, pan = 0, isDiceToDice = false) {
    if (intensity > 0.35) this.vibrate(Math.min(12, Math.round(4 + intensity * 7)));
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.48);
    const v = Math.max(0.12, Math.min(1, intensity));

    if (material === 'glass') {
      // Crystal glass clink
      [3400, 5850].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f + (Math.random() - 0.5) * 280, t);
        g.gain.setValueAtTime((idx === 0 ? 0.22 : 0.12) * v, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + (isDiceToDice ? 0.11 : 0.05));
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.12);
      });
    } else if (material === 'stone') {
      // Heavy marble clack
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const base = (isDiceToDice ? 1580 : 620) + Math.random() * 180;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.45, t + 0.024);
      g.gain.setValueAtTime(0.32 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.035);
    } else {
      // Warm hardwood dice on felt/walnut
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const base = (isDiceToDice ? 980 : 420) + Math.random() * 160;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.52, t + 0.028);
      g.gain.setValueAtTime(0.30 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.04);
    }

    // Short tactile impact transient
    const n = ctx.createBufferSource();
    n.buffer = this.pinkBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = material === 'glass' ? 4600 : material === 'stone' ? 2600 : 1450;
    bp.Q.value = 2.0;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.2 * v, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.015);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    n.start(t, Math.random() * 2, 0.02);
  }

  // ===========================
  // 15. HAND-CRANK MUSIC BOX (Steel Comb Tine + Tiny Brass Gear)
  // ===========================
  playMusicBoxNote(freq, pan = 0) {
    this.vibrate(5);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.78);

    // Sparkling music-box steel tine (pure fundamental + metallic high overtone)
    [1, 3.01, 6.24].forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : idx === 1 ? 0.08 : 0.03, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0006, t + (idx === 0 ? 1.65 : idx === 1 ? 0.45 : 0.14));
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 1.7);
    });

    // Subtle warm wooden music-box case resonance
    const box = ctx.createOscillator();
    const bg = ctx.createGain();
    box.type = 'sine';
    box.frequency.setValueAtTime(240, t);
    box.frequency.exponentialRampToValueAtTime(145, t + 0.05);
    bg.gain.setValueAtTime(0.08, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    box.connect(bg);
    bg.connect(out);
    box.start(t);
    box.stop(t + 0.065);

    // Subtle tiny pin-pluck transient
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 5400;
    bp.Q.value = 4.5;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.06, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.008);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    n.start(t, Math.random() * 2, 0.012);
  }

  playCrankGearTick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(0.15, 0.2);
    const n = ctx.createBufferSource();
    n.buffer = this.pinkBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600 + Math.random() * 500;
    bp.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.01);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(t, Math.random() * 2, 0.015);
  }

  // ===========================
  // 16. INTERACTIVE CAMPFIRE (Spark Pop & Log Drop)
  // ===========================
  playFireSpark(pan = 0, big = false) {
    this.vibrate(big ? 16 : 8);
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime;
    const out = this._out(pan, 0.45);

    if (big) {
      // Heavy wood log drop + flame whoosh
      const thud = ctx.createOscillator();
      const tg = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(140, t);
      thud.frequency.exponentialRampToValueAtTime(52, t + 0.09);
      tg.gain.setValueAtTime(0.42, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      thud.connect(tg);
      tg.connect(out);
      thud.start(t);
      thud.stop(t + 0.12);

      const whoosh = ctx.createBufferSource();
      whoosh.buffer = this.pinkBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(320, t);
      lp.frequency.exponentialRampToValueAtTime(1200, t + 0.12);
      lp.frequency.exponentialRampToValueAtTime(260, t + 0.36);
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.001, t);
      wg.gain.linearRampToValueAtTime(0.28, t + 0.08);
      wg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      whoosh.connect(lp);
      lp.connect(wg);
      wg.connect(out);
      whoosh.start(t, Math.random(), 0.42);
    }

    // Crisp multi-ember snap crackles
    const count = big ? 5 : 2;
    for (let i = 0; i < count; i++) {
      const off = i * 0.025 + Math.random() * 0.03;
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2800 + Math.random() * 3400;
      bp.Q.value = 3.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.26, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.015);
      n.connect(bp);
      bp.connect(g);
      g.connect(out);
      n.start(t + off, Math.random() * 2, 0.02);
    }
  }

  stopAllContinuous() {
    this.stopSandScrape();
    this.stopTear();
    this.stopBrush();
  }
}

window.fidgetSound = new FidgetSoundEngine();
