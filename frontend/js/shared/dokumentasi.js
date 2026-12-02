/* Monitoring Dokumentasi Pasien (lintas ruangan) — dipakai KARU & perawat. */
(async function () {
  const role = location.pathname.indexOf('/karu/') === 0 ? 'karu' : 'perawat';
  const user = await Layout.init({ role, active: 'dokumentasi', title: 'Dokumentasi Pasien', breadcrumb: 'Monitoring dokumentasi keperawatan lintas ruangan' });
  if (!user) return;
  const content = document.getElementById('content');
  let nurses = [];

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Monitoring Dokumentasi Pasien</h1><p>Seluruh laporan SBAR &amp; intervensi semua pasien di semua ruangan. Klik pasien untuk melihat riwayat lengkap.</p></div>
    </div>
    <div class="toolbar">
      <input class="input search" id="search" placeholder="Cari nama / kode pasien..." />
      ${role === 'karu' ? '<select class="select" id="nurseFilter"><option value="">Semua Perawat</option></select>' : ''}
      <input class="input" type="date" id="dateFilter" />
      <button class="btn btn-ghost btn-sm" id="reset">Reset</button>
    </div>
    <div id="list"><div class="spinner"></div></div>`;

  if (role === 'karu') {
    try { nurses = (await API.get('/api/nurses')).data; } catch (_) {}
    const nf = document.getElementById('nurseFilter');
    if (nf) {
      nf.innerHTML = '<option value="">Semua Perawat</option>' + nurses.map((n) => `<option value="${n.id}">${UI.escapeHtml(n.full_name)}</option>`).join('');
      nf.onchange = load;
    }
  }
  document.getElementById('search').oninput = debounce(load, 300);
  document.getElementById('dateFilter').onchange = load;
  document.getElementById('reset').onclick = () => {
    document.getElementById('search').value = '';
    document.getElementById('dateFilter').value = '';
    const nf = document.getElementById('nurseFilter'); if (nf) nf.value = '';
    load();
  };
  load();

  async function load() {
    const list = document.getElementById('list');
    const q = new URLSearchParams();
    const s = document.getElementById('search').value.trim(); if (s) q.set('search', s);
    const d = document.getElementById('dateFilter').value; if (d) q.set('date', d);
    const nf = document.getElementById('nurseFilter'); if (nf && nf.value) q.set('nurse_id', nf.value);
    list.innerHTML = UI.spinner();
    try {
      const { data } = await API.get('/api/documentation/patients?' + q.toString());
      if (!data.length) { list.innerHTML = UI.emptyState('Tidak ada pasien sesuai filter.', 'pasien'); return; }
      list.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>Kode RM</th><th>Pasien</th><th>Ruangan</th><th>Dokumentasi Terakhir</th><th>SBAR</th><th>Intervensi</th><th></th></tr></thead>
        <tbody>${data.map((p) => `<tr>
          <td class="font-semibold">${UI.escapeHtml(p.code)}</td>
          <td><strong>${UI.escapeHtml(p.name)}</strong><div class="text-xs text-muted">${UI.escapeHtml(p.medical_diagnosis || '-')}</div></td>
          <td class="text-sm">${UI.escapeHtml(p.room || p.unit || '-')}</td>
          <td class="text-sm">${p.last_at ? `${UI.escapeHtml(p.last_nurse || '-')}<div class="text-xs text-muted">${UI.fmtDateTime(p.last_at)}</div>` : '<span class="text-muted">Belum ada</span>'}</td>
          <td><span class="badge badge-blue">${p.sbar_count}</span></td>
          <td><span class="badge badge-green">${p.int_count}</span></td>
          <td class="text-right"><a class="btn btn-sm btn-primary" href="/${role}/pasien.html?id=${p.id}">Lihat</a></td>
        </tr>`).join('')}</tbody></table></div>`;
    } catch (e) { list.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
})();
