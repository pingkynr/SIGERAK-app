/* Alamat server SIGERAK. Bila web dibuka dari Live Server (port lain) di komputer sendiri, API dicari di localhost:3000.
   Bila web disajikan oleh server SIGERAK itu sendiri atau di hosting, dipakai alamat yang sama. Ubah di sini bila perlu. */
window.SIGERAK_API = (['localhost', '127.0.0.1'].includes(location.hostname) && location.port !== '3000') ? 'http://localhost:3000' : '';
