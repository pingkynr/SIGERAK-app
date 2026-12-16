/* ===== INTI: pose, gerakan, fitur, Random Forest, SVM (tanpa DOM) ===== */
const G = 1.65;
const LEN0 = { tor: 1, sw: .34, hw: .18, ua: .6, fa: .55, th: .85, sh: .85, hd: .45 };
const NEU = { t: 0, tl: 1, hd: 0, hx: 0, sh: 0, air: 0, la1: -7, la2: -5, ra1: 7, ra2: 5, ll1: -5, ll2: -3, rl1: 5, rl2: 3 };
const KEYS = Object.keys(NEU);
const P = o => Object.assign({}, NEU, o);
const rad = a => a * Math.PI / 180;
const dirA = a => [Math.sin(rad(a)), Math.cos(rad(a))];

function mirror(p) {
  const q = { ...p };
  q.t = -p.t; q.hd = -p.hd; q.hx = -p.hx;
  q.la1 = -p.ra1; q.la2 = -p.ra2; q.ra1 = -p.la1; q.ra2 = -p.la2;
  q.ll1 = -p.rl1; q.ll2 = -p.rl2; q.rl1 = -p.ll1; q.rl2 = -p.ll2;
  return q;
}
function lerpPose(a, b, k) { const q = {}; for (const key of KEYS) q[key] = a[key] + (b[key] - a[key]) * k; return q; }

/* Indeks sendi: 0 kepala,1 bahu-kiri,2 bahu-kanan,3 siku-kiri,4 siku-kanan,5 pergelangan-kiri,6 pergelangan-kanan,
   7 pinggul-kiri,8 pinggul-kanan,9 lutut-kiri,10 lutut-kanan,11 pergelangan kaki-kiri,12 pergelangan kaki-kanan */
function fk(p, L = LEN0, ground = true) {
  const tr = rad(p.t), up = [Math.sin(tr), -Math.cos(tr)];
  const ta = rad(Math.abs(p.t) <= 60 ? p.t : 0), pr = [Math.cos(ta), Math.sin(ta)];
  const H = [p.hx, 0], S = [H[0] + up[0] * L.tor * p.tl, H[1] + up[1] * L.tor * p.tl];
  const hr = rad(p.t + p.hd);
  const head = [S[0] + Math.sin(hr) * L.hd, S[1] - Math.cos(hr) * L.hd - p.sh];
  const sl = [S[0] - pr[0] * L.sw, S[1] - pr[1] * L.sw - p.sh], sr = [S[0] + pr[0] * L.sw, S[1] + pr[1] * L.sw - p.sh];
  const hl = [H[0] - L.hw, H[1]], hrt = [H[0] + L.hw, H[1]];
  const lim = (b, a1, a2, l1, l2) => {
    const d1 = dirA(a1), e = [b[0] + d1[0] * l1, b[1] + d1[1] * l1], d2 = dirA(a2);
    return [e, [e[0] + d2[0] * l2, e[1] + d2[1] * l2]];
  };
  const [el, wl] = lim(sl, p.la1, p.la2, L.ua, L.fa), [er, wr] = lim(sr, p.ra1, p.ra2, L.ua, L.fa);
  const [kl, al] = lim(hl, p.ll1, p.ll2, L.th, L.sh), [kr, ar] = lim(hrt, p.rl1, p.rl2, L.th, L.sh);
  const J = [head, sl, sr, el, er, wl, wr, hl, hrt, kl, kr, al, ar];
  if (ground) { const d = G - Math.max(al[1], ar[1]) - p.air; for (const j of J) j[1] += d; }
  return J;
}

