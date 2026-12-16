/* Suara opsional (default mati). Bunyi dibuat langsung di browser (Web Audio), tanpa berkas audio.
   Dirancang untuk pengguna alat bantu dengar: nada pendek di rentang 400–1400 Hz (rentang yang paling jelas diperkuat alat bantu dengar),
   dibedakan lewat POLA nada (naik / datar / turun), bukan lewat nada tinggi atau rendah saja. Warna, tulisan, dan getar tetap aktif. */
const SND = {
  mode: 'off',            // 'off' | 'tone' | 'voice'
  vol: .6, ctx: null, master: null, _v: { v: null, since: 0, said: null, at: 0 }, calls: 0,
  load(get) { const m = get('snd', 'off'); this.mode = ['off', 'tone', 'voice'].includes(m) ? m : 'off'; const v = +get('vol', .6); this.vol = isFinite(v) ? Math.max(.1, Math.min(1, v)) : .6; },
  get on() { return this.mode !== 'off'; },
  unlock() {   // harus dipanggil dari tindakan pengguna (klik) agar browser mengizinkan suara
    if (!this.on) return false;
    try {
      if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; this.ctx = new AC(); const comp = this.ctx.createDynamicsCompressor(); this.master = this.ctx.createGain(); this.master.connect(comp); comp.connect(this.ctx.destination); }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.master.gain.value = this.vol * .5; return true;
    } catch (e) { return false; }
  },
  setVol(v) { this.vol = Math.max(.1, Math.min(1, v)); if (this.master) this.master.gain.value = this.vol * .5; },
  // satu nada: frekuensi, mulai (detik dari sekarang), lama, jenis gelombang
  note(f, t0, d, type = 'sine', g = 1) {
    if (!this.ctx || !this.master) return; const c = this.ctx, o = c.createOscillator(), a = c.createGain(), t = c.currentTime + t0;
    o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .015); a.gain.setValueAtTime(g, t + Math.max(.02, d - .05)); a.gain.linearRampToValueAtTime(0, t + d);
    o.connect(a); a.connect(this.master); o.start(t); o.stop(t + d + .02);
  },
  seq(list, type) { if (!this.on || !this.unlock()) return; this.calls++; for (const [f, t, d, g] of list) this.note(f, t, d, type, g == null ? 1 : g); },
  say(text) {
    if (this.mode !== 'voice' || !('speechSynthesis' in window)) return;
    try { const u = new SpeechSynthesisUtterance(text); u.lang = 'id-ID'; u.rate = .95; u.volume = this.vol; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { }
  },
  /* ---- peristiwa ---- */
  good() { this.seq([[523, 0, .12], [659, .13, .12], [784, .26, .2]]); },                    // naik
  near() { this.seq([[587, 0, .16, .9], [587, .22, .16, .9]], 'triangle'); },                // datar, dua ketukan
  bad() { this.seq([[466, 0, .16], [392, .17, .16], [330, .34, .26]], 'triangle'); },        // turun
  rep() { this.seq([[784, 0, .1], [1047, .11, .22]]); this._v.at = performance.now() + 900; },
  tick() { this.seq([[880, 0, .09]]); },
  go() { this.seq([[1175, 0, .28]]); },
  done(stars) { const s = [[523, 0, .13], [659, .14, .13], [784, .28, .13], [1047, .42, .3]]; this.seq(stars >= 3 ? s : stars === 2 ? s.slice(0, 3) : s.slice(0, 2)); },
  test() { this.good(); this.say('Suara aktif'); },
  // penilaian: dipanggil tiap frame, hanya bunyi bila penilaian berubah dan stabil sebentar
  verdict(v, now, hint) {
    if (!this.on) return; const s = this._v;
    if (v !== s.v) { s.v = v; s.since = now; return; }
    if (v === s.said || now - s.since < 350 || now - s.at < 1500 || (v !== 0 && v !== 1 && v !== 2)) return;
    s.said = v; s.at = now;
    ({ 2: () => this.good(), 1: () => this.near(), 0: () => this.bad() })[v]();
    this.say(v === 2 ? 'Benar' : v === 1 ? ('Kurang tepat. ' + (hint || '')) : 'Salah');
  },
  resetVerdict() { this._v = { v: null, since: 0, said: null, at: 0 }; }
};
