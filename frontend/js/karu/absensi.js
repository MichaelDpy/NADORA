/* KARU — Monitoring Absensi */
(async function () {
  const user = await Layout.init({ role: 'karu', active: 'absensi', title: 'Monitoring Absensi', breadcrumb: 'Pemantauan kehadiran perawat' });
  if (!user) return;
  const content = document.getElementById('content');
  let nurses = [];

  content.innerHTML = `
    <div class="page-head"><div><h1>Monitoring Absensi Perawat</h1><p>Pantau kehadiran, keterlambatan, dan rekap kehadiran perawat.</p></div></div>
    <div id="recap" class="grid grid-4 mb-4"></div>
    <div class="card">
      <div class="toolbar">
        <select class="select" id="nurseFilter"><option value="">Semua Perawat</option></select>
        <input class="input" type="date" id="dateFilter" />
        <input class="input" type="month" id="monthFilter" />
        <button class="btn btn-ghost btn-sm" id="reset">Reset</button>
      </div>
      <div id="list"><div class="spinner"></div></div>
    </div>`;

  try { nurses = (await API.get('/api/nurses')).data; } catch (_) {}
  document.getElementById('nurseFilter').innerHTML = '<option value="">Semua Perawat</option>' +
    nurses.map((n) => `<option value="${n.id}">${UI.escapeHtml(n.full_name)}</option>`).join('');
  document.getElementById('monthFilter').value = new Date().toISOString().slice(0, 7);
  ['nurseFilter', 'dateFilter', 'monthFilter'].forEach((id) => document.getElementById(id).onchange = load);
  document.getElementById('reset').onclick = () => { document.getElementById('nurseFilter').value = ''; document.getElementById('dateFilter').value = ''; document.getElementById('monthFilter').value = ''; load(); };
  load();

  async function load() {
    const list = document.getElementById('list');
    const q = new URLSearchParams();
    const n = document.getElementById('nurseFilter').value; if (n) q.set('nurse_id', n);
    const d = document.getElementById('dateFilter').value; if (d) q.set('date', d);
    const m = document.getElementById('monthFilter').value; if (m && !d) q.set('month', m);
    list.innerHTML = UI.spinner();
    try {
      const { data, recap } = await API.get('/api/attendance/monitor?' + q.toString());
      renderRecap(recap);
      if (!data.length) { list.innerHTML = UI.emptyState('Tidak ada data kehadiran sesuai filter.', 'absensi'); return; }
      list.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>Tanggal</th><th>Perawat</th><th>Check-in</th><th>Check-out</th><th>Status</th><th>Ket.</th><th></th></tr></thead>
        <tbody>${data.map((r) => `<tr>
          <td>${UI.fmtDate(r.work_date)}</td><td><strong>${UI.escapeHtml(r.nurse_name)}</strong></td>
          <td>${r.check_in ? UI.fmtTime(r.check_in) : '—'}</td><td>${r.check_out ? UI.fmtTime(r.check_out) : '—'}</td>
          <td>${UI.badge(r.status)}</td><td class="text-sm text-muted">${UI.escapeHtml(r.note || '-')}</td>
          <td class="text-right"><button class="btn btn-sm btn-ghost" data-del="${r.id}" title="Hapus">${UI.icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>`;
      list.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => del(b.dataset.del));
    } catch (e) { list.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  async function del(id) {
    if (!(await UI.confirmDialog('Hapus data kehadiran ini?'))) return;
    try { await API.del('/api/attendance/' + id); UI.toast('Data absensi dihapus.', 'success'); load(); }
    catch (e) { UI.toast(e.message, 'error'); }
  }

  function renderRecap(r) {
    const card = (icon, color, v, l) => `<div class="card"><div class="stat"><div class="stat__icon ${color}">${UI.icon(icon)}</div><div><div class="stat__value">${v}</div><div class="stat__label">${l}</div></div></div></div>`;
    document.getElementById('recap').innerHTML =
      card('check', 'green', r.hadir, 'Hadir') + card('clock', 'orange', r.terlambat, 'Terlambat') +
      card('info', 'blue', r.izin + r.sakit, 'Izin / Sakit') + card('penilaian', 'green', r.percentage + '%', 'Tingkat Kehadiran');
  }
})();
