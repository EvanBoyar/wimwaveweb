/* Turns sound into stripes. Nothing here touches the page, so it can be tested on its own. */
(function (root) {
  'use strict';
  const FS = 48000, AM_CARRIER = 0.42, AM_DEPTH = 0.95, BEACON = 0.5, FM_SWING = 5000, FM_LEVEL = 0.7, TURN = 2 * Math.PI;

  /* ---- where a signal can go ---- */

  /** A screen drawing [rate] lines a second can put a wave either side of every multiple of that rate. */
  function nearest(target, mode, rate) {
    const half = rate / 2, c = Math.round(target / rate), plans = [];
    const lo = mode === 'FM' ? 8300 : 5000, hi = half - lo;
    for (let n = Math.max(0, c - 1); n <= c + 1; n++) for (const side of n ? [1, -1] : [1]) {
      const offset = Math.min(hi, Math.max(lo, (target - n * rate) * side));
      plans.push({ mode, n, side, offset, hz: n * rate + side * offset });
    }
    // Halfway between multiples the wave meets its own mirror image and they add up, which suits AM. In FM they cancel.
    if (mode === 'AM') {
      const n = Math.max(0, Math.round(target / rate - 0.5));
      plans.push({ mode, n, side: 1, offset: half, hz: (n + 0.5) * rate });
    }
    return plans.reduce((a, b) => Math.abs(b.hz - target) < Math.abs(a.hz - target) ? b : a);
  }

  /** Strength in dB next to the beacon spot nearest 740 kHz. */
  function strength(hz, rate) {
    const held = f => { const x = Math.PI * f / rate; return Math.abs(Math.sin(x)) / x; };
    return 20 * Math.log10(Math.max(1e-4, held(hz) / held((Math.round(740e3 / rate - 0.5) + 0.5) * rate)));
  }

  /* A wave of [part] turns a line comes out at every multiple of the line rate, that far above and below it. So trying each
     part from none to a half reaches a radio wherever it is, without knowing its frequency or the screen's. */

  /** Everywhere in the AM band, in kHz, that a wave of [part] turns a line comes out. */
  function places(part, rate) {
    const out = [];
    for (let n = 0; n * rate < 1.8e6; n++) for (const side of [1, -1]) { const f = (n + side * part) * rate / 1000; if (f >= 530 && f <= 1710) out.push(f); }
    return out;
  }

  /** The line count that puts that wave on [khz], or 0 if no sensible count does. Screens leave a few percent of lines blank. */
  function countAt(khz, part, rows, refresh) {
    let best = 0, odds = 1;
    for (let n = 0; n < 60; n++) for (const side of [1, -1]) {
      const lines = khz * 1000 / (n + side * part) / refresh, blank = lines / rows - 1;
      if (blank > -0.01 && blank < 0.12 && Math.abs(blank - 0.025) < odds) { odds = Math.abs(blank - 0.025); best = lines; }
    }
    return best;
  }

  /** How far the search tone stands out of the sound around it, in dB. */
  const SEARCH = 990;
  function heard(x, fs) {
    const at = f => { let c = 0, s = 0; for (let i = 0; i < x.length; i++) { const w = 0.5 - 0.5 * Math.cos(TURN * i / x.length); c += w * x[i] * Math.cos(TURN * f * i / fs); s += w * x[i] * Math.sin(TURN * f * i / fs); } return c * c + s * s; };
    // The hum of the screen sits on multiples of 60 Hz. These fall between them, as the tone does.
    const around = [810, 870, 930, 1050, 1110, 1170].map(at).sort((a, b) => a - b);
    return 10 * Math.log10((at(SEARCH) + 1e-12) / ((around[2] + around[3]) / 2 + 1e-12));
  }

  /** The middle of a peak, from [count, dB] pairs. */
  function middle(list) {
    const top = Math.max(...list.map(x => x[1])), near = list.filter(x => x[1] > top - 10), w = near.map(x => x[1] - (top - 10));
    return near.reduce((a, x, i) => a + x[0] * w[i], 0) / w.reduce((a, b) => a + b, 0);
  }

  /**
   * The number of rows on the panel. Browsers round the screen's height, so of the counts that would round the same way
   * this takes the roundest, which is how panels are made.
   */
  function trueRows(height, ratio) {
    const exact = height * ratio;
    if (Math.abs(ratio - Math.round(ratio)) < 1e-6) return Math.round(exact);
    let best = Math.round(exact), score = -1;
    for (let n = Math.ceil(exact - ratio / 2); n < exact + ratio; n++) {
      const s = n % 8 === 0 ? 3 : n % 4 === 0 ? 2 : n % 2 === 0 ? 1 : 0;
      if (s > score) { score = s; best = n; }
    }
    return best;
  }

  /** Screens draw a whole, even number of lines. If the [known] count for this phone is about right, it is right. */
  const tidy = (n, known) => known && Math.abs(n / known - 1) < 0.007 ? known : 2 * Math.round(n / 2);

  /* ---- sound ---- */

  class Biquad {
    constructor(type, f, q) {
      const w = TURN * f / FS, c = Math.cos(w), al = Math.sin(w) / (2 * q), k = type === 'low' ? (1 - c) / 2 : (1 + c) / 2, a0 = 1 + al;
      this.b0 = k / a0; this.b1 = (type === 'low' ? 2 : -2) * k / a0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0; this.u = 0; this.v = 0;
    }
    run(x) { const y = this.b0 * x + this.u; this.u = this.b1 * x - this.a1 * y + this.v; this.v = this.b0 * x - this.a2 * y; return y; }
  }
  const chain = list => x => { for (const f of list) x = f.run(x); return x; };
  const low = f => [new Biquad('low', f, 0.541), new Biquad('low', f, 1.307)];

  /** Keeps quiet and loud sound at one level, lifting by at most 24 dB. */
  class Leveller {
    constructor() { this.peak = 0.05; }
    run(x) {
      const a = Math.abs(x);
      this.peak += (a - this.peak) * (a > this.peak ? 0.02 : 0.00004);
      return Math.max(-1, Math.min(1, x * Math.min(0.85 / Math.max(this.peak, 1e-6), 16)));
    }
  }

  /** The two-note test tone. */
  function tone() { let i = 0; return () => { const t = i++ / FS; return 0.4 * (Math.sin(TURN * 700 * t) + Math.sin(TURN * 1900 * t)); }; }

  /** The plain note the page listens for. */
  function searchTone() { let i = 0; return () => 0.9 * Math.sin(TURN * SEARCH * i++ / FS); }

  /** Two quick notes in turn, which nothing on the air sounds like. */
  function warble() { let i = 0, p = 0; return () => { p += TURN * (Math.floor(i++ / 7200) % 2 ? 1320 : 880) / FS; return 0.9 * Math.sin(p); }; }

  /* ---- pictures ---- */

  /**
   * Draws one picture per refresh. [rows] is how many lines the page controls and [lines] how many the screen really
   * draws, blank ones included. [next] gives the next sample at 48 kHz.
   */
  class Sender {
    constructor({ mode, plan, rows, lines, refresh, next, plain }) {
      Object.assign(this, { plan, rows, lines, refresh, next });
      this.fm = mode === 'FM';
      this.phase = 0; this.into = 1; this.was = 0; this.now = 0; this.last = 0;
      const shape = chain(this.fm ? [new Biquad('high', 250, 0.7), ...low(3000)] : [new Biquad('high', 120, 0.7), ...low(3400)]);
      const level = new Leveller(), tidy = chain(low(3100)), lift = FM_LEVEL * FS / (TURN * 1000);
      this.sample = plain ? () => this.next()
        : this.fm ? () => { const x = level.run(shape(this.next())); const d = Math.max(-1, Math.min(1, (x - this.last) * lift)); this.last = x; return tidy(d); }
          : () => level.run(shape(this.next()));
      this.carrier = plain ? BEACON : AM_CARRIER;
    }
    get rate() { return this.lines * this.refresh; }
    sound(step) {
      this.into += step;
      while (this.into >= 1) { this.into -= 1; this.was = this.now; this.now = this.sample(); }
      return this.was + (this.now - this.was) * this.into;
    }
    /** Fills [out] with 0 to 255, top line first. */
    draw(out) {
      const { rows, plan, fm } = this, rate = this.rate, step = FS / rate, turn = TURN * plan.offset / rate, swing = TURN * FM_SWING * plan.side / rate;
      const gap = this.lines - rows, edge = Math.min(gap / 2, rows * 0.05);
      // Halfway between multiples, the wave and its mirror image only add up while every picture starts on the same
      // stripe. Letting the phase drift there would fade the sound in and out many times a second.
      const locked = !fm && Math.abs(plan.offset / rate - 0.5) < 1e-6;
      let p = locked ? 0 : this.phase;
      for (let y = 0; y < rows; y++) {
        const s = this.sound(step);
        let a = 1;
        if (fm) p += turn + swing * s;
        else {
          // The screen goes quiet between pictures, which buzzes. Doubling the lines either side makes up for it.
          p += turn;
          a = this.carrier * (1 + AM_DEPTH * s);
          if (y < edge || y >= rows - edge) a = Math.min(1, 2 * a);
        }
        out[y] = 127.5 + 127.5 * a * Math.cos(p) + 0.5;
      }
      if (gap > 0) { const s = this.sound(step * gap); p += gap * (turn + (fm ? swing * s : 0)); }
      this.phase = p % TURN;
    }
  }

  /* ---- timing ---- */

  /** Counts refreshes from the browser's time stamps, and works out how many there are in a second. */
  class RefreshClock {
    constructor(guess) { this.period = guess ? 1000 / guess : 0; this.last = 0; this.recent = []; this.sum = 0; this.count = 0; this.spans = []; }
    get hz() { return this.count >= 120 ? this.count * 1000 / this.sum : 0; }
    /** Takes a time in milliseconds and says how many refreshes have passed since the one before. */
    add(t) {
      const was = this.last; this.last = t;
      if (!was) return 1;
      const d = t - was;
      if (d <= 0) return 0;
      this.recent.push(d); if (this.recent.length > 31) this.recent.shift();
      const mid = [...this.recent].sort((a, b) => a - b)[this.recent.length >> 1];
      // Phones change speed on their own, so start again when the gap settles somewhere new. Gaps that keep changing are
      // skipped pictures, not a new speed.
      const settled = this.recent.length > 20 && this.recent.filter(x => Math.abs(x / mid - 1) < 0.05).length > 0.9 * this.recent.length;
      if (!this.period || (settled && Math.abs(mid / this.period - 1) > 0.05)) { this.period = mid; this.spans = []; this.sum = this.count = 0; }
      const n = Math.max(1, Math.round(d / this.period));
      if (Math.abs(d - n * this.period) < 0.2 * this.period) {
        this.spans.push([d, n]); this.sum += d; this.count += n;
        if (this.spans.length > 600) { const [a, b] = this.spans.shift(); this.sum -= a; this.count -= b; }
      }
      return n;
    }
  }

  const api = { FS, trueRows, tidy, nearest, strength, places, countAt, heard, middle, tone, searchTone, warble, Sender, RefreshClock };
  if (typeof module !== 'undefined') module.exports = api; else root.Tx = api;
})(this);
