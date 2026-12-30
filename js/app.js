/* =================== STATE =================== */
var APP = { data: null, rekap: null, pin: '', mine: [], view: 'pegawai', spk: null, token: '', user: null };
try { APP.token = sessionStorage.getItem('piketToken') || ''; } catch (e) { }
var SATUAN = ['Dokumen', 'Kegiatan', 'Berkas', 'Surat', 'Layanan', 'Data', 'Orang', 'Laporan', 'Lainnya'];
var TITLES = { beranda: 'Beranda', isi: 'Isi Laporan Piket', rekap: 'Rekap Progres Piket', ajuan: 'Ajuan Pengganti Piket Sabtu', spk: 'Surat Perintah Kerja Lembur' };

/* =================== UTIL =================== */
/* Data beranda terakhir disimpan di tab ini saja (hilang saat tab ditutup / keluar), agar muat ulang langsung tampil. */
function simpanLokal(d) { try { sessionStorage.setItem('piketData', JSON.stringify(d)); } catch (e) { } }
function bacaLokal() { try { return JSON.parse(sessionStorage.getItem('piketData') || 'null'); } catch (e) { return null; } }
function $(s, el) { return (el || document).querySelector(s); }
function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
function toast(msg, type) {
  var t = $('#toast'); t.className = 'toast ' + (type || ''); t.innerHTML = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, type === 'err' ? 7000 : 4500);
}
function busy(on, text) { $('#busy').hidden = !on; if (text) $('#busyText').textContent = text; }
/** "Dr. Yayuk Sri Rahayu, SE., M.E." -> "Yayuk Sri Rahayu" */
function namaTanpaGelar(n) {
  var s = String(n || '').split(',')[0];
  s = s.replace(/^\s*((Prof|Dr|Drs|Dra|Ir|H|Hj|dr|drg|Ns)\.?\s+)+/i, '');
  return s.replace(/\s+/g, ' ').trim();
}
function initials(n) { return n.replace(/,.*$/, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }
function modal(title, body, foot, wide) {
  $('#modalTitle').textContent = title; $('#modalBody').innerHTML = body; $('#modalFoot').innerHTML = foot || '';
  $('#modalBox').className = 'modal-box' + (wide ? ' wide' : ''); $('#modal').hidden = false;
}
function closeModal() { $('#modal').hidden = true; }
function hariTgl(iso) {
  var k = (APP.data.kalender || []).filter(function (x) { return x.iso === iso; })[0];
  return k ? k.label : iso;
}

/* =================== LOGO GARIS (vektor) =================== */
function lineLogoSvg() {
  function P(r, a) { a = (a - 90) * Math.PI / 180; return (r * Math.cos(a)).toFixed(2) + ',' + (r * Math.sin(a)).toFixed(2); }
  var g = '';
  g += '<circle class="ring" r="98"/><circle class="ring2" r="90"/><circle class="ring2" r="27"/>';
  for (var i = 0; i < 16; i++) {
    var a = i * 22.5, b = a + 11.25;
    // kelopak hijau (garis navy)
    g += '<path class="petal" d="M' + P(30, a) + ' L' + P(53, a - 8.5) + ' L' + P(70, a) + ' L' + P(53, a + 8.5) + 'Z"/>';
    g += '<path class="petal-in" d="M' + P(36, a) + ' L' + P(64, a) + '"/>';
    // ujung biru (garis orange)
    g += '<path class="tip" d="M' + P(67, b) + ' L' + P(79, b - 7.5) + ' L' + P(88, b) + ' L' + P(79, b + 7.5) + 'Z"/>';
    g += '<circle class="node" r="1.3" cx="' + P(94, b).split(',')[0] + '" cy="' + P(94, b).split(',')[1] + '"/>';
  }
  // bintang delapan (dua persegi)
  var sq = function (off) { var d = ''; for (var k = 0; k < 4; k++) d += (k ? ' L' : 'M') + P(34, off + k * 90); return '<path class="sq" d="' + d + 'Z"/>'; };
  g += sq(0) + sq(45);
  // bintang lima di tengah
  var st = ''; for (var k = 0; k < 10; k++) st += (k ? ' L' : 'M') + P(k % 2 ? 6.5 : 16, k * 36);
  g += '<path class="star" d="' + st + 'Z"/>';
  for (var k = 0; k < 5; k++) g += '<line class="ray" x1="0" y1="0" x2="' + P(16, k * 72).split(',')[0] + '" y2="' + P(16, k * 72).split(',')[1] + '"/>';
  return '<svg class="ll" viewBox="-100 -100 200 200" xmlns="http://www.w3.org/2000/svg">' + g + '</svg>';
}
$$('[data-linelogo]').forEach(function (el) { el.innerHTML = lineLogoSvg(); });

/* =================== NAVIGASI =================== */
function go(page) {
  $$('.nav-item').forEach(function (a) { a.classList.toggle('active', a.dataset.page === page); });
  $$('.page').forEach(function (p) { p.classList.toggle('active', p.id === 'page-' + page); });
  $('#pageTitle').textContent = TITLES[page];
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (page === 'rekap') loadRekap();
  if (page === 'ajuan') loadAjuanAdmin();
  if (page === 'cetak') return;
  if (page === 'spk' && APP.user && APP.user.role === 'admin' && !APP.spk) loadSpk();
}
$$('.nav-item').forEach(function (a) { a.addEventListener('click', function () { go(a.dataset.page); }); });
$$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.go); }); });
$('#modalClose').addEventListener('click', closeModal);
$('#modal').addEventListener('click', function (e) { if (e.target.id === 'modal') closeModal(); });

/* =================== BERANDA =================== */
function pasangData(d) {
  APP.data = d.data; APP.user = d.data.user; pasangKamus(d.kamus); simpanLokal(d);
}
function tampilkanApp(d) {
  pasangData(d);
  document.body.classList.remove('locked');
  renderBeranda(); fillPegawai(); applyUser(); muatLatar();
}
/** Buka aplikasi: tampilkan data terakhir seketika, lalu perbarui di latar belakang. */
function loadApp() {
  var lokal = bacaLokal();
  if (lokal && lokal.data && lokal.data.user) tampilkanApp(lokal);
  else { lokal = null; busy(true, 'Memuat data…'); }
  api('mulai', APP.token).then(function (d) {
    if (!lokal) { busy(false); tampilkanApp(d); return; }
    pasangData(d); renderBeranda();
    if (d.data.user.role !== 'admin') perbaruiInfo(d.data.ajuan);
  }).catch(function (e) {
    busy(false);
    if (!APP.token) return;
    if (lokal) toast('Data terbaru belum bisa dimuat: ' + esc(e), 'err'); else showLogin(e);
  });
}
/** Render ulang isian hanya bila datanya memang berubah (ketikan pegawai tetap dipertahankan). */
function perbaruiInfo(r) {
  if (!r || JSON.stringify(r) === JSON.stringify(APP.info)) return;
  setInfo(r); renderSlots(snapshotSlots());
}
/** Siapkan data menu lain setelah beranda tampil, sehingga pindah menu terasa seketika. */
function muatLatar() {
  if (APP.user.role === 'admin') { muatRekap(); muatAjuan(); }
  else muatSaran();
}
function muatSaran() {
  if (APP.saranData || APP.saranJalan) return;
  APP.saranJalan = true;
  api('getSaranLaporan', APP.token).then(function (s) { APP.saranData = s; APP.saranJalan = false; }, function () { APP.saranJalan = false; });
}
/** Setelah simpan: pakai data beranda dari balasan server, lalu perbarui sheet REKAP tanpa menunggu. */
function pakaiBeranda(res) {
  if (res.app) {
    if (res.app.user.role !== 'admin') { res.app.ajuan = Object.assign({}, res); delete res.app.ajuan.app; }
    APP.data = res.app; delete res.app;
    var l = bacaLokal() || {}; l.data = APP.data; simpanLokal(l);
    renderBeranda();
  } else refreshBeranda();
  api('segarkanRekap', APP.token).catch(function () { });
}

function renderBeranda() {
  try { renderAjuanNotice(); } catch (e) { }
  var d = APP.data, c = d.config, s = d.stats;
  $('#chipPeriode').textContent = 'Periode ' + c.periode;
  $('#heroPeriode').textContent = c.periode;
  var t = d.today.split('-');
  $('#chipToday').textContent = 'Hari ini: ' + t[2] + '/' + t[1] + '/' + t[0];
  $$('.kHK').forEach(function (e) { e.textContent = c.kuotaHK; });
  $$('.kSB').forEach(function (e) { e.textContent = c.kuotaSabtu; });
  $('#stPegawai').textContent = s.pegawai;
  $('#stLaporan').textContent = s.laporan;
  $('#stTarget').textContent = 'dari ' + s.target + ' target laporan';
  $('#stLengkap').textContent = s.lengkap;
  $('#stHari').textContent = s.hariTersedia;
  $('#jamSK').textContent = c.jamSK; $('#jamJ').textContent = c.jamJumat; $('#jamS').textContent = c.jamSabtu;
  $('#calTitle').textContent = '· ' + c.periode;

  var heads = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  var html = heads.map(function (h) { return '<div class="cal-h">' + h + '</div>'; }).join('');
  var first = d.kalender[0]; var offset = (first.dow + 6) % 7;
  for (var i = 0; i < offset; i++) html += '<div class="cal-d blank"></div>';
  d.kalender.forEach(function (k) {
    var cls = k.dow === 0 ? 'sun' : (k.libur ? 'off' : (k.jenis === 'SABTU' ? 'sb' : 'hk'));
    var cap = k.dow === 0 ? 'Minggu' : (k.libur ? 'Libur' : (k.jenis === 'SABTU' ? 'Sabtu' : 'Piket'));
    html += '<div class="cal-d ' + cls + '" title="' + esc(k.label + (k.libur ? ' — ' + k.libur : ' · ' + k.jam)) + '">' +
      '<div class="n">' + k.tgl + '</div><div class="c">' + cap + '</div>' +
      (k.jumlah ? '<span class="dot" title="Jumlah laporan">' + k.jumlah + '</span>' : '') + '</div>';
  });
  $('#calendar').innerHTML = html;

  var hol = d.kalender.filter(function (k) { return k.libur && k.dow !== 0; });
  $('#holidayList').innerHTML = hol.length ? hol.map(function (k) {
    return '<li><div class="hd">' + k.tgl + '<small>' + k.hari.slice(0, 3) + '</small></div><div>' + esc(k.libur) + '</div></li>';
  }).join('') : '<li class="muted">Tidak ada libur nasional pada periode ini.</li>';
}

/* =================== TAHAP 1: ISI LAPORAN =================== */
APP.editing = {};   // id laporan yang sedang diedit

function fillPegawai() {
  var sel = $('#selPegawai'), keep = sel.value;
  sel.innerHTML = '<option value="">— Pilih nama Anda —</option>' + APP.data.pegawai.map(function (p) {
    return '<option value="' + esc(p.nip) + '">' + esc(p.nama) + '</option>';
  }).join('');
  sel.value = keep;
  var st = $('#rekapStatus'), sts = {};
  APP.data.pegawai.forEach(function (p) { sts[p.status] = 1; });
  st.innerHTML = '<option value="">Semua status</option>' + Object.keys(sts).map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('');
}

