/* ===== APLIKASI: render, kamera, sesi, UI ===== */
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem("sigerak." + k);
      return v == null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("sigerak." + k, JSON.stringify(v));
    } catch (e) {}
  },
};
const cfg = {
  style: store.get("style", "cartoon") === "stick" ? "stick" : "cartoon",
  ch: store.get("ch", "sigi"),
  model: "ens",
  theme: store.get("theme", "auto"),
  speed: 1,
  reps: 5,
  vibe: true,
};
const PRESETS = [
  {
    id: "kilat",
    n: "Pemanasan Kilat",
    d: "5 gerakan · ±4 menit",
    ids: ["leher", "rentang", "atas", "pinggang", "squat"],
  },
  {
    id: "lengkap",
    n: "Pemanasan Lengkap",
    d: "16 gerakan · kepala ke kaki",
    ids: EX.slice(1).map((e) => e.id),
  },
  {
    id: "atas",
    n: "Tubuh Atas",
    d: "9 gerakan",
    ids: [
      "leher",
      "bahu",
      "rentang",
      "atas",
      "tepuk",
      "dada",
      "silang",
      "triceps",
      "samping",
    ],
  },
  {
    id: "bawah",
    n: "Tubuh Bawah",
    d: "6 gerakan",
    ids: ["pinggang", "squat", "lunge", "lutut", "paha", "kaki"],
  },
  {
    id: "kardio",
    n: "Kardio Ceria",
    d: "4 gerakan",
    ids: ["tepuk", "lutut", "jack", "squat"],
  },
];
const CHARS = {
  sigi: {
    shirt: "#FF6B2C",
    shorts: "#1B4FD8",
    skin: "#E9A877",
    hair: "#2A1A12",
    shoe: "#FFFFFF",
    band: "#FFC83D",
    girl: false,
  },
  rara: {
    shirt: "#0E9384",
    shorts: "#FFC83D",
    skin: "#C98B5E",
    hair: "#3A2318",
    shoe: "#FFFFFF",
    band: "#FF6B2C",
    girl: true,
  },
};
let TH = {};
function readTheme() {
  const cs = getComputedStyle(document.documentElement),
    g = (n) => cs.getPropertyValue(n).trim();
  TH = {
    ink: g("--stick"),
    accent: g("--accent"),
    good: g("--good"),
    bad: g("--bad"),
    near: g("--near"),
    none: g("--none"),
    sun: g("--sun"),
    teal: g("--teal"),
  };
}

/* ---------- Penggambaran ---------- */
function fitCanvas(c) {
  const d = Math.min(2, window.devicePixelRatio || 1),
    w = Math.round(c.clientWidth * d),
    h = Math.round(c.clientHeight * d);
  if (!w || !h) return false;
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return true;
}
function worldTx(ctx, c) {
  const k = Math.min(c.width / 3.9, c.height / 4.35);
  ctx.setTransform(k, 0, 0, k, c.width / 2, c.height / 2 + 0.18 * k);
  return k;
}
function line(ctx, a, b) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}
function lerp2(a, b, k) {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}

const LVC = (lv) =>
  lv === 2
    ? TH.good
    : lv === 1
      ? TH.near
      : lv === 0
        ? TH.bad
        : lv === -1
          ? TH.none
          : null; // hijau / kuning / merah
function drawStick(ctx, J, o = {}) {
  // o.lv = tingkat per sendi (2 benar, 1 kurang tepat, 0 salah, -1 netral); o.v = penilaian keseluruhan
  const col = o.col || TH.ink,
    bad = o.bad || new Set(),
    lv = o.lv || null,
    tcol = (o.v != null && LVC(o.v)) || col;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const mid = (a, b) => lerp2(J[a], J[b], 0.5),
    S = mid(1, 2),
    H = mid(7, 8);
  const jc = (i) => (lv ? LVC(lv[i]) : null) || (bad.has(i) ? TH.bad : col);
  const seg = (a, b) => {
    ctx.strokeStyle = lv
      ? LVC(Math.min(lv[a], lv[b])) || col
      : bad.has(a) || bad.has(b)
        ? TH.bad
        : col;
    ctx.lineWidth = 0.075;
    line(ctx, J[a], J[b]);
  };
  const part = (ids, p, q) => {
    ctx.strokeStyle = lv
      ? LVC(Math.min(...ids.map((i) => lv[i]))) || col
      : tcol;
    ctx.lineWidth = 0.075;
    line(ctx, p, q);
  };
  part([1, 2, 7, 8], S, H);
  part([1, 2], J[1], J[2]);
  part([7, 8], J[7], J[8]);
  part([0, 1, 2], S, J[0]);
  seg(1, 3);
  seg(3, 5);
  seg(2, 4);
  seg(4, 6);
  seg(7, 9);
  seg(9, 11);
  seg(8, 10);
  seg(10, 12);
  ctx.lineWidth = 0.07;
  ctx.strokeStyle = jc(0);
  ctx.fillStyle = "rgba(255,255,255,.12)";
  ctx.beginPath();
  ctx.arc(J[0][0], J[0][1], 0.25, 0, 7);
  ctx.fill();
  ctx.stroke();
  const dot = (i, r) => {
    ctx.fillStyle = lv ? jc(i) : bad.has(i) ? TH.bad : TH.accent;
    ctx.beginPath();
    ctx.arc(J[i][0], J[i][1], r, 0, 7);
    ctx.fill();
    if (lv) {
      ctx.strokeStyle = "rgba(255,255,255,.9)";
      ctx.lineWidth = 0.025;
      ctx.stroke();
    }
  };
  for (const i of [1, 2, 3, 4, 7, 8, 9, 10]) dot(i, 0.06);
  for (const i of [5, 6, 11, 12]) dot(i, 0.1);
}

function drawCartoon(ctx, J, ch, o = {}) {
  const C = CHARS[ch],
    OUT = "#0B1724",
    mood = o.mood || 0,
    tm = o.t || 0;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const S = lerp2(J[1], J[2], 0.5),
    H = lerp2(J[7], J[8], 0.5);
  const stroke = (pts, w, c) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  };
  // bayangan
  const gy = Math.max(J[11][1], J[12][1]) + 0.1;
  ctx.fillStyle = "rgba(8,20,32,.22)";
  ctx.beginPath();
  ctx.ellipse((J[11][0] + J[12][0]) / 2, gy + 0.08, 1.1, 0.13, 0, 0, 7);
  ctx.fill();
  // kaki
  for (const [h, k, a, sx] of [
    [7, 9, 11, -1],
    [8, 10, 12, 1],
  ]) {
    const m = lerp2(J[h], J[k], 0.62);
    stroke([J[h], J[k], J[a]], 0.27, OUT);
    stroke([J[k], J[a]], 0.2, C.skin);
    stroke([J[h], m], 0.27, C.shorts);
    stroke([m, J[k]], 0.2, C.skin);
    // kaus kaki + sepatu
    const d = [J[a][0] - J[k][0], J[a][1] - J[k][1]],
      L = Math.hypot(d[0], d[1]) || 1,
      u = [d[0] / L, d[1] / L];
    ctx.save();
    ctx.translate(J[a][0] + u[0] * 0.03, J[a][1] + u[1] * 0.03 + 0.07);
    ctx.rotate(Math.atan2(u[0], u[1]) * -0.0);
    ctx.fillStyle = C.shoe;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.ellipse(sx * 0.07, 0.02, 0.2, 0.1, 0, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.shirt;
    ctx.beginPath();
    ctx.ellipse(sx * 0.07, 0.05, 0.2, 0.04, 0, 0, Math.PI);
    ctx.fill();
    ctx.restore();
  }
  // celana pendek
  stroke([J[7], J[8]], 0.36, OUT);
  stroke([J[7], J[8]], 0.29, C.shorts);
  // badan
  const body = [
    J[1],
    J[2],
    [J[8][0] + 0.03, J[8][1]],
    [J[7][0] - 0.03, J[7][1]],
  ];
  ctx.beginPath();
  body.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 0.24;
  ctx.stroke();
  ctx.fillStyle = OUT;
  ctx.fill();
  ctx.strokeStyle = C.shirt;
  ctx.lineWidth = 0.17;
  ctx.stroke();
  ctx.fillStyle = C.shirt;
  ctx.fill();
  const M = lerp2(S, H, 0.45),
    ta = Math.atan2(S[0] - H[0], -(S[1] - H[1]));
  ctx.save();
  ctx.translate(M[0], M[1]);
  ctx.rotate(ta);
  ctx.fillStyle = C.band;
  ctx.beginPath();
  ctx.arc(0, 0, 0.13, 0, 7);
  ctx.fill();
  ctx.fillStyle = OUT;
  ctx.font = '800 .17px "Baloo 2",sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(ch === "sigi" ? "S" : "R", 0, 0.01);
  ctx.restore();
  // leher
  stroke([S, J[0]], 0.17, OUT);
  stroke([S, J[0]], 0.1, C.skin);
  // lengan
  for (const [s, e, w] of [
    [1, 3, 5],
    [2, 4, 6],
  ]) {
    const m = lerp2(J[s], J[e], 0.5);
    stroke([J[s], J[e], J[w]], 0.2, OUT);
    stroke([J[e], J[w]], 0.14, C.skin);
    stroke([J[s], m], 0.2, C.shirt);
    stroke([m, J[e]], 0.14, C.skin);
    ctx.fillStyle = C.skin;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 0.045;
    ctx.beginPath();
    ctx.arc(J[w][0], J[w][1], 0.11, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
  // kepala
  const hd = J[0],
    th = Math.atan2(hd[0] - S[0], -(hd[1] - S[1]));
  ctx.save();
  ctx.translate(hd[0], hd[1]);
  ctx.rotate(th);
  if (C.girl) {
    ctx.fillStyle = C.hair;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.arc(0.36, -0.12, 0.13, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = C.skin;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 0.055;
  ctx.beginPath();
  ctx.arc(0, 0, 0.31, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-0.3, 0.03, 0.06, 0, 7);
  ctx.arc(0.3, 0.03, 0.06, 0, 7);
  ctx.fill();
  ctx.fillStyle = C.hair;
  ctx.beginPath();
  ctx.arc(0, 0, 0.335, Math.PI * 1.03, Math.PI * 1.97);
  ctx.quadraticCurveTo(0.15, -0.17, -0.08, -0.14);
  ctx.quadraticCurveTo(-0.2, -0.12, -0.335 * Math.cos(0.03 * Math.PI), -0.02);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.band;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.arc(0, 0, 0.32, Math.PI * 1.08, Math.PI * 1.92);
  ctx.arc(0, 0.03, 0.3, Math.PI * 1.9, Math.PI * 1.1, true);
  ctx.closePath();
  ctx.fill();
  const blink = tm % 3.6 > 3.45 ? 0.015 : 0.055;
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 0.03;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sx * 0.11, 0.06, 0.065, blink * 1.3, 0, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = OUT;
    ctx.beginPath();
    ctx.arc(sx * 0.11, 0.065, blink > 0.03 ? 0.032 : 0.01, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#fff";
  }
  ctx.fillStyle = "rgba(255,90,100,.45)";
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sx * 0.19, 0.15, 0.05, 0.03, 0, 0, 7);
    ctx.fill();
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 0.04;
  ctx.beginPath();
  if (mood === 1) {
    ctx.fillStyle = "#7A2230";
    ctx.arc(0, 0.14, 0.09, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mood === 2) {
    ctx.ellipse(0, 0.19, 0.04, 0.03, 0, 0, 7);
    ctx.stroke();
  } else {
    ctx.arc(0, 0.12, 0.08, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

function renderWorld(c, J, style, o = {}) {
  if (!fitCanvas(c)) return;
  const ctx = c.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  const k = worldTx(ctx, c);
  ctx.strokeStyle = "rgba(120,150,175,.45)";
  ctx.lineWidth = 0.035;
  ctx.setLineDash([0.12, 0.12]);
  ctx.beginPath();
  ctx.moveTo(-1.8, G + 0.22);
  ctx.lineTo(1.8, G + 0.22);
  ctx.stroke();
  ctx.setLineDash([]);
  if (style === "stick") drawStick(ctx, J, o);
  else drawCartoon(ctx, J, o.ch || cfg.ch, o);
}

/* ---------- Mode sumber gerakan ---------- */
const S = { mode: "off", pl: null, lastT: -1, fps: 0, vis: true, rec: null };
let M = null,
  SM = null,
  T0 = performance.now(),
  cur = 0,
  playing = true,
  lastDemoBias = 0,
  bias = {};
let plan = PRESETS[0].ids.slice(),
  planId = "kilat";
const sess = {
  running: false,
  i: 0,
  reps: 0,
  held: 0,
  locked: false,
  in: false,
  t0: 0,
  sims: [],
  res: [],
  pause: 0,
};
let live = { J: null, cmp: null, p: null };
const JD = new Judge();

function setSource(mode, label, dot) {
  S.mode = mode;
  $("#srcChip span").textContent = label;
  $("#srcChip .dot").style.setProperty("--c", dot || "var(--muted)");
  $("#demoQ").hidden = mode !== "demo";
  $("#vid").hidden = !(mode === "cam" || mode === "video");
  $("#playerView").classList.toggle("pip", mode === "cam" || mode === "video");
  if (!(mode === "cam" || mode === "video")) {
    $("#playerView").style.aspectRatio = "";
    S.dims = null;
  }
  $("#playerTag").textContent =
    mode === "demo"
      ? "Pemain virtual (demo)"
      : mode === "cam"
        ? "Kamera"
        : mode === "video"
          ? "Video"
          : "Siap";
  $("#demoBtn").textContent = mode === "demo" ? "Hentikan demo" : "Mode Demo";
  $("#camBtn").textContent =
    mode === "cam" ? "Matikan kamera" : "Nyalakan kamera";
}
function stopMedia() {
  const v = $("#vid");
  if (v.srcObject) {
    v.srcObject.getTracks().forEach((t) => t.stop());
    v.srcObject = null;
  }
  v.pause();
  v.removeAttribute("src");
  live = { J: null, cmp: null, p: null };
}
async function loadPose() {
  if (S.pl) return S.pl;
  $("#camMsg").textContent = "Memuat model BlazePose…";
  const V =
    await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs");
  const fs = await V.FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
  );
  const mk = (d) =>
    V.PoseLandmarker.createFromOptions(fs, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
        delegate: d,
      },
      runningMode: "VIDEO",
      numPoses: 1,
    });
  try {
    S.pl = await mk("GPU");
  } catch (e) {
    S.pl = await mk("CPU");
  }
  return S.pl;
}
async function startCam() {
  if (S.mode === "cam") {
    stopMedia();
    setSource("off", "Belum aktif");
    $("#camMsg").textContent = "Kamera dimatikan.";
    return;
  }
  stopMedia();
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
      throw new Error("nocam");
    const st = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: "user" },
      audio: false,
    });
    const v = $("#vid");
    v.srcObject = st;
    await v.play();
    setSource("cam", "Kamera aktif", "var(--good)");
    try {
      await loadPose();
      $("#camMsg").textContent =
        "BlazePose aktif. Berdiri 2–3 meter dari kamera sampai seluruh tubuh terlihat.";
    } catch (e) {
      stopMedia();
      setSource("off", "Model gagal dimuat", "var(--bad)");
      $("#camMsg").textContent =
        "Model BlazePose tidak bisa diunduh (periksa koneksi internet). Gunakan Mode Demo untuk mencoba.";
    }
  } catch (e) {
    setSource("off", "Kamera tidak tersedia", "var(--bad)");
    $("#camMsg").textContent =
      "Kamera diblokir di tampilan ini. Buka berkas SIGERAK langsung di browser (Chrome atau Edge) dan izinkan kamera. Sementara itu, coba Mode Demo.";
  }
}
async function startVideo(file) {
  stopMedia();
  const v = $("#vid");
  v.src = URL.createObjectURL(file);
  v.loop = true;
  v.muted = true;
  try {
    await v.play();
    setSource("video", "Video diputar", "var(--teal)");
    await loadPose();
    $("#camMsg").textContent = "Video dianalisis dengan BlazePose.";
  } catch (e) {
    stopMedia();
    setSource("off", "Model gagal dimuat", "var(--bad)");
    $("#camMsg").textContent =
      "Model BlazePose tidak bisa dimuat di tampilan ini. Buka berkas langsung di browser, atau pakai Mode Demo.";
  }
}
function toggleDemo() {
  if (S.mode === "demo") {
    setSource("off", "Belum aktif");
    live = { J: null, cmp: null, p: null };
    return;
  }
  stopMedia();
  setSource("demo", "Mode demo", "var(--sun)");
  $("#camMsg").textContent =
    "Pemain virtual mengikuti contoh gerakan dengan sedikit ketidaktepatan, lalu dibaca oleh model yang sama seperti kamera sungguhan.";
}
function lmToJ(lm, vw, vh) {
  const g = (i) => [(1 - lm[i].x) * vw, lm[i].y * vh],
    e = [(g(7)[0] + g(8)[0]) / 2, (g(7)[1] + g(8)[1]) / 2];
  const J = [
    e,
    g(11),
    g(12),
    g(13),
    g(14),
    g(15),
    g(16),
    g(23),
    g(24),
    g(25),
    g(26),
    g(27),
    g(28),
  ];
  const vv = (i) => lm[i].visibility ?? 1,
    vj = [
      (vv(7) + vv(8)) / 2,
      vv(11),
      vv(12),
      vv(13),
      vv(14),
      vv(15),
      vv(16),
      vv(23),
      vv(24),
      vv(25),
      vv(26),
      vv(27),
      vv(28),
    ].map((x) => x > 0.45);
  const vis =
    [11, 12, 23, 24].every((i) => vv(i) > 0.45) &&
    vj.filter(Boolean).length >= 10; // badan cukup terlihat; sendi yang tidak terlihat jadi abu-abu
  return { J, vis, vj };
}
function demoJ(now) {
  const ex = EX[cur],
    q = +$("#demoQual").value,
    T = (now - T0) * cfg.speed;
  if (now - lastDemoBias > 2800) {
    lastDemoBias = now;
    bias = {};
    const s = [4, 17, 38][q];
    for (const k of [
      "la1",
      "la2",
      "ra1",
      "ra2",
      "ll1",
      "ll2",
      "rl1",
      "rl2",
      "t",
      "hd",
    ])
      bias[k] = gauss() * s * (q === 2 ? 1.6 : 1);
  }
  const a = animAt(ex, T - 450 * cfg.speed);
  const p = { ...a.p };
  if (q) for (const k in bias) if (Math.abs(p[k] - NEU[k]) > 8) p[k] += bias[k];
  if (q === 2) {
    p.la1 = lerpPose(p, NEU, 0.6).la1;
    p.ra1 = lerpPose(p, NEU, 0.6).ra1;
  }
  return fk(p).map((j) => [j[0] + gauss() * 0.012, j[1] + gauss() * 0.012]);
}

