// Suara dibuat langsung oleh peramban (Web Audio), tanpa file: latar cozy yang terus bunyi, dan suara alat saat mewarnai.
export const SONGS = [['musik', 'Musik lembut'], ['lofi', 'Lo-fi santai'], ['bossa', 'Bossa kafe'], ['ceria', 'Ceria'], ['synth', 'Synth malam'], ['kotak', 'Kotak musik']];
export const NATURE = [['hujan', 'Hujan'], ['api', 'Api unggun']];

// Derau berulang tanpa bunyi klik: ujungnya dilebur ke awalnya
function loopBuffer(c, sec, fill, channels = 2) {
  const n = Math.floor(sec * c.sampleRate), f = Math.floor(.4 * c.sampleRate), b = c.createBuffer(channels, n, c.sampleRate);
  for (let ch = 0; ch < channels; ch++) {
    const d = new Float32Array(n + f); fill(d, c.sampleRate); const o = b.getChannelData(ch);
    for (let i = 0; i < n; i++) { const t = Math.min(1, i / f); o[i] = i < f ? d[i] * Math.sqrt(t) + d[n + i] * Math.sqrt(1 - t) : d[i]; }
  }
  return b;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const pink = d => { let a = 0, b = 0, e = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = .997 * a + w * .03; b = .963 * b + w * .09; e = .57 * e + w * .3; d[i] = (a * 2 + b + e + w * .06) * .35; } };
const FILL = {
  hujan(d, sr) {
    pink(d); for (let i = 0; i < d.length; i++) d[i] *= .45;
    for (let k = d.length / sr * 34; k > 0; k--) {      // tetes kecil di jendela
      const at = Math.floor(rnd(0, d.length - sr * .06)), f = rnd(900, 3400), g = rnd(.02, .11) * Math.random();
      for (let i = 0; i < sr * .05; i++) d[at + i] += Math.sin(6.283 * f * (1 + i / sr * 4) * i / sr) * Math.exp(-i / sr * 110) * g;
    }
  },
  api(d, sr) {
    let v = 0, slow = 0; for (let i = 0; i < d.length; i++) { v = .985 * v + (Math.random() * 2 - 1) * .05; slow = .99995 * slow + (Math.random() * 2 - 1) * .0012; d[i] = v * (.6 + Math.max(-.35, Math.min(.5, slow * 6))); }
    for (let k = d.length / sr * 9; k > 0; k--) {       // letupan kayu, sesekali beruntun
      const g = Math.random() ** 3 * .5 + .03; let at = Math.floor(rnd(0, d.length - sr * .2));
      for (let m = Math.random() < .25 ? 4 : 1; m > 0; m--, at += Math.floor(rnd(.01, .04) * sr)) { const z = rnd(250, 900); for (let i = 0; i < sr * .02; i++) d[at + i] += (Math.random() * 2 - 1) * Math.exp(-i / sr * z) * g; }
    }
  },
  gores(d, sr) { let s = 0; for (let i = 0; i < d.length; i++) { s += (Math.random() * 2 - 1 - s) * 260 / sr; d[i] = (Math.random() * 2 - 1) * Math.min(1, .2 + Math.abs(s) * 9) * .6; } },     // serat kertas
  halus: pink,
};
const filter = (c, type, f, q = .7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
const gain = (c, v) => { const n = c.createGain(); n.gain.value = v; return n; };
const chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n.at(-1); };