$('#selPegawai').addEventListener('change', function () {
  var nip = this.value;
  var p = APP.data.pegawai.filter(function (x) { return x.nip === nip; })[0];
  $('#inNip').value = p ? p.nip : ''; $('#inStatus').value = p ? p.status : '';
  $('#quotaBox').hidden = !p; $('#slotCard').hidden = !p; $('#pickHint').hidden = !!p;
  var snap = p && APP.nipTampil === nip ? snapshotSlots() : null; // masuk kembali setelah sesi habis: isian tidak hilang
  if (!snap) APP.editing = {};
  APP.nipTampil = nip;
  if (!p) return;
  muatSaran();
  if (APP.user.role !== 'admin' && APP.data.ajuan && APP.data.ajuan.kuota) { setInfo(APP.data.ajuan); renderSlots(snap); return; }
  busy(true, 'Memuat laporan…');
  api('getStatusPegawai', APP.token, nip).then(function (r) { busy(false); if (APP.nipTampil !== nip) return; setInfo(r); renderSlots(snap); })
    .catch(function (e) { busy(false); toast(esc(e), 'err'); });
});

var FIELDS = ['tanggal', 'laporan', 'output', 'volume', 'satuan'];
var JENIS_SLOT = ['HARI_KERJA', 'SABTU', 'PENGGANTI'];
function setInfo(r) { APP.info = r; APP.mine = r.laporan || []; }
function kodeL(l) { return l.kode || (/pengganti/i.test(l.jenis) ? 'PG' : /sabtu/i.test(l.jenis) ? 'SB' : 'HK'); }
function slotVals(slot) {
  var v = {}; FIELDS.forEach(function (n) { v[n] = slot.querySelector('[name=' + n + ']').value.trim(); });
  v.slot = slot.dataset.jenis;
  v.tanpaKoreksi = { laporan: slot.querySelector('[name=laporan]').dataset.skip === '1', output: slot.querySelector('[name=output]').dataset.skip === '1' };
  return v;
}

/* ---------- koreksi otomatis saat mengetik ---------- */
function koreksiSiap() { return APP.data && APP.data.config.koreksi && typeof rapikanLaporan_ === 'function'; }
function diffHtml(a, b) {
  var x = String(a).split(/(\s+)/), y = String(b).split(/(\s+)/), n = x.length, m = y.length, L = [], i, k;
  for (i = 0; i <= n; i++) { L.push(new Array(m + 1).fill(0)); }
  for (i = n - 1; i >= 0; i--) for (k = m - 1; k >= 0; k--) L[i][k] = x[i] === y[k] ? L[i + 1][k + 1] + 1 : Math.max(L[i + 1][k], L[i][k + 1]);
  var out = ''; i = 0; k = 0;
  while (k < m) {
    if (i < n && x[i] === y[k]) { out += esc(y[k]); i++; k++; }
    else if (i < n && L[i + 1][k] >= L[i][k + 1]) i++;
    else { out += /^\s+$/.test(y[k]) ? esc(y[k]) : '<mark>' + esc(y[k]) + '</mark>'; k++; }
  }
  return out;
}
function notaKoreksi(el, html) {
  var f = el.closest('.field'), n = f.querySelector('.kor-note');
  if (!html) { if (n) n.remove(); return; }
  if (!n) { n = document.createElement('div'); n.className = 'kor-note'; f.appendChild(n); }
  n.innerHTML = html;
}
function autoKoreksiSlot(slot) {
  if (!slot) return 0;
  var lapEl = slot.querySelector('[name=laporan]'), outEl = slot.querySelector('[name=output]');
  if (!lapEl || !outEl) return 0;
  if (!koreksiSiap()) { syncOutput(slot); return 0; }
  var lap = lapEl.value, out = outEl.value, n = 0;
  if (!lap.trim() && !out.trim()) return 0;
  // laporan pekerjaan
  if (lap.trim() && lapEl.dataset.skip !== '1') {
    var rl = rapikanLaporan_(lap, '').laporan;
    if (rl && rl !== lap.trim()) {
      lapEl.dataset.asli = lap; lapEl.value = rl; n++;
      notaKoreksi(lapEl, '<span class="kn-ic">✎</span><div><b>Dirapikan otomatis:</b> ' + diffHtml(lap.trim(), rl) +
        '<div class="kn-old">Sebelumnya: ' + esc(lap.trim()) + '</div></div><button type="button" class="kn-undo">Urungkan</button>');
    }
  }
  // output: ikut laporan bila belum diubah sendiri oleh pegawai
  if (outEl.dataset.manual !== '1') { syncOutput(slot, true); return n; }
  if (out.trim() && outEl.dataset.skip !== '1') {
    var ro = rapikanLaporan_(lapEl.value, out).output;
    if (ro && ro !== out.trim()) {
      outEl.dataset.asli = out; outEl.value = ro; n++;
      notaKoreksi(outEl, '<span class="kn-ic">✎</span><div><b>Dirapikan otomatis:</b> ' + diffHtml(out.trim(), ro) +
        '<div class="kn-old">Sebelumnya: ' + esc(out.trim()) + '</div></div><button type="button" class="kn-undo">Urungkan</button>');
    }
  }
  return n;
}

/* ---------- output otomatis mengikuti laporan pekerjaan ---------- */
function outputDari(lap, rapi) {
  lap = String(lap || '').trim();
  if (!lap.replace(/^(\d+[.)]\s*)?menyelesaikan\b/i, '').trim()) return '';
  if (rapi && koreksiSiap()) return rapikanLaporan_(lap, '').output;
  if (APP.data && APP.data.config.koreksi) return beriAwalan_(lap, 'Terselesaikannya', 'Menyelesaikan');
  return /^menyelesaikan\b/i.test(lap) ? 'Terselesaikannya' + lap.slice(13) : 'Terselesaikannya ' + lap;
}
function syncOutput(slot, rapi) {
  var lapEl = slot.querySelector('[name=laporan]'), outEl = slot.querySelector('[name=output]');
  if (!lapEl || !outEl || outEl.dataset.manual === '1') return;
  outEl.value = outputDari(lapEl.value, rapi);
  outEl.classList.toggle('auto-out', !!outEl.value);
}
function tandaiManual(slot) {
  var lapEl = slot.querySelector('[name=laporan]'), outEl = slot.querySelector('[name=output]');
  if (!lapEl || !outEl) return;
  var o = outEl.value.trim();
  outEl.dataset.manual = o && o !== outputDari(lapEl.value, true) && o !== outputDari(lapEl.value, false) ? '1' : '';
  outEl.classList.toggle('auto-out', !!o && outEl.dataset.manual !== '1');
}

/* ---------- saran laporan dari riwayat (tanpa AI) ---------- */
function cariSaran(q) {
  var d = APP.saranData; if (!d || !d.saran) return { judul: '', list: [] };
  var jab = d.jabatan;
  q = String(q || '').replace(/^\s*(\d+[.)]\s*)?menyelesaikan\b/i, '').trim().toLowerCase();
  var kata = q.split(/[\s,.;:/()]+/).filter(function (w) { return w.length >= 2 && ['dan', 'di', 'ke', 'untuk', 'yang', 'dari', 'pada'].indexOf(w) < 0; });
  function bonus(s) { return (jab && s.j.indexOf(jab) >= 0 ? 4 : 0) + (s.me ? 3 : 0) + Math.min(s.n, 6) / 2; }
  if (!kata.length) {
    var pop = d.saran.map(function (s) { return { s: s, skor: bonus(s) }; }).filter(function (x) { return x.skor >= 3; });
    pop.sort(function (a, b) { return b.skor - a.skor; });
    return { judul: jab ? 'Saran laporan untuk jabatan ' + jab : 'Saran laporan yang sering dipakai', list: pop.slice(0, 6).map(function (x) { return x.s; }), kata: [] };
  }
  // padanan kata untuk setiap kata yang diketik
  var padan = kata.map(function (w) {
    var ex = [];
    (d.sinonim || []).forEach(function (g) {
      if (w.length >= 3 && g.some(function (x) { return x.indexOf(w) === 0; })) g.forEach(function (x) { ex.push(x.replace(/\s+/g, '-')); });
    });
    return ex;
  });
  var hasil = d.saran.map(function (s) {
    var teks = ' ' + (s.l + ' ' + s.o).toLowerCase().replace(/[^a-z0-9\s-]/g, ' ') + ' ';
    var kw = ' ' + (s.k || '') + ' ', kat = (s.c || '').toLowerCase(), cocok = 0, skor = 0;
    kata.forEach(function (w, i) {
      if (teks.indexOf(' ' + w) >= 0) { cocok++; skor += 10; }
      else if (kw.indexOf(' ' + w) >= 0) { cocok++; skor += 7; }
      else if (padan[i].some(function (x) { return kw.indexOf(' ' + x + ' ') >= 0 || teks.indexOf(' ' + x) >= 0; })) { cocok++; skor += 6; }
      else if (w.length >= 4 && kat.indexOf(w) >= 0) { cocok++; skor += 4; }
      else if (i === kata.length - 1 && w.length >= 3 && teks.indexOf(w) >= 0) { cocok += 0.5; skor += 3; }
    });
    return { s: s, cocok: cocok, skor: skor + bonus(s) };
  }).filter(function (x) { return x.cocok >= Math.max(1, kata.length - (kata.length > 2 ? 1 : 0)); });
  hasil.sort(function (a, b) { return b.skor - a.skor; });
  return { judul: 'Saran dari database laporan pekerjaan', list: hasil.slice(0, 7).map(function (x) { return x.s; }), kata: kata.concat([].concat.apply([], padan)) };
}
function tandaiKata(t, kata) {
  var h = esc(t);
  (kata || []).forEach(function (w) {
    h = h.replace(new RegExp('(^|[^A-Za-z0-9>])(' + esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '$1<b>$2</b>');
  });
  return h;
}
function tutupSaran() { $$('.saran-box').forEach(function (b) { b.remove(); }); }
function tampilSaran(lapEl) {
  tutupSaran();
  if (!APP.saranData || lapEl.closest('.slot').dataset.id && !lapEl.dataset.ketik) return;
  var r = cariSaran(lapEl.value);
  var cur = lapEl.value.trim().toLowerCase();
  var list = r.list.filter(function (s) { return s.l.toLowerCase() !== cur; });
  if (!list.length) return;
  var box = document.createElement('div'); box.className = 'saran-box';
  box.innerHTML = '<div class="sb-head">💡 ' + esc(r.judul) + '</div>' + list.map(function (s, i) {
    var tag = s.me ? '<span class="sb-tag me">pernah Anda pakai</span>' : (APP.saranData.jabatan && s.j.indexOf(APP.saranData.jabatan) >= 0 ? '<span class="sb-tag jb">jabatan sama</span>' : '');
    return '<div class="sb-item' + (i === 0 ? ' on' : '') + '" data-i="' + i + '"><div class="sb-l">' + tandaiKata(s.l, r.kata) + '</div>' +
      '<div class="sb-o">' + (s.c ? '<span class="sb-kat">' + esc(s.c) + '</span>' : '') + esc(s.o) + (s.s ? ' · ' + esc(s.s) : '') + '</div>' + tag + '</div>';
  }).join('') + '<div class="sb-foot">↑ ↓ pilih · Enter gunakan · Esc tutup</div>';
  box._list = list;
  lapEl.closest('.field').appendChild(box);
  $$('.sb-item', box).forEach(function (it) {
    it.addEventListener('mousedown', function (e) { e.preventDefault(); pakaiSaran(lapEl, list[Number(it.dataset.i)]); });
  });
}
function pakaiSaran(lapEl, s) {
  var slot = lapEl.closest('.slot'), outEl = slot.querySelector('[name=output]'), sat = slot.querySelector('[name=satuan]');
  lapEl.value = s.l; outEl.value = s.o;
  delete lapEl.dataset.skip; delete outEl.dataset.skip; notaKoreksi(lapEl, ''); notaKoreksi(outEl, '');
  tandaiManual(slot);
  if (sat && !sat.value && s.s) { for (var i = 0; i < sat.options.length; i++) if (sat.options[i].text === s.s) sat.value = s.s; }
  tutupSaran();
  var vol = slot.querySelector('[name=volume]'); if (vol) vol.focus();
  toast('✔ Diisi dari saran. Silakan sesuaikan bila perlu.', 'ok');
}
$('#slotCard').addEventListener('input', function (e) {
  var t = e.target; if (!t.matches) return;
  if (t.matches('.slot.form textarea[name=laporan]')) {
    t.dataset.ketik = '1';
    syncOutput(t.closest('.slot'));
    clearTimeout(t._sarT); t._sarT = setTimeout(function () { tampilSaran(t); }, 150);
  } else if (t.matches('.slot.form textarea[name=output]')) {
    var slot = t.closest('.slot'), o = t.value.trim();
    t.dataset.manual = o && o !== outputDari(slot.querySelector('[name=laporan]').value, false) ? '1' : '';
    t.classList.toggle('auto-out', !!o && t.dataset.manual !== '1');
  }
});
$('#slotCard').addEventListener('keydown', function (e) {
  var t = e.target; if (!t.matches || !t.matches('.slot.form textarea[name=laporan]')) return;
  var box = t.closest('.field').querySelector('.saran-box'); if (!box) return;
  var items = $$('.sb-item', box), on = items.findIndex(function (x) { return x.classList.contains('on'); });
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    var k = e.key === 'ArrowDown' ? Math.min(items.length - 1, on + 1) : Math.max(0, on - 1);
    items.forEach(function (x, i) { x.classList.toggle('on', i === k); });
  } else if (e.key === 'Enter' && on >= 0 && !e.shiftKey) {
    e.preventDefault(); pakaiSaran(t, box._list[on]);
  } else if (e.key === 'Escape') tutupSaran();
});