/* ---------- Rekaman kerangka (disimpan di database lewat server) ---------- */
let SK = null; // perekam kerangka sesi yang sedang berjalan
function skStart() {
  SK =
    me && me.role === "siswa"
      ? {
          id:
            "r" +
            Date.now().toString(36) +
            Math.random().toString(36).slice(2, 6),
          t: Date.now(),
          t0: null,
          last: -1e9,
          J: [],
          T: [],
          E: [],
          V: [],
          C: [],
          P: [],
        }
      : null;
}
function skRecord(J, now, v) {
  if (
    !SK ||
    !sess.running ||
    sess.pause > now ||
    now - SK.last < 125 ||
    SK.T.length >= 2400
  )
    return;
  if (SK.t0 == null) { SK.t0 = now; vrStart(); }
  SK.last = now;
  const { H, sc } = bodyNorm(J);
  for (const j of J)
    SK.J.push(
      Math.round(((j[0] - H[0]) / sc) * 1000),
      Math.round(((j[1] - H[1]) / sc) * 1000),
    );
  SK.T.push(Math.round(now - SK.t0));
  SK.E.push(cur);
  SK.V.push(v);
  SK.C.push(Math.max(0, Math.round((now - T0) * cfg.speed)));
  // posisi tubuh di bingkai video (pusat pinggul & ukuran, relatif terhadap lebar/tinggi video) agar stickman bisa ditempel di atas video saat diputar
  const d = S.dims;
  SK.P.push(
    d ? Math.round((H[0] / d[0]) * 1e4) : 0,
    d ? Math.round((H[1] / d[1]) * 1e4) : 0,
    d ? Math.round((sc / d[0]) * 1e4) : 0,
  );
}
async function skSave(r) {
  try {
    await API.call("POST", "/api/recordings", {
      id: r.id,
      n: r.T.length,
      J: r.J,
      T: r.T,
      E: r.E,
      V: r.V,
      C: r.C,
      P: r.P,
    });
  } catch (e) {
    console.warn("Rekaman tidak tersimpan:", e.message);
  }
}
/* ---------- Rekaman video sesi (sinkron dengan rekaman kerangka) ---------- */
function vrStart() {
  vrStop();                                   // buang rekaman lama kalau ada
  const st = $("#vid").srcObject;
  if (S.mode !== "cam" || !st || !window.MediaRecorder) return; // hanya mode kamera
  const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"]
    .find((m) => MediaRecorder.isTypeSupported(m));
  try {
    const r = new MediaRecorder(st, { mimeType: mime, videoBitsPerSecond: 350000 });
    r.chunks = [];
    r.ondataavailable = (e) => e.data.size && r.chunks.push(e.data);
    r.start(1000);
    VR = r;
  } catch (e) { VR = null; }
}
function vrStop() {                            // mengembalikan Promise<Blob|null>
  return new Promise((res) => {
    const r = VR; VR = null;
    if (!r || r.state === "inactive") return res(null);
    r.onstop = () => res(r.chunks.length ? new Blob(r.chunks, { type: r.mimeType }) : null);
    r.stop();
  });
}
let VR = null;
async function vrSave(id, blob) {
  // diunggah ke server; hanya guru dengan 2FA yang bisa menontonnya
  if (blob.size > 15.5e6) return console.warn("Video terlalu besar, tidak diunggah.");
  try {
    await API.upload("/api/videos/" + encodeURIComponent(id), blob);
  } catch (e) {
    console.warn("Video tidak tersimpan:", e.message);
  }
}

