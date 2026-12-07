/* Simulasi Ujian CASN 2026 - data dibaca dari data/bank-soal.xlsx */
const PASSING = { TWK: 65, TIU: 80, TKP: 166 };      // KepmenPANRB 674/2026 (kebutuhan umum)
const FULL = { TWK: 30, TIU: 35, TKP: 45 };          // komposisi resmi 110 soal
const CATS = ['TWK', 'TIU', 'TKP'];
const CAT_NAME = { TWK: 'Tes Wawasan Kebangsaan', TIU: 'Tes Intelegensia Umum', TKP: 'Tes Karakteristik Pribadi' };
const L = ['A', 'B', 'C', 'D', 'E'];

const app = document.getElementById('app');
let DB = null, user = null, ex = null, timer = null, flt = 'all', cur = null;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl = s => esc(s).replace(/\n/g, '<br>');
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};

/* ---------- data ---------- */
async function loadDB() {
  const res = await fetch('data/bank-soal.xlsx?v=' + Date.now());
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const wb = XLSX.read(await res.arrayBuffer(), { type: 'array' });
  const rows = n => !wb.Sheets[n] ? [] : XLSX.utils.sheet_to_json(wb.Sheets[n], { defval: '' }).map(r => {
    const o = {};
    for (const k in r) o[k.trim()] = typeof r[k] === 'string' ? r[k].trim() : r[k];
    return o;
  });
  const akun = rows('Akun').filter(r => r.Username !== '');
  const soal = rows('Soal').filter(r => r.Paket !== '' && r.Soal !== '').map(r => ({
    paket: String(r.Paket), no: Number(r.No) || 0, kat: String(r.Kategori).toUpperCase(),
    soal: String(r.Soal), opsi: L.map(l => String(r[l] ?? '')),
    kunci: String(r.Kunci).toUpperCase(), skor: L.map(l => Number(r['Skor_' + l]) || 0),
    bahas: String(r.Pembahasan || '')
  })).sort((a, b) => CATS.indexOf(a.kat) - CATS.indexOf(b.kat) || a.no - b.no);
  const paket = rows('Paket').filter(r => r.Paket !== '').map(p => ({
    id: String(p.Paket), nama: p.Nama || String(p.Paket), durasi: Number(p.Durasi_Menit) || 100
  })).filter(p => soal.some(q => q.paket === p.id));
  DB = { akun, soal, paket };
}
const qsOf = id => DB.soal.filter(q => q.paket === id);
const best = q => q.kat === 'TKP' ? L[q.skor.indexOf(Math.max(...q.skor))] : q.kunci;
const pts = (q, l) => !l ? 0 : q.kat === 'TKP' ? q.skor[L.indexOf(l)] : (l === q.kunci ? 5 : 0);

function calc(qs, ans) {
  const r = {};
  CATS.forEach(c => r[c] = { n: 0, skor: 0, maks: 0, jawab: 0, tepat: 0 });
  qs.forEach((q, i) => {
    const c = r[q.kat]; if (!c) return;
    c.n++; c.maks += 5;
    if (ans[i]) { c.jawab++; c.skor += pts(q, ans[i]); if (ans[i] === best(q)) c.tepat++; }
  });
  r.total = CATS.reduce((s, c) => s + r[c].skor, 0);
  r.maks = CATS.reduce((s, c) => s + r[c].maks, 0);
  return r;
}

/* ---------- login ---------- */
function viewLogin(msg = '') {
  app.innerHTML = `<main class="login">
    <section class="login-intro"><h1>Simulasi Ujian CASN 2026</h1>
      <p>Seleksi Kompetensi Dasar dengan TWK, TIU, dan TKP. Waktu 100 menit, penilaian seperti CAT BKN.</p></section>
    <form class="login-form" id="fLogin"><h2>Masuk</h2>
      <label>Username<input name="u" autocomplete="username" required></label>
      <label>Password<input name="p" type="password" autocomplete="current-password" required></label>
      <p class="err" role="alert">${esc(msg)}</p>
      <button class="btn primary">Masuk</button></form></main>`;
  document.getElementById('fLogin').onsubmit = e => {
    e.preventDefault();
    const u = e.target.u.value.trim(), p = e.target.p.value;
    const a = DB.akun.find(x => String(x.Username) === u && String(x.Password) === p);
    if (!a) return viewLogin('Username atau password salah.');
    user = a; try { sessionStorage.setItem('casn_user', u); } catch (x) {}
    viewDash();
  };
}

