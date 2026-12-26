// Rumah 3D di beranda: mulai sebagai sketsa putih bergaris tinta, lalu tiap bagian bisa diketuk untuk diwarnai.
import { T, INK, PAPER, box, ball, tube, cone, slab, hull, merge } from './shapes3d.js';
import { createToys } from './toys3d.js';
import { createPaint } from './paint.js';

const HULL = .02;
// Tema rumah, dipilih acak tiap kunjungan: atap, dinding samping, dapur, ruang keluarga, kamar, kamar mandi, loteng
const THEMES = [['#e2574f', '#f79ab8', '#fff0a8', '#d9d2ff', '#ffd3e4', '#c2efe4', '#ffe2b0'], ['#7a6ff0', '#ffc46b', '#ffd9e6', '#c9f0e2', '#fff0a8', '#cfe6ff', '#ffe0ef'], ['#2fa89a', '#ffb199', '#fff3c4', '#ffd6e4', '#d5e8ff', '#e3d8ff', '#d9f5e4'], ['#ff8a3c', '#8fd0f5', '#ffe6f0', '#fff0a8', '#d6f3d0', '#ffd9c2', '#e6dcff']];
const COLORS = ['#ee5a52', '#ff9f5a', '#ffd23f', '#6abf69', '#7fd1c0', '#7cc6e8', '#5b8def', '#b79ce6', '#f27ba5', '#ffc9dc', '#ffe9b8', '#c98a52'];

