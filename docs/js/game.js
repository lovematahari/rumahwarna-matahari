// Halaman game campur warna: tiru warna di kertas contoh, lalu kumpulkan poin.
import { createBowl } from './bowl.js';
import { POTS, blend, percent, points, samples, draw as pull, hint } from './mix.js';

const PRAISE = [
  [98, ['Sempurna! Matamu tajam banget', 'Luar biasa, persis sama!', 'Kamu jago banget meracik warna']], [90, ['Keren, hampir kembar!', 'Kamu pintar baca warna', 'Wah, tipis banget bedanya']], [78, ['Bagus! Tinggal sedikit lagi', 'Matamu makin terlatih', 'Mantap, sudah mirip']],
  [60, ['Lumayan mirip, arahnya sudah benar', 'Bagus, kamu sudah dekat']], [40, ['Berani mencoba itu keren', 'Sudah mulai kelihatan arahnya']], [0, ['Tidak apa-apa, tiap campuran itu latihan', 'Seniman hebat juga sering salah campur. Coba lagi, ya']],
];
const css = c => `rgb(${c.join()})`, pick = a => a[Math.floor(Math.random() * a.length)], num = n => n.toLocaleString('id-ID'), MAX = 20, DAB = .5;      // tuang = 1 tetes, olesan kuas = setengah
const half = v => (Math.floor(v) || (v % 1 ? '' : 0)) + (v % 1 ? '½' : '');