function noise(c, out, kind, level) {
  const s = c.createBufferSource(); s.buffer = loopBuffer(c, kind === 'api' ? 13 : 9, FILL[kind]); s.loop = true;
  chain(s, filter(c, 'highpass', kind === 'api' ? 60 : 250), filter(c, 'lowpass', kind === 'api' ? 7500 : 5200), gain(c, level), out); s.start(); return () => s.stop();
}
// Musik: empat akor pelan dan petikan mirip kalimba yang dipilih acak, jadi tidak pernah terasa berulang
const HZ = m => 440 * 2 ** ((m - 69) / 12);
const CHORDS = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 53, 57, 64], [43, 50, 57, 59]], NOTES = [60, 62, 64, 67, 69, 72, 74, 76, 79];
export function music(c, out) {
  const len = 2.6, n = Math.floor(c.sampleRate * len), ir = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let v = 0; for (let i = 0; i < n; i++) { v += (Math.random() * 2 - 1 - v) * .35; d[i] = v * (1 - i / n) ** 3; } }
  const room = c.createConvolver(); room.buffer = ir; const wet = gain(c, .5), dry = gain(c, .8), warm = filter(c, 'lowpass', 2600); warm.connect(dry); chain(warm, room, wet); dry.connect(out); wet.connect(out);
  const stopRain = noise(c, out, 'hujan', .1), beat = 60 / 66; let at = c.currentTime + .1, step = 0, note = 4;
  const tone = (f, t, a, hold, end, v, type = 'sine') => { const o = c.createOscillator(), g = gain(c, 0); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + hold, end); chain(o, g, warm); o.start(t); o.stop(t + hold + end * 7); };
  const pluck = (m, t, v) => { tone(HZ(m), t, .006, .01, .42, v); tone(HZ(m) * 2, t, .004, .01, .16, v * .28); tone(HZ(m) * 5.4, t, .002, .004, .03, v * .1); };
  const fill = until => { while (at < until) {
    const chord = CHORDS[Math.floor(step / 8) % 4], s = step % 8;
    if (!s) chord.forEach((m, i) => { tone(HZ(m) * 1.002, at + i * .04, 1.1, beat * 5, 1.1, i ? .05 : .085, 'triangle'); tone(HZ(m) * .998, at + i * .04, 1.3, beat * 5, 1.1, .035); });
    if (s === 0 || Math.random() < [0, .3, .62, .35, .7, .3, .55, .25][s]) { note = Math.max(0, Math.min(NOTES.length - 1, note + Math.round(rnd(-2.4, 2.4)))); let m = NOTES[note]; if (!s) m = chord[3] + 12; pluck(m, at + rnd(0, .025), rnd(.1, .17)); if (Math.random() < .14) pluck(m + 7 > 79 ? m - 5 : m + 7, at + beat / 2, .07); }
    at += beat; step++;
  } };
  return { fill, stop: stopRain, skip: () => { if (at < c.currentTime) at = c.currentTime + .1; } };
}