/* ---------- Deteksi & logika sesi ---------- */
const ROW = { ens: "ens", rf: "rf", svm: "svm" };
function detect(J, now, vj) {
  if (!M || !M.ready) return;
  const f = feat(J),
    pr = M.predict(f),
    raw = pr[ROW[cfg.model]];
  if (S.rec && S.rec.on) {
    S.rec.X.push(f);
  }
  if (!SM) SM = new Float64Array(raw.length);
  for (let i = 0; i < raw.length; i++) SM[i] = SM[i] * 0.6 + raw[i] * 0.4;
  const ex = EX[cur],
    ti = EXI[ex.id],
    pT = SM[ti],
    top = argmax(SM);
  const cmp = compare(J, ex),
    jd = JD.step(cmp, pT, vj);
  live = { J, cmp, p: pr, pT, top, v: jd.v, lv: jd.lv, E: jd.E };
  skRecord(J, now, jd.v);
  const st = sess;
  const need = ex.req;
  if (sess.pause > now) return;
  if (pT > 0.5) {
    if (!st.in) {
      st.in = true;
      st.t0 = now;
    }
    st.held = now - st.t0;
    st.sims.push(cmp.sim);
    if (!st.locked && st.held >= need) {
      st.locked = true;
      st.reps++;
      onRep();
    }
  } else if (pT < 0.3) {
    st.in = false;
    st.held = 0;
    st.locked = false;
  }
}
function onRep() {
  const f = $("#flash");
  f.classList.add("on");
  setTimeout(() => f.classList.remove("on"), 90);
  if (cfg.vibe && navigator.vibrate)
    try {
      navigator.vibrate(70);
    } catch (e) {}
  mood = 1;
  setTimeout(() => (mood = 0), 900);
  SND.rep();
  SND.say(sess.reps >= cfg.reps ? "Selesai" : String(sess.reps));
  if (sess.reps >= cfg.reps) {
    const sims = sess.sims;
    const avg = sims.length
      ? Math.round(sims.reduce((a, b) => a + b, 0) / sims.length)
      : 0;
    if (sess.running) {
      sess.res.push({ id: EX[cur].id, sim: avg });
      sess.pause = performance.now() + 1500;
      setTimeout(nextEx, 1500);
    }
  }
}
let mood = 0;
function nextEx() {
  if (!sess.running) return;
  if (sess.i < plan.length - 1) {
    sess.i++;
    selectEx(EXI[plan[sess.i]], true);
  } else finishSession();
}
function selectEx(i, keepSess) {
  cur = i;
  T0 = performance.now();
  sess.reps = 0;
  sess.held = 0;
  sess.in = false;
  sess.locked = false;
  sess.sims = [];
  SM = null;
  JD.reset();
  const e = EX[i],
    c = CATS[e.cat];
  $("#exCat").textContent = c.n;
  $("#exName").textContent = e.name;
  if (keepSess && sess.running && i) SND.say(e.name);
  SND.resetVerdict();
  $("#exSteps").innerHTML = e.steps
    .map((s, k) => `<li><b>${k + 1}</b><span>${s}</span></li>`)
    .join("");
  $("#exWhy").textContent =
    e.why + (e.mir ? " Lakukan bergantian kiri dan kanan." : "");
  $("#repT").textContent = cfg.reps;
  renderSess();
  if (!keepSess && sess.running) {
    sess.i = Math.max(0, plan.indexOf(e.id));
  }
}
function startSession() {
  if (sess.running) {
    sess.running = false;
    SK = null;
    $("#startBtn").textContent = "Mulai sesi";
    renderSess();
    return;
  }
  $("#sumCard").hidden = true;
  sess.running = true;
  sess.i = 0;
  sess.res = [];
  sess.start = Date.now();
  selectEx(EXI[plan[0]], true);
  skStart();
  $("#startBtn").textContent = "Hentikan sesi";
  let n = 3;
  const c = $("#count");
  c.textContent = n;
  c.classList.add("on");
  sess.pause = Infinity;
  SND.unlock();
  SND.resetVerdict();
  SND.tick();
  SND.say("Bersiap");
  const iv = setInterval(() => {
    n--;
    if (n <= 0) {
      clearInterval(iv);
      c.classList.remove("on");
      sess.pause = 0;
      SND.go();
      SND.say("Mulai");
    } else {
      c.textContent = n;
      SND.tick();
    }
  }, 900);
}
function finishSession() {
  sess.running = false;
  $("#startBtn").textContent = "Mulai sesi";
  SND.resetVerdict();
  const avg = Math.round(
    sess.res.reduce((a, r) => a + r.sim, 0) / Math.max(1, sess.res.length),
  );
  const stars = avg >= 82 ? 3 : avg >= 65 ? 2 : 1;
  SND.done(stars);
  SND.say("Pemanasan selesai. " + stars + " bintang.");
  const sc = $("#sumCard");
  sc.hidden = false;
  const rec = SK && SK.T.length >= 8 ? SK : null;
  SK = null;
  logSession(avg, stars, rec && rec.id);
  if (rec) skSave(rec);
  vrStop().then((b) => { if (b && rec) vrSave(rec.id, b); });
  sc.innerHTML = `<h2>Pemanasan selesai!</h2><div class="stars" aria-label="${stars} dari 3 bintang">${"★".repeat(stars)}<span style="color:var(--line)">${"★".repeat(3 - stars)}</span></div>
  <p class="muted">Hasil tersimpan di Progres.</p><p>${sess.res.length} gerakan selesai · kemiripan rata-rata <b>${avg}%</b></p>
  <div class="row" style="justify-content:center">${sess.res.map((r) => `<span class="chip"><i class="dot" style="--c:${CATS[EX[EXI[r.id]].cat].c}"></i>${EX[EXI[r.id]].name} ${r.sim}%</span>`).join("")}</div>
  <button class="btn pri" id="againBtn">Ulangi sesi</button>`;
  $("#againBtn").onclick = startSession;
  renderSess();
  sc.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
function renderSess() {
  $("#sess").innerHTML = plan
    .map((id, k) => {
      const done = sess.res.some((r) => r.id === id),
        isCur = EX[cur].id === id,
        st = isCur ? "cur" : done ? "done" : "";
      return `<button class="s" data-id="${id}" data-st="${st}"><i class="dot" style="--c:${CATS[EX[EXI[id]].cat].c}"></i>${done ? "✓ " : ""}${EX[EXI[id]].name}</button>`;
    })
    .join("");
  $$("#sess .s").forEach(
    (b) =>
      (b.onclick = () => {
        if (!sess.running) selectEx(EXI[b.dataset.id]);
      }),
  );
}
/* Gerakan yang dipilih guru untuk siswa (null = semua tampil) */
SND.load(store.get);
let SETT = { enabled: null, model: "ens" }; // pengaturan global dari server
function enabledIds() {
  const e = SETT.enabled;
  return Array.isArray(e) && e.length ? e : null;
}
function exOn(id) {
  const e = enabledIds();
  return !e || e.includes(id);
}
function presetList() {
  const stu = me && me.role === "siswa";
  return PRESETS.map((p) => {
    const ids = stu ? p.ids.filter(exOn) : p.ids.slice();
    return { ...p, ids, d: ids.length + " gerakan" };
  }).filter((p) => p.ids.length);
}
function resetPlan() {
  const L = presetList();
  planId = L[0].id;
  plan = L[0].ids.slice();
  sess.running = false;
  sess.res = [];
  SK = null;
  $("#startBtn").textContent = "Mulai sesi";
  $("#sumCard").hidden = true;
  selectEx(EXI[plan[0]]);
  renderPresets();
}
function renderPresets() {
  const L = presetList();
  $("#presets").innerHTML = L.map(
    (p) =>
      `<button data-id="${p.id}" aria-pressed="${p.id === planId}">${p.n}<small>${p.d}</small></button>`,
  ).join("");
  $$("#presets button").forEach(
    (b) =>
      (b.onclick = () => {
        const p = L.find((x) => x.id === b.dataset.id);
        planId = p.id;
        plan = p.ids.slice();
        sess.running = false;
        sess.res = [];
        SK = null;
        $("#startBtn").textContent = "Mulai sesi";
        $("#sumCard").hidden = true;
        selectEx(EXI[plan[0]]);
        renderPresets();
      }),
  );
}

/* ---------- Panel umpan balik ---------- */
function updateFeedback(now) {
  const ex = EX[cur],
    l = live,
    ready = M && M.ready,
    st = sess;
  const pct = Math.min(1, st.reps / cfg.reps);
  $("#repN").textContent = st.reps;
  $("#ringArc").style.strokeDashoffset = 270.2 * (1 - pct);
  const hold =
    st.in && !st.locked ? Math.min(1, st.held / ex.req) : st.locked ? 1 : 0;
  $("#holdI").style.width = hold * 100 + "%";
  let s = "idle",
    big = "Siap?",
    sub = "Tekan “Mulai sesi”, lalu tiru contoh di sebelah kiri.";
  const src = S.mode !== "off";
  const hasV = l.J && l.v !== undefined && !(S.mode !== "demo" && !S.vis);
  if (!ready) {
    big = "Menyiapkan model…";
    sub = "Model dilatih di browser, sekitar beberapa detik.";
  } else if (!src) {
    big = "Aktifkan kamera";
    sub = "Nyalakan kamera atau Mode Demo supaya gerakanmu terbaca.";
  } else if (S.mode !== "demo" && l.J && !S.vis) {
    s = "wrong";
    big = "Tubuh belum terlihat";
    sub = "Mundur sampai kepala hingga kaki masuk layar.";
  } else if (sess.pause === Infinity) {
    big = "Bersiap";
    sub = "Berdiri tegak menghadap kamera.";
  } else if (hasV) {
    const v = l.v,
      hint0 = l.cmp.hints[0];
    if (st.locked && st.reps > 0 && l.pT > 0.5) {
      s = "good";
      big = "Bagus! " + (st.reps >= cfg.reps ? "Selesai" : "+1");
      sub = "Kembali ke posisi awal untuk ulangan berikutnya.";
    } else if (v === 2) {
      s = "good";
      big =
        st.in && ex.req > 700
          ? "Benar! Tahan " +
            Math.max(0, (ex.req - st.held) / 1000).toFixed(1) +
            " dtk"
          : "Benar!";
      sub = "Pertahankan posisi.";
    } else if (v === 1) {
      s = "hold";
      big = "Kurang tepat";
      sub = hint0 || "Sedikit lagi, samakan dengan contoh.";
    } else if (v === 0) {
      s = "wrong";
      big = "Salah";
      sub =
        (l.top > 0 && l.top !== EXI[ex.id] && SM[l.top] > 0.55
          ? "Terbaca: " + EX[l.top].name + ". "
          : "") +
        "Ikuti contoh: " +
        ex.name +
        ".";
    } else {
      big = "Ikuti contoh";
      sub = "Lakukan " + ex.name.toLowerCase() + " seperti animasi.";
    }
  }
  const stEl = $("#status");
  stEl.dataset.s = s;
  $("#stBig").textContent = big;
  $("#stSub").textContent = sub;
  $("#simN").textContent = l.cmp && l.J ? l.cmp.sim : "–";
  $("#detChip").textContent =
    "Terdeteksi: " +
    (l.J && SM ? (SM[l.top] > 0.4 ? EX[l.top].name : "Siap / Transisi") : "–");
  const showHints =
    hasV && (l.v === 0 || l.v === 1) && sess.pause !== Infinity && ready;
  const hn = showHints ? l.cmp.hints : [];
  $("#hints").innerHTML = hn.map((h) => `<li>${h}</li>`).join("");
  // lencana + bingkai warna di panel "Gerakanmu"
  const vv = hasV && ready && src && sess.pause !== Infinity ? l.v : null,
    vk =
      vv === 2
        ? "good"
        : vv === 1
          ? "near"
          : vv === 0
            ? "bad"
            : vv === -1
              ? "rest"
              : "";
  if (vv !== null && vv >= 0) SND.verdict(vv, now, hasV && l.cmp.hints[0]);
  else SND.verdict(null, now);
  $("#playerView").dataset.v = vk;
  const vb = $("#vBadge");
  if (vv === null) vb.hidden = true;
  else {
    vb.hidden = false;
    vb.dataset.v = vk;
    vb.innerHTML = `<b aria-hidden="true">${VERD[vv][1]}</b> ${VERD[vv][0]}`;
  }
  // probabilitas top-3
  if (l.p) {
    const rows = [
      ["RF", l.p.rf],
      ["SVM", l.p.svm],
    ].map(([n, a]) => {
      const idx = [...a.keys()].sort((x, y) => a[y] - a[x]).slice(0, 2);
      return idx
        .map(
          (i, k) =>
            `<div class="pr ${n === "SVM" ? "t" : ""}"><span>${k ? "" : n}</span><div class="bar"><i style="width:${Math.round(a[i] * 100)}%"></i></div><span>${Math.round(a[i] * 100)}%</span></div><div class="muted" style="margin:-3px 0 2px 3.9em;font-size:.74rem">${EX[i].name}</div>`,
        )
        .join("");
    });
    $("#probs").innerHTML = rows.join("");
  }
  // cue di panel
  const cc = $("#coachCue"),
    an = animAt(ex, (now - T0) * cfg.speed);
  if (playing && an.hit && ex.hold >= 700) {
    cc.className = "cue on";
    cc.textContent =
      "Tahan " + (an.left / 1000 / cfg.speed).toFixed(1) + " dtk";
  } else cc.className = "cue";
  const pc = $("#playerCue");
  if (hn.length) {
    pc.className = "cue on";
    pc.textContent = hn[0];
  } else pc.className = "cue";
}

/* ---------- Loop utama ---------- */
let freezeAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const ex = EX[cur],
    coachT = playing ? (now - T0) * cfg.speed : freezeAt;
  if (!$("#v-train").hidden) {
    const a = animAt(ex, coachT),
      J = fk(a.p),
      sec = now / 1000;
    const showS = cfg.style === "stick",
      showC = !showS;
    if (showS) renderWorld($("#cvStick"), J, "stick");
    if (showC)
      renderWorld($("#cvCartoon"), J, "cartoon", {
        ch: cfg.ch,
        t: sec,
        mood: a.hit ? 2 : 0,
      });
    // pemain
    const v = $("#vid"),
      pc = $("#cvPlayer");
    if (S.mode === "demo") {
      detect(demoJ(now), now);
      S.vis = true;
      drawPlayerWorld(pc, now);
    } else if (
      (S.mode === "cam" || S.mode === "video") &&
      S.pl &&
      v.readyState >= 2
    ) {
      if (v.currentTime !== S.lastT) {
        S.lastT = v.currentTime;
        let res = null;
        try {
          res = S.pl.detectForVideo(v, now);
        } catch (e) {}
        if (res && res.landmarks && res.landmarks[0]) {
          const r = lmToJ(res.landmarks[0], v.videoWidth, v.videoHeight);
          S.vis = r.vis;
          S.vj = r.vj;
          S.px = r.J;
          S.dims = [v.videoWidth, v.videoHeight];
          if (r.vis) detect(r.J, now, r.vj);
          else live = { J: S.px, cmp: null, p: null, top: 0 };
        } else {
          S.px = null;
          S.vis = false;
        }
      }
      drawPlayerCam(pc);
    } else {
      renderWorld(pc, EX[0].tg[0] && fk(NEU), "stick", {
        lv: Array(13).fill(-1),
        v: -1,
      });
    }
    updateFeedback(now);
  }
  if (!$("#v-lib").hidden) drawLib(now);
}
function toWorld(Jn) {
  const J = Jn.map((j) => [j[0], j[1] + 0.8]);
  const g = Math.max(J[11][1], J[12][1]);
  return J.map((j) => [j[0], j[1] + (G - g)]);
}
function stageCtx(c) {
  if (!fitCanvas(c)) return null;
  const ctx = c.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  worldTx(ctx, c);
  return ctx;
}
function drawSkeleton(c, Jn, v, lv) {
  const ctx = stageCtx(c);
  if (!ctx) return;
  ctx.strokeStyle = "rgba(120,150,175,.45)";
  ctx.lineWidth = 0.035;
  ctx.setLineDash([0.12, 0.12]);
  ctx.beginPath();
  ctx.moveTo(-1.8, G + 0.22);
  ctx.lineTo(1.8, G + 0.22);
  ctx.stroke();
  ctx.setLineDash([]);
  drawStick(
    ctx,
    toWorld(Jn),
    v === undefined || v < 0 ? { lv: Array(13).fill(-1), v: -1 } : { lv, v },
  );
}
function drawPlayerWorld(c) {
  const l = live;
  if (!l.J) return;
  const { H, sc } = bodyNorm(l.J);
  drawSkeleton(
    c,
    l.J.map((j) => [(j[0] - H[0]) / sc, (j[1] - H[1]) / sc]),
    l.v,
    l.lv,
  );
}
function drawPlayerCam(c) {
  // kamera/video memenuhi panel; stickman berwarna per sendi digambar tepat di atas badan (koordinat piksel video, sudah dicerminkan)
  const pv = $("#playerView"),
    d = S.dims;
  if (d && pv.dataset.ar !== d.join("x")) {
    pv.dataset.ar = d.join("x");
    pv.style.aspectRatio = d[0] + " / " + d[1];
  }
  if (!fitCanvas(c)) return;
  const ctx = c.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  if (!S.px || !d) return; // tubuh belum terbaca: tampilkan kamera saja
  const { sc } = bodyNorm(S.px),
    s = Math.min(c.width / d[0], c.height / d[1]),
    ox = (c.width - d[0] * s) / 2,
    oy = (c.height - d[1] * s) / 2;
  const ok = S.vis && live.v !== undefined,
    J = S.px.map((j) => [j[0] / sc, j[1] / sc]);
  ctx.setTransform(s * sc, 0, 0, s * sc, ox, oy);
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 8 * Math.min(2, window.devicePixelRatio || 1); // bayangan agar terbaca di atas video
  const why = !S.vis
    ? "Tubuh belum terlihat penuh"
    : live.v === -1
      ? "Belum bergerak seperti contoh"
      : "Kamera";
  if ($("#playerTag").textContent !== why) $("#playerTag").textContent = why;
  drawStick(
    ctx,
    J,
    ok ? { lv: live.lv, v: live.v } : { lv: Array(13).fill(-1), v: -1 },
  );
}

