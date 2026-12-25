// Sound. Silent until the visitor asks for it. Every call is safe to make at any time, on or off.
//   audio.note(i, {when, long})   one of Dot's five notes, 0 to 4, lower as Dot grows
//   audio.play(name, {k, pan})    a one-off: plip, stretch, rip, clink, splash, punch, spark, coin, brush, bell, whoosh, crowd, ring
//   audio.bed(name)               the room's background, cross-faded: rain, city, wind, ward, office, crowd, water, station, loom, hall, none
// Extra cues: static, clunk, tear, drip, buzz. Extra bed: bunker.
// One for each journey that had none of its own: roll (change), hail (hail), stitch (stitch), palm (hands), fold (plane).
import { clamp, rng } from './maths.js';

const notes = [392, 466.16, 523.25, 349.23, 293.66];
const rooms = new Set(['rain', 'city', 'wind', 'ward', 'office', 'crowd', 'water', 'station', 'loom', 'hall', 'bunker']);
const tau = Math.PI * 2;
const finite = (n, fallback) => Number.isFinite(n) ? n : fallback;

// All scheduling uses the context clock. A voice owns every source it starts,
// including slow modulation, so changing rooms never leaves a fan running.
class Voice {
  constructor(mix, time, level, pan) {
    this.mix = mix; this.c = mix.context; this.at = time;
    this.bus = this.c.createGain(); this.bus.gain.value = level;
    this.sources = new Set();
    const stereo = this.c.createStereoPanner(); stereo.pan.value = clamp(pan, -1, 1);
    this.bus.connect(stereo).connect(mix.input);
    mix.voices.add(this);
  }
  start(source, at, duration) {
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      if (!this.sources.size) { this.bus.disconnect(); this.mix.voices.delete(this); }
    };
    source.start(at);
    if (duration) source.stop(at + duration);
  }
  stop(at, fade) {
    // Don't re-schedule a stopped one-shot into a longer life.
    if (this.stopping) return;
    this.stopping = true;
    this.bus.gain.setTargetAtTime(0, at, fade / 6);
    for (const source of this.sources) source.stop(at + fade);
  }
  envelope(delay, amplitude, length, rise) {
    const t = this.at + delay, node = this.c.createGain(), g = node.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(amplitude, t + rise);
    g.exponentialRampToValueAtTime(.00001, t + length);
    g.linearRampToValueAtTime(0, t + length + .008);
    node.connect(this.bus);
    return node;
  }
  tone(f, amp, length, delay = 0, end = f, rise = .003, wave = 'sine') {
    const osc = this.c.createOscillator(), t = this.at + delay;
    osc.type = wave; osc.frequency.setValueAtTime(f, t);
    if (end !== f) osc.frequency.exponentialRampToValueAtTime(end, t + length * .44);
    osc.connect(this.envelope(delay, amp, length, rise));
    this.start(osc, t, length + .012);
  }
  noise(hz, q, gain, delay = 0, length = 0, rise = .005, aim = hz, type = 'bandpass') {
    const c = this.c, source = c.createBufferSource(), filter = c.createBiquadFilter(), t = this.at + delay;
    source.buffer = this.mix.noise; source.loop = true;
    source.playbackRate.value = .83 + this.mix.random() * .36;
    filter.type = type; filter.Q.value = q;
    filter.frequency.setValueAtTime(hz, t);
    if (aim !== hz && length) filter.frequency.exponentialRampToValueAtTime(aim, t + length * .75);
    const out = length ? this.envelope(delay, gain, length, rise) : this.level(gain);
    source.connect(filter).connect(out);
    this.start(source, t, length ? length + .012 : 0);
    return filter;
  }
  level(value) {
    const n = this.c.createGain(); n.gain.value = value; n.connect(this.bus); return n;
  }
  mod(param, rate, depth) {
    const lfo = this.c.createOscillator(), gain = this.c.createGain();
    lfo.frequency.value = rate; gain.gain.value = depth;
    lfo.connect(gain).connect(param); this.start(lfo, this.at);
  }
  hum(hz, gain, beat, amount = .18) {
    const osc = this.c.createOscillator(), v = this.level(gain);
    osc.frequency.value = hz; osc.connect(v); this.start(osc, this.at);
    if (beat) this.mod(v.gain, beat, amount * gain);
  }
  // Sparse sounds can be looped much more cheaply than a JS event timer.
  // Make the gaps irrational multiples of the continuous hum and rain cycles.
  patter(kind, seconds, count, level) {
    const c = this.c, sr = c.sampleRate, r = this.mix.random;
    const buf = c.createBuffer(1, Math.ceil(seconds * sr), sr), samples = buf.getChannelData(0);
    for (let i = 0; i < count; i++) {
      const key = kind === 'loom' ? i % 2 : 0;
      const t = (i + (kind === 'loom' ? .08 : r() * .88)) * seconds / count;
      const offset = Math.floor(t * sr), amp = level * (.25 + r() * .75);
      const [hz, life, bend, dust] = {
        rain: [1250 + r() * 2800, .012, 2, .6],
        drop: [440 + r() * 250, .061, 2.8, .14],
        tin: [158 + r() * 18, .129, .91, .13],
        tick: [2310, .013, .79, .63],
        key: [320 + r() * 110, .031, .63, .53],
        coin: [1650 + r() * 600, .094, 1, .07],
        wood: [92 + 70 * r(), .093, .73, .14],
        loom: [key ? 276 : 135, .059, .73, key ? .22 : .47],
      }[kind];
      let phase = 0;
      for (let j = 0; j < life * sr * 6; j++) {
        const u = j / sr / life;
        phase += tau * hz * (1 + (bend - 1) * Math.min(1, u * .48)) / sr;
        const body = Math.sin(phase) + .41 * Math.sin(phase * 2.38) + dust * (r() * 2 - 1);
        samples[(offset + j) % samples.length] += amp * Math.min(1, j / 14) * Math.exp(-u) * body;
      }
    }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(this.bus); this.start(src, this.at);
  }
}

