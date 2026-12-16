/* Klien API SIGERAK: semua data akun, kelas, riwayat, dan rekaman disimpan di database MySQL lewat server. */
const API = {
  base: window.SIGERAK_API || '',
  tok: (() => { try { return localStorage.getItem('sigerak.token') || ''; } catch (e) { return ''; } })(),
  // mem=true: token sementara (mis. pemasangan 2FA) hanya di memori, tidak disimpan di browser
  setToken(t, mem) { this.tok = t || ''; try { (t && !mem) ? localStorage.setItem('sigerak.token', t) : localStorage.removeItem('sigerak.token'); } catch (e) { } },
  // unggah / unduh berkas biner (video)
  async upload(path, blob) {
    let r; try { r = await fetch(this.base + path, { method: 'POST', headers: { 'Content-Type': blob.type || 'video/webm', ...(this.tok ? { Authorization: 'Bearer ' + this.tok } : {}) }, body: blob }); } catch (e) { const er = new Error('Server tidak terjangkau.'); er.net = true; throw er; }
    let j = null; try { j = await r.json(); } catch (e) { }
    if (!r.ok) { const er = new Error((j && j.error) || 'Gagal (' + r.status + ').'); er.status = r.status; er.code = j && j.code; throw er; }
    return j;
  },
  async blob(path) {
    let r; try { r = await fetch(this.base + path, { headers: this.tok ? { Authorization: 'Bearer ' + this.tok } : {} }); } catch (e) { const er = new Error('Server tidak terjangkau.'); er.net = true; throw er; }
    if (!r.ok) { let j = null; try { j = await r.json(); } catch (e) { } const er = new Error((j && j.error) || 'Gagal (' + r.status + ').'); er.status = r.status; er.code = j && j.code; throw er; }
    return r.blob();
  },
  async call(method, path, body) {
    let r;
    try { r = await fetch(this.base + path, { method, headers: { 'Content-Type': 'application/json', ...(this.tok ? { Authorization: 'Bearer ' + this.tok } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch (e) { const er = new Error('Server SIGERAK tidak terjangkau. Pastikan server sudah dijalankan (node server/server.js).'); er.net = true; throw er; }
    let j = null; try { j = await r.json(); } catch (e) { }
    if (!r.ok) { const er = new Error((j && j.error) || 'Terjadi kesalahan (' + r.status + ').'); er.status = r.status; er.code = j && j.code; throw er; }
    return j;
  }
};
