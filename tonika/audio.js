// Tonika audio: every sound is made here with Web Audio, so there are no
// sample files. Drum voices, a simple 808, a reverb send, and a step
// scheduler that plays patterns slightly ahead on the audio clock.
const TonikaAudio = (() => {
  let ctx = null, bus = null, master = null, wetSend = null, noiseBuf = null;

  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.8;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 4;
      master.connect(comp).connect(ctx.destination);

      bus = ctx.createGain();
      bus.connect(master);

      const reverb = ctx.createConvolver();
      reverb.buffer = impulse(2.8);
      wetSend = ctx.createGain();
      wetSend.gain.value = 0;
      bus.connect(wetSend).connect(reverb).connect(master);

      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // Phones only allow sound after a tap: unlock on the first one.
  function unlockOnFirstTap() {
    const unlock = () => {
      ensure();
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination);
      s.start(0);
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }

  function impulse(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    return buf;
  }

  function env(g, t, peak, decay) {
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay);
  }

  function noise(t, decay, filterType, freq, peak, q) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    if (q) f.Q.value = q;
    const g = ctx.createGain();
    env(g, t, peak, decay);
    src.connect(f).connect(g).connect(bus);
    src.start(t);
    src.stop(t + decay + 0.05);
    return g;
  }

  const voices = {
    kick(t, v = 1) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      env(g, t, v, 0.42);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + 0.5);
    },
    snare(t, v = 1) {
      noise(t, 0.18, 'highpass', 1200, 0.7 * v);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(190, t);
      env(g, t, 0.5 * v, 0.09);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + 0.15);
    },
    clap(t, v = 1) {
      [0, 0.011, 0.022].forEach(dt => noise(t + dt, 0.03, 'bandpass', 1400, 0.6 * v, 1.2));
      noise(t + 0.03, 0.16, 'bandpass', 1400, 0.5 * v, 1.2);
    },
    hat(t, v = 1) { noise(t, 0.05, 'highpass', 7500, 0.35 * v); },
    openhat(t, v = 1) { noise(t, 0.32, 'highpass', 7000, 0.3 * v); },
    rim(t, v = 1) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = 820;
      env(g, t, 0.3 * v, 0.03);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + 0.06);
    },
    bass(t, v = 1, freq = 55) {
      const o = ctx.createOscillator();
      const shaper = ctx.createWaveShaper();
      const curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(2.2 * x); }
      shaper.curve = curve;
      const g = ctx.createGain();
      o.frequency.setValueAtTime(freq * 1.6, t);
      o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
      env(g, t, 0.9 * v, 0.9);
      o.connect(shaper).connect(g).connect(bus);
      o.start(t);
      o.stop(t + 1);
    },
  };

  function hit(name, when, vel) {
    ensure();
    const t = when ?? ctx.currentTime + 0.01;
    (voices[name] || voices.rim)(t, vel ?? 1);
  }

  function setWet(amount) {
    ensure();
    wetSend.gain.setTargetAtTime(amount, ctx.currentTime, 0.02);
  }

  // Step scheduler. getPattern() is read every step, so edits made while it
  // plays are heard at once. Odd 16ths are pushed late by `swing` (0–0.6).
  let timer = null, run = 0;
  function play({ getPattern, bpm = 90, swing = 0, loops = Infinity, steps = 16, wet = null, onStep, onEnd }) {
    stop();
    ensure();
    const myRun = ++run;
    if (wet !== null) setWet(wet);
    const stepDurNow = () => 60 / (typeof bpm === 'function' ? (bpm() || 90) : bpm) / 4;
    let step = 0, loop = 0;
    let next = ctx.currentTime + 0.06;
    timer = setInterval(() => {
      while (next < ctx.currentTime + 0.12) {
        const sw = typeof swing === 'function' ? swing() : swing;
        const stepDur = stepDurNow();
        const t = next + (step % 2 ? sw * stepDur : 0);
        const pat = getPattern();
        for (const lane in pat) {
          const s = pat[lane];
          if (s && (s.has ? s.has(step) : s.includes(step))) hit(lane, t);
        }
        const s0 = step;
        if (onStep) setTimeout(() => { if (run === myRun) onStep(s0); }, Math.max(0, (t - ctx.currentTime) * 1000));
        next += stepDur;
        step++;
        if (step >= steps) {
          step = 0;
          loop++;
          if (loop >= loops) {
            const endIn = (next - ctx.currentTime) * 1000;
            clearInterval(timer);
            timer = null;
            setTimeout(() => { if (run === myRun && onEnd) onEnd(); }, endIn);
            return;
          }
        }
      }
    }, 25);
  }

  function stop() {
    run++;
    if (timer) clearInterval(timer);
    timer = null;
  }

  return { ensure, unlockOnFirstTap, hit, play, stop, setWet, isPlaying: () => !!timer };
})();