/* ---------- Daftar gerakan pemanasan ---------- */
const CATS = {
  leher: { n: 'Leher', c: '#12A594' }, lengan: { n: 'Bahu & Lengan', c: '#FF6B2C' }, dada: { n: 'Dada & Badan', c: '#7C5CFC' },
  kaki: { n: 'Pinggang & Kaki', c: '#1B6EF3' }, kardio: { n: 'Kardio', c: '#E5484D' }
};
const EX = [
  { id: 'siap', name: 'Siap / Transisi', cat: 'leher', A: NEU },
  { id: 'leher', name: 'Tekuk Leher', cat: 'leher', lv: 1, hold: 1500, mir: 1, A: P({ hd: -26 }),
    steps: ['Berdiri tegak, bahu santai.', 'Miringkan kepala ke satu sisi pelan-pelan.', 'Tahan, lalu ganti sisi lain.'], why: 'Melemaskan otot leher agar tidak kaku.' },
  { id: 'bahu', name: 'Angkat Bahu', cat: 'leher', lv: 1, hold: 900, A: P({ sh: .22, la1: -12, la2: -8, ra1: 12, ra2: 8 }),
    steps: ['Berdiri tegak, tangan di samping.', 'Angkat kedua bahu setinggi telinga.', 'Tahan sebentar, lalu turunkan.'], why: 'Mengendurkan otot bahu dan leher bagian belakang.' },
  { id: 'rentang', name: 'Rentang Lengan', cat: 'lengan', lv: 1, hold: 1100, A: P({ la1: -90, la2: -90, ra1: 90, ra2: 90 }),
    steps: ['Buka kedua lengan lurus ke samping.', 'Setinggi bahu, telapak tangan ke bawah.', 'Tahan dan rasakan tarikan di bahu.'], why: 'Menyiapkan sendi bahu untuk gerak besar.' },
  { id: 'atas', name: 'Tangan ke Atas', cat: 'lengan', lv: 1, hold: 1500, A: P({ la1: -172, la2: -176, ra1: 172, ra2: 176 }),
    steps: ['Angkat kedua tangan lurus ke atas.', 'Rapatkan lengan di dekat telinga.', 'Tarik tubuh ke atas, tahan.'], why: 'Meregangkan sisi badan dan punggung.' },
  { id: 'tepuk', name: 'Tepuk di Atas Kepala', cat: 'lengan', lv: 1, hold: 500, tr: 500, A: P({ la1: -165, la2: -235, ra1: 165, ra2: 235 }),
    steps: ['Angkat lengan ke atas, siku sedikit menekuk.', 'Temukan kedua telapak tangan di atas kepala.', 'Turunkan, ulangi dengan irama.'], why: 'Menaikkan detak jantung dan melenturkan bahu.' },
  { id: 'dada', name: 'Buka Dada (Gawang)', cat: 'dada', lv: 1, hold: 1200, A: P({ la1: -90, la2: -180, ra1: 90, ra2: 180 }),
    steps: ['Angkat siku setinggi bahu.', 'Tekuk siku hingga tangan menghadap atas.', 'Dorong dada ke depan, tahan.'], why: 'Membuka dada dan menegakkan postur.' },
  { id: 'silang', name: 'Peregangan Bahu Silang', cat: 'lengan', lv: 1, hold: 2000, mir: 1, A: P({ la1: 85, la2: 88, ra1: -10, ra2: 180 }),
    steps: ['Luruskan satu lengan melintang di depan dada.', 'Tahan siku dengan tangan satunya.', 'Tarik pelan, lalu ganti sisi.'], why: 'Meregangkan otot bahu belakang.' },
  { id: 'triceps', name: 'Peregangan Triceps', cat: 'lengan', lv: 2, hold: 2000, mir: 1, A: P({ la1: -172, la2: -300, ra1: 8, ra2: 5 }),
    steps: ['Angkat satu siku ke atas.', 'Letakkan telapak tangan di belakang kepala.', 'Tahan, lalu ganti lengan.'], why: 'Melenturkan otot belakang lengan atas.' },
  { id: 'samping', name: 'Peregangan Samping', cat: 'dada', lv: 2, hold: 2000, mir: 1, A: P({ t: -22, ra1: 205, ra2: 235, la1: -35, la2: 40 }),
    steps: ['Satu tangan di pinggang.', 'Lengan lain melengkung di atas kepala.', 'Condongkan badan ke samping, tahan.'], why: 'Meregangkan otot di sisi badan.' },
  { id: 'pinggang', name: 'Putar Pinggang', cat: 'kaki', lv: 1, hold: 700, mir: 1, A: P({ la1: -42, la2: 50, ra1: 42, ra2: -50, hx: .14, t: -6 }),
    steps: ['Kedua tangan di pinggang.', 'Geser pinggul ke satu sisi.', 'Putar membentuk lingkaran besar.'], why: 'Melenturkan pinggang dan pinggul.' },
  { id: 'squat', name: 'Jongkok Lebar (Squat)', cat: 'kaki', lv: 2, hold: 500, tr: 800, A: P({ la1: -30, la2: 100, ra1: 30, ra2: -100, ll1: -45, ll2: -4, rl1: 45, rl2: 4 }),
    steps: ['Kaki dibuka lebih lebar dari bahu.', 'Tangan menyatu di depan dada.', 'Turunkan pinggul, punggung tetap tegak.'], why: 'Menghangatkan otot paha dan bokong.' },
  { id: 'lunge', name: 'Lunge Samping', cat: 'kaki', lv: 2, hold: 1500, mir: 1, A: P({ ll1: -52, ll2: 0, rl1: 36, rl2: 36, la1: -30, la2: 100, ra1: 30, ra2: -100 }),
    steps: ['Langkah lebar ke samping.', 'Tekuk satu lutut, kaki lain lurus.', 'Dorong kembali ke tengah, ganti sisi.'], why: 'Melatih keseimbangan dan paha bagian dalam.' },
  { id: 'lutut', name: 'Angkat Lutut', cat: 'kardio', lv: 2, hold: 450, tr: 500, mir: 1, A: P({ ll1: -62, ll2: -2, la1: -18, la2: -178, ra1: 18, ra2: 178 }),
    steps: ['Tekuk siku, kepalkan tangan.', 'Angkat satu lutut setinggi pinggul.', 'Ganti kaki dengan irama stabil.'], why: 'Menaikkan suhu tubuh dan detak jantung.' },
  { id: 'paha', name: 'Peregangan Paha Depan', cat: 'kaki', lv: 2, hold: 2000, mir: 1, A: P({ ll2: -175, ll1: -3, la1: -4, la2: -2, ra1: 75, ra2: 75 }),
    steps: ['Berdiri satu kaki, tangan lain ke samping.', 'Tarik tumit ke arah bokong.', 'Pegang pergelangan kaki, tahan.'], why: 'Meregangkan otot paha depan.' },
  { id: 'jack', name: 'Lompat Bintang', cat: 'kardio', lv: 2, hold: 350, tr: 450, A: P({ la1: -160, la2: -170, ra1: 160, ra2: 170, ll1: -22, ll2: -22, rl1: 22, rl2: 22, air: .12 }),
    steps: ['Mulai berdiri, kaki rapat.', 'Lompat, buka kaki dan angkat tangan.', 'Lompat kembali ke posisi awal.'], why: 'Pemanasan seluruh tubuh dan kardio ringan.' },
  { id: 'kaki', name: 'Sentuh Kaki', cat: 'kaki', lv: 2, hold: 2000, A: P({ t: 180, tl: .5, la1: -3, la2: -2, ra1: 3, ra2: 2 }),
    steps: ['Berdiri tegak, kaki rapat.', 'Bungkukkan badan, lengan menjuntai.', 'Sentuh ujung kaki, tahan.'], why: 'Meregangkan paha belakang dan punggung bawah.' }
];
for (const e of EX) {
  e.tg = e.mir ? [e.A, mirror(e.A)] : [e.A];
  if (e.id === 'siap') continue;
  e.tr = e.tr || 900;
  e.seq = [{ p: NEU, h: 450 }, { p: e.A, h: e.hold }];
  if (e.mir) e.seq.push({ p: NEU, h: 300 }, { p: mirror(e.A), h: e.hold });
  e.total = e.seq.reduce((a, s) => a + e.tr + s.h, 0);
  e.req = Math.min(1400, Math.round(e.hold * .7));
}
const EXI = {}; EX.forEach((e, i) => EXI[e.id] = i);
const ease = u => u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u);
function animAt(ex, T) {
  const n = ex.seq.length; T = ((T % ex.total) + ex.total) % ex.total; let acc = 0;
  for (let i = 0; i < n; i++) {
    const s = ex.seq[i], pv = ex.seq[(i + n - 1) % n], dur = ex.tr + s.h;
    if (T < acc + dur) {
      const u = T - acc;
      const p = u < ex.tr ? lerpPose(pv.p, s.p, ease(u / ex.tr)) : s.p;
      return { p, i, u, left: dur - u, hit: s.p !== NEU && u >= ex.tr * .85 };
    }
    acc += dur;
  }
}