// Lagu berirama. Nada akor dan bas dalam nomor MIDI; satu langkah = 1/16 (bar = 16 langkah, waltz 12).
// Melodinya disusun seperti lagu: frasa A A B A, diganti setiap 8 bar, dan nada di ketukan kuat selalu nada akornya.
const STYLE = {
  lofi: { bpm: 78, swing: .16, bar: 16, vol: .56, scale: [60, 62, 64, 67, 69, 72, 74, 76], chords: [[38, 53, 57, 60, 64], [43, 53, 57, 59, 64], [36, 52, 55, 59, 62], [45, 55, 59, 60, 64]], rhythm: [[0, 6, 10], [2, 6, 8, 14], [0, 3, 6, 12], [4, 7, 10]],
    play(k, s, t, ch, x) {
      if (s === 0 || s === 10) ch.slice(1).forEach((m, i) => k.keys(m, t + i * .012, s ? .05 : .075, s ? .5 : 1.1)); if (s === 0 || s === 7 || s === 10) k.bass(ch[0], t, s === 7 ? .16 : .24, .32);
      if (x.drums) { if (s === 0 || s === 7 || s === 10) k.kick(t, .5); if (s === 4 || s === 12) k.snare(t + .012, .2); if (s % 2 === 0) k.hat(t, s % 4 ? .075 : .045); if (s === 15 && x.last) k.snare(t, .08); }
    }, lead: (k, m, t) => k.keys(m, t, .11, .45) },
  bossa: { bpm: 66, swing: 0, bar: 16, vol: .7, scale: [62, 64, 65, 67, 69, 71, 72, 74, 76], chords: [[36, 52, 55, 59, 64], [45, 55, 61, 64, 67], [38, 53, 57, 60, 65], [43, 53, 59, 62, 64]], rhythm: [[0, 3, 6, 10], [2, 4, 8, 11], [0, 6, 8], [3, 6, 10, 12, 14]],
    play(k, s, t, ch, x) {
      if ([0, 3, 6, 10, 12].includes(s)) ch.slice(1).forEach((m, i) => k.string(m, t + i * .006, .15, 1)); if (s === 0 || s === 8) k.bass(ch[0], t, .24, .4); if (s === 6 || s === 14) k.bass(ch[0] + 7, t, .17, .16);
      if (x.drums) { k.hat(t, s % 4 === 0 ? .04 : .02, .035); if ([0, 3, 6, 10, 13].includes(s)) k.rim(t, .11); if (s === 0 || s === 8) k.kick(t, .22); }
    }, lead: (k, m, t) => k.keys(m, t, .12, .5) },
  ceria: { bpm: 104, swing: .06, bar: 16, vol: .7, scale: [67, 69, 72, 74, 76, 79, 81], chords: [[36, 60, 64, 67, 72], [43, 62, 67, 71, 74], [45, 60, 64, 69, 72], [41, 60, 65, 69, 72]], rhythm: [[0, 4, 6, 8], [0, 2, 4, 8, 12], [4, 6, 8, 12, 14], [0, 6, 8, 14]],
    play(k, s, t, ch, x) {
      const up = [6, 10, 14].includes(s); if ([0, 4, 8, 12].includes(s) || up) (up ? ch.slice(2).reverse() : ch.slice(1)).forEach((m, i) => k.string(m, t + i * .011, up ? .09 : .13, .5)); if (s === 0 || s === 8) k.bass(ch[0] + (s ? 7 : 0), t, .24, .2);
      if (x.drums) { if (s === 0 || s === 8 || s === 6) k.kick(t, s === 6 ? .22 : .42); if (s === 4 || s === 12) k.clap(t, .16); if (s % 2 === 0) k.hat(t, s % 4 ? .06 : .03, .03); }
    }, lead: (k, m, t) => k.bell(m, t, .1, .3) },
  synth: { bpm: 94, swing: 0, bar: 16, vol: .75, scale: [64, 67, 69, 72, 74, 76, 79], chords: [[33, 57, 60, 64, 69], [41, 53, 57, 60, 65], [36, 55, 60, 64, 67], [43, 55, 59, 62, 67]], rhythm: [[0, 6, 12], [0, 4, 10], [2, 8, 14], [0, 8]],
    play(k, s, t, ch, x) {
      if (s === 0) ch.slice(1).forEach(m => k.pad(m, t, .03, x.len * 16)); if (s % 2 === 0) k.saw(ch[0], t, .13, .14); k.pluck(ch[1 + [0, 1, 2, 3, 2, 1, 3, 2][s % 8]] + 12, t, s % 4 ? .035 : .055);
      if (x.drums) { if (s % 4 === 0) k.kick(t, .42); if (s === 4 || s === 12) k.clap(t, .12); if (s % 4 === 2) k.hat(t, .06, .05); }
    }, lead: (k, m, t) => { k.keys(m, t, .09, .8); k.keys(m, t + .48, .035, .6); } },
  kotak: { bpm: 92, swing: 0, bar: 12, vol: .9, scale: [72, 74, 76, 79, 81, 84, 86], chords: [[48, 60, 64, 67, 72], [45, 60, 64, 69, 72], [41, 60, 65, 69, 72], [43, 59, 62, 67, 74]], rhythm: [[0, 4, 8], [0, 6, 8, 10], [0, 8], [0, 4, 6, 8]],
    play(k, s, t, ch) { if (s === 0) k.bell(ch[0] + 12, t, .13, .9); if (s === 4 || s === 8) { k.bell(ch[2], t, .06, .5); k.bell(ch[3], t + .01, .06, .5); } if (s === 10) k.bell(ch[4], t, .03, .4); }, lead: (k, m, t) => k.bell(m, t, .15, .9) },
};
function band(c, out) {      // alat musiknya
  const warm = filter(c, 'lowpass', 3400), n = c.sampleRate, white = c.createBuffer(1, n, n), w = white.getChannelData(0), strings = new Map(); for (let i = 0; i < n; i++) w[i] = Math.random() * 2 - 1;
  const ir = c.createBuffer(2, n * 1.6, n); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let v = 0; for (let i = 0; i < d.length; i++) { v += (Math.random() * 2 - 1 - v) * .4; d[i] = v * (1 - i / d.length) ** 3.5; } }
  const room = c.createConvolver(); room.buffer = ir; warm.connect(out); chain(warm, room, gain(c, .28), out);
  const env = (t, v, a, d) => { const g = gain(c, 0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + a, d); return g; };
  const osc = (type, f, t, v, a, d, to = warm) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; chain(o, env(t, v, a, d), to); o.start(t); o.stop(t + a + d * 6); return o; };
  const hiss = (t, v, d, type, f, q) => { const s = c.createBufferSource(); s.buffer = white; chain(s, filter(c, type, f, q), env(t, v, .001, d), out); s.start(t, Math.random() * .5); s.stop(t + d * 6); };
  const string = m => {      // petikan senar (Karplus-Strong), dihitung sekali untuk tiap nada
    if (strings.has(m)) return strings.get(m); const p = n / HZ(m), L = Math.floor(p - .5), b = c.createBuffer(1, Math.floor(n * 1.4), n), d = b.getChannelData(0); let v = 0;
    for (let i = 0; i < L; i++) { v += (Math.random() * 2 - 1 - v) * .45; d[i] = v; } const mean = d.subarray(0, L).reduce((q, u) => q + u, 0) / L; for (let i = 0; i < L; i++) d[i] -= mean; for (let i = L; i < d.length; i++) d[i] = (d[i - L] + (i > L ? d[i - L - 1] : 0)) * .4975;
    let top = 0; for (const q of d) top = Math.max(top, Math.abs(q)); for (let i = 0; i < d.length; i++) d[i] = d[i] / top * Math.min(1, (d.length - i) / 4000); b.tune = p / (L + .5); strings.set(m, b); return b;
  };
  return {
    keys(m, t, v, d) { osc('sine', HZ(m), t, v, .006, d); osc('sine', HZ(m) * 2.001, t, v * .22, .003, d * .35); osc('sine', HZ(m) * 1.003, t, v * .35, .01, d * .8); },
    bell(m, t, v, d) { osc('sine', HZ(m), t, v, .002, d * .5); osc('sine', HZ(m) * 3.01, t, v * .16, .001, d * .14); osc('sine', HZ(m) * 5.42, t, v * .06, .001, d * .05); },
    bass(m, t, v, d) { osc('sine', HZ(m), t, v, .01, d); osc('triangle', HZ(m), t, v * .4, .01, d * .6); },
    saw(m, t, v, d) { const f = filter(c, 'lowpass', 420, 2); f.connect(warm); osc('sawtooth', HZ(m), t, v, .006, d, f); },
    pluck(m, t, v) { osc('triangle', HZ(m), t, v, .004, .11); osc('square', HZ(m), t, v * .18, .004, .05); },
    pad(m, t, v, len) { const f = filter(c, 'lowpass', 1100), g = gain(c, 0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .5); g.gain.setTargetAtTime(0, t + len * .85, .35); chain(f, g, warm); for (const x of [.996, 1.004]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = HZ(m) * x; o.connect(f); o.start(t); o.stop(t + len + 2); } },
    string(m, t, v, d) { const b = string(m), s = c.createBufferSource(), g = gain(c, v); s.buffer = b; s.playbackRate.value = 1 / b.tune; g.gain.setTargetAtTime(0, t + d * .3, d * .3); chain(s, g, warm); s.start(t); s.stop(t + 1.5); },
    kick(t, v) { const o = osc('sine', 120, t, v, .002, .09, out); o.frequency.setValueAtTime(125, t); o.frequency.exponentialRampToValueAtTime(46, t + .11); },
    snare(t, v) { hiss(t, v, .055, 'bandpass', 1900, .6); osc('triangle', 190, t, v * .6, .001, .04, out); },
    clap(t, v) { for (const [d, k] of [[0, .6], [.011, .7], [.024, 1]]) hiss(t + d, v * k, d === .024 ? .06 : .008, 'bandpass', 1500, .9); },
    hat(t, v, d = .022) { hiss(t, v, d, 'highpass', 7200, .5); }, rim(t, v) { osc('triangle', 1650, t, v, .001, .012, out); osc('sine', 820, t, v * .7, .001, .016, out); },
  };
}
export function song(c, out, name) {
  const S = STYLE[name], mix = gain(c, S.vol), k = band(c, mix), len = 60 / S.bpm / 4; mix.connect(out); const stopNoise = name === 'lofi' ? noise(c, out, 'hujan', .14) : () => {};
  const pick = a => a[Math.floor(Math.random() * a.length)], phrase = () => { let n = Math.floor(rnd(1, S.scale.length - 1)); return pick(S.rhythm).map(s => { n = Math.max(0, Math.min(S.scale.length - 1, n + pick([-2, -1, -1, 0, 1, 1, 2]))); return [s, n]; }); };
  let at = c.currentTime + .1, step = 0, A, B;
  const near = (m, ch) => { let best = m, d = 99; for (const q of ch.slice(1)) for (let v = q % 12 + 48; v < 96; v += 12) if (Math.abs(v - m) < d) { d = Math.abs(v - m); best = v; } return best; };
  return {
    fill(until) {
      while (at < until) {
        const bar = Math.floor(step / S.bar), s = step % S.bar, b8 = bar % 8; if (b8 === 0 && s === 0) { A = phrase(); B = phrase(); }
        const ch = S.chords[bar % 4], t = at + (s % 2 ? S.swing * len * 2 : 0), rest = bar % 16 > 13;      // dua bar terakhir tanpa drum dan melodi, supaya lagunya bernapas
        S.play(k, s, t, ch, { drums: bar > 1 && !rest, last: b8 === 7, len });
        if (bar > 1 && !rest) for (const [q, n] of [A, A, B, A][bar % 4]) if (q === s) S.lead(k, s % 4 ? S.scale[n] : near(S.scale[n], ch), t + rnd(0, .008));
        at += len; step++;
      }
    }, stop: stopNoise, skip() { if (at < c.currentTime) at = c.currentTime + .1; },
  };
}