var AWALAN = { laporan: 'Menyelesaikan', output: 'Terselesaikannya' };
$('#slotCard').addEventListener('focusin', function (e) {
  var t = e.target;
  if (!(t.matches && t.matches('.slot.form textarea[name=laporan], .slot.form textarea[name=output]'))) return;
  if (!t.value.trim()) {
    t.value = AWALAN[t.name] + ' ';
    try { t.setSelectionRange(t.value.length, t.value.length); } catch (er) { }
  }
  if (t.name === 'laporan') { t.dataset.ketik = t.value.trim().toLowerCase() === 'menyelesaikan' ? '1' : t.dataset.ketik || ''; tampilSaran(t); }
});
$('#slotCard').addEventListener('focusout', function (e) {
  var t = e.target;
  if (!(t.matches && t.matches('.slot.form textarea[name=laporan], .slot.form textarea[name=output]'))) return;
  if (t.name === 'laporan') setTimeout(tutupSaran, 120);
  if (t.value.trim().toLowerCase() === AWALAN[t.name].toLowerCase()) { t.value = ''; notaKoreksi(t, ''); if (t.name === 'laporan') syncOutput(t.closest('.slot')); }
  autoKoreksiSlot(t.closest('.slot'));
});
$('#slotCard').addEventListener('click', function (e) {
  var b = e.target.closest('.kn-undo'); if (!b) return;
  var el = b.closest('.field').querySelector('textarea');
  if (el.dataset.asli != null) el.value = el.dataset.asli;
  el.dataset.skip = '1';
  notaKoreksi(el, '<span class="kn-ic">↺</span><div>Teks asli dipertahankan (tidak dikoreksi otomatis).</div>');
});
function isiSlot(slot, v) {
  FIELDS.forEach(function (n) { if (v[n] != null) slot.querySelector('[name=' + n + ']').value = v[n]; });
  tandaiManual(slot);
}

/** Simpan isian yang belum tersimpan agar tidak hilang saat tampilan dirender ulang. */
function snapshotSlots(kecuali) {
  var s = { baru: { HARI_KERJA: [], SABTU: [], PENGGANTI: [] }, edit: {} };
  $$('.slot.form').forEach(function (slot) {
    if (slot === kecuali) return;
    var v = slotVals(slot);
    if (slot.dataset.id) s.edit[slot.dataset.id] = v;
    else if (FIELDS.some(function (n) { return v[n]; })) (s.baru[slot.dataset.jenis] = s.baru[slot.dataset.jenis] || []).push(v);
  });
  return s;
}

function renderSlots(snap) {
  var c = APP.data.config, mine = APP.mine, inf = APP.info || { kuota: { hk: c.kuotaHK, sabtu: c.kuotaSabtu, pengganti: 0 }, diganti: [], hapusSabtu: [], ajuan: [] };
  var q = inf.kuota, hapus = inf.hapusSabtu || [];
  var hk = mine.filter(function (l) { return kodeL(l) === 'HK'; });
  var sbAll = mine.filter(function (l) { return kodeL(l) === 'SB'; });
  var sb = sbAll.filter(function (l) { return hapus.indexOf(l.id) < 0; });
  var sbHapus = sbAll.filter(function (l) { return hapus.indexOf(l.id) >= 0; });
  var pg = mine.filter(function (l) { return kodeL(l) === 'PG'; });
  setRing('#ringHK', hk.length, q.hk); setRing('#ringSB', sb.length, q.sabtu || 0); setRing('#ringPG', pg.length, q.pengganti || 0);
  $('#qHKnote').textContent = hk.length >= q.hk ? 'Jatah terpenuhi ✔' : 'Sisa ' + (q.hk - hk.length) + ' kali';
  $('#qSBnote').textContent = !q.sabtu ? 'Diganti piket harian' : sb.length >= q.sabtu ? 'Jatah terpenuhi ✔' : 'Sisa ' + (q.sabtu - sb.length) + ' kali' +
    (inf.diganti.length ? ' · ' + inf.diganti.length + ' diganti' : '');
  $('#qPG').hidden = !q.pengganti;
  $('#qPGnote').textContent = pg.length >= q.pengganti ? 'Jatah terpenuhi ✔' : 'Sisa ' + (q.pengganti - pg.length) + ' kali';

  function slotHtml(l, jenis, n) {
    if (!l) return formSlot(jenis, n, null);
    return APP.editing[l.id] ? formSlot(jenis, n, l) : doneSlot(l, n, jenis);
  }
  var html = '';
  for (var i = 0; i < q.hk; i++) html += slotHtml(hk[i], 'HARI_KERJA', i + 1);
  $('#slotsHK').innerHTML = html;
  html = '';
  for (var j = 0; j < q.sabtu; j++) html += slotHtml(sb[j], 'SABTU', j + 1);
  inf.diganti.forEach(function (iso, x) {
    var lb = hariTgl(iso), hp = sbHapus.filter(function (l) { return l.tanggal === iso; })[0];
    html += '<div class="slot locked"><div class="slot-top"><span class="slot-badge">Sabtu #' + (q.sabtu + x + 1) + '</span><span class="lock-mark">🔒 Terkunci</span></div>' +
      '<div class="done-date">' + esc(lb) + '</div><div class="lock-txt">Diganti <b>' + (inf.rasio || 2) + '× piket harian</b> (ajuan disetujui admin).</div>' +
      (hp ? '<div class="lock-warn">Laporan Sabtu yang sudah terisi pada tanggal ini akan <b>dihapus otomatis</b> saat laporan piket pengganti disimpan.</div>' : '') + '</div>';
  });
  sbHapus.filter(function (l) { return inf.diganti.indexOf(l.tanggal) < 0; }).forEach(function (l) {
    html += '<div class="slot locked"><div class="slot-top"><span class="slot-badge">Sabtu</span><span class="lock-mark">🔒 Terkunci</span></div>' +
      '<div class="done-date">' + esc(hariTgl(l.tanggal)) + '</div><div class="lock-warn">Melebihi jatah Sabtu setelah penggantian — akan <b>dihapus otomatis</b> saat laporan piket pengganti disimpan.</div></div>';
  });
  $('#slotsSB').innerHTML = html || '<div class="muted">Tidak ada isian piket Sabtu.</div>';
  $('#pgWrap').hidden = !q.pengganti;
  html = '';
  for (var k = 0; k < (q.pengganti || 0); k++) html += slotHtml(pg[k], 'PENGGANTI', k + 1);
  $('#slotsPG').innerHTML = html;
  renderAjuanBox();

  refreshDateOptions();
  $$('.slot.form[data-id]').forEach(function (slot) {
    var l = mine.filter(function (x) { return x.id === slot.dataset.id; })[0];
    isiSlot(slot, (snap && snap.edit[slot.dataset.id]) || l);
  });
  if (snap) JENIS_SLOT.forEach(function (jn) {
    $$('.slot.form[data-jenis=' + jn + ']:not([data-id])').forEach(function (slot, k) {
      if (snap.baru[jn] && snap.baru[jn][k]) isiSlot(slot, snap.baru[jn][k]);
    });
  });
  refreshDateOptions();
  $('#btnKirim').disabled = !$$('.slot.form:not([data-id])').length;
  $('#btnCetakSemua').hidden = !mine.length;
}

function setRing(sel, n, max) {
  var el = $(sel); el.style.setProperty('--p', Math.min(100, Math.round(n / max * 100)));
  el.querySelector('span').textContent = n + '/' + max;
}

var NAMA_SLOT = { HARI_KERJA: 'Senin–Jumat', SABTU: 'Sabtu', PENGGANTI: 'Pengganti Sabtu' };
var KELAS_SLOT = { HARI_KERJA: '', SABTU: ' sb', PENGGANTI: ' pg' };
function doneSlot(l, n, jenis) {
  if (jenis === true) jenis = 'SABTU'; else if (!jenis || jenis === false) jenis = 'HARI_KERJA';
  var k = APP.data.kalender.filter(function (x) { return x.iso === l.tanggal; })[0] || {};
  return '<div class="slot done' + KELAS_SLOT[jenis] + '"><div class="slot-top"><span class="slot-badge">' + NAMA_SLOT[jenis] + ' #' + n +
    '</span><span class="ok-mark">✔ Tersimpan</span></div>' +
    '<div class="done-date">' + esc(k.label || l.tanggal) + '</div><div class="done-jam">Pukul ' + esc(k.jam || '') + '</div>' +
    '<div class="done-txt">' + nl2br(l.laporan) + '</div>' +
    '<div class="done-meta"><b>Output:</b> ' + esc(l.output) + ' · <b>Volume:</b> ' + esc(l.volume) + ' ' + esc(l.satuan) + '</div>' +
    '<div class="slot-actions"><button type="button" class="btn btn-navy btn-sm" data-act="print" data-id="' + esc(l.id) + '">🖨 Cetak Laporan</button>' +
    '<button type="button" class="btn btn-light btn-sm" data-act="edit" data-id="' + esc(l.id) + '">✎ Edit</button></div></div>';
}