/* ---------- Pustaka ---------- */
let libCat = "all";
function renderLib() {
  const en = enabledIds(),
    on = (id) => !en || en.includes(id);
  $("#libCat").innerHTML =
    `<button data-v="all" aria-pressed="${libCat === "all"}">Semua</button>` +
    Object.entries(CATS)
      .map(
        ([k, c]) =>
          `<button data-v="${k}" aria-pressed="${libCat === k}">${c.n}</button>`,
      )
      .join("");
  $$("#libCat button").forEach(
    (b) =>
      (b.onclick = () => {
        libCat = b.dataset.v;
        renderLib();
      }),
  );
  const list = EX.slice(1).filter((e) => libCat === "all" || e.cat === libCat);
  $("#libCount").textContent =
    EX.slice(1).filter((e) => on(e.id)).length +
    " dari " +
    (EX.length - 1) +
    " gerakan tampil untuk siswa";
  $("#libGrid").innerHTML = list
    .map(
      (e) =>
        `<article class="card ex ${on(e.id) ? "" : "off"}"><canvas data-id="${e.id}" aria-label="Animasi ${e.name}"></canvas><div class="b"><span class="chip" style="width:fit-content"><i class="dot" style="--c:${CATS[e.cat].c}"></i>${CATS[e.cat].n} · ${e.lv === 1 ? "Mudah" : "Sedang"}</span><h3>${e.name}</h3><p class="muted" style="font-size:.88rem">${e.why}</p><details><summary>Langkah-langkah</summary><ol>${e.steps.map((s) => `<li>${s}</li>`).join("")}</ol></details><label class="sw"><input type="checkbox" data-en="${e.id}" ${on(e.id) ? "checked" : ""}><i class="knob" aria-hidden="true"></i><span>${on(e.id) ? "Tampil untuk siswa" : "Disembunyikan dari siswa"}</span></label><button class="btn ghost" data-go="${e.id}">Coba gerakan ini</button></div></article>`,
    )
    .join("");
  $$("#libGrid [data-en]").forEach(
    (b) => (b.onchange = () => setEx([b.dataset.en], b.checked)),
  );
  $$("#libGrid [data-go]").forEach(
    (b) =>
      (b.onclick = () => {
        plan = [b.dataset.go];
        planId = "";
        sess.running = false;
        sess.res = [];
        SK = null;
        $("#startBtn").textContent = "Mulai sesi";
        renderPresets();
        selectEx(EXI[b.dataset.go]);
        showTab("train");
      }),
  );
  $("#libAll").onclick = () =>
    setEx(
      list.map((e) => e.id),
      true,
    );
  $("#libNone").onclick = () =>
    setEx(
      list.map((e) => e.id),
      false,
    );
}
async function setEx(ids, on) {
  const all = EX.slice(1).map((e) => e.id);
  let cur = (enabledIds() || all).slice();
  for (const id of ids) {
    cur = cur.filter((x) => x !== id);
    if (on) cur.push(id);
  }
  if (!cur.length) {
    cur = [ids[0]];
    $("#libMsg").textContent = "Minimal satu gerakan harus tampil untuk siswa.";
  } else $("#libMsg").textContent = "";
  cur.sort((x, y) => EXI[x] - EXI[y]);
  const val = cur.length === all.length ? null : cur,
    old = SETT.enabled;
  SETT.enabled = val;
  renderLib();
  try {
    await API.call("PUT", "/api/settings", { enabled: val });
  } catch (e) {
    SETT.enabled = old;
    $("#libMsg").textContent = "Gagal menyimpan: " + e.message;
    renderLib();
  }
}
function drawLib(now) {
  for (const c of $$("#libGrid canvas")) {
    const e = EX[EXI[c.dataset.id]],
      J = fk(animAt(e, now * cfg.speed + EXI[e.id] * 337).p);
    renderWorld(c, J, cfg.style === "stick" ? "stick" : "cartoon", {
      ch: cfg.ch,
      t: now / 1000,
    });
  }
}

/* ---------- Lab AI ---------- */
let TEST = null,
  EVAL = null,
  REAL = store.get("real", []),
  cmSel = "ens";
async function trainModel(useReal) {
  const bar = $("#trainI"),
    st = $("#trainState");
  $("#retrainBtn").disabled = true;
  st.textContent = "Membuat data latih…";
  bar.style.width = "2%";
  await tick();
  const tr = genSet(240, 900, 1, 11);
  TEST = TEST || genSet(60, 200, 1.4, 99);
  if (useReal)
    for (const r of REAL)
      for (let k = 0; k < 4; k++) {
        tr.X.push(r.x);
        tr.y.push(r.y);
      }
  const m = new Model();
  await m.train(tr.X, tr.y, (n, v) => {
    st.textContent = "Melatih " + n + "…";
    bar.style.width = Math.round(v * 100) + "%";
  });
  EVAL = evaluate(m, TEST);
  M = m;
  SM = null;
  st.textContent = "Model siap";
  bar.style.width = "100%";
  $("#retrainBtn").disabled = false;
  renderLab(tr.y.length);
}
function renderLab(n) {
  const a = EVAL.acc,
    f = (v) => (v * 100).toFixed(1) + "%";
  $("#metrics").innerHTML =
    `<div><span class="lbl">Random Forest</span><b>${f(a.rf)}</b><span class="muted pill">${M.rf.nT} pohon · ${Math.round(M.time.rf)} ms latih</span></div>
  <div><span class="lbl">SVM RBF</span><b>${f(a.svm)}</b><span class="muted pill">${M.svm.D} fitur Fourier · ${Math.round(M.time.svm)} ms</span></div>
  <div><span class="lbl">Gabungan RF + SVM</span><b>${f(a.ens)}</b><span class="muted pill">rata-rata peluang</span></div>
  <div><span class="lbl">Data uji</span><b>${EVAL.n}</b><span class="muted pill">${EX.length} kelas · ${NF} fitur</span></div>`;
  $("#dataInfo").textContent =
    `Data latih: ${n} sampel (sintetis dari kerangka gerakan dengan variasi sudut, panjang tubuh, goyangan kamera, dan derau sendi) + ${REAL.length} sampel rekaman nyata. Data uji dibuat terpisah dengan derau lebih besar.`;
  renderCM();
}
function renderCM() {
  const cm = EVAL.cm[cmSel],
    n = EX.length;
  let h =
    '<table class="cm"><tr><th></th>' +
    EX.map((e, i) => `<th title="${e.name}">${i}</th>`).join("") +
    "</tr>";
  for (let i = 0; i < n; i++) {
    const tot = cm[i].reduce((a, b) => a + b, 0) || 1;
    h += `<tr><th title="${EX[i].name}">${i}</th>`;
    for (let j = 0; j < n; j++) {
      const v = cm[i][j],
        p = v / tot;
      h += `<td style="background:${v ? `color-mix(in srgb,${i === j ? "var(--good)" : "var(--bad)"} ${Math.round(10 + p * 90)}%,transparent)` : "transparent"}" title="${EX[i].name} → ${EX[j].name}: ${v}">${v || ""}</td>`;
    }
    h += "</tr>";
  }
  $("#cmWrap").innerHTML = h + "</table>";
  $("#cmLegend").innerHTML = EX.map(
    (e, i) => `<li value="${i}">${e.name}</li>`,
  ).join("");
  $$("#cmModel button").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.v === cmSel),
  );
}
function recInfo() {
  const c = new Array(EX.length).fill(0);
  REAL.forEach((r) => c[r.y]++);
  $("#recInfo").textContent = REAL.length
    ? "Data rekaman: " +
      REAL.length +
      " sampel — " +
      c
        .map((v, i) => (v ? EX[i].name + " " + v : ""))
        .filter(Boolean)
        .join(", ")
    : "Belum ada data rekaman.";
}
function record() {
  if (S.mode === "off") {
    $("#recMsg").textContent =
      "Nyalakan kamera atau Mode Demo di halaman Latihan dulu, lalu rekam dari sini.";
    return;
  }
  if (S.rec && S.rec.on) return;
  const y = +$("#recEx").value;
  S.rec = { on: true, X: [], y };
  const t0 = performance.now();
  $("#recBtn").disabled = true;
  const iv = setInterval(() => {
    const u = (performance.now() - t0) / 6000;
    $("#recI").style.width = Math.min(100, u * 100) + "%";
    if (u >= 1) {
      clearInterval(iv);
      const r = S.rec;
      r.on = false;
      $("#recBtn").disabled = false;
      const keep = r.X.filter((_, i) => i % 2 === 0).slice(0, 120);
      keep.forEach((x) => REAL.push({ x, y: r.y }));
      if (REAL.length > 3000) REAL = REAL.slice(-3000);
      store.set("real", REAL);
      recInfo();
      $("#recMsg").textContent =
        keep.length +
        " sampel “" +
        EX[r.y].name +
        "” tersimpan. Tekan “Latih ulang model” untuk memakainya.";
      $("#recI").style.width = "0";
    }
  }, 100);
  $("#recMsg").textContent = "Merekam… lakukan gerakan “" + EX[y].name + "”.";
}

/* ---------- Akun, kelas, dan riwayat (disimpan di database MySQL lewat server) ---------- */
let USERS = {},
  LOGS = [],
  me = null,
  authMode = "login",
  authRole = "siswa",
  selStu = null,
  delArm = null;
let TACODES = {}; // satu kode siswa per tahun ajaran: { '2026/2027': 'KELAS-2627' } (hanya dimuat untuk guru)
let TCODE_V = "";
const TCODE = () => TCODE_V;
async function loadAll() {
  const d = await API.call("GET", "/api/bootstrap");
  USERS = d.users || {};
  LOGS = d.logs || [];
  TACODES = d.tacodes || {};
  TCODE_V = d.tcode || "";
  SETT = d.settings || { enabled: null, model: "ens" };
  cfg.model = MODELS_OK.includes(SETT.model) ? SETT.model : "ens";
  SM = null;
  me = { u: d.me.u, role: d.me.role };
}
const MODELS_OK = ["ens", "rf", "svm"];
const taOf = (t) => {
  const d = new Date(t),
    y = d.getFullYear();
  return d.getMonth() >= 6 ? y + "/" + (y + 1) : y - 1 + "/" + y;
};
const NOWTA = () => taOf(Date.now());
function clsOf(r, ta) {
  return r.enr ? r.enr[ta] : undefined;
}
function taCode(ta) {
  return TACODES[ta] || "—";
}
const normKls = (s) => String(s).trim().toUpperCase().replace(/\s+/g, " ");
const nStudents = (ta) =>
  Object.values(USERS).filter(
    (r) => r.role === "siswa" && r.enr && r.enr[ta] !== undefined,
  ).length;
