/* KARU — Audit Trail */
(async function () {
  const user = await Layout.init({ role: 'karu', active: 'audit', title: 'Audit Trail', breadcrumb: 'Jejak aktivitas sistem' });
  if (!user) return;
  const content = document.getElementById('content');
  const ACTION = { create: ['badge-green', 'Buat'], update: ['badge-blue', 'Ubah'], delete: ['badge-red', 'Hapus'], verify: ['badge-green', 'Verifikasi'], login: ['badge-gray', 'Login'], logout: ['badge-gray', 'Logout'] };

  content.innerHTML = `
    <div class="page-head"><div><h1>Audit Trail</h1><p>Catatan siapa yang membuat, mengubah, memverifikasi, atau menghapus data beserta waktunya.</p></div></div>
    <div class="card">
      <div class="toolbar">
        <select class="select" id="actionFilter"><option value="">Semua Aksi</option>${Object.entries(ACTION).map(([k, v]) => `<option value="${k}">${v[1]}</option>`).join('')}</select>
        <input class="input" id="entityFilter" placeholder="Entitas (mis. sbar_reports)" style="width:auto" />
        <input class="input" type="date" id="dateFilter" style="width:auto" />
        <button class="btn btn-ghost btn-sm" id="reset">Reset</button>
      </div>
      <div id="list"><div class="spinner"></div></div>
    </div>`;

  ['actionFilter', 'entityFilter', 'dateFilter'].forEach((id) => { const e = document.getElementById(id); e.onchange = load; e.oninput = debounce(load, 400); });
  document.getElementById('reset').onclick = () => { document.getElementById('actionFilter').value = ''; document.getElementById('entityFilter').value = ''; document.getElementById('dateFilter').value = ''; load(); };
  load();

  async function load() {
    const list = document.getElementById('list');
    const q = new URLSearchParams();
    const a = document.getElementById('actionFilter').value; if (a) q.set('action', a);
    const en = document.getElementById('entityFilter').value.trim(); if (en) q.set('entity', en);
    const d = document.getElementById('dateFilter').value; if (d) q.set('date', d);
    list.innerHTML = UI.spinner();
    const { data } = await API.get('/api/audit?' + q.toString());
    if (!data.length) { list.innerHTML = UI.emptyState('Tidak ada catatan audit sesuai filter.', 'audit'); return; }
    list.innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Entitas</th><th>Detail</th><th>IP</th></tr></thead>
      <tbody>${data.map((r) => {
        const [cls, label] = ACTION[r.action] || ['badge-gray', r.action];
        return `<tr><td class="text-sm">${UI.fmtDateTime(r.created_at)}</td>
          <td class="text-sm">${UI.escapeHtml(r.actor_name || '-')}</td>
          <td><span class="badge ${cls}">${label}</span></td>
          <td class="text-sm">${UI.escapeHtml(r.entity)}${r.entity_id ? ' #' + r.entity_id : ''}</td>
          <td class="text-sm text-muted">${UI.escapeHtml(r.detail || '-')}</td>
          <td class="text-xs text-muted">${UI.escapeHtml((r.ip_address || '').replace('::ffff:', '') || '-')}</td></tr>`;
      }).join('')}</tbody></table></div>`;
  }

  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
})();