// spot: elemen halaman tempat rumah berdiri. Kanvas menutupi layar dan ikut gulir, jadi 3D-nya menyatu dengan seluruh halaman.
export function createStage(canvas, paper, { spot, still = false, adapt = true } = {}) {
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; gl.autoClear = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, 1, 80), world = new T.Group(); scene.add(world);
  const ink = new T.MeshBasicMaterial({ color: INK, side: T.BackSide }), solid = new T.MeshBasicMaterial({ color: INK }), theme = THEMES[Math.floor(Math.random() * THEMES.length)];
  const parts = [], hits = [], floaters = [], edges = [];

  // satu bagian = beberapa bentuk yang diwarnai bersama
  function part(color, list, { parent = world, white = false, line = HULL } = {}) {
    const mat = new T.MeshStandardMaterial({ color: PAPER, roughness: .82 }), g = new T.Group(), P = { mat, g, color: new T.Color(color), from: new T.Color(PAPER), to: null, t: 1, white, on: false }; parent.add(g);
    const M = list.map(([, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z));
    const m = new T.Mesh(merge(list.map(([geo], i) => geo.clone().applyMatrix4(M[i]))), mat); m.castShadow = m.receiveShadow = true; m.userData.part = P; g.add(m); hits.push(m); m.geometry.computeBoundingBox(); m.geometry.boundingBox.getCenter(P.mid = new T.Vector3());
    if (line) { const o = merge(list.map(([geo], i) => hull(geo, line).applyMatrix4(M[i]))); if (parent === world) edges.push(o); else g.add(new T.Mesh(o, ink)); }
    parts.push(P); return P;
  }
  const dot = (geo, x, y, z, parent = world) => { const m = new T.Mesh(geo, solid); m.position.set(x, y, z); parent.add(m); return m; };
  const at = (x, y, z, ry = 0, s = 1) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); world.add(g); return g; };

  /* ---------- pulau ---------- */
  part('#a4dc7c', [[new T.LatheGeometry([[0, 0], [4.6, 0], [4.95, -.08], [5.05, -.25], [4.9, -.42], [0, -.42]].reverse().map(p => new T.Vector2(...p)), 56)]], { line: .03 });
  part('#c98a52', [[new T.LatheGeometry([[0, -.4], [4.7, -.4], [4.2, -.95], [2.9, -1.5], [1.3, -1.95], [0, -2.05]].reverse().map(p => new T.Vector2(...p)), 40)]], { line: .03 });

  /* ---------- rumah ---------- */
  const X = 2.7, Z0 = -1.35, Z1 = 1.05, F1 = .22, F2 = 2.12, F3 = 4.02, D = Z1 - Z0, ZM = (Z0 + Z1) / 2, back = Z0 + .06;
  part('#e0b483', [[box(X * 2 + .3, .22, D + .3, .05), 0, .11, ZM]]);
  part('#e8a968', [[box(X * 2 + .1, .13, D, .03), 0, F2 - .06, ZM], [box(X * 2 + .1, .13, D, .03), 0, F3 - .06, ZM]]);
  const wall = (c, x, y) => part(c, [[box(X - .02, 1.78, .1, .02), x, y + .89, back]], { line: .012 });
  wall(theme[2], -X / 2, F1); wall(theme[3], X / 2, F1); wall(theme[4], -X / 2, F2); wall(theme[5], X / 2, F2);
  part(theme[6], [[slab([[-X, 0], [X, 0], [0, 1.95]], .1), 0, F3, Z0 + .01]], { line: .012 });
  part(theme[1], [[box(.13, 3.72, D, .03), -X, F1 + 1.84, ZM], [box(.13, 3.72, D, .03), X, F1 + 1.84, ZM]]);
  part(theme[1], [[box(.1, 1.76, D - .12, .03), 0, F1 + .88, ZM], [box(.1, 1.76, D - .12, .03), 0, F2 + .88, ZM]]);
  const slope = Math.atan2(2.05, X + .1), len = Math.hypot(2.05, X + .1) + .55, roof = s => [box(len, .2, D + .5, .06), s * (X + .42) / 2 , F3 + .98 - .12, ZM + .05, 0, 0, -s * slope];
  part(theme[0], [roof(-1), roof(1)], { line: .026 });
  part('#d98b6a', [[box(.5, .95, .5, .04), 1.6, F3 + 1.6, -.75], [box(.64, .18, .64, .04), 1.6, F3 + 2.1, -.75]]);
  const win = (x, y, s = 1) => { part('#a9dcf7', [[box(.72 * s, .74 * s, .05, .02), x, y, back + .07]], { line: 0 }); part('#ffffff', [[box(.84 * s, .08, .1, .02), x, y + .39 * s, back + .09], [box(.84 * s, .08, .12, .02), x, y - .39 * s, back + .09], [box(.08, .8 * s, .1, .02), x - .39 * s, y, back + .09], [box(.08, .8 * s, .1, .02), x + .39 * s, y, back + .09], [box(.05, .74 * s, .08, .01), x, y, back + .09], [box(.74 * s, .05, .08, .01), x, y, back + .09]], { line: .01 }); };
  win(-.75, F2 + 1.15); win(1.95, F2 + 1.2, .85); win(1.3, F1 + 1.22); win(0, F3 + 1.05, .8);

  // dapur
  part('#7fd1c0', [[box(.72, 1.35, .62, .1), -2.2, F1 + .69, -.85]]); part('#fff7e8', [[box(.05, .34, .06, .02), -1.94, F1 + .98, -.51], [box(.05, .28, .06, .02), -1.94, F1 + .42, -.51]], { line: .01 });
  part('#ffa98a', [[box(1.35, .72, .58, .05), -.95, F1 + .37, -.88]]); part('#fff3da', [[box(1.45, .1, .68, .03), -.95, F1 + .77, -.86]]);
  part('#8f9bb8', [[box(.5, .42, .04, .03), -.75, F1 + .36, -.57]], { line: .012 }); part('#ffd23f', [[box(.44, .5, .04, .03), -1.32, F1 + .36, -.57]], { line: .012 }); dot(ball(.03), -1.18, F1 + .38, -.53);
  part('#ee5a52', [[tube(.19, .17, .22), -.72, F1 + .94, -.85], [tube(.21, .21, .04), -.72, F1 + 1.07, -.85], [ball(.045), -.72, F1 + 1.13, -.85], [box(.56, .05, .06, .02), -.72, F1 + .98, -.85]], { white: true });
  part('#ff9f5a', [[box(1, .5, .3, .04), -1.05, F1 + 1.5, -1.08]]); part('#6abf69', [[ball(.13), -1.35, F1 + 1.06, -.88], [ball(.1), -1.23, F1 + 1.02, -.8], [ball(.1), -1.46, F1 + 1.02, -.82]], { line: .012 }); part('#e88b5a', [[tube(.11, .08, .16), -1.35, F1 + .9, -.85]], { line: .012 });
  // meja kecil dan bangku
  part('#e6b274', [[tube(.42, .42, .06), -1.35, F1 + .5, .3], [tube(.05, .07, .5), -1.35, F1 + .25, .3], [tube(.2, .22, .05), -1.35, F1 + .03, .3]]); part('#f27ba5', [[tube(.17, .17, .1), -.7, F1 + .32, .42], [tube(.04, .05, .3), -.7, F1 + .15, .42]]); part('#ffd9a0', [[tube(.15, .11, .12), -1.35, F1 + .59, .3]], { line: .012 }); part('#ee5a52', [[ball(.075), -1.35, F1 + .69, .3]], { line: .012 });

  // ruang keluarga
  part('#9b7fe0', [[box(1.35, .34, .66, .1), 1.4, F1 + .25, -.6], [box(1.35, .62, .24, .11), 1.4, F1 + .55, -.86], [box(.24, .52, .7, .1), .7, F1 + .33, -.6], [box(.24, .52, .7, .1), 2.1, F1 + .33, -.6]], { white: true });
  part('#ffd23f', [[box(.32, .32, .12, .06), 1.04, F1 + .58, -.66, -.25, .1, .15]], { line: .014 });
  part('#ff9fc0', [[tube(.8, .8, .035, 40), 1.35, F1 + .02, .35]]);
  part('#ffffff', [[tube(.5, .5, .04, 40), 1.35, F1 + .025, .35]], { line: .01 });
  part('#ffb45a', [[cone(.26, .36, 28), 2.38, F1 + 1.32, -.75]]); part('#8a6a55', [[tube(.025, .025, 1.15), 2.38, F1 + .6, -.75], [tube(.15, .17, .05), 2.38, F1 + .03, -.75]], { line: .012 });
  part('#ff8f70', [[box(.4, .34, .05, .02), .48, F1 + 1.28, back + .08]], { line: .016 });
  const cat = at(1.62, F1 + .42, -.5, -.25);
  part('#f6b26b', [[ball(.2, .85), 0, .15, 0], [ball(.17), 0, .4, .06], [cone(.07, .13, 4), -.1, .56, .05, 0, .8, .15], [cone(.07, .13, 4), .1, .56, .05, 0, .8, -.15], [new T.TorusGeometry(.13, .035, 10, 20, 3.4), .2, .1, 0, 1.4]], { parent: cat, line: .014 }); dot(ball(.02), -.06, .43, .22, cat); dot(ball(.02), .06, .43, .22, cat); dot(ball(.016), 0, .385, .23, cat);

  // kamar tidur
  part('#b79ce6', [[box(.12, .95, .86, .05), -2.5, F2 + .5, -.6], [box(.1, .45, .86, .04), -.92, F2 + .25, -.6]]); part('#ffffff', [[box(1.5, .2, .8, .06), -1.7, F2 + .32, -.6], [box(.32, .15, .56, .07), -2.24, F2 + .49, -.6]]);
  part('#6fb1f2', [[box(1.02, .2, .86, .08), -1.48, F2 + .4, -.6]], { white: true }); for (const [x, z] of [[-1.75, -.4], [-1.45, -.62], [-1.2, -.35]]) part('#ffe27a', [[tube(.075, .075, .02, 5), x, F2 + .51, z]], { line: .01 });
  part('#d79a5f', [[box(.4, .42, .4, .04), -.42, F2 + .22, -.95]]); part('#ffd23f', [[cone(.17, .22, 24), -.42, F2 + .74, -.95]], { line: .014 }); part('#ee8a7a', [[tube(.05, .08, .2), -.42, F2 + .53, -.95]], { line: .012 });
  part('#ff9f5a', [[box(.5, .4, .05, .02), -1.85, F2 + 1.32, back + .08]], { line: .016 }); part('#ffc2d8', [[ball(.2, .55), -1.4, F2 + .1, .35]]);

  // kamar mandi
  part('#ffb7cf', [[box(1.35, .5, .66, .22), 1.75, F2 + .33, -.55], [box(1.48, .1, .78, .05), 1.75, F2 + .58, -.55]], { white: true }); part('#eaf7ff', [[-.45, 0, .17], [-.2, .05, .2], [.08, .02, .18], [.33, 0, .17], [-.32, .14, .13], [.2, .15, .12]].map(([x, y, r]) => [ball(r), 1.75 + x, F2 + .68 + y, -.55]), { line: .014 });
  part('#ffd23f', [[ball(.13, .8), 1.77, F2 + .93, -.52], [ball(.095), 1.83, F2 + 1.08, -.5]], { line: .014 }); part('#ff8a3c', [[cone(.04, .09, 10), 1.94, F2 + 1.07, -.47, 0, 0, -1.57]], { line: .01 }); dot(ball(.016), 1.88, F2 + 1.11, -.42);
  part('#9adbe8', [[tube(.28, .28, .05, 32), .62, F2 + 1.28, back + .08, Math.PI / 2]], { line: .02 }); part('#ffffff', [[box(.56, .17, .4, .07), .62, F2 + .74, -1.02], [tube(.07, .1, .66), .62, F2 + .33, -1.05]]); part('#c9b7f5', [[box(.8, .04, .5, .02), 1.3, F2 + .02, .35]], { line: .012 });

  // loteng
  const bear = at(-.75, F3 + .02, -.25, .25);
  part('#c98a52', [[ball(.24), 0, .24, 0], [ball(.2), 0, .58, .02], [ball(.075), -.15, .74, 0], [ball(.075), .15, .74, 0], [ball(.09), -.17, .08, .16], [ball(.09), .17, .08, .16], [ball(.08), -.24, .32, .08], [ball(.08), .24, .32, .08]], { parent: bear, white: true, line: .016 }); part('#ffe2b0', [[ball(.08), 0, .54, .17]], { parent: bear, line: .01 }); dot(ball(.022), -.075, .62, .2, bear); dot(ball(.022), .075, .62, .2, bear); dot(ball(.022), 0, .57, .25, bear);
  part('#a8703f', [[box(.72, .36, .42, .05), .55, F3 + .19, -.5]]); part('#c98a52', [[box(.76, .18, .46, .08), .55, F3 + .44, -.5]]); part('#ffd23f', [[box(.13, .15, .05, .02), .55, F3 + .36, -.27]], { line: .01 });
  part('#7cc6e8', [[ball(.16), 1.25, F3 + .17, .1]]); part('#6abf69', [[box(.22, .22, .22, .03), -1.45, F3 + .12, .1, 0, .3]]); part('#ee5a52', [[box(.2, .2, .2, .03), -1.42, F3 + .33, .1, 0, -.2]]);

  /* ---------- taman ---------- */
  const tree = at(-3.75, 0, .35);
  part('#a8703f', [[tube(.13, .2, 1.5), 0, .72, 0]], { parent: tree }); part('#6cc06a', [[ball(.72), 0, 2.1, 0], [ball(.55), -.45, 1.7, .1], [ball(.55), .45, 1.72, .12], [ball(.45), .05, 1.6, .42]], { parent: tree, white: true, line: .028 }); part('#ee5a52', [[ball(.1), -.42, 1.9, .62], [ball(.1), .3, 2.25, .62], [ball(.1), .52, 1.72, .62], [ball(.1), 0, 1.62, .86]], { parent: tree, line: .014 });
  part('#59b377', [[ball(.42, .8), 3.55, .25, .5], [ball(.32, .8), 3.98, .2, .72], [ball(.3, .8), 3.2, .18, .8]]); part('#59b377', [[ball(.3, .8), -3, .16, 1.35], [ball(.22, .8), -2.65, .12, 1.5]]);
  part('#fff6ea', [...Array(6)].flatMap((_, i) => { const a = .42 + i * .17, x = Math.sin(a) * 4.45, z = Math.cos(a) * 4.45; return [[box(.16, .62, .07, .03), x, .32, z, 0, a]]; }).concat([[new T.TorusGeometry(4.45, .035, 8, 24, .95), 0, .4, 0, Math.PI / 2, 0, Math.PI / 2 - 1.35]]), { line: .014 });
  [[-.35, 1.65, .36], [.3, 2.35, .4], [-.25, 3.1, .42], [.35, 3.85, .38]].forEach(([x, z, r]) => part('#d9cbb8', [[tube(r, r * 1.05, .07, 9), x, .03, z]], { line: .016 }));
  [[-1.9, 2.5, '#f27ba5'], [-2.7, 2.55, '#ffd23f'], [-1.35, 3.4, '#b79ce6'], [1.5, 2.3, '#ee5a52'], [1.35, 3.2, '#f27ba5'], [-3.7, 1.7, '#ffffff']].forEach(([x, z, c]) => {
    const f = at(x, 0, z, 0, 1.15); part('#59b377', [[tube(.02, .025, .34, 8), 0, .17, 0]], { parent: f, line: .008 }); part(c, [0, 1, 2, 3, 4].map(i => [ball(.075), Math.cos(i * 1.257) * .1, .4 + Math.sin(i * 1.257) * .1, 0]), { parent: f, line: .012 }); part('#ffb02e', [[ball(.065), 0, .4, .05]], { parent: f, line: .008 });
  });

  /* ---------- langit ---------- */
  const float = (g, amp, spd, spin = 0) => { floaters.push({ g, y: g.position.y, amp, spd, spin, p: Math.random() * 6 }); return g; };
  const sun = float(at(-3.9, 5.3, -1.2, .2), .09, .7), rays = new T.Group(); sun.add(rays);
  part('#ffd23f', [[ball(.62)]], { parent: sun, line: .026 }); part('#ffb02e', [...Array(10)].map((_, i) => { const a = i * Math.PI / 5; return [cone(.11, .3, 12), Math.cos(a) * .95, Math.sin(a) * .95, 0, 0, 0, a - Math.PI / 2]; }), { parent: rays, line: .016 }); floaters.at(-1).rays = rays;
  dot(ball(.05), -.19, .1, .6, sun); dot(ball(.05), .19, .1, .6, sun); { const m = dot(new T.TorusGeometry(.17, .024, 8, 20, Math.PI), 0, -.03, .6, sun); m.rotation.z = Math.PI; }
  const cloud = (x, y, z, s) => part('#ffffff', [[ball(.42), 0, 0, 0], [ball(.32), -.42, -.08, 0], [ball(.34), .43, -.06, 0], [ball(.26), .18, .22, .05]], { parent: float(at(x, y, z, 0, s), .12, .5), line: .026 }); cloud(3.7, 5.4, -1, 1.05); cloud(-2.3, 6.7, -2, .8);
  const pencil = (c, x, y, z, rx, rz, s) => { const g = float(at(x, y, z, 0, s), .14, .8); g.rotation.set(rx, .3, rz); part(c, [[tube(.17, .17, 1.7, 6), 0, .2, 0]], { parent: g, line: .024 }); part('#ffe0b5', [[cone(.17, .36, 6), 0, -.83, 0, Math.PI]], { parent: g, line: .02 }); part(c, [[cone(.07, .15, 6), 0, -.96, .0, Math.PI]], { parent: g, line: .014 }); part('#f7a8c4', [[tube(.17, .17, .2, 20), 0, 1.15, 0]], { parent: g, line: .02 }); };
  pencil('#5b8def', 4.1, 3.2, 1.1, .25, -.55, 1.05); pencil('#ee5a52', -4.3, 3.45, 1.2, .2, .55, .8);

  world.add(new T.Mesh(merge(edges), ink));

  /* ---------- cahaya ---------- */
  const sky = new T.HemisphereLight(0xffffff, 0xfff0e2, 2.55), key = new T.DirectionalLight(0xfff4e0, 1.25); key.position.set(-6, 11, 10); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = .03; Object.assign(key.shadow.camera, { left: -7, right: 7, top: 8, bottom: -6, near: 2, far: 32 }); scene.add(sky, key);

  /* ---------- mewarnai ---------- */
  let dirty = true, shadow = true, raf = 0, last = 0, time = 0, visible = true, yaw = still ? -.3 : -1.1, pitch = .13, goYaw = -.3, goPitch = .13, w = 0, hgt = 0, drag = null, mouse = [0, 0], at0 = null, seenHouse = false;
  const queue = []; let slow = 0, seen = 0, row = 0;
  // Perangkat lambat: kecilkan resolusi, langsung warnai semua, lalu hanya digambar ulang saat disentuh
  function calm() { still = true; for (const q of queue.splice(0)) paint(q.p, q.color || q.p.color, true); mouse = [0, 0]; resize(); api.oncalm(); }
  function paint(p, color, quick) { p.on = true; p.from.copy(p.mat.color); p.to = new T.Color(color); p.t = quick ? 1 : 0; if (quick) p.mat.color.copy(p.to); dirty = true; wake(); }
  function tap(p) { queue.splice(0, queue.length, ...queue.filter(q => q.p !== p)); if (!p.on) paint(p, p.color); else { const now = p.to || p.color; let c; do c = COLORS[Math.floor(Math.random() * COLORS.length)]; while (new T.Color(c).equals(now)); paint(p, c); } }
  const wave = (list, gap, color) => list.map((p, i) => ({ p, at: time + .35 + i * gap, color: color?.(p) }));
  const order = [...parts].sort((a, b) => { const x = p => { const v = p.g.localToWorld(p.mid.clone()); return v.x + v.y * .35; }; world.updateMatrixWorld(true); return x(a) - x(b); });
  if (still) for (const p of parts) paint(p, p.color, true); else queue.push(...wave(order.filter(p => !p.white), .026));
  function shuffle() { queue.length = 0; const f = p => p.on || p.color.getHex() !== PAPER ? COLORS[Math.floor(Math.random() * COLORS.length)] : '#ffffff'; if (still) for (const p of parts) paint(p, f(p), true); else queue.push(...wave(order, .012, f)); wake(); }

  /* ---------- gambar tiap bingkai ---------- */
  const toys = createToys(still), blots = createPaint(paper), D0 = 22.4;
  function resize() {
    w = document.documentElement.clientWidth; hgt = still ? Math.ceil(spot.closest('section').getBoundingClientRect().bottom + scrollY) : innerHeight; if (!w || !hgt || !visible) return;
    const dpr = Math.min(devicePixelRatio || 1, still && slow ? 1 : 1.75); canvas.classList.toggle('still', still); paper.classList.toggle('still', still);
    gl.setPixelRatio(dpr); gl.setSize(w, hgt); blots.resize(w, hgt, dpr); measure(); dirty = true; wake();
  }
  function measure() {
    const r = spot.getBoundingClientRect(), y = scrollY; at0 = { x: r.left + r.width / 2, y: r.top + y + r.height / 2, u: Math.min(r.width / 10.9, r.height / 9.9) };
    toys.layout(w, hgt, y, still); blots.ground(at0.x, at0.y + at0.u * 4.75, at0.u); dirty = true; wake();
  }
  function draw(top) {
    blots.draw(time, top, still); gl.clear(); gl.shadowMap.needsUpdate = false; toys.render(gl, top); const cy = at0.y - top;
    seenHouse = cy > -at0.u * 6 && cy < hgt + at0.u * 6; if (!seenHouse) return;
    cam.aspect = w / hgt; cam.fov = 2 * Math.atan(hgt / (2 * at0.u * D0)) * 180 / Math.PI; cam.setViewOffset(w, hgt, w / 2 - at0.x, hgt / 2 - cy, w, hgt);
    const t = yaw + (still ? 0 : top / hgt * .9); cam.position.set(Math.sin(t) * Math.cos(pitch) * D0, 2.35 + Math.sin(pitch) * D0, Math.cos(t) * Math.cos(pitch) * D0); cam.lookAt(0, 2.35, 0); cam.updateMatrixWorld();
    gl.clearDepth(); if (shadow) { gl.shadowMap.needsUpdate = true; shadow = false; } gl.render(scene, cam);
  }
  function frame(now) {
    raf = 0; if (!visible || !w || !at0) return; const gap = now - last, dt = Math.min(.2, gap / 1000 || .016); last = now; if (adapt && !still && ++seen > 2) { row = gap > 110 ? row + 1 : 0; if (row > 3) slow = seen = 15; if (gap > 70) slow++; if (seen >= 15) { if (slow > 7) calm(); seen = slow = still ? slow : 0; } }
    if (!still) time += dt;
    while (queue.length && queue[0].at <= time) { const q = queue.shift(); paint(q.p, q.color || q.p.color); }
    for (const p of parts) if (p.t < 1) { p.t = Math.min(1, p.t + dt / .45); const k = p.t * p.t * (3 - 2 * p.t); p.mat.color.lerpColors(p.from, p.to, k); dirty = true; }
    if (!still) { for (const f of floaters) { f.g.position.y = f.y + Math.sin(time * f.spd + f.p) * f.amp; if (f.rays) f.rays.rotation.z = time * .18; } tree.rotation.z = Math.sin(time * .9) * .012; toys.step(Math.min(dt, .04), time, scrollY); dirty = true; }
    const sway = still || drag?.house ? 0 : Math.sin(time * .35) * .1; const k = still ? 1 : 1 - Math.exp(-dt * 4.5); yaw += (goYaw + sway + mouse[0] * .16 - yaw) * k; pitch += (goPitch - mouse[1] * .07 - pitch) * k;
    if (dirty) { draw(still ? 0 : scrollY); dirty = false; }
    if (!still || parts.some(p => p.t < 1)) wake();
  }
  function wake() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  /* ---------- kursor dan sentuhan di seluruh halaman ---------- */
  const ray = new T.Raycaster(), busy = e => !visible || e.target.closest?.('button,a,input,select,textarea,label,summary,dialog,.card,#g-board,.wipe:not(.off)'), top = () => still ? 0 : scrollY;
  const find = e => { if (!seenHouse) return; ray.setFromCamera(new T.Vector2(e.clientX / w * 2 - 1, 1 - (e.clientY + scrollY - top()) / hgt * 2), cam); return ray.intersectObjects(hits, false)[0]?.object.userData.part; };
  const pageY = e => e.clientY + scrollY;
  addEventListener('pointerdown', e => { if (e.button || busy(e)) return; const p = find(e); drag = { x: e.clientX, y: e.clientY, yaw: goYaw, pitch: goPitch, far: 0, house: !!p, p }; if (p && e.pointerType === 'mouse') e.preventDefault(); });
  addEventListener('pointermove', e => {
    if (!visible) return; const pen = e.pointerType !== 'touch';
    if (!still && (pen || drag)) { toys.pointer(e.clientX, pageY(e)); if (!drag?.house) blots.trail(e.clientX, pageY(e), time); }
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); if (drag.house && drag.far > 6) { goYaw = Math.max(-1.25, Math.min(1.25, drag.yaw - dx * .007)); if (pen) goPitch = Math.max(-.02, Math.min(.6, drag.pitch + dy * .004)); dirty = true; wake(); } return; }
    if (pen) { if (!still) mouse = [e.clientX / w * 2 - 1, e.clientY / innerHeight * 2 - 1].map(v => -v); document.body.style.cursor = busy(e) ? '' : find(e) || toys.find(e.clientX, pageY(e), top()) ? 'pointer' : ''; }
  });
  addEventListener('pointerup', e => {
    const d = drag; drag = null; if (e.pointerType === 'touch') toys.pointer(null); if (!d || d.far > 6 || !visible) return; if (d.p) { tap(d.p); return; }
    if (still) return; const c = toys.tap(e.clientX, pageY(e), top()); blots.splash(e.clientX, pageY(e), time, c);
  });
  addEventListener('pointercancel', () => { drag = null; toys.pointer(null); }); document.documentElement.addEventListener('pointerleave', () => { mouse = [0, 0]; toys.pointer(null); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; api.onlost(); });
  addEventListener('resize', resize); new ResizeObserver(() => { const on = !!spot.offsetParent; if (on !== visible) { visible = on; last = performance.now(); document.body.style.cursor = ''; if (on) resize(); } else if (on) { if (still) resize(); else measure(); } }).observe(document.getElementById('home'));
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
  const api = { splash(x, y, c) { if (!still) blots.splash(x, y + scrollY, time, c); }, shuffle, start: resize, onlost() {}, oncalm() {}, stats: () => ({ parts: parts.length, on: parts.filter(p => p.on).length, calls: gl.info.render.calls, tri: gl.info.render.triangles, yaw, still, time, queue: queue.length, toys: toys.stats(), blots: blots.count() }) };
  return api;
}