function ambience(v, name) {
  const drift = (hz, q, gain, rate, range) => v.mod(v.noise(hz, q, gain).frequency, rate, range);
  const mains = k => { v.hum(50.04, k, .18); v.hum(100.16, .42 * k, .53); v.hum(199.93, .13 * k, .091); };
  const street = () => { drift(128, .6, .057, .049, 51); drift(430, 1.1, .016, .132, 130); };
  switch (name) {
    case 'rain':
      street(); drift(2600, .62, .022, .09, 420);
      v.noise(7400, .8, .007); v.patter('rain', 4.13, 192, .009); v.patter('drop', 9.23, 7, .008); break;
    case 'city':
      street(); drift(2100, .7, .009, .12, 480); v.hum(73.43, .008, .057, .85);
      v.patter('rain', 5.71, 71, .005); v.patter('tick', 12.33, 5, .009); break;
    case 'wind':
      drift(140, .67, .095, .084, 68); drift(610, 4, .036, .127, 201);
      v.patter('tin', 9.43, 6, .012); break;
    case 'ward':
      mains(.005); drift(586, 1.6, .012, .21, 75); v.noise(2020, 1, .003); break;
    case 'office':
      mains(.009); drift(230, 1.5, .038, .31, 25); v.patter('key', 6.93, 24, .008);
      v.patter('tick', 11.17, 4, .011); break;
    case 'crowd':
      drift(290, 1.6, .092, .23, 51); drift(750, 2.1, .045, .173, 154);
      drift(1350, 2.5, .022, .29, 210); v.patter('wood', 7.83, 6, .014); break;
    case 'water':
      drift(410, .59, .039, .13, 135); drift(1610, 1.1, .012, .071, 412);
      v.patter('drop', 7.75, 19, .013); v.hum(46, .011, .17); break;
    case 'station':
      mains(.012); street(); v.patter('tick', 7.63, 5, .012); v.patter('rain', 5.74, 32, .006); break;
    case 'loom':
      mains(.009); drift(420, 1.9, .041, 1.51, 145); v.patter('loom', 5.29, 16, .018); break;
    case 'hall':
      drift(250, 1.3, .045, .14, 43); drift(735, 2, .019, .17, 148);
      v.patter('wood', 12.17, 5, .013); v.patter('coin', 6.41, 12, .011); break;
    case 'bunker':
      mains(.016); v.hum(34.6, .026, .09); v.hum(73.1, .013, 3.07, .44);
      drift(166, 1.8, .053, 3.07, 48); v.patter('drop', 11.14, 6, .006); break;
  }
}