// Suara alat: [jenis derau, frekuensi, ketajaman, keras, terus bunyi walau diam]
const TOOL = {
  pensil: ['gores', 3100, .8, .5], alkohol: ['halus', 1500, 1.1, .85], akrilik: ['halus', 1050, 1.2, .95], cat: ['halus', 620, .7, .8], airbrush: ['gores', 5200, .5, .2, 1],
  blend: ['halus', 480, .8, .8], hapus: ['gores', 850, 1.3, .7], hapusgaris: ['gores', 850, 1.3, .7], pena: ['gores', 4300, 1.4, .42], aduk: ['halus', 760, .6, 1.8],
};
export function brush(c, out) {
  const buf = {}, live = {};
  return {
    pour() {      // cat kental mengalir: desis rendah ditambah gelembung "gluk-gluk" yang makin naik nadanya
      const t = c.currentTime, s = c.createBufferSource(), lp = filter(c, 'lowpass', 900, .8), g = gain(c, 0); s.buffer = buf.halus ||= loopBuffer(c, 3, FILL.halus, 1); s.loop = true; chain(s, lp, g, out); s.start(t, rnd(0, 2)); s.stop(t + .9);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .07); g.gain.setValueAtTime(.3, t + .38); g.gain.setTargetAtTime(0, t + .42, .08); lp.frequency.setValueAtTime(650, t); lp.frequency.linearRampToValueAtTime(1500, t + .5);
      for (let i = 0; i < 6; i++) { const a = t + .05 + i * .075 + rnd(0, .02), o = c.createOscillator(), v = gain(c, 0), f = (210 + i * 34) * rnd(.9, 1.12); chain(o, v, out); o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f * 1.9, a + .07); v.gain.setValueAtTime(0, a); v.gain.linearRampToValueAtTime(.24, a + .008); v.gain.setTargetAtTime(0, a + .03, .022); o.start(a); o.stop(a + .25); }
    },
    start(tool) {
      const [kind, f, q, g, hold] = TOOL[tool] || TOOL.pena, s = c.createBufferSource(); this.stop();
      s.buffer = buf[kind] ||= loopBuffer(c, 3, FILL[kind], 1); s.loop = true; const bp = filter(c, 'bandpass', f, q), v = gain(c, 0); chain(s, bp, v, out); s.start(c.currentTime, rnd(0, 2.5));
      live.now = { s, bp, v, f, g, hold }; if (hold) v.gain.setTargetAtTime(g * .7, c.currentTime, .05);
    },
    move(speed) {      // speed: piksel layar per milidetik. Makin cepat makin keras; berhenti bergerak = hening
      const n = live.now; if (!n) return; const t = c.currentTime, k = Math.min(1, speed / 1.6) ** .6, g = n.v.gain;
      g.cancelScheduledValues(t); g.setTargetAtTime(n.g * (n.hold ? .7 + .3 * k : k), t, .025); if (!n.hold) g.setTargetAtTime(0, t + .09, .05);
      n.bp.frequency.setTargetAtTime(n.f * (.8 + .45 * k), t, .04);
    },
    stop() { const n = live.now; if (!n) return; live.now = null; const t = c.currentTime; n.v.gain.cancelScheduledValues(t); n.v.gain.setTargetAtTime(0, t, .035); n.s.stop(t + .4); },
    hit(kind) {
      if (kind === 'tuang') return this.pour(); if (kind === 'menang') { [523, 659, 784, 1047].forEach((f, i) => { const t = c.currentTime + i * .09, o = c.createOscillator(), g = gain(c, 0); o.type = 'triangle'; o.frequency.value = f; chain(o, g, out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + .01); g.gain.setTargetAtTime(0, t + .06, .12); o.start(t); o.stop(t + .9); }); return; }
      const t = c.currentTime, o = c.createOscillator(), g = gain(c, 0); chain(o, g, out);
      const [a, b, d, v] = kind === 'isi' ? [330, 760, .11, .3] : kind === 'gradasi' ? [260, 900, .3, .2] : [620, 380, .07, .22];     // isi: gelembung; pasang: ketukan kecil
      o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.setTargetAtTime(0, t + d * .5, d * .4); o.start(t); o.stop(t + d * 4);
    },
  };
}

