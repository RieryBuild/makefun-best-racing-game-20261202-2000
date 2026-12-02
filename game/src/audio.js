// FROZEN LIGHTHOUSE GP — audio.js
// Procedural sound only: a WebAudio engine hum pitched by speed, a
// filtered-noise skid when the tyres slide, and countdown beeps. No audio
// files, no network — everything is synthesised at run time.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx || started) return;
    started = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      // Skid: looped white noise through a band-pass.
      const len = ctx.sampleRate * 1;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = buf;
      skidSrc.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1100;
      band.Q.value = 0.8;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSrc.start();
    } catch {
      ctx = null;
    }
  }

  function beep(freq, dur, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') void ctx.resume(); },
    update(speed, skid, racing) {
      if (!ctx || muted) return;
      const norm = Math.min(1, Math.abs(speed) / 560);
      engineOsc.frequency.value = 55 + norm * 165;
      engineGain.gain.value = racing ? 0.045 + norm * 0.05 : 0;
      skidGain.gain.value = racing ? skid * 0.09 : 0;
    },
    countdown(step) {
      // step 0,1,2 = red lights; 3 = GO.
      ensure();
      if (step < 3) beep(440, 0.16);
      else { beep(880, 0.4); }
    },
    toggleMute() {
      muted = !muted;
      if (ctx) {
        if (engineGain) engineGain.gain.value = 0;
        if (skidGain) skidGain.gain.value = 0;
      }
      return muted;
    },
    get muted() { return muted; },
  };
}