const topbar = () => `<header class="topbar"><strong>Simulasi Ujian CASN 2026</strong>
  <span>${esc(user.Nama || user.Username)} <button class="btn" data-act="logout">Keluar</button></span></header>`;

/* ---------- beranda ---------- */
function viewDash() {
  clearInterval(timer); ex = null;
  const hist = store.get('hist_' + user.Username) || [];
  const rows = CATS.map(c => `<tr><td>${CAT_NAME[c]} (${c})</td><td>${FULL[c]}</td><td>${FULL[c] * 5}</td><td>${PASSING[c]}</td></tr>`).join('');
  const cards = DB.paket.map(p => {
    const qs = qsOf(p.id), run = store.get(`ex_${user.Username}_${p.id}`);
    const cnt = CATS.map(c => `${c} ${qs.filter(q => q.kat === c).length}`).join(' · ');
    const last = [...hist].reverse().find(h => h.pid === p.id);
    const st = run ? `<p class="st run">Sedang berjalan</p>` : last ? `<p class="st">Skor terakhir: ${calc(qs, last.ans).total}</p>` : `<p class="st">Belum dikerjakan</p>`;
    return `<article class="pkg"><h3>${esc(p.nama)}</h3><p class="sub">${qs.length} soal · ${p.durasi} menit</p><p class="sub">${cnt}</p>${st}
      <button class="btn primary" data-act="start" data-id="${esc(p.id)}">${run ? 'Lanjutkan ujian' : 'Mulai ujian'}</button></article>`;
  }).join('');
  const h = hist.map((x, i) => ({ x, i })).reverse().slice(0, 10).map(({ x, i }) => {
    const qs = qsOf(x.pid), s = calc(qs, x.ans);
    return `<li><span><b>${esc(x.nama)}</b> · ${new Date(x.tgl).toLocaleString('id-ID')} · skor ${s.total}/${s.maks}</span>
      <button class="btn" data-act="review" data-i="${i}">Lihat pembahasan</button></li>`;
  }).join('') || '<li>Belum ada riwayat.</li>';
  app.innerHTML = `${topbar()}<main class="wrap"><header class="hero"><h1>Halo, ${esc(user.Nama || user.Username)}</h1>
    <p>Timer berjalan sejak ujian dimulai dan tetap berjalan walau halaman ditutup. Jawaban tersimpan otomatis di perangkat ini.</p></header>
    <h2>Ketentuan SKD</h2><div class="scroll"><table><thead><tr><th>Materi</th><th>Soal</th><th>Nilai maks</th><th>Passing grade</th></tr></thead><tbody>${rows}</tbody></table></div>
    <h2>Pilih paket</h2><section class="pkgs">${cards}</section>
    <h2>Riwayat</h2><ul class="hist">${h}</ul></main>`;
}