function formSlot(jenis, n, l) {
  var edit = !!l;
  return '<div class="slot form' + KELAS_SLOT[jenis] + (edit ? ' editing' : '') + '" data-jenis="' + jenis + '"' + (edit ? ' data-id="' + esc(l.id) + '"' : '') + '>' +
    '<div class="slot-top"><span class="slot-badge">' + NAMA_SLOT[jenis] + ' #' + n + '</span>' +
    (edit ? '<span class="edit-mark">✎ Mode edit</span>' : '<span class="muted" style="font-size:12px">Belum diisi</span>') + '</div>' +
    '<label class="field"><span>Tanggal Piket</span><select name="tanggal"></select></label>' +
    '<label class="field"><span>Laporan Pekerjaan <small class="aw-hint">diawali otomatis “Menyelesaikan …”</small></span><textarea name="laporan" placeholder="Menyelesaikan … (contoh: pembuatan surat keterangan aktif kuliah dan surat izin penelitian)"></textarea></label>' +
    '<label class="field"><span>Output <small class="aw-hint">terisi otomatis mengikuti laporan pekerjaan</small></span><textarea name="output" rows="2" style="min-height:52px" placeholder="Terisi otomatis dari laporan pekerjaan — boleh diubah"></textarea></label>' +
    '<div class="row2"><label class="field"><span>Volume</span><input name="volume" type="number" min="1" step="1" placeholder="0"></label>' +
    '<label class="field"><span>Satuan</span><select name="satuan"><option value="">Pilih</option>' +
    SATUAN.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></label></div>' +
    '<div class="slot-actions">' +
    (edit ? '<button type="button" class="btn btn-light btn-sm" data-act="cancel">Batal</button>' +
            '<button type="button" class="btn btn-orange btn-sm" data-act="save">💾 Simpan Perubahan</button>'
          : '<button type="button" class="btn btn-light btn-sm" data-act="clear">Kosongkan</button>' +
            '<button type="button" class="btn btn-orange btn-sm" data-act="save">💾 Simpan</button>') +
    '</div></div>';
}

function refreshDateOptions() {
  var c = APP.data.config, today = APP.data.today;
  var used = {}; APP.mine.forEach(function (l) { used[l.tanggal] = l.id; });
  var picked = $$('.slot.form select[name=tanggal]').map(function (s) { return s.value; });
  $$('.slot.form').forEach(function (slot) {
    var sel = slot.querySelector('select[name=tanggal]'), cur = sel.value, jenis = slot.dataset.jenis, myId = slot.dataset.id || '';
    var jenisKal = jenis === 'PENGGANTI' ? 'HARI_KERJA' : jenis;
    var diganti = (APP.info && APP.info.diganti) || [];
    var opts = '<option value="">— Pilih tanggal —</option>';
    APP.data.kalender.forEach(function (k) {
      if (k.jenis !== jenisKal || k.libur) return;
      var why = (jenis === 'SABTU' && diganti.indexOf(k.iso) >= 0 ? 'diganti piket harian' : '') ||
        (used[k.iso] && used[k.iso] !== myId ? 'sudah dilaporkan' : '') ||
        (k.iso !== cur && picked.indexOf(k.iso) >= 0 ? 'dipilih di slot lain' : '') ||
        (c.hanyaLewat && k.iso > today && k.iso !== cur ? 'belum dilaksanakan' : '');
      opts += '<option value="' + k.iso + '"' + (why ? ' disabled' : '') + (k.iso === cur ? ' selected' : '') + '>' +
        esc(k.label) + (why ? ' (' + why + ')' : ' · ' + esc(k.jam)) + '</option>';
    });
    sel.innerHTML = opts;
  });
}

/** Periksa satu slot; kembalikan nilai atau null bila belum lengkap. */
function cekSlot(slot) {
  $$('.field', slot).forEach(function (f) { f.classList.remove('err'); });
  var v = slotVals(slot);
  var bad = FIELDS.filter(function (n) { return !v[n] || (n === 'volume' && !(Number(v[n]) > 0)); });
  bad.forEach(function (n) { slot.querySelector('[name=' + n + ']').closest('.field').classList.add('err'); });
  return bad.length ? null : v;
}

function setelahSimpan(res, slot, pesan) {
  var snap = snapshotSlots(slot);
  if (slot && slot.dataset.id) delete APP.editing[slot.dataset.id];
  pakaiBeranda(res); setInfo(res); renderSlots(snap); busy(false);
  toast(pesan + (res.dihapus && res.dihapus.length ? '<br>🗑 Laporan Sabtu yang diganti dihapus: ' + esc(res.dihapus.join(', ')) : ''), 'ok');
}

$('#slotCard').addEventListener('change', function (e) { if (e.target.name === 'tanggal') refreshDateOptions(); });
$('#slotCard').addEventListener('click', function (e) {
  var b = e.target.closest('button[data-act]'); if (!b) return;
  var act = b.dataset.act, slot = b.closest('.slot');
  if (act === 'edit') {
    var snap = snapshotSlots();
    APP.editing[b.dataset.id] = true; renderSlots(snap);
    var f = $('.slot.form[data-id="' + b.dataset.id + '"]'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } else if (act === 'cancel') {
    var snap2 = snapshotSlots(slot);
    delete APP.editing[slot.dataset.id]; renderSlots(snap2);
  } else if (act === 'clear') {
    isiSlot(slot, { tanggal: '', laporan: '', output: '', volume: '', satuan: '' });
    $$('.field', slot).forEach(function (f) { f.classList.remove('err'); }); refreshDateOptions();
  } else if (act === 'save') {
    autoKoreksiSlot(slot);
    var v = cekSlot(slot);
    if (!v) return toast('Lengkapi isian pada ' + esc(slot.querySelector('.slot-badge').textContent) + '.', 'err');
    var nip = $('#selPegawai').value;
    if (slot.dataset.id) {
      busy(true, 'Menyimpan perubahan…');
      v.nip = nip; v.id = slot.dataset.id;
      api('updateLaporan', APP.token, v).then(function (res) { setelahSimpan(res, slot, '✔ Perubahan laporan ' + esc(hariTgl(v.tanggal)) + ' tersimpan.'); })
        .catch(function (er) { busy(false); toast(esc(er), 'err'); });
    } else {
      busy(true, 'Menyimpan laporan…');
      api('submitLaporan', APP.token, { nip: nip, items: [v] }).then(function (res) { setelahSimpan(res, slot, '✔ Laporan ' + esc(hariTgl(v.tanggal)) + ' tersimpan.'); })
        .catch(function (er) { busy(false); toast(esc(er), 'err'); });
    }
  }
});

function collectSlots() {
  var items = [], errors = [];
  $$('.slot.form:not([data-id])').forEach(function (slot) {
    var v = slotVals(slot);
    if (!FIELDS.some(function (n) { return v[n]; })) { $$('.field', slot).forEach(function (f) { f.classList.remove('err'); }); return; }
    var ok = cekSlot(slot);
    if (!ok) errors.push(slot.querySelector('.slot-badge').textContent);
    items.push(v);
  });
  return { items: items, errors: errors };
}

$('#btnReset').addEventListener('click', function () { APP.editing = {}; renderSlots(); });
$('#btnKirim').addEventListener('click', function () {
  $$('.slot.form:not([data-id])').forEach(autoKoreksiSlot);
  var r = collectSlots();
  if (!r.items.length) return toast('Belum ada isian baru. Gunakan tombol Simpan pada tiap isian, atau isi minimal satu laporan.', 'err');
  if (r.errors.length) return toast('Lengkapi isian pada: ' + esc(r.errors.join(', ')), 'err');
  var nama = $('#selPegawai').selectedOptions[0].textContent;
  var body = '<p>Laporan atas nama <b>' + esc(nama) + '</b> (' + esc($('#inNip').value) + ') akan disimpan:</p>' +
    r.items.slice().sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; }).map(function (it) {
      return '<div class="sum-item"><b>' + esc(hariTgl(it.tanggal)) + '</b><div>' + nl2br(it.laporan) + '</div>' +
        '<div class="muted" style="font-size:12px">Output: ' + esc(it.output) + ' · ' + esc(it.volume) + ' ' + esc(it.satuan) + '</div></div>';
    }).join('') + '<div class="note">Laporan yang sudah tersimpan masih bisa diperbaiki lewat tombol <b>✎ Edit</b>.</div>';
  modal('Konfirmasi Simpan Laporan', body, '<button class="btn btn-light" onclick="closeModal()">Periksa Lagi</button><button class="btn btn-orange" id="btnYes">Ya, Simpan</button>');
  $('#btnYes').onclick = function () {
    closeModal(); busy(true, 'Menyimpan laporan…');
    var editSnap = snapshotSlots();
    editSnap.baru = { HARI_KERJA: [], SABTU: [], PENGGANTI: [] };
    api('submitLaporan', APP.token, { nip: $('#selPegawai').value, items: r.items }).then(function (res) {
      pakaiBeranda(res); setInfo(res); renderSlots(editSnap); busy(false);
      toast('✔ ' + res.jumlah + ' laporan piket berhasil disimpan. Terima kasih!' +
        (res.dihapus && res.dihapus.length ? '<br>🗑 Laporan Sabtu yang diganti dihapus: ' + esc(res.dihapus.join(', ')) : ''), 'ok');
    }).catch(function (e) { busy(false); toast(esc(e), 'err'); });
  };
});

/* =================== TAHAP 2: REKAP PROGRES (admin) =================== */
function loadRekap() {
  if (!APP.user || APP.user.role !== 'admin') { go('beranda'); return; }
  if (APP.rekap) renderRekap(); else $('#rekapBody').innerHTML = '<div class="loading">Memuat progres piket…</div>';
  muatRekap();
}
function muatRekap() {
  api('getRekapProgres', APP.token).then(function (r) { APP.rekap = r; renderRekap(); })
    .catch(function (e) { if (!APP.rekap) $('#rekapBody').innerHTML = '<div class="loading">' + esc(e) + '</div>'; });
}
$('#rekapSearch').addEventListener('input', function () { renderRekap(); });
$('#rekapStatus').addEventListener('change', function () { renderRekap(); });
$('#rekapSort').addEventListener('change', function () { renderRekap(); });
$('#btnSheetRekap').addEventListener('click', function () {
  busy(true, 'Memperbarui sheet REKAP…');
  api('perbaruiRekap', APP.token).then(function (m) { busy(false); toast('✔ ' + esc(m), 'ok'); }).catch(function (e) { busy(false); toast(esc(e), 'err'); });
});

