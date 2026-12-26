// Halaman game campur warna: tiru warna di kertas contoh, lalu kumpulkan poin.
import { createBowl } from './bowl.js';
import { POTS, blend, percent, points, samples, draw as pull, hint } from './mix.js';

const PRAISE = [
  [98, ['Sempurna! Matamu tajam banget', 'Luar biasa, persis sama!', 'Kamu jago banget meracik warna']], [90, ['Keren, hampir kembar!', 'Kamu pintar baca warna', 'Wah, tipis banget bedanya']], [78, ['Bagus! Tinggal sedikit lagi', 'Matamu makin terlatih', 'Mantap, sudah mirip']],
  [60, ['Lumayan mirip, arahnya sudah benar', 'Bagus, kamu sudah dekat']], [40, ['Berani mencoba itu keren', 'Sudah mulai kelihatan arahnya']], [0, ['Tidak apa-apa, tiap campuran itu latihan', 'Seniman hebat juga sering salah campur. Coba lagi, ya']],
];
const css = c => `rgb(${c.join()})`, pick = a => a[Math.floor(Math.random() * a.length)], num = n => n.toLocaleString('id-ID'), MAX = 20;

export function createGame({ $, el, mem, store, sound }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; const used = mem.get('gused', []).filter(i => i < samples().length); let goal = null, spin = 0, order = [], done = false, pouring = 0, round = 0, stirring = null, auto = 0, chain = Promise.resolve();
  // Tabungan poin. pend = poin yang belum tercatat di akun, jadi aman saat luring dan saat main sebelum masuk.
  const blank = () => ({ who: '', total: 0, best: 0, n: 0, pend: 0, pn: 0 }); let bank = { ...blank(), ...mem.get('game', {}) };
  const keep = () => { mem.set('game', bank); $('g-total').textContent = num(bank.total + bank.pend); $('g-best').textContent = bank.best + '%'; $('g-n').textContent = num(bank.n + bank.pn); };
  const sync = () => chain = chain.then(async () => {
    const who = store.user?.email || ''; if (!store.getGame) return;
    if (!who) { if (bank.who && !bank.pn) { bank = blank(); keep(); } return; }
    if (bank.who && bank.who !== who) bank = blank(); if (bank.who === who && !bank.pn && bank.fresh) return;
    const add = { p: bank.pend, n: bank.pn, best: bank.best }, c = await store.getGame(), next = { total: (+c?.total || 0) + add.p, n: (+c?.n || 0) + add.n, best: Math.max(+c?.best || 0, add.best) };
    if (add.n) await store.setGame(next); if ((store.user?.email || '') !== who) return;
    bank = { ...next, best: Math.max(next.best, bank.best), who, fresh: true, pend: bank.pend - add.p, pn: bank.pn - add.n }; keep();
  }).catch(() => {});      // gagal: poin tetap di pend dan dicoba lagi nanti

  const count = () => { const n = POTS.map(() => 0); for (const i of order) n[i]++; return n; };
  const pots = POTS.map(([name, c], i) => { const b = el('button', { className: 'pot', type: 'button' }, el('i'), el('b', { textContent: name }), el('em', { hidden: true })); b.style.setProperty('--c', css(c)); b.onclick = () => add(i, b); return b; }); $('g-pots').append(...pots);
  const brush = $('g-brush'), cv = $('g-mix'), bowl = createBowl(cv, { still: calm, onmix: () => draw() }), tint = c => brush.style.setProperty('--c', c ? css(c) : '#efe2c8');
  function draw() {
    const n = count(), full = order.length >= MAX, idle = !goal || spin > 0, busy = done || idle || pouring > 0, ready = order.length > 0 && bowl.mixed >= 1, m = Math.floor(bowl.mixed * 100);
    $('g-say').textContent = done || idle ? '' : !order.length ? 'Ketuk kaleng cat untuk menuangnya' : pouring ? 'Menuang…' : ready ? `Sudah rata, ${order.length} tetes${full ? '. Mangkuknya penuh' : ''}` : `Aduk dengan kuas: ${m}%`; $('g-bar').style.setProperty('--m', order.length ? bowl.mixed : 0);
    pots.forEach((b, i) => { const e = b.querySelector('em'); e.hidden = !n[i]; e.textContent = n[i]; b.disabled = done || idle || full; b.setAttribute('aria-label', `Tuang ${POTS[i][0]}, sekarang ${n[i]} tetes`); });
    $('g-undo').disabled = $('g-clear').disabled = busy || !order.length; $('g-go').disabled = busy || !ready; $('g-draw').hidden = !!goal; $('g-skip').disabled = done || idle; $('g-goal').classList.toggle('empty', !goal); $('g-goalsay').textContent = goal && !spin ? 'Tiru warna ini' : spin ? 'Mengocok warna…' : 'Klik untuk mulai'; $('g-stir').disabled = busy || !order.length || ready || auto > 0; cv.classList.toggle('ask', !busy && order.length > 0 && !ready);
  }
  function add(i, b) {      // kalengnya terangkat ke atas mangkuk, miring, lalu catnya mengalir
    if (done || !goal || spin || order.length >= MAX) return; order.push(i); const n = order.length, now = count(), to = blend(now), kinds = now.filter(Boolean).length, mark = round, land = () => { if (mark === round) bowl.pour(POTS[i][1], to, n, kinds); };
    if (calm) { sound.hit('tuang'); land(); draw(); return; } pouring++; draw();
    const can = b.querySelector('i'), a = can.getBoundingClientRect(), m = cv.getBoundingClientRect(), o = $('g-board').getBoundingClientRect(), fly = el('span', { className: 'pot fly' }, el('i')), jet = el('span', { className: 'jet' }); fly.style.cssText = `--c:${css(POTS[i][1])};width:${b.offsetWidth}px;left:${b.getBoundingClientRect().left - o.left}px;top:${a.top - o.top}px`; jet.style.cssText = `background:${css(POTS[i][1])};left:${m.left + m.width / 2 - o.left - 5}px;top:${m.top - o.top + 6}px;height:${m.height / 2 - 6}px`; $('g-board').append(jet, fly); can.style.visibility = 'hidden';
    const x = m.left + m.width / 2 + a.width * .62 - (a.left + a.width / 2), y = m.top - a.height * .55 - a.top, up = `translate(${x}px,${y}px)`; setTimeout(land, 470); setTimeout(() => sound.hit('tuang'), 330);
    jet.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)', offset: .3 }, { clipPath: 'inset(0 0 0 0)', offset: .65 }, { clipPath: 'inset(100% 0 0 0)' }], { duration: 480, delay: 330, fill: 'both' });
    const end = () => { fly.remove(); jet.remove(); can.style.visibility = ''; pouring--; draw(); }; fly.animate([{ transform: 'none' }, { transform: up + ' rotate(0)', offset: .32, easing: 'ease-in' }, { transform: up + ' rotate(-105deg)', offset: .45 }, { transform: up + ' rotate(-105deg)', offset: .68 }, { transform: up + ' rotate(0)', offset: .78, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 950, easing: 'ease-out' }).finished.then(end, end);
  }
  /* mengaduk */
  let last = 0;
  const hold = (x, y, lean = 0) => { brush.style.left = x * 100 + '%'; brush.style.top = y * 100 + '%'; brush.style.setProperty('--r', 24 + lean + 'deg'); }, rest = () => { hold(.8, .34, 42); brush.classList.remove('wet'); };
  const dip = (x, y, from) => { if (from) bowl.stir(...from, x, y); hold(x, y, from ? Math.max(-22, Math.min(22, (x - from[0]) * 260)) : 0); brush.classList.add('wet'); if (order.length && bowl.inside(x, y)) tint(bowl.at(x, y)); };
  const spot = e => { const b = cv.getBoundingClientRect(); let x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5; const d = Math.hypot(x, y); if (d > .46) { x *= .46 / d; y *= .46 / d; } return [x + .5, y + .5]; };
  cv.onpointerdown = e => { if (e.button || done || auto) return; cv.setPointerCapture(e.pointerId); stirring = spot(e); dip(...stirring); if (order.length) sound.start('aduk'); last = e.timeStamp; };
  cv.onpointermove = e => { if (!stirring || auto) { if (e.pointerType === 'mouse' && !auto && !done) hold(...spot(e)); return; } const from = stirring; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = spot(q); dip(...p, stirring); stirring = p; } sound.move(Math.hypot(stirring[0] - from[0], stirring[1] - from[1]) * cv.clientWidth / Math.max(4, Math.min(60, e.timeStamp - last))); last = e.timeStamp; };
  cv.onpointerup = cv.onpointercancel = e => { stirring = null; sound.stop(); brush.classList.remove('wet'); if (e.pointerType !== 'mouse') rest(); }; cv.onpointerleave = () => { if (!stirring && !auto) rest(); };
  $('g-stir').onclick = () => {      // aduk otomatis, juga untuk pemakai papan ketik
    let a = 0, p = [.5, .28]; const mark = round, turn = () => { for (let k = 0; k < (calm ? 400 : 2) && bowl.mixed < 1; k++) { a += .16; const q = [.5 + Math.sin(a) * .22 * (1 + Math.sin(a * .37) * .5), .5 - Math.cos(a) * .22 * (1 + Math.sin(a * .37) * .5)]; dip(...q, p); p = q; } if (bowl.mixed < 1 && mark === round && order.length) auto = requestAnimationFrame(turn); else { auto = 0; sound.stop(); rest(); draw(); } sound.move(1); }; sound.start('aduk'); auto = requestAnimationFrame(turn); draw();
  };
  function next() {      // warna-warna berkelebat dulu, makin pelan, lalu berhenti di contoh yang baru
    goal = pull(used, goal?.id ?? used.at(-1)); mem.set('gused', used); order = []; done = false; round++; bowl.set(null, 0); tint(null); rest(); $('g-res').hidden = true; $('g-play').hidden = false;
    const paper = $('g-goal'), show = c => paper.style.setProperty('--c', css(c)), stop = () => { spin = 0; show(goal.color); draw(); if (!calm) paper.animate([{ scale: 1 }, { scale: 1.09 }, { scale: 1 }], 300); }; clearTimeout(spin); if (calm) { stop(); return; }
    const all = samples(); let k = 0; const tick = () => { if (++k > 13) { stop(); return; } show(pick(all).color); spin = setTimeout(tick, 45 + k * k * .9); }; tick(); draw();
  }
  function confetti() {
    if (calm) return; const W = $('g-board').clientWidth;
    for (let i = 0; i < 34; i++) { const s = el('span', { className: 'conf' }); s.style.background = css(POTS[i % 5][1]); $('g-board').append(s); const x = W / 2 + (Math.random() - .5) * 120, dx = (Math.random() - .5) * W * .95; s.animate([{ transform: `translate(${x}px,130px) rotate(0)`, opacity: 1 }, { transform: `translate(${x + dx * .7}px,${10 + Math.random() * 60}px) rotate(300deg)`, opacity: 1, offset: .35 }, { transform: `translate(${x + dx}px,430px) rotate(900deg)`, opacity: 0 }], { duration: 1300 + Math.random() * 900, easing: 'ease-out' }).onfinish = () => s.remove(); }
  }
  function judge() {
    if (done || !order.length || pouring || bowl.mixed < 1) return; const mine = blend(count()), pct = percent(mine, goal.color), got = points(pct); done = true;
    bank.pend += got; bank.pn++; bank.best = Math.max(bank.best, pct); keep(); sync();
    const recipe = goal.n.map((v, i) => v ? `${v} ${POTS[i][0].toLowerCase()}` : '').filter(Boolean).join(' + ');
    $('g-title').textContent = pick(PRAISE.find(p => pct >= p[0])[1]); $('g-note').textContent = `${pct < 98 ? hint(mine, goal.color) : 'Bonus 50 poin karena nyaris sempurna!'} Resep contohnya: ${recipe}.`.trim();
    $('g-pair').style.setProperty('--a', css(goal.color)); $('g-pair').style.setProperty('--b', css(mine)); $('g-play').hidden = true; $('g-res').hidden = false; $('g-board').classList.add('done'); draw();
    const show = k => { $('g-pct').textContent = Math.round(pct * k) + '%'; $('g-got').textContent = `+${num(Math.round(got * k))} poin`; }; show(calm ? 1 : 0);
    if (!calm) { const t0 = performance.now(), mark = goal, run = t => { if (goal !== mark) return; const k = Math.min(1, Math.max(0, t - t0) / 800); show(1 - (1 - k) ** 3); if (k < 1) requestAnimationFrame(run); }; requestAnimationFrame(run); }
    if (pct >= 78) { confetti(); sound.hit('menang'); } else sound.hit('pasang'); $('g-next').focus({ preventScroll: true });
  }
  const redo = () => { round++; bowl.set(blend(count()), order.length); if (!order.length) tint(null); draw(); }; $('g-undo').onclick = () => { order.pop(); redo(); }; $('g-clear').onclick = () => { order = []; redo(); }; $('g-go').onclick = judge; $('g-next').onclick = next; $('g-skip').onclick = next;
  $('g-draw').onclick = () => { next(); $('g-pots').firstChild.focus({ preventScroll: true }); };
  bank.fresh = false; keep(); rest(); draw(); return { sync, stop() { stirring = null; sound.stop(); } };
}
