/* Penghubung ke backend Apps Script (Api.gs). */
var KONEKSI = {
  // aksi yang hanya membaca data: aman diulang otomatis bila koneksi tersendat
  baca: ['ping', 'mulai', 'getAppData', 'getStatusPegawai', 'getSaranLaporan', 'getCetakLaporan', 'getRekapProgres',
    'getAjuanAdmin', 'getSpkList', 'getPreviewSpk', 'getJadwalPiket'],
  gen: 0 // naik setiap kali sesi berakhir; balasan milik sesi lama diabaikan
};
function apiSiap() { return /^https:\/\/script\.google\.com\/.+\/exec$/.test(window.API_URL || '') || /^http:\/\/localhost:/.test(window.API_URL || ''); }

function kirimSekali(isi) {
  return fetch(window.API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // sengaja text/plain: Apps Script tidak melayani preflight CORS
    body: isi, redirect: 'follow', credentials: 'omit', cache: 'no-store'
  }).then(function (r) { return r.text(); }).then(function (t) {
    try { return JSON.parse(t); } catch (e) { throw new Error('BUKAN_JSON'); }
  });
}
function tunda(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function api(fn) {
  var args = Array.prototype.slice.call(arguments, 1);
  if (!apiSiap()) return Promise.reject('Alamat server belum diisi. Admin: isi API_URL di file js/config.js.');
  var isi = JSON.stringify({ aksi: fn, args: args }), gen = KONEKSI.gen;
  var bolehUlang = KONEKSI.baca.indexOf(fn) >= 0;
  function coba(n) {
    return kirimSekali(isi).catch(function (e) {
      if (bolehUlang && n < 2) return tunda(700 * (n + 1)).then(function () { return coba(n + 1); });
      throw e;
    });
  }
  return new Promise(function (res, rej) {
    coba(0).then(function (r) {
      if (gen !== KONEKSI.gen) return; // pengguna sudah keluar / berganti akun
      if (r && r.ok) return res(r.data);
      var m = (r && r.error) || 'Server tidak memberi jawaban yang dikenal.';
      if (m.indexOf('SESI_HABIS') >= 0) {
        showLogin(m.replace(/^.*SESI_HABIS:\s*/, ''));
        m = 'Sesi berakhir.';
      }
      rej(m);
    }, function (e) {
      if (gen !== KONEKSI.gen) return;
      if (e && e.message === 'BUKAN_JSON' && bolehUlang) return rej('Server membalas dengan format yang salah. Admin: pastikan akses deployment = "Siapa saja" dan API_URL sudah benar.');
      rej(bolehUlang || fn === 'masuk' || fn === 'logout'
        ? 'Tidak bisa terhubung ke server. Periksa koneksi internet, lalu coba lagi.'
        : 'Koneksi terputus sebelum server menjawab. Data mungkin sudah tersimpan — muat ulang halaman dan periksa dulu sebelum mengirim ulang.');
    });
  });
}