function renderRekap() {
  var r = APP.rekap; if (!r) return;
  var target = r.kuotaHK + r.kuotaSabtu;
  var all = r.pegawai.map(function (p) {
    p.total = p.nilai != null ? p.nilai : Math.min(p.hk, r.kuotaHK) + Math.min(p.sabtu, r.kuotaSabtu);
    p.pct = Math.round(p.total / target * 100); return p;
  });
  // ringkasan
  var lengkap = all.filter(function (p) { return p.total >= target; }).length;
  var jalan = all.filter(function (p) { return p.total > 0 && p.total < target; }).length;
  var belum = all.filter(function (p) { return p.total === 0; }).length;
  var sum = Math.round(all.reduce(function (a, p) { return a + p.total; }, 0) * 10) / 10, maks = all.length * target;
  var pctAll = maks ? Math.round(sum / maks * 100) : 0;
  var head = '<div class="rk-sum">' +
    '<div class="rk-ring" style="--p:' + pctAll + '"><div><b>' + pctAll + '%</b><small>' + sum + '/' + maks + ' piket</small></div></div>' +
    '<div class="rk-kpi"><div class="rk-k ok"><b>' + lengkap + '</b><span>Lengkap ' + target + '/' + target + '</span></div>' +
    '<div class="rk-k run"><b>' + jalan + '</b><span>Sedang berjalan</span></div>' +
    '<div class="rk-k nil"><b>' + belum + '</b><span>Belum piket</span></div></div>' +
    '<div class="rk-legend"><span><i class="c hk"></i>Senin–Jumat (' + r.kuotaHK + '×)</span><span><i class="c sb"></i>Sabtu (' + r.kuotaSabtu + '×)</span><span><i class="c pg"></i>Pengganti Sabtu (2× = 1 Sabtu)</span><span><i class="c kosong"></i>Belum</span></div></div>';

  var q = $('#rekapSearch').value.toLowerCase().trim(), st = $('#rekapStatus').value, sort = $('#rekapSort').value;
  var list = all.filter(function (p) { return (!st || p.status === st) && (!q || (p.nama + ' ' + p.nip).toLowerCase().indexOf(q) >= 0); });
  list.sort(function (a, b) {
    if (sort === 'progres-desc') return b.total - a.total || a.no - b.no;
    if (sort === 'progres-asc') return a.total - b.total || a.no - b.no;
    return a.no - b.no;
  });
  var rows = list.map(function (p) {
    var hkList = p.piket.filter(function (x) { return kodeL(x) === 'HK'; });
    var sbList = p.piket.filter(function (x) { return kodeL(x) === 'SB'; });
    var pgList = p.piket.filter(function (x) { return kodeL(x) === 'PG'; });
    var qSb = p.kuotaSabtuEf != null ? p.kuotaSabtuEf : r.kuotaSabtu, qPg = p.kuotaPengganti || 0;
    var cells = '';
    for (var i = 0; i < r.kuotaHK; i++) cells += '<i class="cell hk' + (hkList[i] ? ' on' : '') + '" title="' + (hkList[i] ? esc(hkList[i].label) : 'Senin–Jumat #' + (i + 1) + ': belum') + '"></i>';
    for (var j = 0; j < qSb; j++) cells += '<i class="cell sb' + (sbList[j] ? ' on' : '') + '" title="' + (sbList[j] ? esc(sbList[j].label) : 'Sabtu #' + (j + 1) + ': belum') + '"></i>';
    for (var m = 0; m < qPg; m++) cells += '<i class="cell pg' + (m === 0 ? ' first' : '') + (pgList[m] ? ' on' : '') + '" title="' + (pgList[m] ? 'Pengganti: ' + esc(pgList[m].label) : 'Pengganti Sabtu #' + (m + 1) + ': belum') + '"></i>';
 var badge = p.total >= target - 1e-9 ? '<span class="rk-badge ok">Lengkap</span>' : (p.total ? '<span class="rk-badge run">Berjalan</span>' : '<span class="rk-badge nil">Belum</span>');
    return '<div class="rk-row"><div class="avatar">' + esc(initials(p.nama)) + '</div>' +
      '<div class="rk-name"><b>' + esc(p.nama) + '</b><small>' + esc(p.status) + ' · ' + esc(p.nip) + '</small></div>' +
      '<div class="rk-cells">' + cells + '</div>' +
      '<div class="rk-bar"><div class="bar"><i style="width:' + p.pct + '%"></i></div><small>Sen–Jum ' + p.hk + '/' + r.kuotaHK + ' · Sab ' + p.sabtu + '/' + qSb + (qPg ? ' · Pengganti ' + (p.pengganti || 0) + '/' + qPg : '') + '</small>' +
      (p.diganti && p.diganti.length ? '<small class="rk-ganti">⇄ Sabtu diganti: ' + esc(p.diganti.join(', ')) + '</small>' : '') + '</div>' +
      '<div class="rk-pct"><b>' + p.pct + '%</b>' + badge + '</div></div>';
  }).join('');
  $('#rekapBody').innerHTML = head + '<div class="card rk-card"><div class="card-head"><h3>Progres Piket per Pegawai</h3><span class="muted" style="font-size:12px">Arahkan kursor ke kotak untuk melihat tanggal piket</span></div>' +
    (rows || '<div class="loading">Tidak ada data yang cocok.</div>') + '</div>';
}

/* =================== CETAK LAPORAN HASIL KERJA LEMBUR =================== */
function lhkHtml(d) {
  return '<div class="lhk">' +
    '<div class="lhk-title">LAPORAN HASIL KERJA LEMBUR<br>PEGAWAI UNIVERSITAS ISLAM NEGERI SUNAN GUNUNG DJATI BANDUNG</div>' +
    '<table class="lhk-id">' +
    '<tr><td>Nama</td><td>: ' + esc(d.nama) + '</td></tr>' +
    '<tr><td>Jabatan Fungsional Umum/Tertentu</td><td>: ' + esc(d.jabatan) + '</td></tr>' +
    '<tr><td>Unit Kerja</td><td>: ' + esc(d.unit) + '</td></tr>' +
    '<tr><td>Hari, Tanggal</td><td>: ' + esc(d.hariTanggal) + '</td></tr></table>' +
    '<table class="lhk-tbl"><thead><tr><th style="width:5%">No</th><th style="width:37%">Kegiatan</th><th style="width:31%">Output</th><th style="width:11%">Volume</th><th style="width:16%">Satuan</th></tr>' +
    '<tr class="num"><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr></thead>' +
    '<tbody><tr><td class="c">1</td><td>' + nl2br(d.kegiatan) + '</td><td>' + nl2br(d.output) + '</td><td class="c">' + esc(d.volume) + '</td><td class="c">' + esc(d.satuan) + '</td></tr></tbody></table>' +
    '<div class="lhk-ttd"><div class="kiri"><div>&nbsp;</div><div>' + esc(d.ppk.jabatan) + '</div><div class="sp"></div><b>' + esc(d.ppk.nama) + '</b><div>NIP. ' + esc(d.ppk.nip) + '</div></div>' +
    '<div class="kanan"><div>' + esc(d.titimangsa) + '</div><div>Pegawai yang melaksanakan tugas,</div><div class="sp"></div><b>' + esc(d.nama) + '</b><div>NIP. ' + esc(d.nip) + '</div></div></div></div>';
}

function cetakLaporan(ids, judul) {
  busy(true, 'Menyiapkan laporan…');
  api('getCetakLaporan', APP.token, ids).then(function (list) {
    busy(false);
    APP.cetak = list;
    var isi = list.map(function (d) { return '<div class="paper lhk-paper">' + lhkHtml(d) + '</div>'; }).join('');
    modal(judul + (list.length > 1 ? ' (' + list.length + ' halaman)' : ''), isi,
      '<button class="btn btn-light" onclick="closeModal()">Tutup</button><button class="btn btn-orange" id="btnPrintLhk">🖨 Cetak / Simpan PDF</button>', true);
    $('#btnPrintLhk').onclick = function () {
      $('#printArea').innerHTML = APP.cetak.map(function (d) { return '<div class="print-page">' + lhkHtml(d) + '</div>'; }).join('');
      document.body.classList.add('cetak-lhk');
      setTimeout(function () { window.print(); }, 60);
    };
  }).catch(function (e) { busy(false); toast(esc(e), 'err'); });
}
window.addEventListener('afterprint', function () { document.body.classList.remove('cetak-lhk'); $('#printArea').innerHTML = ''; });

$('#slotCard').addEventListener('click', function (e) {
  var b = e.target.closest('button[data-act=print]'); if (!b) return;
  cetakLaporan([b.dataset.id], 'Laporan Hasil Kerja Lembur');
});
$('#btnCetakSemua').addEventListener('click', function () {
  if (!APP.mine.length) return toast('Belum ada laporan tersimpan untuk dicetak.', 'err');
  cetakLaporan(APP.mine.map(function (l) { return l.id; }), 'Semua Laporan Hasil Kerja Lembur');
});


/* =================== AJUAN PENGGANTI PIKET SABTU =================== */
var STATUS_AJ = { MENUNGGU: ['Menunggu persetujuan', 'wait'], DISETUJUI: ['Disetujui', 'ok'], DITOLAK: ['Ditolak', 'no'], DIBATALKAN: ['Dibatalkan', 'off'] };
function badgeAj(s) { var x = STATUS_AJ[s] || [s, 'off']; return '<span class="aj-badge ' + x[1] + '">' + esc(x[0]) + '</span>'; }

function renderAjuanBox() {
  var inf = APP.info; if (!inf || inf.versiLama) { $('#ajuanBox').innerHTML = ''; return; }
  var c = APP.data.config;
  var list = (inf.ajuan || []).map(function (a) {
    return '<div class="aj-item"><div><b>' + esc(a.label.join(' · ')) + '</b>' + badgeAj(a.statusAjuan) +
      '<div class="muted aj-sub">Diganti ' + a.pengganti + '× piket harian · diajukan ' + esc(a.diajukan) + '</div>' +
      '<div class="aj-alasan">“' + esc(a.alasan) + '”</div>' +
      (a.catatan ? '<div class="aj-cat">Catatan admin: ' + esc(a.catatan) + '</div>' : '') + '</div>' +
      (a.statusAjuan === 'MENUNGGU' ? '<button type="button" class="btn btn-light btn-sm" data-batal="' + esc(a.id) + '">Batalkan</button>' : '') + '</div>';
  }).join('');
  $('#ajuanBox').innerHTML = '<div class="aj-head"><div><h4>⇄ Ajuan Pengganti Piket Sabtu</h4>' +
    '<p class="muted">Tidak bisa melaksanakan piket Sabtu? Ajukan pengganti: <b>1× Sabtu = ' + (inf.rasio || 2) + '× piket harian (Senin–Jumat)</b>. ' +
    'Setelah disetujui admin, isian piket pengganti muncul otomatis dan isian Sabtu tersebut terkunci.</p></div>' +
    '<button type="button" class="btn btn-orange" id="btnAjukan"' + (inf.sisaAjuan > 0 ? '' : ' disabled') + '>+ Ajukan Pengganti Sabtu</button></div>' +
    (list ? '<div class="aj-list">' + list + '</div>' : '');
  var b = $('#btnAjukan'); if (b) b.onclick = bukaAjukan;
  $$('#ajuanBox [data-batal]').forEach(function (x) {
    x.onclick = function () {
      if (!confirm('Batalkan ajuan pengganti ini?')) return;
      busy(true, 'Membatalkan ajuan…');
      api('batalAjuan', APP.token, x.dataset.batal).then(function (r) { busy(false); var sn = snapshotSlots(); pakaiBeranda(r); setInfo(r); renderSlots(sn); toast('Ajuan dibatalkan.', 'ok'); })
        .catch(function (e) { busy(false); toast(esc(e), 'err'); });
    };
  });
}