/* ---------- Ekstraksi fitur (57 fitur) ---------- */
const SEGS = [[1, 3], [3, 5], [2, 4], [4, 6], [7, 9], [9, 11], [8, 10], [10, 12]];
const PAIRS = [[5, 6], [5, 0], [6, 0], [5, 2], [6, 1], [11, 12], [9, 10], [5, 7], [6, 8], [5, 11], [6, 12]];
const NF = 26 + 20 + PAIRS.length;
function bodyNorm(J) {
  const H = [(J[7][0] + J[8][0]) / 2, (J[7][1] + J[8][1]) / 2], S = [(J[1][0] + J[2][0]) / 2, (J[1][1] + J[2][1]) / 2];
  const tor = Math.hypot(S[0] - H[0], S[1] - H[1]), sw = Math.hypot(J[1][0] - J[2][0], J[1][1] - J[2][1]);
  return { H, S, sc: Math.max(.2, (tor + 1.4 * sw) / 2) };
}
function feat(J) {
  const { H, S, sc } = bodyNorm(J);
  const n = J.map(j => [(j[0] - H[0]) / sc, (j[1] - H[1]) / sc]);
  const f = [];
  for (const j of n) f.push(j[0], j[1]);
  const ang = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], r = Math.hypot(dx, dy) || 1; f.push(dx / r, dy / r); };
  for (const [a, b] of SEGS) ang(n[a], n[b]);
  const Sn = [(n[1][0] + n[2][0]) / 2, (n[1][1] + n[2][1]) / 2];
  ang([0, 0], Sn); ang(Sn, n[0]);
  for (const [a, b] of PAIRS) f.push(Math.hypot(n[a][0] - n[b][0], n[a][1] - n[b][1]));
  return f;
}