function updPw() {
  const n = $("#aPass").value.length,
    h = $("#pwHint");
  h.classList.toggle("ok", n >= 6);
  h.textContent =
    n >= 6
      ? "Kata sandi cukup panjang."
      : "Minimal 6 karakter" + (n ? " (" + n + "/6)" : ".");
}
function authErr(t) {
  const e = $("#authErr");
  e.hidden = !t;
  e.textContent = t || "";
}
function drawAuth() {
  const reg = authMode === "reg";
  $("#authTitle").textContent = reg ? "Buat akun baru" : "Masuk ke SIGERAK";
  $("#authBtn").textContent = reg ? "Daftar" : "Masuk";
  $("#authToggle").textContent = reg
    ? "Sudah punya akun? Masuk"
    : "Belum punya akun? Daftar";
  $("#fName").hidden = !reg;
  $("#fCls").hidden = !(!reg && authRole === "siswa");
  $("#fCls2").hidden = !(reg && authRole === "siswa");
  $("#fCode").hidden = !(reg && authRole === "guru");
  $("#authSub").textContent = reg
    ? authRole === "siswa"
      ? "Isi data dirimu dan kelasmu. Kode siswa dimasukkan saat masuk."
      : "Akun guru perlu kode guru dari pengelola."
    : authRole === "siswa"
      ? "Masukkan nama pengguna, kata sandi, dan kode siswa dari gurumu."
      : "Masukkan nama pengguna dan kata sandi.";
  $("#authHint").hidden = reg;
  updPw();
  $$("#roleSeg button").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.v === authRole),
  );
  authErr("");
  $("#fCap").hidden = authRole !== "guru"; // akun guru: CAPTCHA wajib (masuk & daftar)
  if (authRole === "guru") loadCap();
}
async function submitAuth(e) {
  e.preventDefault();
  const u = $("#aUser").value.trim().toLowerCase(),
    pw = $("#aPass").value,
    btn = $("#authBtn");
  if (!u) return authErr("Isi nama pengguna.");
  if (pw.length < 6) return authErr("Kata sandi minimal 6 karakter.");
  if (!/^[a-z0-9_.-]{2,24}$/.test(u))
    return authErr(
      "Nama pengguna 2–24 karakter: huruf, angka, titik, garis bawah.",
    );
  btn.disabled = true;
  authErr("");
  try {
    if (authMode === "login") {
      if (authRole === "siswa" && !$("#aKls").value.trim())
        return authErr("Isi kode siswa dari gurumu.");
      if (authRole === "guru" && !$("#aCap").value.trim())
        return authErr("Ketik kode CAPTCHA pada gambar.");
      const r = await API.call("POST", "/api/login", {
        username: u,
        password: pw,
        role: authRole,
        kode: $("#aKls").value.trim(),
        cap: authRole === "guru" ? capAns() : undefined,
      });
      if (r.need2fa) return showTfa("code", r.ticket); // langkah 2: kode Authenticator
      if (r.setup) {
        API.setToken(r.token, true); // token sementara, hanya di memori
        return showTfa("setup");
      }
      API.setToken(r.token);
      await loadAll();
      return loginAs();
    }
    const name = $("#aName").value.trim();
    if (!name) return authErr("Isi nama lengkap.");
    if (authRole === "siswa") {
      const kls = normKls($("#aCls").value);
      if (!kls) return authErr("Isi kelasmu, misalnya 7A.");
      await API.call("POST", "/api/register", {
        username: u,
        password: pw,
        name,
        role: "siswa",
        kls,
      });
      return loginAs0(u);
    }
    if (!$("#aCap").value.trim()) return authErr("Ketik kode CAPTCHA pada gambar.");
    const r = await API.call("POST", "/api/register", {
      username: u,
      password: pw,
      name,
      role: "guru",
      tcode: $("#aCode").value.trim(),
      cap: capAns(),
    });
    if (r.setup) {
      API.setToken(r.token, true);
      return showTfa("setup");
    }
    API.setToken(r.token);
    await loadAll();
    loginAs();
  } catch (err) {
    authErr(err.message);
    if (authRole === "guru") {
      const m = err.message;
      await loadCap(); // gambar CAPTCHA sekali pakai: selalu minta yang baru
      authErr(m);
    }
  } finally {
    btn.disabled = false;
  }
}
function loginAs0(u) {
  authMode = "login";
  authRole = "siswa";
  $("#authForm").reset();
  drawAuth();
  $("#aUser").value = u;
  const e = $("#authErr");
  e.hidden = false;
  e.textContent =
    "Akun dibuat. Sekarang masuk dengan kata sandimu dan kode siswa dari gurumu.";
  e.dataset.s = "good";
}
function loginAs() {
  $("#authForm").reset();
  applyRole();
}
function logout() {
  hideTfa();
  me = null;
  authMode = "login";
  SK = null;
  API.setToken("");
  USERS = {};
  LOGS = [];
  TACODES = {};
  sess.running = false;
  applyRole();
}
function renderProfile() {
  const u = me && USERS[me.u];
  if (!u) return;
  const ck = clsOf(u, NOWTA());
  $("#profBox").innerHTML =
    `<b>${esc(u.name)}</b><span class="muted">${u.role === "guru" ? "Guru / administrator" : "Siswa · kelas " + esc(ck && ck !== "-" ? ck : u.kls || "belum dipilih")}</span><span class="muted">Nama pengguna: ${esc(me.u)}</span>`;
}
function applyRole(hash) {
  const u = me && USERS[me.u];
  if (me && !u) me = null;
  $("#auth").hidden = !!me;
  $("header nav").hidden = !me;
  $("#setBtn").hidden = !me;
  $("#themeBtn").hidden = !!me;
  closeSettings();
  if (!me) {
    for (const k of ["train", "lib", "lab", "rep"]) $("#v-" + k).hidden = true;
    drawAuth();
    return;
  }
  me.role = u.role;
  $("#secBox").hidden = u.role !== "guru";
  renderProfile();
  updModelSeg();
  resetPlan();
  $$("nav button").forEach(
    (b) => (b.hidden = b.dataset.role === "guru" && u.role !== "guru"),
  );
  $("#repTab").textContent = u.role === "guru" ? "Dasbor Guru" : "Progres Saya";
  const ok = ["train", "lib", "lab", "rep"].includes(hash)
    ? hash
    : u.role === "guru"
      ? "rep"
      : "train";
  showTab(ok);
}
function logSession(avg, stars, rec) {
  if (!me) return;
  const e = {
    u: me.u,
    t: Date.now(),
    plan: planId || "tunggal",
    avg,
    stars,
    rec: rec || undefined,
    n: sess.res.length,
    dur: Math.round((Date.now() - (sess.start || Date.now())) / 1000),
    res: sess.res.map((r) => ({ id: r.id, sim: r.sim })),
  };
  LOGS.push(e);
  API.call("POST", "/api/logs", e).catch((err) =>
    console.warn("Riwayat tidak tersimpan:", err.message),
  );
}
const fmtD = (t) =>
  new Date(t).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const stars = (n) => "★".repeat(n) + "☆".repeat(3 - n);