function strike(v, name, r) {
  const impact = (hz, gain, duration) => {
    v.tone(hz, gain, duration); v.tone(hz * 1.467, gain * .52, duration * .64);
    v.tone(hz * 2.683, gain * .21, duration * .38); v.noise(4170, 1.1, gain, 0, .046, .001);
  };
  switch (name) {
    case 'plip': v.tone(386, .16, .37, 0, 1163); v.tone(182, .08, .14, 0, 95); break;
    case 'drip': v.tone(457, .107, .32, 0, 1240); v.tone(236, .047, .93, .026); v.tone(569, .023, .71, .04); break;
    case 'stretch':
      v.tone(94, .088, .87, 0, 285, .23, 'triangle'); v.noise(470, 8, .16, 0, .86, .25, 1430); break;
    case 'rip': case 'tear':
      for (let i = 0; i < 13; i++) v.noise((name === 'rip' ? 570 : 1700) + 1500 * r(), 1, .073, i * .016 + r() * .014, .13, .002, 340);
      v.tone(143, name === 'rip' ? .13 : .037, .31, .019, 44); break;
    case 'clink': impact(1243 + r() * 70, .084, .48); break;
    case 'coin':
      impact(1880 + r() * 144, .086, .66);
      for (let j = 1; j <= 4; j++) v.tone(2513 - j * 57, .042 / j, .21, .3 * (1 - .58 ** j)); break;
    case 'bell': impact(548, .13, 2.94); v.tone(552, .042, 2.51); break;
    case 'ring': impact(928, .113, 1.87); v.tone(1441, .057, 1.32, .117); break;
    case 'punch': v.tone(143, .284, .36, 0, 34); v.noise(426, .59, .34, 0, .31, .002, 96); v.noise(1830, .92, .093, 0, .08); break;
    case 'clunk': v.tone(113, .18, .52, 0, 76, .003, 'triangle'); v.noise(320, .5, .29, 0, .28); v.tone(418, .036, .29, .035); break;
    case 'splash':
      v.noise(780, .7, .24, 0, .87, .064, 2610); v.tone(142, .114, .39, 0, 61);
      for (let j = 0; j < 12; j++) v.tone(541 + r() * 820, .021, .154, r() * .56, 2100); break;
    case 'spark':
      for (let j = 0; j < 6; j++) v.noise(3100 + 2300 * r(), 2, .081, r() * .138, .038, .001); break;
    case 'brush': v.noise(990, 1, .107, 0, .76, .14, 3580); v.noise(442, .69, .123, .24, .64, .13, 210); break;
    case 'whoosh': v.noise(163, .78, .228, 0, 1, .32, 1720); v.tone(100, .083, .74, .023, 38, .29); break;
    case 'crowd': v.noise(426, 1.8, .25, 0, 2.13, .36, 701); v.noise(1280, 2.7, .108, .078, 1.97, .48, 752); break;
    case 'static': v.noise(2800, .74, .077, 0, .49, .017); v.noise(5030, 1, .058, .13, .23); break;
    case 'roll':                                                                     // small change running down a rail, then settling
      v.noise(1150, 3.2, .052, 0, 2.7, .3, 2050); v.noise(212, 1.4, .060, .05, 2.6, .4, 380);
      for (let j = 0, at = .08; j < 22; j++) { v.tone(1720 + r() * 900, .017 + .011 * r(), .10 + .07 * r(), at); at += .19 * (1 - j / 34) * (.7 + r() * .6); } break;
    case 'hail':                                                                     // ice on a tin roof, thick then thin
      v.noise(2650, .8, .030, 0, 1.9, .2, 1500);
      for (let j = 0; j < 30; j++) { const at = 1.75 * r() ** 1.5; v.tone(1900 + r() * 2100, .022, .034, at, 1500); if (j % 5 === 0) v.tone(205 + r() * 60, .046, .16, at + .004, 170, .002, 'triangle'); } break;
    case 'stitch':                                                                   // a needle going through, and the thread pulled after it, three times
      for (let j = 0; j < 3; j++) { v.noise(3400, 2, .085, j * .36, .035, .001); v.tone(236, .050, .07, j * .36, 150); v.noise(900 + j * 160, 5, .115, j * .36 + .05, .27, .08, 2500 + j * 300); } break;
    case 'palm':                                                                     // a hand closing round another
      v.noise(340, .8, .17, 0, .17, .02, 150); v.tone(88, .13, .34, .02, 58, .012); v.noise(1500, 1.2, .034, .10, .55, .20, 620); break;
    case 'fold':                                                                     // a crease run flat with a thumbnail, then the paper takes the air
      v.noise(4300, 1.4, .080, 0, .22, .02, 2600); v.noise(5200, 1.4, .070, .27, .20, .02, 3100); v.noise(520, .8, .15, .52, 1.15, .28, 1500);
      for (let j = 0; j < 7; j++) v.noise(1800 + 500 * r(), 1.6, .032, .62 + j * .085, .05, .008); break;
    case 'buzz': v.tone(99.5, .069, .76, 0, 101, .03, 'sawtooth'); v.tone(301, .021, .56, .04, 298, .028, 'triangle'); break;
  }
}