/* ---------- Data sintetis ---------- */
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let RND = mulberry(7);
const gauss = () => { let u = 0, v = 0; while (!u) u = RND(); v = RND(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const U = (a, b) => a + (b - a) * RND();
function jitterPose(p, s) {
  const q = { ...p };
  for (const k of ['la1', 'la2', 'ra1', 'ra2', 'll1', 'll2', 'rl1', 'rl2']) q[k] += gauss() * 7 * s;
  q.t += gauss() * 3 * s; q.hd += gauss() * 4 * s; q.hx += gauss() * .035 * s; q.sh += gauss() * .025 * s; q.tl *= 1 + gauss() * .03 * s;
  return q;
}
function sampleJ(p, s) {
  const L = {}; for (const k in LEN0) L[k] = LEN0[k] * (1 + gauss() * .05);
  L.sw = LEN0.sw * U(.85, 1.2);
  const J = fk(jitterPose(p, s), L);
  const r = rad(gauss() * 2.5 * s), c = Math.cos(r), sn = Math.sin(r), k = U(.9, 1.1);
  return J.map(j => [(j[0] * c - j[1] * sn) * k + gauss() * .022 * s, (j[1] * c + j[0] * sn) * k + gauss() * .022 * s]);
}
function neutralSample(s) {
  if (RND() < .4) {
    const p = P({ la1: -U(2, 30), ra1: U(2, 30), la2: -U(0, 30), ra2: U(0, 30), ll1: -U(2, 14), rl1: U(2, 14), ll2: -U(0, 12), rl2: U(0, 12), t: gauss() * 2, hd: gauss() * 3 });
    return sampleJ(p, s);
  }
  const e = EX[1 + (RND() * (EX.length - 1) | 0)];
  const tg = e.tg[RND() * e.tg.length | 0];
  return sampleJ(lerpPose(NEU, tg, U(.05, .5)), s);
}
function genSet(nPer, nNeu, noise, seed) {
  RND = mulberry(seed); const X = [], y = [];
  for (let c = 0; c < EX.length; c++) {
    const n = c === 0 ? nNeu : nPer;
    for (let i = 0; i < n; i++) {
      let J;
      if (c === 0) J = neutralSample(noise);
      else { const e = EX[c], tg = e.tg[RND() * e.tg.length | 0]; J = sampleJ(lerpPose(NEU, tg, U(.86, 1.03)), noise); }
      X.push(feat(J)); y.push(c);
    }
  }
  return { X, y };
}

/* ---------- Random Forest ---------- */
const tick = () => new Promise(r => setTimeout(r, 0));
class RForest {
  constructor(o = {}) { this.nT = o.nT || 36; this.maxD = o.maxD || 12; this.minS = o.minS || 4; this.trees = []; }
  async fit(X, y, nc, prog) {
    const n = y.length, d = X[0].length; this.nc = nc; this.d = d; this.trees = [];
    const flat = new Float32Array(n * d); for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) flat[i * d + j] = X[i][j];
    const mtry = Math.max(5, Math.round(Math.sqrt(d) * 1.3));
    this.lc = new Float64Array(nc); this.rc = new Float64Array(nc);
    for (let t = 0; t < this.nT; t++) {
      const idx = new Int32Array(Math.floor(n * .65)); for (let i = 0; i < idx.length; i++) idx[i] = (RND() * n) | 0;
      this.trees.push(this.build(flat, y, idx, 0, d, nc, mtry));
      if (t % 3 === 2) { if (prog) prog((t + 1) / this.nT); await tick(); }
    }
  }
  leaf(cnt, n) { const p = new Float32Array(cnt.length); for (let c = 0; c < cnt.length; c++) p[c] = cnt[c] / n; return { p }; }
  build(X, y, idx, depth, d, nc, mtry) {
    const n = idx.length, cnt = new Float64Array(nc);
    for (let i = 0; i < n; i++) cnt[y[idx[i]]]++;
    let mx = 0; for (let c = 0; c < nc; c++) if (cnt[c] > mx) mx = cnt[c];
    if (depth >= this.maxD || n < this.minS || mx === n) return this.leaf(cnt, n);
    const lc = this.lc, rc = this.rc;
    let best = Infinity, bf = -1, bt = 0;
    for (let m = 0; m < mtry; m++) {
      const f = (RND() * d) | 0;
      for (let k = 0; k < 6; k++) {
        const th = X[idx[(RND() * n) | 0] * d + f]; lc.fill(0); let ln = 0;
        for (let i = 0; i < n; i++) { const ii = idx[i]; if (X[ii * d + f] <= th) { lc[y[ii]]++; ln++; } }
        const rn = n - ln; if (ln < 2 || rn < 2) continue;
        let gl = 0, gr = 0; for (let c = 0; c < nc; c++) { gl += lc[c] * lc[c]; const r = cnt[c] - lc[c]; gr += r * r; }
        const sc = (ln - gl / ln) + (rn - gr / rn);
        if (sc < best) { best = sc; bf = f; bt = th; }
      }
    }
    if (bf < 0) return this.leaf(cnt, n);
    const L = [], R = [];
    for (let i = 0; i < n; i++) (X[idx[i] * d + bf] <= bt ? L : R).push(idx[i]);
    return { f: bf, t: bt, l: this.build(X, y, Int32Array.from(L), depth + 1, d, nc, mtry), r: this.build(X, y, Int32Array.from(R), depth + 1, d, nc, mtry) };
  }
  predict(x) {
    const out = new Float64Array(this.nc);
    for (const t of this.trees) { let nd = t; while (!nd.p) nd = x[nd.f] <= nd.t ? nd.l : nd.r; for (let c = 0; c < this.nc; c++) out[c] += nd.p[c]; }
    for (let c = 0; c < this.nc; c++) out[c] /= this.trees.length;
    return out;
  }
}

/* ---------- SVM RBF (Random Fourier Features + hinge loss, one-vs-rest) ---------- */
class RBFSVM {
  constructor(o = {}) { this.D = o.D || 240; this.epochs = o.epochs || 16; }
  z(x) {
    const D = this.D, d = this.d, out = new Float64Array(D), sc = Math.sqrt(2 / D);
    const xs = new Float64Array(d); for (let j = 0; j < d; j++) xs[j] = (x[j] - this.mu[j]) / this.sd[j];
    for (let i = 0; i < D; i++) { let s = this.b[i]; const o = i * d; for (let j = 0; j < d; j++) s += this.W[o + j] * xs[j]; out[i] = sc * Math.cos(s); }
    return out;
  }
  async fit(X, y, nc, prog) {
    const n = y.length, d = X[0].length, D = this.D; this.d = d; this.nc = nc;
    this.mu = new Float64Array(d); this.sd = new Float64Array(d);
    for (let j = 0; j < d; j++) { let s = 0; for (let i = 0; i < n; i++) s += X[i][j]; this.mu[j] = s / n; }
    for (let j = 0; j < d; j++) { let s = 0; for (let i = 0; i < n; i++) s += (X[i][j] - this.mu[j]) ** 2; this.sd[j] = Math.sqrt(s / n) || 1; }
    const gamma = 1.2 / d, sg = Math.sqrt(2 * gamma);
    this.W = new Float64Array(D * d); for (let i = 0; i < D * d; i++) this.W[i] = gauss() * sg;
    this.b = new Float64Array(D); for (let i = 0; i < D; i++) this.b[i] = RND() * 2 * Math.PI;
    const Z = new Array(n); for (let i = 0; i < n; i++) Z[i] = this.z(X[i]);
    const w = []; for (let c = 0; c < nc; c++) w.push(new Float64Array(D + 1));
    const cw = new Float64Array(nc); const cnt = new Float64Array(nc); for (const v of y) cnt[v]++;
    for (let c = 0; c < nc; c++) cw[c] = Math.min(10, (n - cnt[c]) / Math.max(1, cnt[c]));
    const order = Array.from({ length: n }, (_, i) => i);
    for (let ep = 0; ep < this.epochs; ep++) {
      for (let i = n - 1; i > 0; i--) { const j = (RND() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
      const lr = 1.6 / (1 + .35 * ep);
      for (let oi = 0; oi < n; oi++) {
        const i = order[oi], z = Z[i], yi = y[i];
        for (let c = 0; c < nc; c++) {
          const wc = w[c], t = yi === c ? 1 : -1; let s = wc[D];
          for (let k = 0; k < D; k++) s += wc[k] * z[k];
          if (t * s < 1) { const g = lr * t * (t > 0 ? cw[c] : 1) * .5; for (let k = 0; k < D; k++) wc[k] += g * z[k]; wc[D] += g * .2; }
        }
        if (oi % 40 === 0) for (let c = 0; c < nc; c++) { const wc = w[c]; for (let k = 0; k < D; k++) wc[k] *= 1 - lr * 4e-4; }
      }
      if (prog) prog((ep + 1) / this.epochs); await tick();
    }
    this.w = w;
  }
  predict(x) {
    const z = this.z(x), D = this.D, s = new Float64Array(this.nc); let mx = -1e9;
    for (let c = 0; c < this.nc; c++) { const wc = this.w[c]; let v = wc[D]; for (let k = 0; k < D; k++) v += wc[k] * z[k]; s[c] = v; if (v > mx) mx = v; }
    let tot = 0; for (let c = 0; c < this.nc; c++) { s[c] = Math.exp((s[c] - mx) * 3.2); tot += s[c]; }
    for (let c = 0; c < this.nc; c++) s[c] /= tot;
    return s;
  }
}

function argmax(a) { let m = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[m]) m = i; return m; }
function evaluate(M, test) {
  const nc = EX.length, mk = () => Array.from({ length: nc }, () => new Array(nc).fill(0));
  const cm = { rf: mk(), svm: mk(), ens: mk() }; const ok = { rf: 0, svm: 0, ens: 0 };
  for (let i = 0; i < test.y.length; i++) {
    const r = M.predict(test.X[i]);
    for (const k of ['rf', 'svm', 'ens']) { const p = argmax(r[k]); cm[k][test.y[i]][p]++; if (p === test.y[i]) ok[k]++; }
  }
  const n = test.y.length;
  return { acc: { rf: ok.rf / n, svm: ok.svm / n, ens: ok.ens / n }, cm, n };
}
class Model {
  constructor() { this.rf = new RForest(); this.svm = new RBFSVM(); this.ready = false; }
  async train(X, y, prog) {
    const t0 = performance.now();
    await this.rf.fit(X, y, EX.length, v => prog && prog('Random Forest', v * .45));
    const t1 = performance.now();
    await this.svm.fit(X, y, EX.length, v => prog && prog('SVM RBF', .45 + v * .55));
    this.time = { rf: t1 - t0, svm: performance.now() - t1 }; this.ready = true;
  }
  predict(f) {
    const rf = this.rf.predict(f), svm = this.svm.predict(f), ens = new Float64Array(rf.length);
    for (let i = 0; i < rf.length; i++) ens[i] = (rf[i] + svm[i]) / 2;
    return { rf, svm, ens };
  }
}

/* ---------- Kemiripan & petunjuk perbaikan ---------- */
function normJ(J) { const { H, sc } = bodyNorm(J); return J.map(j => [(j[0] - H[0]) / sc, (j[1] - H[1]) / sc]); }
const JW = [0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 12];
let NN = null;
function compare(Ju, ex) {
  const nu = normJ(Ju); let best = null;
  NN = NN || normJ(fk(NEU));
  for (const tp of ex.tg) {
    const nt = normJ(fk(tp)); const errs = JW.map(i => Math.hypot(nu[i][0] - nt[i][0], nu[i][1] - nt[i][1]));
    const m = errs.reduce((a, b) => a + b, 0) / errs.length;
    if (!best || m < best.m) best = { m, errs, nt, tp };
  }
  const bad = new Set(); JW.forEach((j, k) => { if (best.errs[k] > .3) bad.add(j); });
  // galat per sendi (0..12), sendi yang berperan pada gerakan ini, dan jarak ke posisi berdiri biasa
  const errs = new Array(13).fill(0), act = new Array(13).fill(false);
  JW.forEach((j, k) => { errs[j] = best.errs[k]; act[j] = Math.hypot(best.nt[j][0] - NN[j][0], best.nt[j][1] - NN[j][1]) > .12; });
  if (!act.some(Boolean)) JW.forEach(j => act[j] = true);
  let sE = 0, sE0 = 0, sR = 0, nA = 0;
  JW.forEach(j => { sR += Math.hypot(nu[j][0] - NN[j][0], nu[j][1] - NN[j][1]); if (act[j]) { sE += errs[j]; sE0 += Math.hypot(best.nt[j][0] - NN[j][0], best.nt[j][1] - NN[j][1]); nA++; } });
  const E = sE / nA, E0 = sE0 / nA, R = sR / JW.length;
  const sim = Math.max(0, Math.min(100, Math.round(100 * (1 - best.m / .75))));
  const hints = [];
  const arm = (nm, s, w, sx) => {
    const du = [nu[w][0] - nu[s][0], nu[w][1] - nu[s][1]], dt = [best.nt[w][0] - best.nt[s][0], best.nt[w][1] - best.nt[s][1]];
    const e = Math.hypot(du[0] - dt[0], du[1] - dt[1]); if (e < .38) return;
    if (dt[1] < du[1] - .22) hints.push([e, nm + ': angkat lebih tinggi']);
    else if (dt[1] > du[1] + .22) hints.push([e, nm + ': turunkan sedikit']);
    else hints.push([e, nm + (((dt[0] - du[0]) * sx) > 0 ? ': lebarkan ke samping' : ': rapatkan ke badan')]);
  };
  arm('Lengan kiri', 1, 5, -1); arm('Lengan kanan', 2, 6, 1);
  const leg = (nm, h, a, sx) => {
    const du = [nu[a][0] - nu[h][0], nu[a][1] - nu[h][1]], dt = [best.nt[a][0] - best.nt[h][0], best.nt[a][1] - best.nt[h][1]];
    const e = Math.hypot(du[0] - dt[0], du[1] - dt[1]); if (e < .4) return;
    if (dt[1] < du[1] - .25) hints.push([e, nm + ': angkat lebih tinggi']);
    else hints.push([e, nm + (((dt[0] - du[0]) * sx) > 0 ? ': buka lebih lebar' : ': rapatkan')]);
  };
  leg('Kaki kiri', 7, 11, -1); leg('Kaki kanan', 8, 12, 1);
  const hd = (n) => Math.atan2(n[0][0] - (n[1][0] + n[2][0]) / 2, -(n[0][1] - (n[1][1] + n[2][1]) / 2)) * 180 / Math.PI;
  const dh = hd(best.nt) - hd(nu);
  if (Math.abs(dh) > 16) hints.push([Math.abs(dh) / 40, dh > 0 ? 'Kepala: miringkan ke kanan' : 'Kepala: miringkan ke kiri']);
  hints.sort((a, b) => b[0] - a[0]);
  return { sim, bad, hints: hints.slice(0, 2).map(h => h[1]), tp: best.tp, errs, act, E, E0, R };
}

/* ---------- Penilaian warna: hijau = benar, kuning = kurang tepat, merah = salah ---------- */
const LV_G = .2, LV_Y = .4;
const JG_E = .16, JY_E = .42;                      // batas galat rata-rata: benar < .16 <= kurang tepat < .42 <= salah                       // batas galat per sendi (satuan: panjang badan ternormalisasi)
const lvlOf = e => e < LV_G ? 2 : e < LV_Y ? 1 : 0;
const VERD = { 2: ['Benar', '✓'], 1: ['Kurang tepat', '!'], 0: ['Salah', '✕'], '-1': ['Belum terdeteksi', '•'] };
class Judge {
  constructor() { this.reset(); }
  reset() { this.n = 0; this.e = new Array(13).fill(0); this.E = 0; this.R = 0; }
  // cmp = hasil compare(); pT = peluang gerakan target menurut model (sudah dihaluskan)
  step(cmp, pT, vj) {
    const a = this.n ? .25 : 1; this.n++;
    this.E += (cmp.E - this.E) * a; this.R += (cmp.R - this.R) * a;
    for (let i = 0; i < 13; i++) this.e[i] += (cmp.errs[i] - this.e[i]) * a;
    const prog = cmp.E0 > .05 ? Math.max(0, 1 - this.E / cmp.E0) : 0;
    let v;
    if (pT < .3 && prog < .5 && this.R < .2) v = -1;          // masih berdiri biasa
    else if (pT > .45 && this.E < JG_E) v = 2;                 // benar
    else if (this.E < JY_E || pT > .45) v = 1;                 // kurang tepat
    else v = 0;                                                // salah
    // warna tiap sendi sendiri: 2 hijau, 1 kuning, 0 merah, -1 abu-abu (belum bergerak / sendi tidak terdeteksi)
    const lv = this.e.map((x, i) => v < 0 || (vj && !vj[i]) ? -1 : lvlOf(x));
    return { v, lv, E: this.E, R: this.R, prog };
  }
}