let TA = NOWTA(),
  repQ = "",
  REPT = [];
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
function taList() {
  const s = new Set([NOWTA(), TA]);
  LOGS.forEach((l) => s.add(taOf(l.t)));
  Object.keys(TACODES).forEach((t) => s.add(t));
  Object.values(USERS).forEach(
    (r) => r.enr && Object.keys(r.enr).forEach((k) => s.add(k)),
  );
  return [...s].sort().reverse();
}
async function copyText(t, msg) {
  try {
    await navigator.clipboard.writeText(t);
    msg("Kode " + t + " disalin.");
  } catch (e) {
    msg("Salin manual: " + t + " (blok kodenya lalu Ctrl+C).");
  }
}
function renderClasses() {
  const msg = (t) => ($("#clsMsg").textContent = t),
    code = taCode(TA),
    n = nStudents(TA);
  $("#clsLbl").textContent = "Kode untuk siswa · tahun ajaran " + TA;
  $("#tcodeV").textContent = TCODE();
  $("#taCodeV").textContent = code;
  $("#taCodeN").textContent = n + " siswa terdaftar di tahun ajaran ini";
  $("#cpCode").onclick = () => copyText(code, msg);
  $("#rgCode").onclick = async () => {
    try {
      const r = await API.call("PUT", "/api/tacode", { ta: TA });
      TACODES[TA] = r.code;
      renderRep();
      $("#clsMsg").textContent =
        "Kode baru dibuat. Kode lama tidak berlaku lagi untuk pendaftaran.";
    } catch (e) {
      msg(e.message);
    }
  };
  $("#addCls").onsubmit = async (e) => {
    e.preventDefault();
    const c = $("#cCode").value.trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,16}$/.test(c))
      return msg("Kode 4–16 karakter: huruf, angka, atau tanda hubung.");
    try {
      const r = await API.call("PUT", "/api/tacode", { ta: TA, code: c });
      TACODES[TA] = r.code;
      $("#cCode").value = "";
      renderRep();
      $("#clsMsg").textContent = "Kode diganti menjadi " + r.code + ".";
    } catch (err) {
      msg(err.message);
    }
  };
}
function renderRep() {
  const u = USERS[me.u],
    guru = u.role === "guru";
  $("#repTitle").textContent = guru ? "Dasbor Guru" : "Progres Saya";
  $("#repSub").textContent = guru
    ? "Tahun ajaran " +
      TA +
      ". Atur kode kelas, pantau latihan siswa, dan putar rekaman gerakan."
    : "Riwayat latihanmu dan gerakan yang perlu diulang.";
  $("#repStuCard").hidden = !guru;
  $("#clsCard").hidden = !guru;
  $("#repFilters").hidden = !guru;
  let stus = [],
    target;
  if (guru) {
    const sel = $("#taSel");
    sel.innerHTML = taList()
      .map(
        (t) =>
          `<option value="${t}" ${t === TA ? "selected" : ""}>${t}</option>`,
      )
      .join("");
    const q = repQ.trim().toLowerCase();
    const enrolled = Object.entries(USERS).filter(
      ([, r]) => r.role === "siswa" && clsOf(r, TA) !== undefined,
    );
    stus = enrolled.filter(
      ([k, r]) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        k.includes(q) ||
        String(clsOf(r, TA)).toLowerCase().includes(q),
    );
    if (selStu && !stus.some(([k]) => k === selStu)) selStu = null;
    const ids = new Set(stus.map(([k]) => k)),
      inTA = LOGS.filter((l) => taOf(l.t) === TA);
    target = selStu
      ? inTA.filter((l) => l.u === selStu)
      : inTA.filter((l) => ids.has(l.u));
  } else target = LOGS.filter((l) => l.u === me.u);
  REPT = target;
  const avgAll = target.length
    ? Math.round(target.reduce((a, l) => a + l.avg, 0) / target.length)
    : null;
  const per = {};
  target.forEach((l) =>
    l.res.forEach((r) => {
      (per[r.id] = per[r.id] || []).push(r.sim);
    }),
  );
  const ps = Object.entries(per)
    .map(([id, a]) => [
      id,
      Math.round(a.reduce((x, y) => x + y, 0) / a.length),
      a.length,
    ])
    .sort((a, b) => a[1] - b[1]);
  $("#repMet").innerHTML =
    `${guru ? `<div><span class="lbl">Siswa${repQ ? " (hasil cari)" : ""}</span><b>${stus.length}</b></div>` : ""}<div><span class="lbl">Sesi selesai</span><b>${target.length}</b></div><div><span class="lbl">Kemiripan rata-rata</span><b>${avgAll == null ? "–" : avgAll + "%"}</b></div><div><span class="lbl">Perlu latihan</span><b style="font-size:1.25rem">${ps.length ? EX[EXI[ps[0][0]]].name : "–"}</b></div>`;
  $("#exBars").innerHTML = ps.length
    ? ps
        .map(
          ([id, v, n]) =>
            `<div class="pr"><span style="width:auto;grid-column:1/-1;text-align:left">${EX[EXI[id]].name} <span class="muted">(${n}×)</span></span></div><div class="pr" style="grid-template-columns:1fr 3em"><div class="bar ${v >= 75 ? "g" : ""}"><i style="width:${v}%"></i></div><span>${v}%</span></div>`,
        )
        .join("")
    : '<p class="muted">Belum ada data pada pilihan ini.</p>';
  if (guru) {
    renderClasses();
    $("#stuLbl").textContent = "Daftar siswa · " + TA;
    $("#stuTbl").innerHTML =
      "<tr><th>Nama / Nama pengguna</th><th>Kelas</th><th>Sesi</th><th>Rata-rata</th><th>Terakhir</th><th></th></tr>" +
      (stus.length
        ? stus
            .map(([k, r]) => {
              const L = LOGS.filter((l) => l.u === k && taOf(l.t) === TA),
                a = L.length
                  ? Math.round(L.reduce((s, l) => s + l.avg, 0) / L.length) +
                    "%"
                  : "–";
              return `<tr class="${selStu === k ? "sel" : ""}"><td><b>${esc(r.name)}</b><br><span class="muted">${esc(k)}</span></td><td>${esc(clsOf(r, TA))}</td><td>${L.length}</td><td>${a}</td><td>${L.length ? fmtD(L[L.length - 1].t) : "–"}</td><td style="white-space:nowrap"><button data-v="${esc(k)}">${selStu === k ? "Semua" : "Lihat"}</button> <button data-o="${esc(k)}" title="Keluarkan dari tahun ajaran ini. Riwayat tetap tersimpan.">Keluarkan</button> <button data-d="${esc(k)}" style="color:var(--bad)">${delArm === k ? "Hapus semua riwayat?" : "Hapus akun"}</button></td></tr>`;
            })
            .join("")
        : `<tr><td colspan="6" class="muted">${repQ ? "Tidak ada siswa yang cocok dengan pencarian." : "Belum ada siswa di tahun ajaran ini. Bagikan kode kelas, atau tambahkan siswa di bawah."}</td></tr>`);
    $$("#stuTbl [data-v]").forEach(
      (b) =>
        (b.onclick = () => {
          selStu = selStu === b.dataset.v ? null : b.dataset.v;
          renderRep();
        }),
    );
    $$("#stuTbl [data-o]").forEach(
      (b) =>
        (b.onclick = async () => {
          const r = USERS[b.dataset.o];
          try {
            await API.call(
              "DELETE",
              "/api/enroll/" +
                encodeURIComponent(b.dataset.o) +
                "/" +
                encodeURIComponent(TA),
            );
            await loadAll();
            if (selStu === b.dataset.o) selStu = null;
            $("#stuMsg").textContent =
              r.name +
              " dikeluarkan dari tahun ajaran " +
              TA +
              ". Riwayat latihannya tetap tersimpan.";
          } catch (e) {
            $("#stuMsg").textContent = e.message;
          }
          renderRep();
        }),
    );
    $$("#stuTbl [data-d]").forEach(
      (b) =>
        (b.onclick = async () => {
          if (delArm === b.dataset.d) {
            const k = delArm;
            delArm = null;
            try {
              await API.call("DELETE", "/api/users/" + encodeURIComponent(k));
              await loadAll();
              selStu = null;
            } catch (e) {
              $("#stuMsg").textContent = e.message;
            }
          } else delArm = b.dataset.d;
          renderRep();
        }),
    );
    const away = Object.entries(USERS).filter(
      ([, r]) => r.role === "siswa" && clsOf(r, TA) === undefined,
    );
    $("#carry").hidden = !away.length;
    $("#carrySel").innerHTML = away
      .map(
        ([k, r]) =>
          `<option value="${esc(k)}">${esc(r.name)} (${esc(k)})</option>`,
      )
      .join("");
  }
  $("#histLbl").textContent = guru
    ? selStu
      ? "Riwayat sesi: " + USERS[selStu].name + " · " + TA
      : "Riwayat sesi · " + TA
    : "Riwayat sesi";
  $("#histTbl").innerHTML =
    "<tr><th>Waktu</th>" +
    (guru && !selStu ? "<th>Siswa</th>" : "") +
    "<th>Paket</th><th>Gerakan</th><th>Kemiripan</th><th>Bintang</th>" +
    (guru ? "<th>Rekaman</th>" : "") +
    "</tr>" +
    (target.length
      ? target
          .slice()
          .reverse()
          .slice(0, 40)
          .map(
            (l) =>
              `<tr><td>${fmtD(l.t)}</td>${guru && !selStu ? `<td>${esc(USERS[l.u] ? USERS[l.u].name : l.u)}</td>` : ""}<td>${(PRESETS.find((p) => p.id === l.plan) || { n: "Satu gerakan" }).n}</td><td>${l.n}</td><td>${l.avg}%</td><td style="color:var(--sun)">${stars(l.stars)}</td>${guru ? `<td>${l.rec ? `<button data-lg="${LOGS.indexOf(l)}">▶ Putar</button>` : "–"}</td>` : ""}</tr>`,
          )
          .join("")
      : `<tr><td colspan="7" class="muted">Belum ada sesi.</td></tr>`);
  $$("#histTbl [data-lg]").forEach(
    (b) => (b.onclick = () => openReplay(+b.dataset.lg)),
  );
}
/* ---------- Unduh laporan CSV (guru) ---------- */
// Satu baris per gerakan pada setiap sesi, sesuai filter yang sedang tampil (tahun ajaran, pencarian, siswa terpilih).
// Pemisah titik koma dan BOM UTF-8 agar langsung terbaca benar di Excel berbahasa Indonesia.
const csvCell = (v) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const pad2 = (n) => String(n).padStart(2, "0");
function exportCsv() {
  const msg = (t) => ($("#stuMsg").textContent = t);
  if (!me || USERS[me.u].role !== "guru") return;
  if (!REPT.length)
    return msg(
      "Belum ada sesi pada tampilan ini untuk diunduh. Ubah tahun ajaran atau pencarian.",
    );
  const head = [
    "Tahun ajaran",
    "Waktu",
    "Nama siswa",
    "Nama pengguna",
    "Kelas",
    "Paket",
    "Gerakan",
    "Kemiripan gerakan (%)",
    "Rata-rata sesi (%)",
    "Bintang",
    "Jumlah gerakan",
    "Durasi (detik)",
    "Rekaman kerangka",
  ];
  const rows = [head];
  for (const l of REPT.slice().sort((a, b) => a.t - b.t)) {
    const r = USERS[l.u] || {},
      d = new Date(l.t),
      ta = taOf(l.t);
    const waktu =
      d.getFullYear() +
      "-" +
      pad2(d.getMonth() + 1) +
      "-" +
      pad2(d.getDate()) +
      " " +
      pad2(d.getHours()) +
      ":" +
      pad2(d.getMinutes());
    const paket = (
      PRESETS.find((p) => p.id === l.plan) || { n: "Satu gerakan" }
    ).n;
    const base = [ta, waktu, r.name || l.u, l.u, clsOf(r, ta) ?? "-"],
      tail = [l.avg, l.stars, l.n, l.dur, l.rec ? "Ada" : "Tidak"];
    const res = l.res && l.res.length ? l.res : [null];
    for (const g of res)
      rows.push([
        ...base,
        paket,
        g ? (EX[EXI[g.id]] ? EX[EXI[g.id]].name : g.id) : "-",
        g ? g.sim : "",
        ...tail,
      ]);
  }
  const text =
    "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
  const url = URL.createObjectURL(
      new Blob([text], { type: "text/csv;charset=utf-8" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download =
    "sigerak-laporan-" +
    TA.replace("/", "-") +
    (selStu ? "-" + selStu : "") +
    ".csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  msg(
    "Laporan diunduh: " +
      (rows.length - 1) +
      " baris dari " +
      REPT.length +
      " sesi.",
  );
}

async function addStudent(e) {
  e.preventDefault();
  const u = $("#sUser").value.trim().toLowerCase(),
    msg = (t) => ($("#stuMsg").textContent = t),
    cls = normKls($("#sCls").value),
    name = $("#sName").value.trim(),
    pw = $("#sPass").value;
  if (!cls) return msg("Isi kelas siswa, misalnya 7A.");
  if (!/^[a-z0-9_.-]{2,24}$/.test(u))
    return msg(
      "Nama pengguna 2–24 karakter: huruf, angka, titik, garis bawah.",
    );
  try {
    const r = await API.call("POST", "/api/students", {
      username: u,
      name,
      kls: cls,
      password: pw,
      ta: TA,
    });
    await loadAll();
    $("#addStu").reset();
    msg(
      r.existing
        ? r.name +
            " sudah punya akun. Didaftarkan ke " +
            TA +
            " kelas " +
            cls +
            ", riwayat lama tetap ada."
        : "Akun siswa dibuat untuk tahun ajaran " +
            TA +
            ". Nama pengguna tetap dipakai di tahun berikutnya.",
    );
    renderRep();
  } catch (err) {
    msg(err.message);
  }
}
async function carryOver(e) {
  e.preventDefault();
  const k = $("#carrySel").value,
    cls = normKls($("#carryCls").value);
  if (!k) return;
  if (!cls) {
    $("#stuMsg").textContent = "Isi kelas tahun ini, misalnya 7A.";
    return;
  }
  try {
    await API.call("POST", "/api/enroll", { username: k, ta: TA, kls: cls });
    await loadAll();
    $("#carry").reset();
    $("#stuMsg").textContent =
      USERS[k].name +
      " didaftarkan ke " +
      TA +
      " kelas " +
      cls +
      ". Riwayat tahun sebelumnya tetap tersimpan.";
    renderRep();
  } catch (err) {
    $("#stuMsg").textContent = err.message;
  }
}

/* ---------- Pemutar rekaman kerangka (guru) ---------- */
const RP = {
  r: null,
  pos: 0,
  play: false,
  speed: 1,
  last: 0,
  raf: 0,
  dur: 0,
  cols: null,
  ov: false,
};
const mmss = (ms) => {
  const s = Math.round(ms / 1000);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
let lastFocus = null;
function openModal(m) {
  lastFocus = document.activeElement;
  m.hidden = false;
  document.body.style.overflow = "hidden";
  const c = m.querySelector("[data-close]");
  if (c) c.focus();
}
function closeModal(m) {
  if (m.id === "mfaModal") {
    // jendela verifikasi 2 langkah bertumpuk di atas pemutar rekaman: jangan ganggu kunci gulir / fokus pemutar
    m.hidden = true;
    if (MFA.finish) MFA.finish(null);
    return;
  }
  m.hidden = true;
  document.body.style.overflow = "";
  if (m.id === "recModal") {
    cancelAnimationFrame(RP.raf);
    RP.r = null;
    rpVideoClear();
  }
  if (lastFocus && lastFocus.focus)
    try {
      lastFocus.focus();
    } catch (e) {}
}
async function openReplay(idx) {
  const lg = LOGS[idx];
  if (!lg || !lg.rec) return;
  const u = USERS[lg.u];
  $("#rpTitle").textContent = u ? u.name : lg.u;
  $("#rpSub").textContent =
    fmtD(lg.t) +
    " · " +
    (PRESETS.find((p) => p.id === lg.plan) || { n: "Satu gerakan" }).n +
    " · " +
    lg.avg +
    "%";
  openModal($("#recModal"));
  RP.r = null;
  $("#rpBody").hidden = true;
  $("#rpMsg").hidden = false;
  $("#rpMsg").textContent = "Memuat rekaman…";
  let r = null;
  try {
    const d = await API.call(
      "GET",
      "/api/recordings/" + encodeURIComponent(lg.rec),
    );
    r = {
      n: d.n,
      J: Int16Array.from(d.J),
      T: Uint32Array.from(d.T),
      E: Uint8Array.from(d.E),
      V: Int8Array.from(d.V),
      C: Uint32Array.from(d.C),
      P: d.P ? Int16Array.from(d.P) : null,
    };
  } catch (e) {
    if (e.code === "MFA_REQUIRED") {
      // privasi anak: rekaman butuh kode 2FA yang masih baru (≤ 30 menit)
      $("#rpMsg").textContent = "Menunggu verifikasi dua langkah…";
      if (await stepUp()) return openReplay(idx);
      $("#rpMsg").textContent =
        "Rekaman tetap terkunci. Tutup lalu buka lagi dan masukkan kode verifikasi.";
      return;
    }
    if (e.net || e.status === 403) {
      $("#rpMsg").textContent = e.message;
      return;
    }
  }
  if (!r) {
    $("#rpMsg").textContent =
      "Rekaman tidak ditemukan. Server menyimpan 40 rekaman terbaru per siswa; yang lebih lama dihapus otomatis.";
    return;
  }
  RP.r = r;
  rpVideo(lg.rec); // video kamera siswa (bila ada), berjalan serempak dengan stickman
  RP.pos = 0;
  RP.dur = r.T[r.n - 1];
  RP.play = true;
  RP.last = 0;
  RP.cols = null;
  RP.speed = +$("#rpSpeed").value;
  $("#rpMsg").hidden = true;
  $("#rpBody").hidden = false;
  $("#rpSeek").max = RP.dur;
  buildSummary();
  cancelAnimationFrame(RP.raf);
  RP.raf = requestAnimationFrame(rpLoop);
}
let rpVidUrl = "",
  rpVidTok = 0;
function rpVideoClear() {
  rpVidTok++;
  RP.ov = false;
  const v = $("#rpVid");
  v.pause();
  v.hidden = true;
  v.removeAttribute("src");
  v.load();
  if (rpVidUrl) URL.revokeObjectURL(rpVidUrl);
  rpVidUrl = "";
  $("#rpView").classList.remove("ov");
  $("#rpStuL").textContent = "Siswa (rekaman sendi)";
}
async function rpVideo(id) {
  rpVideoClear();
  const tok = rpVidTok;
  try {
    const b = await API.blob("/api/videos/" + encodeURIComponent(id));
    if (tok !== rpVidTok) return;
    rpVidUrl = URL.createObjectURL(b);
    const v = $("#rpVid");
    await new Promise((res, rej) => {
      v.onerror = rej;
      v.onloadedmetadata = () => {
        // webm dari MediaRecorder tidak punya durasi: paksa browser menghitungnya agar bisa digeser
        if (v.duration === Infinity) {
          v.currentTime = 1e101;
          v.ontimeupdate = () => {
            v.ontimeupdate = null;
            v.currentTime = 0;
            res();
          };
        } else res();
      };
      v.src = rpVidUrl;
    });
    if (tok !== rpVidTok) return;
    v.hidden = false;
    $("#rpView").classList.add("ov");
    // stickman berwarna hanya bisa ditempel bila rekaman punya posisi tubuh (P); rekaman lama hanya menampilkan video
    RP.ov = !!(RP.r && RP.r.P && RP.r.P[2] > 0);
    $("#rpStuL").textContent = RP.ov
      ? "Siswa (video + deteksi warna)"
      : "Siswa (video)";
  } catch (e) {
    /* tidak ada video untuk sesi ini (mis. mode demo atau sesi lama): cukup tampilkan stickman */
  }
}
// gambar stickman berwarna tepat di atas badan siswa pada video (koordinat video, sudah dicerminkan seperti tampilan kamera)
function rpOverlay(Jn, P0, P1, f, v, lv) {
  const c = $("#rpStu"),
    vd = $("#rpVid"),
    vw = vd.videoWidth,
    vh = vd.videoHeight;
  if (!fitCanvas(c) || !vw) return;
  const ctx = c.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  const hx = (P0[0] + (P1[0] - P0[0]) * f) / 1e4,
    hy = (P0[1] + (P1[1] - P0[1]) * f) / 1e4,
    sc = ((P0[2] + (P1[2] - P0[2]) * f) / 1e4) * vw;
  if (!(sc > 0)) return;
  const s = Math.min(c.width / vw, c.height / vh),
    ox = (c.width - vw * s) / 2,
    oy = (c.height - vh * s) / 2;
  const J = Jn.map((j) => [(hx * vw) / sc + j[0], (hy * vh) / sc + j[1]]);
  ctx.setTransform(s * sc, 0, 0, s * sc, ox, oy);
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 8 * Math.min(2, window.devicePixelRatio || 1);
  drawStick(
    ctx,
    J,
    v === undefined || v < 0 ? { lv: Array(13).fill(-1), v: -1 } : { lv, v },
  );
}
function buildSummary() {
  const r = RP.r,
    ord = [],
    st = {};
  for (let i = 0; i < r.n; i++) {
    const e = r.E[i],
      v = r.V[i];
    if (!st[e]) {
      st[e] = [0, 0, 0];
      ord.push(e);
    }
    if (v >= 0) st[e][v]++;
  }
  $("#rpSum").innerHTML = ord
    .map((e) => {
      const [bad, near, good] = st[e],
        act = bad + near + good,
        w = (x) => (act ? ((100 * x) / act).toFixed(1) : 0);
      return `<div class="sumrow"><span>${EX[e].name}</span><div class="stack" role="img" aria-label="Benar ${Math.round(w(good))} persen, kurang tepat ${Math.round(w(near))} persen, salah ${Math.round(w(bad))} persen"><i style="width:${w(good)}%;background:var(--good)"></i><i style="width:${w(near)}%;background:var(--near)"></i><i style="width:${w(bad)}%;background:var(--bad)"></i></div><span>${act ? Math.round(w(good)) + "% benar" : "belum bergerak"}</span></div>`;
    })
    .join("");
}
function rpIdx(pos) {
  const T = RP.r.T;
  let lo = 0,
    hi = T.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (T[m] <= pos) lo = m;
    else hi = m - 1;
  }
  return lo;
}
function rpFrame(i) {
  const J = RP.r.J,
    o = i * 26,
    out = [];
  for (let k = 0; k < 13; k++)
    out.push([J[o + k * 2] / 1000, J[o + k * 2 + 1] / 1000]);
  return out;
}
function groundLine(ctx) {
  ctx.strokeStyle = "rgba(120,150,175,.45)";
  ctx.lineWidth = 0.035;
  ctx.setLineDash([0.12, 0.12]);
  ctx.beginPath();
  ctx.moveTo(-1.8, G + 0.22);
  ctx.lineTo(1.8, G + 0.22);
  ctx.stroke();
  ctx.setLineDash([]);
}
function rpLoop(now) {
  if ($("#recModal").hidden) return;
  RP.raf = requestAnimationFrame(rpLoop);
  const r = RP.r;
  if (!r) return;
  if (RP.play) {
    if (RP.last) RP.pos += (now - RP.last) * RP.speed;
    if (RP.pos >= RP.dur) {
      RP.pos = RP.dur;
      RP.play = false;
    }
  }
  RP.last = now;
  const T = r.T,
    i = rpIdx(RP.pos),
    j = Math.min(i + 1, r.n - 1),
    f = j > i ? Math.min(1, (RP.pos - T[i]) / Math.max(1, T[j] - T[i])) : 0;
  const A = rpFrame(i),
    B = rpFrame(j),
    Jn = A.map((p, k) => [
      p[0] + (B[k][0] - p[0]) * f,
      p[1] + (B[k][1] - p[1]) * f,
    ]);
  const v = r.V[i],
    ex = EX[r.E[i]],
    cmp = compare(Jn, ex),
    lv = cmp.errs.map((e) => (v < 0 ? -1 : lvlOf(e)));
  if (RP.ov) {
    const q = (k) => [r.P[k * 3], r.P[k * 3 + 1], r.P[k * 3 + 2]];
    rpOverlay(Jn, q(i), q(j), f, v, lv);
  } else drawSkeleton($("#rpStu"), Jn, v, lv);
  const c0 = r.C[i],
    c1 = r.C[j],
    ct = r.E[j] === r.E[i] && c1 >= c0 ? c0 + (c1 - c0) * f : c0,
    cx = stageCtx($("#rpCoach"));
  if (cx) {
    groundLine(cx);
    drawStick(cx, fk(animAt(ex, ct).p), {});
  }
  const vk = v === 2 ? "good" : v === 1 ? "near" : v === 0 ? "bad" : "rest",
    vb = $("#rpBadge");
  $("#rpView").dataset.v = vk;
  vb.dataset.v = vk;
  vb.innerHTML = `<b aria-hidden="true">${VERD[v][1]}</b> ${VERD[v][0]}`;
  $("#rpEx").textContent = ex.name;
  const vv = $("#rpVid");
  if (!vv.hidden && vv.readyState >= 2) {
    const want = Math.min(RP.pos / 1000, vv.duration || 1e9);
    vv.playbackRate = RP.speed;
    if (RP.play) {
      if (vv.paused) vv.play().catch(() => {});
      if (Math.abs(vv.currentTime - want) > 0.35) vv.currentTime = want;
    } else {
      if (!vv.paused) vv.pause();
      if (Math.abs(vv.currentTime - want) > 0.05) vv.currentTime = want;
    }
  }
  $("#rpSeek").value = RP.pos;
  $("#rpTime").textContent = mmss(RP.pos) + " / " + mmss(RP.dur);
  $("#rpPlay").textContent = RP.play
    ? "Jeda"
    : RP.pos >= RP.dur
      ? "Ulangi"
      : "Putar";
  drawStrip();
}
function drawStrip() {
  const c = $("#rpStrip"),
    r = RP.r;
  if (!fitCanvas(c)) return;
  const ctx = c.getContext("2d"),
    w = c.width,
    h = c.height;
  if (!RP.cols || RP.cols.length !== w) {
    RP.cols = new Int8Array(w);
    for (let x = 0; x < w; x++)
      RP.cols[x] = r.V[rpIdx((RP.dur * x) / Math.max(1, w - 1))];
  }
  const col = { 2: TH.good, 1: TH.near, 0: TH.bad };
  ctx.clearRect(0, 0, w, h);
  for (let x = 0; x < w; x++) {
    const v = RP.cols[x];
    ctx.fillStyle = col[v] || "rgba(120,150,175,.35)";
    ctx.fillRect(x, v >= 0 ? 0 : h * 0.38, 1, v >= 0 ? h : h * 0.24);
  }
  const px = Math.round((RP.pos / Math.max(1, RP.dur)) * (w - 1));
  ctx.fillStyle = TH.ink;
  ctx.fillRect(Math.max(0, px - 1), 0, 3, h);
}
/* ---------- Keamanan akun guru: CAPTCHA, 2FA (Authenticator), verifikasi ulang ---------- */
let capId = "",
  pendSetup = false;
const capAns = () => ({ id: capId, ans: $("#aCap").value.trim() });
async function loadCap() {
  $("#aCap").value = "";
  try {
    const c = await API.call("GET", "/api/captcha");
    capId = c.id;
    $("#capImg").src = c.img;
  } catch (e) {
    capId = "";
    $("#capImg").removeAttribute("src");
    authErr(e.message);
  }
}
const TF = { step: "", ticket: "", codes: [] };
const MFA = { finish: null, call: null, codes: [] };
function tfaErr(t) {
  const e = $("#tfaErr");
  e.hidden = !t;
  e.textContent = t || "";
}
function hideTfa() {
  $("#tfaCard").hidden = true;
  $("#authCard").hidden = false;
  TF.step = "";
  TF.ticket = "";
  TF.codes = [];
  $("#tfaCode").value = "";
}
function cancelTfa() {
  API.setToken("");
  me = null;
  pendSetup = false;
  hideTfa();
  authMode = "login";
  drawAuth();
}
function showTfa(step, ticket) {
  TF.step = step;
  TF.ticket = ticket || "";
  const set = step === "setup",
    bk = step === "backup";
  $("#authCard").hidden = true;
  $("#tfaCard").hidden = false;
  tfaErr("");
  $("#tfaCode").value = "";
  $("#tfaSetup").hidden = !set;
  $("#tfaBk").hidden = !bk;
  $("#tfaCodeF").hidden = bk;
  $("#tfaCancel").hidden = bk;
  $("#tfaTitle").textContent = set
    ? "Pasang verifikasi dua langkah"
    : bk
      ? "Simpan kode cadangan"
      : "Verifikasi dua langkah";
  $("#tfaSub").textContent = set
    ? "Demi privasi siswa, akun guru wajib memakai aplikasi Authenticator (Google Authenticator, Microsoft Authenticator, Authy, dll). 1) Pindai kode QR atau ketik kuncinya di aplikasi. 2) Masukkan kode 6 digit yang muncul."
    : bk
      ? "Simpan 8 kode ini di tempat aman (mis. dicetak). Dipakai bila ponsel hilang; tiap kode hanya berlaku sekali dan tidak akan ditampilkan lagi."
      : "Buka aplikasi Authenticator di ponselmu, lalu masukkan kode 6 digit untuk akun SIGERAK. Ponsel hilang? Pakai salah satu kode cadangan.";
  $("#tfaCodeL").textContent = set
    ? "Kode 6 digit dari aplikasi"
    : "Kode 6 digit atau kode cadangan";
  $("#tfaBtn").textContent = set ? "Aktifkan" : bk ? "Saya sudah menyimpan, lanjut" : "Verifikasi";
  if (set) tfaSetup();
  else if (!bk) $("#tfaCode").focus();
}
async function tfaSetup() {
  $("#tfaQr").hidden = true;
  $("#tfaKey").textContent = "Memuat…";
  try {
    const d = await API.call("POST", "/api/2fa/setup", {});
    $("#tfaKey").textContent = d.secret.replace(/(.{4})/g, "$1 ").trim();
    tfaQr(d.uri);
    $("#tfaCode").focus();
  } catch (e) {
    $("#tfaKey").textContent = "—";
    tfaErr(e.message);
  }
}
function loadQrLib() {
  return window.qrcode
    ? Promise.resolve()
    : new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });
}
async function tfaQr(uri) {
  try {
    await loadQrLib();
    const q = window.qrcode(0, "M");
    q.addData(uri);
    q.make();
    $("#tfaQr").src = q.createDataURL(4, 4);
    $("#tfaQr").hidden = false;
  } catch (e) {
    /* tanpa internet: cukup ketik kunci teks di aplikasi */
  }
}
function codeGrid(el, codes) {
  el.innerHTML = codes.map((c) => `<span>${esc(c)}</span>`).join("");
}
function copyCodes(codes, btn) {
  const t = (codes || []).join("\n"),
    old = btn.textContent;
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject())
    .then(() => (btn.textContent = "Tersalin ✓"))
    .catch(() => (btn.textContent = "Salin manual dari layar"))
    .finally(() => setTimeout(() => (btn.textContent = old), 1800));
}
async function submitTfa(e) {
  e.preventDefault();
  const btn = $("#tfaBtn"),
    code = $("#tfaCode").value.trim();
  tfaErr("");
  btn.disabled = true;
  try {
    if (TF.step === "backup") {
      await loadAll();
      pendSetup = false;
      hideTfa();
      return loginAs();
    }
    if (!code) return tfaErr("Masukkan kodenya.");
    if (TF.step === "code") {
      const r = await API.call("POST", "/api/login/2fa", { ticket: TF.ticket, code });
      API.setToken(r.token);
      await loadAll();
      hideTfa();
      return loginAs();
    }
    const r = await API.call("POST", "/api/2fa/enable", { code });
    API.setToken(r.token);
    showTfa("backup");
    TF.codes = r.backup;
    codeGrid($("#tfaCodes"), r.backup);
  } catch (err) {
    tfaErr(err.message);
    if (err.code === "TICKET") {
      const m = err.message;
      cancelTfa();
      authErr(m);
    }
  } finally {
    btn.disabled = false;
  }
}
// jendela kecil verifikasi 2 langkah; mengembalikan Promise (hasil panggilan server, atau null bila dibatalkan)
function mfaErr(t) {
  const e = $("#mfaErr");
  e.hidden = !t;
  e.textContent = t || "";
}
function mfaPrompt(o) {
  if (MFA.finish) MFA.finish(null);
  return new Promise((resolve) => {
    MFA.finish = (v) => {
      MFA.finish = null;
      resolve(v);
    };
    MFA.call = o.call;
    $("#mfaTitle").textContent = o.title;
    $("#mfaSub").textContent = o.sub;
    $("#mfaPwF").hidden = !o.pw;
    $("#mfaPw").value = "";
    $("#mfaCode").value = "";
    $("#mfaIn").hidden = false;
    $("#mfaOut").hidden = true;
    $("#mfaBtn").hidden = false;
    $("#mfaBtn").textContent = o.btn;
    mfaErr("");
    $("#mfaModal").hidden = false;
    $(o.pw ? "#mfaPw" : "#mfaCode").focus();
  });
}
async function submitMfa(e) {
  e.preventDefault();
  const btn = $("#mfaBtn"),
    code = $("#mfaCode").value.trim(),
    pw = $("#mfaPw").value;
  mfaErr("");
  if (!$("#mfaPwF").hidden && !pw) return mfaErr("Masukkan kata sandi.");
  if (!code) return mfaErr("Masukkan kodenya.");
  btn.disabled = true;
  try {
    const r = await MFA.call(pw, code);
    if (r && r.backup) {
      MFA.codes = r.backup;
      $("#mfaIn").hidden = true;
      $("#mfaOut").hidden = false;
      $("#mfaBtn").hidden = true;
      $("#mfaSub").textContent =
        "Simpan kode baru ini. Kode cadangan lama tidak berlaku lagi dan kode ini tidak akan ditampilkan lagi.";
      codeGrid($("#mfaCodes"), r.backup);
      return;
    }
    $("#mfaModal").hidden = true;
    if (MFA.finish) MFA.finish(r);
  } catch (err) {
    mfaErr(err.message);
  } finally {
    btn.disabled = false;
  }
}
async function stepUp() {
  const r = await mfaPrompt({
    title: "Verifikasi dua langkah",
    sub: "Rekaman siswa bersifat pribadi. Masukkan kode dari aplikasi Authenticator untuk membukanya.",
    pw: false,
    btn: "Buka rekaman",
    call: (pw, code) => API.call("POST", "/api/2fa/stepup", { code }),
  });
  if (!r || !r.token) return false;
  API.setToken(r.token);
  return true;
}