/* ---------- ujian ---------- */
function startExam(id) {
  const p = DB.paket.find(x => x.id === id), key = `ex_${user.Username}_${id}`;
  let s = store.get(key);
  if (!s) { s = { answers: {}, doubt: {}, idx: 0, end: Date.now() + p.durasi * 60000 }; store.set(key, s); }
  ex = { ...s, p, key, qs: qsOf(id) };
  viewExam();
  clearInterval(timer); timer = setInterval(tick, 1000); tick();
}
const save = () => store.set(ex.key, { answers: ex.answers, doubt: ex.doubt, idx: ex.idx, end: ex.end });
function tick() {
  const el = document.getElementById('clock');
  if (!el || !ex) return clearInterval(timer);
  const left = Math.max(0, Math.round((ex.end - Date.now()) / 1000));
  const h = String(Math.floor(left / 3600)).padStart(2, '0'), m = String(Math.floor(left % 3600 / 60)).padStart(2, '0'), s = String(left % 60).padStart(2, '0');
  el.textContent = `${h}:${m}:${s}`; el.classList.toggle('warn', left <= 600);
  if (left === 0) finish(true);
}
function viewExam() {
  const { qs, idx, answers, doubt, p } = ex, q = qs[idx], a = answers[idx], last = idx === qs.length - 1;
  const grid = CATS.map(c => {
    const b = qs.map((x, i) => ({ x, i })).filter(o => o.x.kat === c);
    return b.length ? `<h3>${c}</h3><div class="nums">${b.map(({ i }) => `<button data-act="go" data-i="${i}" class="${i === idx ? 'cur ' : ''}${doubt[i] ? 'dbt' : answers[i] ? 'ans' : ''}" aria-label="Soal ${i + 1}">${i + 1}</button>`).join('')}</div>` : '';
  }).join('');
  app.innerHTML = `<header class="examtop"><div><strong>${esc(p.nama)}</strong><span>${esc(user.Nama || user.Username)}</span></div><div id="clock" class="clock" role="timer"></div></header>
  <main class="exam"><section class="qcard">
    <div class="qmeta"><span class="tag ${q.kat}">${q.kat}</span> Soal ${idx + 1} dari ${qs.length}</div>
    <p class="qtext">${nl(q.soal)}</p>
    <div class="opts">${q.opsi.map((o, i) => o === '' ? '' : `<button class="opt ${a === L[i] ? 'sel' : ''}" data-act="pick" data-l="${L[i]}"><span class="l">${L[i]}</span><span>${nl(o)}</span></button>`).join('')}</div>
    <div class="qnav"><button class="btn" data-act="go" data-i="${idx - 1}" ${idx === 0 ? 'disabled' : ''}>Sebelumnya</button>
      <button class="btn" data-act="doubt">${doubt[idx] ? 'Batalkan ragu-ragu' : 'Ragu-ragu'}</button>
      ${last ? `<button class="btn primary" data-act="ask">Selesai</button>` : `<button class="btn primary" data-act="go" data-i="${idx + 1}">Selanjutnya</button>`}</div>
  </section>
  <aside class="grid"><h2>Navigasi soal</h2>${grid}
    <div class="legend"><span><i style="background:var(--hijau)"></i>Terjawab</span><span><i style="background:var(--emas)"></i>Ragu-ragu</span><span><i style="border:1px solid var(--garis)"></i>Belum</span></div>
    <p style="margin-top:1rem"><button class="btn danger" data-act="ask" style="width:100%">Akhiri ujian</button></p></aside></main>
  <dialog id="dlg"><h2>Akhiri ujian?</h2><p id="dlgTxt"></p><div class="row"><button class="btn" data-act="cancel">Kembali</button><button class="btn primary" data-act="done">Ya, akhiri</button></div></dialog>`;
  tick();
}
function ask() {
  const un = ex.qs.length - Object.keys(ex.answers).length, rg = Object.values(ex.doubt).filter(Boolean).length;
  document.getElementById('dlgTxt').textContent = `${un} soal belum dijawab dan ${rg} soal ditandai ragu-ragu. Ujian tidak dapat dilanjutkan setelah diakhiri.`;
  document.getElementById('dlg').showModal();
}
function finish(timeout) {
  clearInterval(timer);
  const entry = { pid: ex.p.id, nama: ex.p.nama, tgl: Date.now(), ans: ex.answers };
  const k = 'hist_' + user.Username, h = store.get(k) || [];
  h.push(entry); store.set(k, h); store.del(ex.key);
  ex = null; flt = 'all';
  viewResult(entry, timeout ? 'Waktu habis, jawaban dikirim otomatis.' : '');
}