function bukaAjukan() {
  var inf = APP.info, sudah = {};
  APP.mine.forEach(function (l) { if (kodeL(l) === 'SB') sudah[l.tanggal] = true; });
  var opsi = APP.data.kalender.filter(function (k) { return k.jenis === 'SABTU' && !k.libur; }).map(function (k) {
    var why = inf.diganti.indexOf(k.iso) >= 0 ? 'sudah disetujui' : (inf.menunggu.indexOf(k.iso) >= 0 ? 'menunggu persetujuan' : '');
    return '<label class="aj-opt' + (why ? ' dis' : '') + '"><input type="checkbox" value="' + k.iso + '"' + (why ? ' disabled' : '') + '>' +
      '<span><b>' + esc(k.label) + '</b><small>' + esc(why || (sudah[k.iso] ? 'Laporan Sabtu sudah diisi — akan dihapus bila diganti' : 'Pukul ' + k.jam)) + '</small></span></label>';
  }).join('');
  modal('Ajuan Pengganti Piket Sabtu',
    '<p class="muted" style="margin-top:0">Pilih hari Sabtu yang <b>tidak dapat dilaksanakan</b> (maksimal ' + inf.sisaAjuan + ' hari). Setiap Sabtu diganti <b>' + (inf.rasio || 2) + '× piket harian</b>.</p>' +
    '<div class="aj-opts">' + opsi + '</div>' +
    '<label class="field" style="margin-top:14px"><span>Alasan tidak dapat melaksanakan piket Sabtu</span>' +
    '<textarea id="ajAlasan" placeholder="Contoh: Mengikuti diklat/kegiatan dinas di luar kota pada hari Sabtu tersebut"></textarea></label>' +
    '<div class="aj-sum" id="ajSum">Belum ada Sabtu yang dipilih.</div><div class="login-err" id="ajErr" hidden></div>',
    '<button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-orange" id="btnAjKirim">Kirim Ajuan</button>');
  function terpilih() { return $$('.aj-opts input:checked').map(function (x) { return x.value; }); }
  $$('.aj-opts input').forEach(function (x) {
    x.onchange = function () {
      var t = terpilih();
      $('#ajSum').innerHTML = t.length ? '<b>' + t.length + '× Sabtu</b> diganti menjadi <b>' + t.length * (inf.rasio || 2) + '× piket harian</b> (Senin–Jumat).' : 'Belum ada Sabtu yang dipilih.';
    };
  });
  $('#btnAjKirim').onclick = function () {
    var t = terpilih(), al = $('#ajAlasan').value.trim(), er = $('#ajErr');
    function salah(m) { er.hidden = false; er.textContent = m; }
    if (!t.length) return salah('Pilih minimal satu hari Sabtu.');
    if (t.length > inf.sisaAjuan) return salah('Maksimal ' + inf.sisaAjuan + ' hari Sabtu.');
    if (al.length < 10) return salah('Alasan wajib diisi (minimal 10 karakter).');
    $('#btnAjKirim').disabled = true;
    api('ajukanPengganti', APP.token, { nip: $('#selPegawai').value, tanggal: t, alasan: al }).then(function (r) {
      closeModal(); var sn = snapshotSlots(); pakaiBeranda(r); setInfo(r); renderSlots(sn);
      toast('✔ Ajuan pengganti Sabtu terkirim. Menunggu persetujuan admin.', 'ok');
    }).catch(function (e) { $('#btnAjKirim').disabled = false; salah(e); });
  };
}

function refreshBeranda() { api('getAppData', APP.token).then(function (d) { APP.data = d; renderBeranda(); }).catch(function () { }); }

function renderAjuanNotice() {
  var box = $('#ajuanNotice'), d = APP.data, u = APP.user;
  if (!box || !d || !u) return;
  if (u.role === 'admin') {
    var n = (d.ajuan && d.ajuan.menunggu) || 0;
    $('#badgeAjuan').hidden = !n; $('#badgeAjuan').textContent = n;
    box.innerHTML = n ? '<div class="notice n-wait"><div class="n-ic">⇄</div><div><b>' + n + ' ajuan pengganti piket Sabtu</b> menunggu persetujuan Anda.</div>' +
      '<button class="btn btn-orange btn-sm" data-go2="ajuan">Tinjau Ajuan</button></div>' : '';
  } else {
    var inf = d.ajuan || {}, q = inf.kuota || {}, aj = inf.ajuan || [];
    var pgIsi = (inf.laporan || []).filter(function (l) { return kodeL(l) === 'PG'; }).length;
    var html = '';
    if (q.pengganti) html += '<div class="notice n-ok"><div class="n-ic">✔</div><div><b>Ajuan pengganti piket Sabtu disetujui.</b> Anda mendapat <b>' + q.pengganti +
      ' isian piket pengganti</b> (Senin–Jumat) — terisi ' + pgIsi + '/' + q.pengganti + '.<br><small>Sabtu yang diganti: ' + esc((inf.diganti || []).map(hariTgl).join(', ')) + '</small></div>' +
      '<button class="btn btn-orange btn-sm" data-go2="isi">Isi Piket Pengganti</button></div>';
    var w = aj.filter(function (a) { return a.statusAjuan === 'MENUNGGU'; });
    if (w.length) html += '<div class="notice n-wait"><div class="n-ic">⏳</div><div><b>' + w.length + ' ajuan pengganti Sabtu</b> sedang menunggu persetujuan admin.</div></div>';
    var t = aj.filter(function (a) { return a.statusAjuan === 'DITOLAK'; })[0];
    if (t) html += '<div class="notice n-no"><div class="n-ic">✕</div><div>Ajuan pengganti ' + esc(t.label.join(', ')) + ' <b>ditolak</b>' + (t.catatan ? ': ' + esc(t.catatan) : '.') + '</div></div>';
    box.innerHTML = html;
  }
  $$('#ajuanNotice [data-go2]').forEach(function (b) { b.onclick = function () { go(b.dataset.go2); }; });
}

/* ---------- halaman admin ---------- */
APP.ajFilter = 'MENUNGGU';
function loadAjuanAdmin() {
  if (!APP.user || APP.user.role !== 'admin') { go('beranda'); return; }
  if (APP.ajList) renderAjuanAdmin(); else $('#ajuanBody').innerHTML = '<div class="loading">Memuat ajuan…</div>';
  muatAjuan();
}
function muatAjuan() {
  api('getAjuanAdmin', APP.token).then(function (l) { APP.ajList = l; renderAjuanAdmin(); })
    .catch(function (e) { if (!APP.ajList) $('#ajuanBody').innerHTML = '<div class="loading">' + esc(e) + '</div>'; });
}
$$('#ajuanSeg .seg-btn').forEach(function (b) {
  b.onclick = function () { $$('#ajuanSeg .seg-btn').forEach(function (x) { x.classList.toggle('active', x === b); }); APP.ajFilter = b.dataset.f; renderAjuanAdmin(); };
});
$('#btnAjuanReload').onclick = loadAjuanAdmin;

function renderAjuanAdmin() {
  var l = (APP.ajList || []).filter(function (a) { return !APP.ajFilter || a.statusAjuan === APP.ajFilter; });
  var n = (APP.ajList || []).filter(function (a) { return a.statusAjuan === 'MENUNGGU'; }).length;
  $('#badgeAjuan').hidden = !n; $('#badgeAjuan').textContent = n;
  if (!l.length) { $('#ajuanBody').innerHTML = '<div class="card loading">Tidak ada ajuan' + (APP.ajFilter ? ' dengan status ini' : '') + '.</div>'; return; }
  $('#ajuanBody').innerHTML = l.map(function (a) {
    return '<div class="aj-card"><div class="avatar">' + esc(initials(a.nama)) + '</div>' +
      '<div class="aj-main"><div class="aj-top"><b>' + esc(a.nama) + '</b>' + badgeAj(a.statusAjuan) + '</div>' +
      '<div class="muted aj-sub">' + esc(a.status) + ' · NIP ' + esc(a.nip) + ' · diajukan ' + esc(a.diajukan) + '</div>' +
      '<div class="aj-dates">' + a.label.map(function (x) { return '<span class="aj-chip">' + esc(x) + '</span>'; }).join('') +
      '<span class="aj-arrow">→ ' + a.pengganti + '× piket harian</span></div>' +
      '<div class="aj-alasan"><b>Alasan:</b> ' + esc(a.alasan) + '</div>' +
      (a.catatan ? '<div class="aj-cat">Catatan: ' + esc(a.catatan) + (a.waktu ? ' · ' + esc(a.waktu) : '') + '</div>' : (a.waktu ? '<div class="aj-cat">Diproses ' + esc(a.waktu) + '</div>' : '')) + '</div>' +
      (a.statusAjuan === 'MENUNGGU' ? '<div class="aj-acts"><button class="btn btn-ok btn-sm" data-ok="' + esc(a.id) + '">✔ Setujui</button>' +
        '<button class="btn btn-no btn-sm" data-no="' + esc(a.id) + '">✕ Tolak</button></div>' : '') + '</div>';
  }).join('');
  $$('#ajuanBody [data-ok]').forEach(function (b) { b.onclick = function () { prosesAj(b.dataset.ok, true); }; });
  $$('#ajuanBody [data-no]').forEach(function (b) { b.onclick = function () { prosesAj(b.dataset.no, false); }; });
}

function prosesAj(id, setuju) {
  var a = APP.ajList.filter(function (x) { return x.id === id; })[0];
  modal(setuju ? 'Setujui Ajuan Pengganti' : 'Tolak Ajuan Pengganti',
    '<p style="margin-top:0"><b>' + esc(a.nama) + '</b> — ' + esc(a.label.join(', ')) + '</p>' +
    (setuju ? '<div class="note">Pegawai akan mendapat <b>' + a.pengganti + ' isian piket pengganti</b> (Senin–Jumat) dan isian Sabtu tersebut terkunci. ' +
      'Laporan Sabtu yang sudah terisi pada tanggal itu dihapus otomatis saat laporan pengganti disimpan.</div>' : '') +
    '<label class="field"><span>Catatan untuk pegawai (opsional)</span><textarea id="ajCat" placeholder="' + (setuju ? 'Contoh: Silakan isi piket pengganti' : 'Contoh: Alasan kurang lengkap') + '"></textarea></label>',
    '<button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn ' + (setuju ? 'btn-ok' : 'btn-no') + '" id="btnAjYa">' + (setuju ? '✔ Ya, Setujui' : '✕ Ya, Tolak') + '</button>');
  $('#btnAjYa').onclick = function () {
    var cat = $('#ajCat').value; closeModal(); busy(true, 'Memproses ajuan…');
    api('prosesAjuan', APP.token, id, setuju, cat).then(function (l) {
      busy(false); APP.ajList = l; renderAjuanAdmin(); refreshBeranda();
      api('segarkanRekap', APP.token).catch(function () { });
      toast(setuju ? '✔ Ajuan disetujui. Isian piket pengganti sudah aktif untuk pegawai.' : 'Ajuan ditolak.', 'ok');
    }).catch(function (e) { busy(false); toast(esc(e), 'err'); });
  };
}