// set: { bg, kind, fx, vol }. Peramban baru mengizinkan suara setelah layar disentuh, jadi wake() dipanggil dari ketukan.
// Lagu utuh untuk video: dirender lebih cepat dari waktu nyata, keras suaranya disamakan, lalu memudar di akhir.
const tapes = new Map();
export async function soundtrack(name, sec) {
  let t = tapes.get(name); if (!t || t.sec < sec) { t = { sec: Math.max(sec, 20) }; const c = new OfflineAudioContext(2, Math.ceil(t.sec * 48000), 48000), m = STYLE[name] ? song(c, c.destination, name) : music(c, c.destination); m.fill(t.sec); t.buf = c.startRendering(); t.buf.catch(() => tapes.delete(name)); tapes.set(name, t); }
  const b = await t.buf, n = Math.round(sec * b.sampleRate), o = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: b.sampleRate }), ch = [0, 1].map(k => b.getChannelData(k).slice(0, n)); let top = .05; for (const d of ch) for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i]));
  const g = .85 / top, a = b.sampleRate * .04, z = b.sampleRate * 1.8; ch.forEach((d, k) => { for (let i = 0; i < n; i++) d[i] *= g * Math.min(1, i / a, (n - i) / z); o.copyToChannel(d, k); }); return o;
}