export function createGame({ $, el, mem, store, sound }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; const used = mem.get('gused', []).filter(i => i < samples().length); let goal = null, spin = 0, order = [], done = false, pouring = 0, round = 0, auto = 0, held = null, loaded = null, dragged = false, chain = Promise.resolve();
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

  const count = () => { const n = POTS.map(() => 0); for (const o of order) n[o.i] += o.q; return n; }, sum = () => order.reduce((a, o) => a + o.q, 0);
  const pots = POTS.map(([name, c], i) => { const b = el('button', { className: 'pot', type: 'button' }, el('i'), el('b', { textContent: name }), el('em', { hidden: true })); b.style.setProperty('--c', css(c)); b.onclick = () => { if (!dragged) add(i, b); }; return b; }); $('g-pots').append(...pots);
  const brush = $('g-brush'), cv = $('g-mix'), bowl = createBowl(cv, { still: calm, onmix: () => draw() }), tint = c => brush.style.setProperty('--c', c ? css(c) : '#efe2c8');
  function draw() {
    const n = count(), full = sum() >= MAX, idle = !goal || spin > 0, busy = done || idle || pouring > 0, ready = order.length > 0 && bowl.mixed >= 1, m = Math.floor(bowl.mixed * 100);
    $('g-say').textContent = done || idle ? '' : !order.length ? loaded !== null ? `Kuasmu membawa ${POTS[loaded][0].toLowerCase()}, oleskan ke mangkuk` : 'Ketuk kaleng untuk menuang, atau celupkan kuasnya' : pouring ? 'Menuang…' : loaded !== null ? `Kuasmu membawa ${POTS[loaded][0].toLowerCase()}, oleskan ke mangkuk` : ready ? `Sudah rata, ${half(sum())} tetes${full ? '. Mangkuknya penuh' : ''}` : `Aduk dengan kuas: ${m}%`; $('g-bar').style.setProperty('--m', order.length ? bowl.mixed : 0);
    pots.forEach((b, i) => { const e = b.querySelector('em'); e.hidden = !n[i]; e.textContent = half(n[i]); b.disabled = done || idle || full; b.setAttribute('aria-label', `Tuang ${POTS[i][0]}, sekarang ${half(n[i])} tetes`); });
    $('g-undo').disabled = $('g-clear').disabled = busy || !order.length; $('g-go').disabled = busy || !ready; $('g-draw').hidden = !!goal; $('g-skip').disabled = done || idle; $('g-goal').classList.toggle('empty', !goal); $('g-goalsay').textContent = goal && !spin ? 'Tiru warna ini' : spin ? 'Mengocok warna…' : 'Klik untuk mulai'; $('g-stir').disabled = busy || !order.length || ready || auto > 0; cv.classList.toggle('ask', !busy && order.length > 0 && !ready);
  }
  function add(i, b) {      // kalengnya terangkat ke atas mangkuk, miring, lalu catnya mengalir
    if (done || !goal || spin || sum() + 1 > MAX) return; order.push({ i, q: 1 }); const n = sum(), now = count(), to = blend(now), kinds = now.filter(Boolean).length, mark = round, land = () => { if (mark === round) bowl.pour(POTS[i][1], to, n, kinds); };
    if (calm) { sound.hit('tuang'); land(); draw(); return; } pouring++; draw();
    const can = b.querySelector('i'), a = can.getBoundingClientRect(), m = cv.getBoundingClientRect(), o = $('g-board').getBoundingClientRect(), fly = el('span', { className: 'pot fly' }, el('i')), jet = el('span', { className: 'jet' }); fly.style.cssText = `--c:${css(POTS[i][1])};width:${b.offsetWidth}px;left:${b.getBoundingClientRect().left - o.left}px;top:${a.top - o.top}px`; jet.style.cssText = `background:${css(POTS[i][1])};left:${m.left + m.width / 2 - o.left - 5}px;top:${m.top - o.top + 6}px;height:${m.height / 2 - 6}px`; $('g-board').append(jet, fly); can.style.visibility = 'hidden';
    const x = m.left + m.width / 2 + a.width * .62 - (a.left + a.width / 2), y = m.top - a.height * .55 - a.top, up = `translate(${x}px,${y}px)`; setTimeout(land, 470); setTimeout(() => sound.hit('tuang'), 330);
    jet.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)', offset: .3 }, { clipPath: 'inset(0 0 0 0)', offset: .65 }, { clipPath: 'inset(100% 0 0 0)' }], { duration: 480, delay: 330, fill: 'both' });
    const end = () => { fly.remove(); jet.remove(); can.style.visibility = ''; pouring--; draw(); }; fly.animate([{ transform: 'none' }, { transform: up + ' rotate(0)', offset: .32, easing: 'ease-in' }, { transform: up + ' rotate(-105deg)', offset: .45 }, { transform: up + ' rotate(-105deg)', offset: .68 }, { transform: up + ' rotate(0)', offset: .78, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 950, easing: 'ease-out' }).finished.then(end, end);
  }
  /* kuas: dipegang di mana saja di meja, dicelupkan ke kaleng, dioleskan dan diaduk di mangkuk */
  const board = $('g-board'), hold = (x, y, lean = 0) => { brush.style.left = x * 100 + '%'; brush.style.top = y * 100 + '%'; brush.style.setProperty('--r', 24 + lean + 'deg'); }, rest = () => { hold(.8, .34, 42); brush.classList.remove('wet', 'held'); };
  const spot = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; }, within = p => Math.hypot(p[0] - .5, p[1] - .5) < .47;
  const dip = (x, y, from) => { if (from) bowl.stir(...from, x, y); hold(x, y, from ? Math.max(-22, Math.min(22, (x - from[0]) * 260)) : 0); brush.classList.add('wet'); if (order.length && bowl.inside(x, y)) tint(bowl.at(x, y)); };
  function load(i) { if (loaded === i || sum() + DAB > MAX) return; loaded = i; tint(POTS[i][1]); sound.hit('isi'); if (!calm) pots[i].querySelector('i').animate([{ transform: 'none' }, { transform: 'translateY(4px) rotate(2deg)' }, { transform: 'none' }], 220); draw(); }
  function dab(p) {      // cat di ujung kuas menempel di mangkuk
    if (loaded === null || pouring) return; const i = loaded; loaded = null; order.push({ i, q: DAB }); const n = count(); bowl.pour(POTS[i][1], blend(n), sum(), n.filter(Boolean).length, p); draw();
  }
  function go(e) {      // satu gerakan kuas
    const p = spot(e), over = within(p); if (over) { dab(p); if (!held.in && order.length) sound.start('aduk'); dip(...p, held.in ? held.p : null); }
    else { if (held.in) sound.stop(); brush.classList.remove('wet'); hold(...p); const k = held.cans.findIndex(b => e.clientX > b.left - 4 && e.clientX < b.right + 4 && e.clientY > b.top - 20 && e.clientY < b.bottom); if (k !== held.k) { clearTimeout(held.wait); held.k = k; if (k >= 0) { if (loaded === null) load(k); else { const h = held; h.wait = setTimeout(() => { if (held === h) load(k); }, 220); } } } } if (over) { clearTimeout(held.wait); held.k = -1; } held.in = over; held.p = p;
  }
  function grab(e) { held = { id: e.pointerId, in: false, k: -1, wait: 0, p: null, t: e.timeStamp, cans: pots.map(b => b.querySelector('i').getBoundingClientRect()) }; board.setPointerCapture(e.pointerId); brush.classList.add('held'); go(e); }
  let press = null;
  board.addEventListener('pointerdown', e => {
    dragged = false; if (e.button || held || done || auto || !goal || spin) return; const pot = e.target.closest('.pot'); if (pot) { press = pot.disabled ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, i: pots.indexOf(pot) }; return; }
    if (e.target === cv || brush.contains(e.target)) { e.preventDefault(); grab(e); }
  });
  board.addEventListener('pointermove', e => {
    if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) { const i = press.i; press = null; dragged = true; loaded = null; load(i); grab(e); }      // menarik dari kaleng = kuasnya tercelup di situ
    if (held?.id !== e.pointerId) { if (!held && !auto && !done && goal && e.pointerType === 'mouse') { if (e.target === cv) { brush.classList.add('held'); hold(...spot(e)); } else if (brush.classList.contains('held')) rest(); } return; }
    const from = held.p, was = held.in; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) go(q); if (was && held.in) sound.move(Math.hypot(held.p[0] - from[0], held.p[1] - from[1]) * cv.clientWidth / Math.max(4, Math.min(60, e.timeStamp - held.t))); held.t = e.timeStamp;
  });
  const drop = e => { if (press?.id === e.pointerId) press = null; if (held?.id !== e.pointerId) return; clearTimeout(held.wait); if (held.k >= 0 && e.type === 'pointerup') load(held.k); held = null; sound.stop(); rest(); }; for (const ev of ['pointerup', 'pointercancel']) board.addEventListener(ev, drop);
  $('g-stir').onclick = () => { loaded = null;      // aduk otomatis, juga untuk pemakai papan ketik
    let a = 0, p = [.5, .28]; const mark = round, turn = () => { for (let k = 0; k < (calm ? 400 : 2) && bowl.mixed < 1; k++) { a += .16; const q = [.5 + Math.sin(a) * .22 * (1 + Math.sin(a * .37) * .5), .5 - Math.cos(a) * .22 * (1 + Math.sin(a * .37) * .5)]; dip(...q, p); p = q; } if (bowl.mixed < 1 && mark === round && order.length) auto = requestAnimationFrame(turn); else { auto = 0; sound.stop(); rest(); draw(); } sound.move(1); }; sound.start('aduk'); auto = requestAnimationFrame(turn); draw();
  };
  function next() {      // warna-warna berkelebat dulu, makin pelan, lalu berhenti di contoh yang baru
    goal = pull(used, goal?.id ?? used.at(-1)); mem.set('gused', used); order = []; done = false; loaded = null; held = null; round++; bowl.set(null, 0); tint(null); rest(); $('g-res').hidden = true; $('g-play').hidden = false;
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
  const redo = () => { round++; loaded = null; bowl.set(blend(count()), sum()); if (!order.length) tint(null); draw(); }; $('g-undo').onclick = () => { order.pop(); redo(); }; $('g-clear').onclick = () => { order = []; redo(); }; $('g-go').onclick = judge; $('g-next').onclick = next; $('g-skip').onclick = next;
  $('g-draw').onclick = () => { next(); $('g-pots').firstChild.focus({ preventScroll: true }); };
  bank.fresh = false; keep(); rest(); draw(); return { sync, stop() { held = null; sound.stop(); } };
}
