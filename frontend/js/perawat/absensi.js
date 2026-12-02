/* Perawat — Absensi */
(async function () {
  const user = await Layout.init({ role: 'perawat', active: 'absensi', title: 'Absensi', breadcrumb: 'Kehadiran & rekap pribadi' });
  if (!user) return;
  const content = document.getElementById('content');

  content.innerHTML = `
    <div class="page-head"><div><h1>Absensi Kehadiran</h1><p>Lakukan check-in saat mulai bertugas dan check-out setelah selesai.</p></div></div>
    <div class="grid grid-2 mb-4" style="grid-template-columns:1.2fr 1fr">
      <div class="card" id="todayCard"><div class="spinner"></div></div>
      <div class="card" id="recapCard"><div class="spinner"></div></div>
    </div>
    <div class="card">
      <div class="card__head"><div class="card__title">Riwayat Kehadiran</div>
        <input class="input" type="month" id="monthFilter" style="width:auto" /></div>
      <div id="history"><div class="spinner"></div></div>
    </div>`;

  const today = new Date().toISOString().slice(0, 7);
  document.getElementById('monthFilter').value = today;
  document.getElementById('monthFilter').onchange = loadHistory;

  renderToday();
  loadHistory();

  async function renderToday() {
    const card = document.getElementById('todayCard');
    let t;
    try { t = (await API.get('/api/attendance/today')).data; } catch (_) { t = null; }
    const now = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const hasIn = t && t.check_in;
    const hasOut = t && t.check_out;
    card.innerHTML = `
      <div class="card__head"><div class="card__title">Absensi Hari Ini</div><span class="text-sm text-muted">${now}</span></div>
      <div style="text-align:center;padding:10px 0 18px">
        <div style="font-family:var(--font-head);font-size:40px;font-weight:700" id="clock">--:--</div>
        <div style="margin-top:6px">${t ? UI.badge(t.status) : UI.badge('alpha').replace('Alpha', 'Belum Absen')}</div>
      </div>
      <div class="grid grid-2" style="gap:10px;margin-bottom:12px">
        <div style="text-align:center;padding:10px;background:var(--surface-2);border-radius:10px">
          <div class="text-xs text-muted">Check-in</div><div class="font-semibold">${hasIn ? UI.fmtTime(t.check_in) : '—'}</div></div>
        <div style="text-align:center;padding:10px;background:var(--surface-2);border-radius:10px">
          <div class="text-xs text-muted">Check-out</div><div class="font-semibold">${hasOut ? UI.fmtTime(t.check_out) : '—'}</div></div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-success" id="inBtn" ${hasIn ? 'disabled' : ''} style="flex:1">${UI.icon('check')} Check-in</button>
        <button class="btn btn-primary" id="outBtn" ${(!hasIn || hasOut) ? 'disabled' : ''} style="flex:1">${UI.icon('clock')} Check-out</button>
      </div>
      <button class="btn btn-ghost btn-block mt-4" id="leaveBtn">Ajukan Izin / Sakit</button>`;

    const clock = card.querySelector('#clock');
    const tick = () => { const d = new Date(); clock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    tick(); setInterval(tick, 10000);

    card.querySelector('#inBtn').onclick = checkIn;
    card.querySelector('#outBtn').onclick = checkOut;
    card.querySelector('#leaveBtn').onclick = leaveModal;
  }

  async function checkIn() {
    try {
      const res = await API.post('/api/attendance/check-in', { method: 'manual' });
      UI.toast(res.message, res.status === 'terlambat' ? 'warning' : 'success');
      renderToday(); loadHistory();
    } catch (e) { UI.toast(e.message, 'error'); }
  }
  async function checkOut() {
    try { const res = await API.post('/api/attendance/check-out'); UI.toast(res.message, 'success'); renderToday(); loadHistory(); }
    catch (e) { UI.toast(e.message, 'error'); }
  }
  function leaveModal() {
    const o = UI.modal({ title: 'Ajukan Izin / Sakit', body: `
      <div class="field"><label>Jenis</label><select class="select" id="lstatus"><option value="izin">Izin</option><option value="sakit">Sakit</option></select></div>
      <div class="field"><label>Keterangan</label><textarea class="textarea" id="lnote" placeholder="Alasan izin/sakit..."></textarea></div>`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Batal</button><button class="btn btn-primary" id="lsave">Kirim</button>` });
    o.querySelector('#lsave').onclick = async () => {
      try { await API.post('/api/attendance/leave', { status: o.querySelector('#lstatus').value, note: o.querySelector('#lnote').value.trim() });
        UI.closeModal(); UI.toast('Pengajuan tersimpan.', 'success'); renderToday(); loadHistory(); }
      catch (e) { UI.toast(e.message, 'error'); }
    };
  }

  async function loadHistory() {
    const month = document.getElementById('monthFilter').value;
    const hist = document.getElementById('history');
    const recapCard = document.getElementById('recapCard');
    hist.innerHTML = UI.spinner();
    try {
      const { data, recap } = await API.get('/api/attendance/mine?month=' + month);
      recapCard.innerHTML = recapHtml(recap);
      if (!data.length) { hist.innerHTML = UI.emptyState('Belum ada data kehadiran pada periode ini.', 'absensi'); return; }
      hist.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>Tanggal</th><th>Check-in</th><th>Check-out</th><th>Status</th><th>Keterangan</th></tr></thead>
        <tbody>${data.map((r) => `<tr>
          <td>${UI.fmtDate(r.work_date)}</td><td>${r.check_in ? UI.fmtTime(r.check_in) : '—'}</td>
          <td>${r.check_out ? UI.fmtTime(r.check_out) : '—'}</td><td>${UI.badge(r.status)}</td>
          <td class="text-sm text-muted">${UI.escapeHtml(r.note || '-')}</td></tr>`).join('')}</tbody></table></div>`;
    } catch (e) { hist.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  function recapHtml(r) {
    const item = (label, val, color) => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border)"><span class="text-sm text-muted">${label}</span><strong style="color:${color}">${val}</strong></div>`;
    return `<div class="card__head"><div class="card__title">Rekap Bulan Ini</div></div>
      <div style="text-align:center;margin-bottom:14px">
        <div style="font-family:var(--font-head);font-size:38px;font-weight:700;color:var(--accent)">${r.percentage}%</div>
        <div class="text-sm text-muted">Tingkat Kehadiran</div></div>
      ${item('Hadir', r.hadir, 'var(--accent)')}${item('Terlambat', r.terlambat, 'var(--warning)')}
      ${item('Izin', r.izin, 'var(--primary)')}${item('Sakit', r.sakit, 'var(--secondary)')}
      ${item('Alpha', r.alpha, 'var(--danger)')}`;
  }
})();
