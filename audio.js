/* ============================================================
   audio.js — مؤثرات صوتية مُولّدة بالكامل عبر Web Audio API
   لا يحتاج أي ملفات صوت خارجية.
   ============================================================ */
(function () {
  'use strict';

  var TT = window.TT || (window.TT = {});

  function AudioManager() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.enabled = true;
    this.ready = false;
  }

  AudioManager.prototype.init = function () {
    if (this.ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.enabled = false; return; }
    try {
      this.ctx = new AC();
    } catch (e) {
      this.enabled = false;
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this._buildNoise();
    this.ready = true;
  };

  AudioManager.prototype._buildNoise = function () {
    var sr = this.ctx.sampleRate;
    var len = Math.floor(sr * 0.6);
    var buf = this.ctx.createBuffer(1, len, sr);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / len * 0.35);
    }
    this.noise = buf;
  };

  AudioManager.prototype.resume = function () {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(function () {});
    }
  };

  AudioManager.prototype.setEnabled = function (v) {
    this.enabled = !!v;
    if (this.master) this.master.gain.value = this.enabled ? 0.5 : 0;
  };

  /* ---------- أدوات توليد ---------- */

  AudioManager.prototype._tone = function (freq, dur, vol, type, delay, glideTo) {
    if (!this.ready || !this.enabled) return;
    var ctx = this.ctx;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  };

  AudioManager.prototype._burst = function (dur, vol, filterType, freq, q, delay) {
    if (!this.ready || !this.enabled) return;
    var ctx = this.ctx;
    var t0 = ctx.currentTime + (delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 1;
    var f = ctx.createBiquadFilter();
    f.type = filterType || 'bandpass';
    f.frequency.setValueAtTime(freq, t0);
    f.Q.value = q || 1;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  };

  /* ---------- المؤثرات ---------- */

  // ضرب الكرة بالمضرب — قوة الضربة 0..1
  AudioManager.prototype.paddleHit = function (power) {
    power = Math.max(0, Math.min(1, power || 0.5));
    var f = 900 + power * 900;
    this._burst(0.035 + power * 0.02, 0.20 + power * 0.22, 'bandpass', 2200 + power * 1400, 0.9, 0);
    this._tone(f, 0.055 + power * 0.03, 0.12 + power * 0.16, 'triangle', 0, f * 0.55);
  };

  // ارتداد الكرة على الطاولة
  AudioManager.prototype.tableBounce = function (speed) {
    speed = Math.max(0, Math.min(1, (speed || 3) / 9));
    this._burst(0.045, 0.13 + speed * 0.12, 'bandpass', 620 + speed * 380, 1.4, 0);
    this._tone(300 + speed * 190, 0.06, 0.10 + speed * 0.10, 'sine', 0, 170 + speed * 90);
  };

  // اصطدام الكرة بالشبكة
  AudioManager.prototype.netHit = function () {
    this._burst(0.16, 0.16, 'lowpass', 700, 0.8, 0);
    this._tone(150, 0.14, 0.10, 'sawtooth', 0, 90);
  };

  // ضربات الكرة على الأرض (لا تُحتسب)
  AudioManager.prototype.floorBounce = function () {
    this._burst(0.07, 0.09, 'lowpass', 320, 0.8, 0);
  };

  // نقطة
  AudioManager.prototype.point = function (win) {
    var self = this;
    if (win) {
      self._tone(587.33, 0.13, 0.16, 'triangle', 0);
      self._tone(880.00, 0.16, 0.15, 'triangle', 0.10);
    } else {
      self._tone(349.23, 0.14, 0.14, 'triangle', 0);
      self._tone(233.08, 0.20, 0.13, 'triangle', 0.10);
    }
  };

  // إعادة نقطة (Let)
  AudioManager.prototype.let_ = function () {
    this._tone(660, 0.10, 0.11, 'sine', 0);
    this._tone(660, 0.10, 0.11, 'sine', 0.16);
  };

  // نهاية الشوط / المباراة
  AudioManager.prototype.win = function () {
    var n = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < n.length; i++) this._tone(n[i], 0.26, 0.16, 'triangle', i * 0.11);
    this._burst(0.5, 0.05, 'highpass', 3000, 0.7, 0.05);
  };

  AudioManager.prototype.lose = function () {
    var n = [440, 392, 329.63, 261.63];
    for (var i = 0; i < n.length; i++) this._tone(n[i], 0.30, 0.15, 'sine', i * 0.13);
  };

  AudioManager.prototype.click = function () {
    this._tone(880, 0.05, 0.07, 'square', 0, 1320);
  };

  TT.AudioManager = AudioManager;
})();