/* =================== TAHAP 3: SPK =================== */
function loadSpk() {
  busy(true, 'Menyusun daftar SPK…');
  loadJadwalForm();
  api('getSpkList', APP.pin).then(function (d) { busy(false); APP.spk = d; renderSpk(); })
    .catch(function (e) { busy(false); toast(esc(e), 'err'); });
}

function renderSpk() {
  var d = APP.spk;
  $('#ttdName').textContent = d.ttd.nama;
  $('#ttdInfo').textContent = d.ttd.jabatan.replace(/,$/, '') + ' · NIP ' + d.ttd.nip;
  var lf = $('#lnkFolder'); lf.hidden = !d.folderUrl; lf.href = d.folderUrl || '#';
  $('#thNomor').textContent = d.pakaiAgenda ? 'No. Agenda {NO}' : 'Nomor Surat';
  var tb = $('#spkTable tbody');
  if (!d.items.length) { tb.innerHTML = '<tr><td colspan="6" class="loading">Belum ada laporan piket yang masuk.</td></tr>'; return; }
  tb.innerHTML = d.items.map(function (it, i) {
    var isSb = it.label.indexOf('Sabtu') === 0;
    return '<tr data-i="' + i + '"><td class="tgl"><b>' + esc(it.label) + '</b><small>' + esc(it.iso) + '</small></td>' +
      '<td style="white-space:nowrap">' + esc(it.jam) + '</td>' +
      '<td><span class="pill' + (isSb ? ' sb' : '') + '">' + it.pegawai.length + '</span></td>' +
      '<td class="nomor"><input name="nomor" value="' + esc(it.nomor) + '" placeholder="' + esc(d.pakaiAgenda ? 'No. agenda, mis. 1301A' : d.formatNomor) + '">' +
      '<small class="muted nprev"></small></td>' +
      '<td><input name="tglSurat" type="date" value="' + esc(it.tglSurat) + '"></td>' +
      '<td><div class="acts"><button class="btn btn-light btn-sm" data-act="preview">Pratinjau</button>' +
      '<button class="btn btn-light btn-sm" data-act="save">Simpan</button>' +
      '<button class="btn btn-orange btn-sm" data-act="make">Buat SPK</button></div>' +
      '<div class="links">' + (it.doc ? '<a href="' + esc(it.doc) + '" target="_blank">Dokumen ↗</a>' : '') +
      (it.pdf ? '<a href="' + esc(it.pdf) + '" target="_blank">PDF ↗</a>' : '') +
      (it.dibuat ? '<small class="muted">Dibuat ' + esc(it.dibuat) + '</small>' : '') + '</div></td></tr>';
  }).join('');
  $$('#spkTable tbody tr[data-i]').forEach(updNomor);
}

function nomorJs(isian, f, tgl) {
  isian = String(isian || '').trim();
  var n = f.indexOf('{NO}') >= 0 ? (isian.indexOf('/') >= 0 ? isian : f.replace('{NO}', isian || '…')) : (isian || f);
  var m = /^(\d{4})-(\d{2})-\d{2}$/.exec(tgl || '');
  return m ? n.replace(/\/\d{1,2}\/\d{4}\s*$/, '/' + m[2] + '/' + m[1]) : n;
}
function updNomor(tr) {
  var el = tr.querySelector('.nprev'); if (!el) return;
  el.textContent = nomorJs(tr.querySelector('[name=nomor]').value, APP.spk.formatNomor, tr.querySelector('[name=tglSurat]').value);
}
$('#spkTable').addEventListener('input', function (e) { var tr = e.target.closest('tr[data-i]'); if (tr) updNomor(tr); });

function rowVals(tr) {
  var it = APP.spk.items[Number(tr.dataset.i)];
  return { iso: it.iso, label: it.label, nomor: tr.querySelector('[name=nomor]').value.trim(), tglSurat: tr.querySelector('[name=tglSurat]').value };
}

$('#spkTable').addEventListener('click', function (e) {
  var b = e.target.closest('button[data-act]'); if (!b) return;
  var v = rowVals(b.closest('tr'));
  if (b.dataset.act === 'save') {
    busy(true, 'Menyimpan…');
    api('simpanSpkMeta', APP.pin, v.iso, v.nomor, v.tglSurat).then(function () { busy(false); toast('✔ Nomor & tanggal surat disimpan.', 'ok'); })
      .catch(function (er) { busy(false); toast(esc(er), 'err'); });
  } else if (b.dataset.act === 'preview') {
    busy(true, 'Menyiapkan pratinjau…');
    api('getPreviewSpk', APP.pin, v.iso, v.nomor, v.tglSurat).then(function (p) { busy(false); showPreview(p, v); })
      .catch(function (er) { busy(false); toast(esc(er), 'err'); });
  } else if (b.dataset.act === 'make') {
    makeSpk(v);
  }
});

function makeSpk(v) {
  if (!v.nomor && !confirm('Nomor agenda/surat masih kosong. Lanjut dengan nomor kosong?')) return;
  busy(true, 'Membuat SPK ' + v.label + '…');
  api('buatSpk', APP.pin, v.iso, v.nomor, v.tglSurat).then(function (r) {
    busy(false); doneSpk(r); loadSpk();
  }).catch(function (er) { busy(false); toast(esc(er), 'err'); });
}

$('#btnAllSpk').addEventListener('click', function () {
  var list = $$('#spkTable tbody tr[data-i]').map(rowVals);
  if (!list.length) return toast('Belum ada data piket.', 'err');
  var kosong = list.filter(function (x) { return !x.nomor; }).length;
  if (kosong && !confirm(kosong + ' SPK belum memiliki nomor surat. Lanjut dengan nomor default?')) return;
  busy(true, 'Membuat ' + list.length + ' SPK dalam satu dokumen… (bisa 1–2 menit)');
  api('buatSemuaSpk', APP.pin, list).then(function (r) { busy(false); doneSpk(r); loadSpk(); })
    .catch(function (er) { busy(false); toast(esc(er), 'err'); });
});


/* =================== JADWAL PIKET HARIAN & MINGGUAN =================== */
function loadJadwalForm() {
  api('getJadwalPiket', APP.token, null, '').then(function (d) {
    APP.jadwal = d;
    $('#jdwNomor').value = d.nomorIsian || '';
    $('#jdwTgl').value = d.tglSurat || '';
    $('#jdwNoLabel').textContent = /\{NO\}/.test(d.formatNomor || '') ? 'No. agenda {NO}' : 'Nomor surat';
    updJdwNo();
  }).catch(function () { });
}
function updJdwNo() {
  if (!APP.jadwal) return;
  $('#jdwNoPrev').textContent = 'Nomor: ' + nomorJs($('#jdwNomor').value, APP.jadwal.formatNomor || '', $('#jdwTgl').value);
}
$('#jdwNomor').addEventListener('input', updJdwNo);
$('#jdwTgl').addEventListener('input', updJdwNo);

function jadwalHtml(d) {
  var th = function (k) { return '<th class="vt"><div>' + esc(k.label) + '</div></th>'; };
  var head1 = '<tr><th rowspan="3" style="width:22px">NO.</th><th rowspan="3">NAMA</th><th rowspan="3">NIP</th><th rowspan="3">STATUS</th>' +
    '<th colspan="' + (d.harian.length + d.sabtu.length + 2) + '">JADWAL PIKET</th></tr>';
  var head2 = '<tr>' + (d.harian.length ? '<th colspan="' + d.harian.length + '">HARIAN</th>' : '') + '<th rowspan="2" class="vt jml"><div>Jumlah Harian</div></th>' +
    (d.sabtu.length ? '<th colspan="' + d.sabtu.length + '">MINGGUAN</th>' : '') + '<th rowspan="2" class="vt jml"><div>Jumlah Mingguan</div></th></tr>';
  var head3 = '<tr>' + d.harian.map(th).join('') + d.sabtu.map(th).join('') + '</tr>';
  var body = d.pegawai.map(function (p) {
    return '<tr><td class="c">' + p.no + '</td><td>' + esc(p.nama) + '</td><td>' + esc(p.nip) + '</td><td>' + esc(p.status) + '</td>' +
      d.harian.map(function (k) { var v = p.cek[k.iso]; return '<td class="ck">' + (v === 'HK' ? '✓' : v === 'PG' ? '✓<sup>*</sup>' : '') + '</td>'; }).join('') +
      '<td class="c b">' + p.jmlHarian + '</td>' +
      d.sabtu.map(function (k) { return '<td class="ck">' + (p.cek[k.iso] === 'SB' ? '✓' : '') + '</td>'; }).join('') +
      '<td class="c b">' + p.jmlSabtu + '</td></tr>';
  }).join('');
  var nk = d.harian.length + d.sabtu.length + 2, wk = Math.min(4.2, 56 / Math.max(1, nk));
  var cg = '<colgroup><col style="width:3%"><col style="width:' + (100 - 3 - 13.5 - 11 - wk * nk).toFixed(2) + '%"><col style="width:13.5%"><col style="width:11%">' +
    new Array(nk + 1).join('<col style="width:' + wk.toFixed(2) + '%">') + '</colgroup>';
  return '<div class="jdw">' +
    '<div class="kop"><img src="assets/logo-kop.png" alt=""><div class="kt">' +
    '<div class="k1">KEMENTERIAN AGAMA REPUBLIK INDONESIA</div><div class="k2">UNIVERSITAS ISLAM NEGERI</div>' +
    '<div class="k2">SUNAN GUNUNG DJATI BANDUNG</div><div class="k2">FAKULTAS ILMU SOSIAL DAN ILMU POLITIK</div>' +
    '<div class="k3">Jalan A.H. Nasution No. 105 Cibiru Bandung 40614</div>' +
    '<div class="k3">Telepon: (022) 7800525 ǀ Faksimile: (022) 7803936 ǀ Laman: fisip.uinsgd.ac.id ǀ Surel: fisip@uinsgd.ac.id</div></div></div>' +
    '<div class="jdw-title">' + esc(d.judul) + '<br>' + esc(d.unit) + '</div><div class="jdw-no">Nomor: ' + esc(d.nomor) + '</div>' +
    '<table class="jdw-tbl">' + cg + '<thead>' + head1 + head2 + head3 + '</thead><tbody>' + body + '</tbody></table>' +
    '<div class="jdw-foot"><div class="jdw-ket">✓ = piket telah dilaksanakan dan laporan telah diisi' + (d.adaPengganti ? '<br>✓<sup>*</sup> = piket pengganti Sabtu (Senin–Jumat)' : '') + '</div>' +
    '<div class="jdw-ttd">' + esc(d.titimangsa) + '<br>' + esc(d.ttd.jabatan) + '<div class="sp"></div><b>' + esc(d.ttd.nama) + '</b><br>NIP ' + esc(d.ttd.nip) + '</div></div></div>';
}