/* ---------- hasil & pembahasan ---------- */
function claudeUrl(q, l, n) {
  const t = `Saya mengerjakan simulasi SKD CPNS 2026 (${q.kat}) dan ingin dibahas.\n\nSoal ${n}: ${q.soal}\n` +
    q.opsi.map((o, i) => o ? `${L[i]}. ${o}` : '').filter(Boolean).join('\n') +
    `\n\nJawaban saya: ${l || '(tidak dijawab)'}${q.kat === 'TKP' && l ? ` (skor ${pts(q, l)})` : ''}\n` +
    `${q.kat === 'TKP' ? 'Jawaban skor tertinggi' : 'Kunci'}: ${best(q)}\n` +
    `Pembahasan bank soal: ${q.bahas}\n\nJelaskan langkah demi langkah mengapa jawaban tersebut tepat, di mana letak kesalahan jawaban saya (jika ada), dan beri tips untuk soal serupa.`;
  return 'https://claude.ai/new?q=' + encodeURIComponent(t);
}
function viewResult(entry, msg = '') {
  cur = entry;
  const qs = qsOf(entry.pid), r = calc(qs, entry.ans);
  const full = CATS.every(c => r[c].n === FULL[c]);
  const lulus = full && CATS.every(c => r[c].skor >= PASSING[c]);
  const cat = CATS.map(c => `<div class="cat"><h3>${CAT_NAME[c]}</h3><b>${r[c].skor}</b> / ${r[c].maks}
    <div class="bar"><i style="width:${r[c].maks ? r[c].skor / r[c].maks * 100 : 0}%"></i></div>
    <small>${r[c].jawab} dari ${r[c].n} soal dijawab · ${r[c].tepat} tepat</small><br>
    ${full ? `<small class="${r[c].skor >= PASSING[c] ? 'ok' : 'no'}">Passing grade ${PASSING[c]}: ${r[c].skor >= PASSING[c] ? 'terpenuhi' : 'belum terpenuhi'}</small>` : ''}</div>`).join('');
  const items = qs.map((q, i) => ({ q, i, l: entry.ans[i] })).filter(o => flt === 'all' || o.l !== best(o.q)).map(({ q, i, l }) => `
    <article class="rev"><div class="qmeta"><span class="tag ${q.kat}">${q.kat}</span> Soal ${i + 1} · poin ${pts(q, l)} dari 5</div>
      <p class="qtext">${nl(q.soal)}</p>
      ${q.opsi.map((o, k) => o === '' ? '' : `<div class="o ${L[k] === best(q) ? 'key' : L[k] === l ? 'bad' : ''}"><span><b>${L[k]}.</b> ${nl(o)}</span><em>${[q.kat === 'TKP' ? 'skor ' + q.skor[k] : '', L[k] === l ? 'jawaban Anda' : '', L[k] === best(q) ? (q.kat === 'TKP' ? 'terbaik' : 'kunci') : ''].filter(Boolean).join(' · ')}</em></div>`).join('')}
      ${l ? '' : '<p class="no">Tidak dijawab</p>'}
      <div class="bahas"><b>Pembahasan.</b> ${nl(q.bahas) || 'Belum ada pembahasan.'}</div>
      <a class="btn claude" href="${claudeUrl(q, l, i + 1)}" target="_blank" rel="noopener">Bahas dengan Claude</a></article>`).join('') || '<p>Semua jawaban sudah tepat.</p>';
  app.innerHTML = `${topbar()}<main class="wrap"><button class="btn" data-act="home">Kembali ke beranda</button>
    <h1 style="margin-top:1.2rem">Hasil ${esc(entry.nama)}</h1>${msg ? `<p class="note">${esc(msg)}</p>` : ''}
    <div class="total"><b>${r.total}</b><span>dari ${r.maks} poin${full ? ` · <span class="${lulus ? 'ok' : 'no'}">${lulus ? 'Memenuhi passing grade' : 'Belum memenuhi passing grade'}</span>` : ''}</span></div>
    ${full ? '' : `<p class="note">Paket ini berisi ${qs.length} soal, belum 110 (30 TWK, 35 TIU, 45 TKP). Status passing grade hanya dihitung untuk paket lengkap.</p>`}
    <div class="cats" style="margin-top:1rem">${cat}</div>
    <h2>Pembahasan</h2><div class="filters"><button class="btn ${flt === 'all' ? 'on' : ''}" data-act="flt" data-f="all">Semua soal</button><button class="btn ${flt === 'bad' ? 'on' : ''}" data-act="flt" data-f="bad">Belum tepat</button></div>${items}</main>`;
  window.scrollTo(0, 0);
}

/* ---------- aksi ---------- */
const actions = {
  logout() { clearInterval(timer); try { sessionStorage.removeItem('casn_user'); } catch (e) {} user = null; ex = null; viewLogin(); },
  home: viewDash,
  start: d => startExam(d.id),
  go(d) { ex.idx = +d.i; save(); viewExam(); },
  pick(d) { ex.answers[ex.idx] = d.l; save(); viewExam(); },
  doubt() { ex.doubt[ex.idx] = !ex.doubt[ex.idx]; save(); viewExam(); },
  ask,
  cancel() { document.getElementById('dlg').close(); },
  done() { finish(false); },
  review(d) { const h = store.get('hist_' + user.Username) || []; flt = 'all'; viewResult(h[+d.i]); },
  flt(d) { flt = d.f; viewResult(cur); }
};
app.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && actions[b.dataset.act]) actions[b.dataset.act](b.dataset);
});

/* ---------- mulai ---------- */
(async () => {
  try { await loadDB(); }
  catch (e) {
    app.innerHTML = `<main class="wrap"><h1>Bank soal tidak dapat dimuat</h1><p>Pastikan file <b>data/bank-soal.xlsx</b> ada, dan buka situs lewat GitHub Pages atau server lokal (bukan klik dua kali file index.html).</p><p class="err">${esc(e.message)}</p></main>`;
    return;
  }
  let u = null; try { u = sessionStorage.getItem('casn_user'); } catch (e) {}
  const a = u && DB.akun.find(x => String(x.Username) === u);
  if (a) { user = a; viewDash(); } else viewLogin();
})();
