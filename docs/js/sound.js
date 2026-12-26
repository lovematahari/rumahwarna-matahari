// Suara dibuat langsung oleh peramban (Web Audio), tanpa file: latar cozy yang terus bunyi, dan suara alat saat mewarnai.
export const AMBIENT = [['musik', 'Musik lembut'], ['hujan', 'Hujan'], ['api', 'Api unggun']];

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

// Suara alat: [jenis derau, frekuensi, ketajaman, keras, terus bunyi walau diam]
const TOOL = {
  pensil: ['gores', 3100, .8, .5], alkohol: ['halus', 1500, 1.1, .85], akrilik: ['halus', 1050, 1.2, .95], cat: ['halus', 620, .7, .8], airbrush: ['gores', 5200, .5, .2, 1],
  blend: ['halus', 480, .8, .8], hapus: ['gores', 850, 1.3, .7], hapusgaris: ['gores', 850, 1.3, .7], pena: ['gores', 4300, 1.4, .42],
};
export function brush(c, out) {
  const buf = {}, live = {};
  return {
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
      const t = c.currentTime, o = c.createOscillator(), g = gain(c, 0); chain(o, g, out);
      const [a, b, d, v] = kind === 'isi' ? [330, 760, .11, .3] : kind === 'gradasi' ? [260, 900, .3, .2] : [620, 380, .07, .22];     // isi: gelembung; pasang: ketukan kecil
      o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.setTargetAtTime(0, t + d * .5, d * .4); o.start(t); o.stop(t + d * 4);
    },
  };
}

// set: { bg, kind, fx, vol }. Peramban baru mengizinkan suara setelah layar disentuh, jadi wake() dipanggil dari ketukan.
export function createSound(set) {
  let c = null, master, bg = null, tool, active = false, timer = 0, sleepT = 0;
  const want = () => active && !document.hidden && (set.bg || set.fx);
  function endBg() { if (!bg) return; const b = bg; bg = null; clearInterval(timer); b.out.gain.setTargetAtTime(0, c.currentTime, .25); setTimeout(() => { b.stop(); b.out.disconnect(); }, 1500); }
  function startBg() {
    const out = gain(c, 0); out.connect(master); out.gain.setTargetAtTime(1, c.currentTime, .8);
    if (set.kind === 'musik') { const m = music(c, out), run = () => { m.skip(); m.fill(c.currentTime + 3); }; run(); timer = setInterval(run, 500); bg = { kind: set.kind, out, stop: m.stop }; }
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
  const fx = fn => { if (c && set.fx && active) fn(tool); };
  return { set, sync, active(on) { active = on; sync(); }, wake() { if (want() && c?.state !== 'running') sync(); }, start: t => fx(b => b.start(t)), move: v => fx(b => b.move(v)), stop: () => { if (c) tool.stop(); }, hit: k => fx(b => b.hit(k)), get state() { return { ctx: c?.state, bg: bg?.kind }; } };
}