$('#btnJdwPrev').addEventListener('click', function () {
  busy(true, 'Menyusun jadwal piket…');
  var no = $('#jdwNomor').value, tg = $('#jdwTgl').value;
  api('simpanJadwalMeta', APP.token, no, tg).catch(function () { });
  api('getJadwalPiket', APP.token, no, tg).then(function (d) {
    busy(false); APP.jadwal = d;
    modal('Jadwal Piket Harian & Mingguan', '<div class="jdw-paper">' + jadwalHtml(d) + '</div>',
      '<button class="btn btn-light" onclick="closeModal()">Tutup</button><button class="btn btn-orange" id="btnJdwPrint">🖨 Cetak / Simpan PDF</button>', true);
    $('#modalBox').classList.add('xwide');
    $('#btnJdwPrint').onclick = function () {
      $('#printArea').innerHTML = '<div class="print-jdw">' + jadwalHtml(APP.jadwal) + '</div>';
      var st = document.createElement('style'); st.id = 'pageJdw';
      st.textContent = '@page{size:A4 landscape;margin:0.7cm 0.9cm}';
      document.head.appendChild(st);
      document.body.classList.add('cetak-lhk');
      setTimeout(function () { window.print(); }, 60);
    };
  }).catch(function (e) { busy(false); toast(esc(e), 'err'); });
});
window.addEventListener('afterprint', function () { var s = $('#pageJdw'); if (s) s.remove(); });

$('#btnJdwDrive').addEventListener('click', function () {
  busy(true, 'Membuat jadwal piket di Google Drive…');
  api('buatJadwalPdf', APP.token, $('#jdwNomor').value, $('#jdwTgl').value).then(function (r) {
    busy(false); doneSpk(r);
    $('#jdwLinks').innerHTML = '<a href="' + esc(r.docUrl) + '" target="_blank">Dokumen ↗</a><a href="' + esc(r.pdfUrl) + '" target="_blank">PDF ↗</a>';
  }).catch(function (e) { busy(false); toast(esc(e), 'err'); });
});

function doneSpk(r) {
  modal('SPK Berhasil Dibuat', '<p><b>' + esc(r.judul) + '</b> sudah tersimpan di Google Drive.</p>' +
    '<div class="note">Periksa kembali dokumen sebelum dicetak dan ditandatangani.</div>',
    '<a class="btn btn-light" href="' + esc(r.folderUrl) + '" target="_blank">📁 Folder</a>' +
    '<a class="btn btn-navy" href="' + esc(r.pdfUrl) + '" target="_blank">Buka PDF</a>' +
    '<a class="btn btn-orange" href="' + esc(r.docUrl) + '" target="_blank">Buka Google Docs</a>');
}

function showPreview(p, v) {
  var html = '<div class="paper"><div class="kop"><img src="assets/logo-kop.png" alt=""><div class="kt">' +
    '<div class="k1">KEMENTERIAN AGAMA REPUBLIK INDONESIA</div><div class="k2">UNIVERSITAS ISLAM NEGERI</div>' +
    '<div class="k2">SUNAN GUNUNG DJATI BANDUNG</div><div class="k2">FAKULTAS ILMU SOSIAL DAN ILMU POLITIK</div>' +
    '<div class="k3">Jalan A.H. Nasution No. 105 Cibiru Bandung 40614</div>' +
    '<div class="k3">Telepon: (022) 7800525 ǀ Faksimile: (022) 7803936</div>' +
    '<div class="k3">Laman: fisip.uinsgd.ac.id ǀ Surel: fisip@uinsgd.ac.id</div></div></div>' +
    '<h4>SURAT PERINTAH KERJA LEMBUR</h4><div class="no">Nomor: ' + esc(p.nomor) + '</div>' +
    '<table><thead><tr><th style="width:36px">NO</th><th style="width:30%">NAMA</th><th style="width:18%">STATUS</th><th>RINCIAN TUGAS</th></tr></thead><tbody>' +
    p.pegawai.map(function (x, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.status) + '</td><td>' + nl2br(x.laporan) + '</td></tr>'; }).join('') +
    '</tbody></table><div class="kal">' + esc(p.kalimat) + '</div>' +
    '<div class="kal">Demikian surat tugas ini dibuat untuk dilaksanakan sebagaimana mestinya.</div>' +
    '<div class="ttd">' + esc(p.tglSurat) + '<br>' + esc(p.ttd.jabatan) + '<div class="sp"></div>' + esc(p.ttd.nama) + '<br>NIP ' + esc(p.ttd.nip) + '</div></div>';
  modal('Pratinjau SPK · ' + v.label, html, '<button class="btn btn-light" onclick="closeModal()">Tutup</button><button class="btn btn-orange" id="btnMakeFromPrev">Buat SPK</button>', true);
  $('#btnMakeFromPrev').onclick = function () { closeModal(); makeSpk(v); };
}


/* =================== LOGIN =================== */
function showLogin(msg) {
  KONEKSI.gen++; APP.saranData = null; APP.saranJalan = false; APP.ajList = null; APP.jadwal = null;
  APP.token = ''; APP.user = null; APP.spk = null; APP.pin = ''; APP.mine = []; APP.rekap = null;
  try { sessionStorage.removeItem('piketToken'); sessionStorage.removeItem('piketData'); } catch (e) { }
  document.body.classList.add('locked');
  busy(false); closeModal(); $('#toast').hidden = true;
  $('#lgPass').value = '';
  var er = $('#lgErr'); er.hidden = !msg; er.textContent = msg || '';
  setTimeout(function () { ($('#lgUser').value ? $('#lgPass') : $('#lgUser')).focus(); }, 50);
}

function applyUser() {
  var u = APP.user, admin = u.role === 'admin';
  $('#uNama').textContent = u.nama;
  $('#welcomeName').textContent = admin ? 'Admin Tata Usaha' : namaTanpaGelar(u.nama);
  $('#uRole').textContent = admin ? 'Administrator' : u.status + ' · ' + (u.username || u.nip);
  $('#uAv').textContent = admin ? 'TU' : initials(u.nama);
  $('#navSpk').hidden = !admin;
  $('#navRekap').hidden = !admin; $('#heroRekap').hidden = !admin; $('#navAjuan').hidden = !admin;
  $('#btnPw').hidden = admin; $('#btnPw2').hidden = admin;
  var sel = $('#selPegawai');
  sel.disabled = !admin;
  if (!admin) {
    sel.value = u.nip; sel.dispatchEvent(new Event('change'));
  }
  APP.pin = admin ? APP.token : ''; // SPK memakai sesi admin
  go('beranda');
}

$('#loginForm').addEventListener('submit', function (e) {
  e.preventDefault();
  var u = $('#lgUser').value.trim(), pw = $('#lgPass').value;
  if (!u || !pw) { $('#lgErr').hidden = false; $('#lgErr').textContent = 'Username dan password wajib diisi.'; return; }
  $('#lgBtn').disabled = true; $('#lgErr').hidden = true;
  $('#lgBtn').textContent = 'Memeriksa akun…';
  api('masuk', u, pw).then(function (r) {
    $('#lgBtn').disabled = false; $('#lgBtn').textContent = 'Masuk ➜';
    APP.token = r.token;
    try { sessionStorage.setItem('piketToken', r.token); } catch (er) { }
    $('#lgPass').value = '';
    tampilkanApp({ data: r.data, kamus: r.kamus });
    if (r.pinBawaan) toast('⚠ PIN admin masih bawaan (2026). Segera ganti PIN_ADMIN di sheet PENGATURAN.', 'err');
  }).catch(function (er) { $('#lgBtn').disabled = false; $('#lgBtn').textContent = 'Masuk ➜'; $('#lgErr').hidden = false; $('#lgErr').textContent = er; });
});
$('#lgEye').addEventListener('click', function () { var i = $('#lgPass'); i.type = i.type === 'password' ? 'text' : 'password'; });

function doLogout() {
  var t = APP.token;
  $('#selPegawai').value = ''; $('#selPegawai').dispatchEvent(new Event('change'));
  $('#lgUser').value = '';
  showLogin('');
  if (t) api('logout', t).catch(function () { });
}
/* ---------- ganti password (pegawai) ---------- */
function bukaGantiPw() {
  var pwField = function (id, label, ph) {
    return '<label class="field" style="margin-bottom:12px"><span>' + label + '</span><div class="pw-wrap"><input id="' + id + '" type="password" placeholder="' + ph + '" autocomplete="new-password">' +
      '<button type="button" class="pw-eye" data-eye="' + id + '">👁</button></div></label>';
  };
  modal('🔑 Ganti / Reset Password',
    '<p class="muted" style="margin-top:0">Akun: <b>' + esc(APP.user.username || '') + '</b> · ' + esc(APP.user.nama) + '</p>' +
    pwField('pwLama', 'Password lama', 'Password saat ini') + pwField('pwBaru', 'Password baru', 'Minimal 6 karakter, tanpa spasi') +
    pwField('pwUlang', 'Ulangi password baru', 'Ketik ulang password baru') +
    '<div class="login-err" id="pwErr" hidden></div>' +
    '<div class="note">Lupa password lama? Minta admin TU mereset password Anda.</div>',
    '<button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-orange" id="btnPwSimpan">Simpan Password</button>');
  $$('[data-eye]').forEach(function (b) { b.onclick = function () { var i = $('#' + b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; }; });
  $('#btnPwSimpan').onclick = function () {
    var lama = $('#pwLama').value, baru = $('#pwBaru').value, ulang = $('#pwUlang').value, er = $('#pwErr');
    function salah(m) { er.hidden = false; er.textContent = m; }
    if (!lama || !baru) return salah('Lengkapi password lama dan password baru.');
    if (baru.length < 6) return salah('Password baru minimal 6 karakter.');
    if (baru !== ulang) return salah('Ulangan password baru tidak sama.');
    $('#btnPwSimpan').disabled = true;
    api('gantiPassword', APP.token, lama, baru).then(function () {
      closeModal(); toast('✔ Password berhasil diganti. Gunakan password baru saat login berikutnya.', 'ok');
    }).catch(function (e) { $('#btnPwSimpan').disabled = false; salah(e); });
  };
  setTimeout(function () { $('#pwLama').focus(); }, 50);
}
$('#btnPw').addEventListener('click', bukaGantiPw);
$('#btnPw2').addEventListener('click', bukaGantiPw);

$('#btnLogout').addEventListener('click', doLogout);
$('#btnLogout2').addEventListener('click', doLogout);

/* =================== MULAI =================== */
if (APP.token) loadApp(); else showLogin(apiSiap() ? '' : 'Alamat server belum diisi. Admin: isi API_URL di file js/config.js.');