export function createSound(set) {
  let c = null, master, bg = null, tool, active = false, timer = 0, sleepT = 0;
  const effects = () => active === 'game' ? set.gfx : set.fx;      // game punya pilihan efek sendiri
  const want = () => active && !document.hidden && (set.bg || effects());
  function endBg() { if (!bg) return; const b = bg; bg = null; clearInterval(timer); b.out.gain.setTargetAtTime(0, c.currentTime, .25); setTimeout(() => { b.stop(); b.out.disconnect(); }, 1500); }
  function startBg() {
    const out = gain(c, 0); out.connect(master); out.gain.setTargetAtTime(1, c.currentTime, .8);
    if (set.kind === 'musik' || STYLE[set.kind]) { const m = STYLE[set.kind] ? song(c, out, set.kind) : music(c, out), run = () => { m.skip(); m.fill(c.currentTime + 3); }; run(); timer = setInterval(run, 500); bg = { kind: set.kind, out, stop: m.stop }; }
    else bg = { kind: set.kind, out, stop: noise(c, out, set.kind, set.kind === 'api' ? .9 : 1.5) };
  }
  function sync() {
    clearTimeout(sleepT);
    if (!want()) { if (c) { tool.stop(); if (!active || !set.bg) endBg(); if (document.hidden) c.suspend(); else sleepT = setTimeout(() => c.suspend(), 1600); } return; }
    if (!c) {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return; c = new A(); const lim = c.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 8; master = gain(c, 0); chain(master, lim, c.destination); tool = brush(c, master);
    }
    if (c.state !== 'running') c.resume().catch(() => {});
    master.gain.setTargetAtTime((set.vol / 100) ** 1.6 * 1.3, c.currentTime, .05);
    if (bg && (!set.bg || bg.kind !== set.kind)) endBg(); if (set.bg && !bg) startBg();
  }
  document.addEventListener('visibilitychange', sync);
  const fx = fn => { if (c && active && effects()) fn(tool); };
  return { set, sync, active(on) { active = on; sync(); }, wake() { if (want() && c?.state !== 'running') sync(); }, start: t => fx(b => b.start(t)), move: v => fx(b => b.move(v)), stop: () => { if (c) tool.stop(); }, hit: k => fx(b => b.hit(k)), get state() { return { ctx: c?.state, bg: bg?.kind }; } };
}