export class Audio {
  constructor() {
    this.on = false; this.size = 0; this.wanted = 'none';
    this.voices = new Set(); this.random = rng(523);
  }
  _connect(c) {
    this.context = c;
    this.noise = c.createBuffer(1, Math.ceil(c.sampleRate * 3.751), c.sampleRate);
    const channel = this.noise.getChannelData(0);
    for (let j = 0; j < channel.length; j++) channel[j] = this.random() * 2 - 1;
    const hp = this.input = c.createBiquadFilter(), limit = c.createDynamicsCompressor();
    hp.type = 'highpass'; hp.frequency.value = 21; hp.Q.value = .43;
    limit.threshold.value = -13; limit.knee.value = 5; limit.ratio.value = 18;
    limit.attack.value = .002; limit.release.value = .17;
    // Transparent below -8 dB. Bound even the transients inside the attack.
    const ceiling = c.createWaveShaper();
    ceiling.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = i / 2048 - 1, a = Math.abs(x);
      return a < .4 ? x : Math.sign(x) * (.4 + .39 * Math.tanh((a - .4) / .39));
    });
    this.output = c.createGain(); this.output.gain.value = 0;
    hp.connect(limit).connect(ceiling).connect(this.output).connect(c.destination);
  }
  toggle() {
    if (!this.context) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) return false;
      try { this._connect(new Context()); } catch { return false; }
    }
    const c = this.context, now = c.currentTime;
    this.on = !this.on;
    clearTimeout(this.sleep);
    if (this.on) {
      c.resume().catch(() => {});
      this.output.gain.setTargetAtTime(.74, now, .018);
      this.bed(this.wanted);
    } else {
      this.output.gain.setTargetAtTime(0, now, .009);
      for (const v of this.voices) v.stop(now, .08);
      this.active = null;
      this.sleep = setTimeout(() => { if (!this.on) c.suspend().catch(() => {}); }, 180);
    }
    return this.on;
  }
  note(i, { when = 0, long = false } = {}) {
    if (!this.on || !Number.isInteger(i) || i < 0 || i >= notes.length) return;
    const size = clamp(finite(this.size, 0)), hz = notes[i] * 2 ** (-3.27 * size);
    const voice = new Voice(this, this.context.currentTime + clamp(finite(when, 0), 0, 30), 1, (i - 2) * .072);
    const life = (long ? 3.63 : 1.94) * (1 + .31 * size);
    voice.tone(hz * 1.017, .136 + size * .072, life, 0, hz, .007 + size * .019);
    voice.tone(hz * 1.997, .051, life * .72, .009, hz * 2.006);
    voice.tone(hz * 2.708, .036, life * .48, .002);
    voice.tone(hz * 4.316, .018, life * .29, .004);
    voice.noise(2390 - size * 1480, 2, .041, 0, .118, .002);
  }
  play(name, { k = 1, pan = 0 } = {}) {
    if (!this.on || !(k > 0) || this.voices.size > 48) return;
    const v = new Voice(this, this.context.currentTime, clamp(finite(k, 1), 0, 2), finite(pan, 0));
    strike(v, name, this.random);
    if (!v.sources.size) { v.bus.disconnect(); this.voices.delete(v); }
  }
  bed(name) {
    this.wanted = rooms.has(name) ? name : 'none';
    if (!this.on || this.active?.name === this.wanted) return;
    const t = this.context.currentTime;
    this.active?.stop(t, 2.1); this.active = null;
    if (this.wanted === 'none') return;
    const voice = this.active = new Voice(this, t, 0, 0);
    voice.name = this.wanted;
    ambience(voice, this.wanted);
    voice.bus.gain.setTargetAtTime(1, t, .41);
  }
}