let bootErr = "";
async function initAuth() {
  if (API.tok) {
    try {
      await loadAll();
    } catch (e) {
      if (e.net) bootErr = e.message;
      else if (e.code === "SETUP_2FA") pendSetup = true; // guru lama yang belum memasang 2FA
      else API.setToken("");
      me = null;
    }
  } else {
    try {
      const h = await API.call("GET", "/api/health");
    } catch (e) {
      bootErr = e.message;
    }
  }
  $("#roleSeg").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      authRole = b.dataset.v;
      drawAuth();
    }
  };
  $("#authToggle").onclick = () => {
    authMode = authMode === "login" ? "reg" : "login";
    drawAuth();
  };
  $("#authForm").onsubmit = submitAuth;
  $("#capRef").onclick = loadCap;
  $("#tfaForm").onsubmit = submitTfa;
  $("#tfaCancel").onclick = cancelTfa;
  $("#tfaCopy").onclick = () => copyCodes(TF.codes, $("#tfaCopy"));
  $("#mfaForm").onsubmit = submitMfa;
  $("#mfaCopy").onclick = () => copyCodes(MFA.codes, $("#mfaCopy"));
  $("#secBackup").onclick = () => {
    closeSettings();
    mfaPrompt({
      title: "Kode cadangan baru",
      sub: "Masukkan kata sandi dan kode Authenticator. Kode cadangan lama akan hangus.",
      pw: true,
      btn: "Buat kode baru",
      call: (pw, code) => API.call("POST", "/api/2fa/backup", { password: pw, code }),
    });
  };
  $("#logoutBtn").onclick = logout;
  $("#addStu").onsubmit = addStudent;
  $("#carry").onsubmit = carryOver;
  $("#taSel").onchange = (e) => {
    TA = e.target.value;
    selStu = null;
    renderRep();
  };
  $("#stuSearch").oninput = (e) => {
    repQ = e.target.value;
    renderRep();
  };
  $("#csvBtn").onclick = exportCsv;
  $("#aPass").oninput = updPw;
  $("#eyeBtn").onclick = () => {
    const p = $("#aPass"),
      show = p.type === "password";
    p.type = show ? "text" : "password";
    $("#eyeBtn").setAttribute("aria-pressed", show);
    $("#eyeBtn").setAttribute(
      "aria-label",
      show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi",
    );
    $("#eyeOn").hidden = show;
    $("#eyeOff").hidden = !show;
  };
}

