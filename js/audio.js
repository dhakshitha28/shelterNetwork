/* Shelter Network - Procedural Web Audio Synthesizer */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuf = null;
      this.windGain = null;
      this.windFilter = null;
      this.drawOsc = null;
      this.drawGain = null;
      this.muted = false;
      this.ready = false;
    }

    unlock() {
      if (this.ready) {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.42;
        this.master.connect(this.ctx.destination);

        // Noise buffer for storm wind & hazard sparks
        const len = this.ctx.sampleRate * 2;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        const windSrc = this.ctx.createBufferSource();
        windSrc.buffer = this.noiseBuf;
        windSrc.loop = true;

        this.windFilter = this.ctx.createBiquadFilter();
        this.windFilter.type = 'bandpass';
        this.windFilter.frequency.value = 340;
        this.windFilter.Q.value = 1.6;

        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0.0;

        windSrc.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.master);
        windSrc.start();

        // Soft continuous tone while actively drawing a path
        this.drawOsc = this.ctx.createOscillator();
        this.drawOsc.type = 'sine';
        this.drawOsc.frequency.value = 240;
        this.drawGain = this.ctx.createGain();
        this.drawGain.gain.value = 0.0;
        this.drawOsc.connect(this.drawGain);
        this.drawGain.connect(this.master);
        this.drawOsc.start();

        this.ready = true;
      } catch (e) {}
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
      }
      return this.muted;
    }

    updateWind(intensity) {
      if (!this.ready || !this.windGain) return;
      const t = this.ctx.currentTime;
      this.windGain.gain.setTargetAtTime(0.03 + intensity * 0.14, t, 0.18);
      this.windFilter.frequency.setTargetAtTime(280 + intensity * 460 + Math.sin(t * 0.6) * 55, t, 0.2);
    }

    setDrawTone(active, ratio, nearDanger) {
      if (!this.ready || !this.drawGain) return;
      const t = this.ctx.currentTime;
      if (!active) {
        this.drawGain.gain.setTargetAtTime(0, t, 0.04);
        return;
      }
      const freq = nearDanger ? 175 + Math.sin(t * 40) * 18 : 220 + Math.min(1, ratio) * 180;
      this.drawOsc.frequency.setTargetAtTime(freq, t, 0.04);
      this.drawGain.gain.setTargetAtTime(nearDanger ? 0.075 : 0.04, t, 0.04);
    }

    _tone(freq, dur, type, vol, slideTo, delay) {
      if (!this.ready || this.muted) return;
      const t0 = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol || 0.2, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    _noise(dur, freq, vol) {
      if (!this.ready || this.muted) return;
      const t0 = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(freq, t0);
      f.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.2, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t0, Math.random(), dur + 0.02);
    }

    startDraw() {
      this._tone(320, 0.07, 'sine', 0.1, 410);
    }

    connectShelter(step) {
      const base = [330, 392, 440, 493.88, 554.37, 659.25];
      const f = base[Math.min(base.length - 1, step || 0)];
      this._tone(f, 0.25, 'triangle', 0.16, f * 1.005);
      this._tone(f * 1.5, 0.3, 'sine', 0.12, f * 1.5, 0.05);
    }

    undo() {
      this._tone(310, 0.1, 'triangle', 0.11, 200);
    }

    bonusCache() {
      this._tone(587.33, 0.12, 'sine', 0.14, 784);
      this._tone(880, 0.22, 'triangle', 0.13, 1174, 0.06);
    }

    hazardHit() {
      this._tone(160, 0.26, 'sawtooth', 0.2, 62);
      this._noise(0.22, 950, 0.24);
    }

    tick(urgent) {
      this._tone(urgent ? 880 : 620, 0.05, 'triangle', urgent ? 0.1 : 0.06, urgent ? 720 : 540);
    }

    victory() {
      const notes = [329.63, 392.0, 493.88, 659.25, 783.99];
      notes.forEach((n, i) => {
        this._tone(n, 0.55, 'triangle', 0.15, n, i * 0.08);
      });
    }

    fail() {
      const notes = [293.66, 246.94, 207.65, 164.81];
      notes.forEach((n, i) => {
        this._tone(n, 0.45, 'sawtooth', 0.11, n * 0.94, i * 0.14);
      });
    }
  }

  global.SNP = global.SNP || {};
  global.SNP.Sound = SoundEngine;
})(window);
