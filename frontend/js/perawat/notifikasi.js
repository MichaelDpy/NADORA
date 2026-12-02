/* Perawat — Notifikasi */
(async function () {
  const ROLE = 'perawat';
  const user = await Layout.init({ role: ROLE, active: 'notifikasi', title: 'Notifikasi', breadcrumb: 'Pemberitahuan sistem' });
  if (!user) return;
  const content = document.getElementById('content');
  const TYPE_ICON = { sbar: 'sbar', intervensi: 'intervensi', absensi: 'absensi', keluhan: 'keluhan', jadwal: 'jadwal', penilaian: 'penilaian', pesan: 'komunikasi' };

  content.innerHTML = `
    <div class="page-head"><div><h1>Notifikasi</h1><p>Pemberitahuan laporan, verifikasi, jadwal, dan aktivitas lainnya.</p></div>
    <button class="btn btn-ghost" id="readAll">${UI.icon('check')} Tandai semua dibaca</button></div>
    <div class="card" style="padding:0" id="list"><div class="spinner"></div></div>`;

  document.getElementById('readAll').onclick = async () => {
    try { await API.post('/api/notifications/read-all'); UI.toast('Semua ditandai dibaca.', 'success'); load(); Layout.refreshNotifBadge(); }
    catch (e) { UI.toast(e.message, 'error'); }
  };
  load();

  async function load() {
    const list = document.getElementById('list');
    const { data } = await API.get('/api/notifications');
    if (!data.length) { list.innerHTML = UI.emptyState('Tidak ada notifikasi.', 'notifikasi'); return; }
    list.innerHTML = data.map((n) => `
      <a href="${n.link || '#'}" data-id="${n.id}" style="display:flex;gap:12px;padding:14px 16px;border-bottom:1px solid var(--border);text-decoration:none;color:var(--text);${n.is_read ? '' : 'background:var(--primary-50)'}">
        <div class="stat__icon ${n.is_read ? 'blue' : 'green'}" style="width:38px;height:38px">${UI.icon(TYPE_ICON[n.type] || 'info')}</div>
        <div style="flex:1;min-width:0"><div class="font-semibold text-sm">${UI.escapeHtml(n.title)} ${n.is_read ? '' : '<span class="badge badge-green">Baru</span>'}</div>
        <div class="text-sm text-muted">${UI.escapeHtml(n.message || '')}</div>
        <div class="text-xs text-muted" style="margin-top:3px">${UI.fmtDateTime(n.created_at)}</div></div>
      </a>`).join('');
    list.querySelectorAll('a[data-id]').forEach((a) => a.onclick = async (e) => {
      try { await API.post('/api/notifications/' + a.dataset.id + '/read'); } catch (_) {}
    });
  }
})();