/* ---------- UI ---------- */
function showTab(t) {
  if (!me) return;
  if ((t === "lab" || t === "lib") && me.role !== "guru") t = "train";
  if (t === "about") t = "train";
  for (const k of ["train", "lib", "lab", "rep"]) $("#v-" + k).hidden = k !== t;
  $$("nav button").forEach((b) =>
    b.setAttribute("aria-selected", b.dataset.tab === t),
  );
  try {
    history.replaceState(null, "", "#" + t);
  } catch (e) {}
  if (t === "lib") renderLib();
  if (t === "rep") renderRep();
}
function updModelSeg() {
  $$("#segModel button").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.v === cfg.model),
  );
}
function seg(id, key, cb) {
  const el = $(id);
  const upd = () =>
    el
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === cfg[key]));
  el.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    cfg[key] = b.dataset.v;
    store.set(key, cfg[key]);
    upd();
    cb && cb();
  };
  upd();
}
function applyTheme() {
  const r = document.documentElement;
  if (cfg.theme === "auto") delete r.dataset.theme;
  else r.dataset.theme = cfg.theme;
  setTimeout(readTheme, 30);
}
function openSettings() {
  $("#settings").hidden = false;
  $("#setBtn").setAttribute("aria-expanded", "true");
  drawChars();
}
function closeSettings() {
  const s = $("#settings");
  if (s) s.hidden = true;
  const b = $("#setBtn");
  if (b) b.setAttribute("aria-expanded", "false");
}
function drawChars() {
  const box = $("#charPick");
  if (!box.children.length) {
    box.innerHTML = ["sigi", "rara"]
      .map(
        (k) =>
          `<button data-v="${k}" aria-pressed="false"><canvas></canvas>${k === "sigi" ? "Sigi" : "Rara"}</button>`,
      )
      .join("");
    box.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      cfg.ch = b.dataset.v;
      store.set("ch", cfg.ch);
      drawChars();
    };
  }
  $$("#charPick button").forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.v === cfg.ch);
    const c = b.querySelector("canvas");
    renderWorld(c, fk(P({ la1: -35, la2: -20, ra1: 35, ra2: 20 })), "cartoon", {
      ch: b.dataset.v,
      t: 0,
      mood: 1,
    });
  });
}
function init() {
  readTheme();
  matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () =>
    setTimeout(readTheme, 50),
  );
  $$("nav button").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
  $("#segModel").onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b || !me || me.role !== "guru") return;
    const old = cfg.model;
    cfg.model = b.dataset.v;
    SM = null;
    updModelSeg();
    try {
      await API.call("PUT", "/api/settings", { model: cfg.model });
      SETT.model = cfg.model;
    } catch (err) {
      cfg.model = old;
      updModelSeg();
    }
  };
  seg("#segTheme", "theme", applyTheme);
  applyTheme();
  $("#themeBtn").onclick = () => {
    const d = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === "dark"
      : matchMedia("(prefers-color-scheme:dark)").matches;
    cfg.theme = d ? "light" : "dark";
    store.set("theme", cfg.theme);
    applyTheme();
    $$("#segTheme button").forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.v === cfg.theme),
    );
  };
  const updStyleBtn = () => {
    $("#styleBtn").textContent =
      cfg.style === "cartoon" ? "Lihat stickman" : "Lihat kartun";
    $("#cvStick").hidden = cfg.style !== "stick";
    $("#cvCartoon").hidden = cfg.style !== "cartoon";
  };
  $("#styleBtn").onclick = () => {
    cfg.style = cfg.style === "cartoon" ? "stick" : "cartoon";
    store.set("style", cfg.style);
    updStyleBtn();
  };
  updStyleBtn();
  $("#setBtn").onclick = (e) => {
    e.stopPropagation();
    $("#settings").hidden ? openSettings() : closeSettings();
  };
  $("#setClose").onclick = closeSettings;
  $("#settings").onclick = (e) => e.stopPropagation();
  document.addEventListener("click", closeSettings);
  $$(".modal").forEach((m) =>
    m.addEventListener("click", (e) => {
      if (e.target === m || e.target.closest("[data-close]")) closeModal(m);
    }),
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeSettings();
      $$(".modal:not([hidden])").forEach(closeModal);
    }
  });
  $("#aboutBtn").onclick = () => openModal($("#aboutModal"));
  $("#rpPlay").onclick = () => {
    if (!RP.r) return;
    if (RP.pos >= RP.dur) RP.pos = 0;
    RP.play = !RP.play;
  };
  $("#rpSeek").oninput = (e) => {
    RP.pos = +e.target.value;
    RP.play = false;
  };
  $("#rpSpeed").onchange = (e) => (RP.speed = +e.target.value);
  $("#rpStrip").onclick = (e) => {
    if (!RP.r) return;
    const b = e.currentTarget.getBoundingClientRect();
    RP.pos = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * RP.dur;
  };
  let fs = store.get("fs", 1);
  const setFs = (v) => {
    fs = Math.max(0.9, Math.min(1.4, v));
    document.documentElement.style.setProperty("--fs", fs);
    store.set("fs", fs);
    $("#fsVal").textContent = Math.round(fs * 100) + "%";
  };
  setFs(fs);
  const updSnd = () => {
    $$("#segSnd button").forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.v === SND.mode),
    );
    $("#vol").value = SND.vol;
    $("#volRow").hidden = !SND.on;
  };
  $("#segSnd").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    SND.mode = b.dataset.v;
    store.set("snd", SND.mode);
    updSnd();
    if (SND.on) {
      SND.unlock();
      SND.test();
    } else if ("speechSynthesis" in window)
      try {
        speechSynthesis.cancel();
      } catch (e) {}
  };
  $("#vol").oninput = (e) => {
    SND.setVol(+e.target.value);
    store.set("vol", SND.vol);
  };
  $("#vol").onchange = () => {
    SND.unlock();
    SND.good();
  };
  updSnd();
  $("#fsUp").onclick = () => setFs(fs + 0.1);
  $("#fsDown").onclick = () => setFs(fs - 0.1);
  $("#playBtn").onclick = () => {
    if (playing) {
      freezeAt = (performance.now() - T0) * cfg.speed;
    } else {
      T0 = performance.now() - freezeAt / cfg.speed;
    }
    playing = !playing;
    $("#playBtn").textContent = playing ? "Jeda" : "Putar";
  };
  $("#speed").onchange = (e) => {
    const now = performance.now(),
      t = (now - T0) * cfg.speed;
    cfg.speed = +e.target.value;
    T0 = now - t / cfg.speed;
  };
  $("#prevEx").onclick = () => {
    const k = plan.indexOf(EX[cur].id);
    selectEx(EXI[plan[(k + plan.length - 1) % plan.length]]);
  };
  $("#nextEx").onclick = () => {
    const k = plan.indexOf(EX[cur].id);
    selectEx(EXI[plan[(k + 1) % plan.length]]);
  };
  $("#repsSel").onchange = (e) => {
    cfg.reps = +e.target.value;
    $("#repT").textContent = cfg.reps;
  };
  $("#vibe").onchange = (e) => (cfg.vibe = e.target.checked);
  $("#camBtn").onclick = startCam;
  $("#demoBtn").onclick = toggleDemo;
  $("#vidFile").onchange = (e) => {
    if (e.target.files[0]) startVideo(e.target.files[0]);
  };
  $("#startBtn").onclick = startSession;
  $("#recEx").innerHTML = EX.map(
    (e, i) => `<option value="${i}">${i}. ${e.name}</option>`,
  ).join("");
  $("#recBtn").onclick = record;
  $("#retrainBtn").onclick = () => trainModel(true);
  $("#clearBtn").onclick = () => {
    REAL = [];
    store.set("real", []);
    recInfo();
    $("#recMsg").textContent =
      "Data rekaman dihapus. Latih ulang model untuk kembali ke data awal.";
  };
  $("#copyBtn").onclick = async () => {
    const txt = JSON.stringify(
      REAL.map((r) => ({
        kelas: EX[r.y].id,
        fitur: r.x.map((v) => +v.toFixed(4)),
      })),
    );
    try {
      await navigator.clipboard.writeText(txt);
      $("#recMsg").textContent = "Dataset disalin (" + REAL.length + " baris).";
    } catch (e) {
      $("#recMsg").textContent = "Penyalinan diblokir di tampilan ini.";
    }
  };
  $("#cmModel").onclick = (e) => {
    const b = e.target.closest("button");
    if (b && EVAL) {
      cmSel = b.dataset.v;
      renderCM();
    }
  };
  renderPresets();
  selectEx(EXI[plan[0]]);
  renderSess();
  recInfo();
  setSource("off", "Belum aktif");
  const h = location.hash.slice(1);
  applyRole(h);
  updModelSeg();
  if (bootErr && !me) authErr(bootErr);
  if (pendSetup && !me) showTfa("setup");
  requestAnimationFrame(frame);
  trainModel(true).then(() => {
    if (
      !new URLSearchParams(location.search).has("nodemo") &&
      S.mode === "off"
    ) {
    }
  });
}
initAuth().then(init);
