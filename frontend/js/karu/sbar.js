/* KARU — Monitoring SBAR */
(async function () {
  const user = await Layout.init({ role: 'karu', active: 'sbar', title: 'Monitoring SBAR', breadcrumb: 'Pemantauan laporan SBAR perawat' });
  if (!user) return;
  const content = document.getElementById('content');
  let nurses = [];

  content.innerHTML = `
    <div class="page-head"><div><h1>Monitoring Laporan SBAR</h1><p>Pantau, review, dan beri evaluasi atas laporan SBAR dari perawat di unit Anda.</p></div></div>
    <div class="toolbar">
      <input class="input search" id="search" placeholder="Cari pasien/perawat..." />
      <select class="select" id="nurseFilter"><option value="">Semua Perawat</option></select>
      <select class="select" id="statusFilter"><option value="">Semua Status</option><option value="submitted">Menunggu</option><option value="reviewed">Direview</option></select>
      <input class="input" type="date" id="dateFilter" />
    </div>
    <div id="list"><div class="spinner"></div></div>`;

  try { nurses = (await API.get('/api/nurses')).data; } catch (_) {}
  document.getElementById('nurseFilter').innerHTML = '<option value="">Semua Perawat</option>' +
    nurses.map((n) => `<option value="${n.id}">${UI.escapeHtml(n.full_name)}</option>`).join('');
  ['search', 'nurseFilter', 'statusFilter', 'dateFilter'].forEach((id) => {
    const el = document.getElementById(id);
    el.oninput = debounce(load, 300); el.onchange = load;
  });
  load();

  async function load() {
    const list = document.getElementById('list');
    const q = new URLSearchParams();
    const s = document.getElementById('search').value.trim();
    if (s) q.set('search', s);
    const n = document.getElementById('nurseFilter').value; if (n) q.set('nurse_id', n);
    const st = document.getElementById('statusFilter').value; if (st) q.set('status', st);
    const d = document.getElementById('dateFilter').value; if (d) q.set('date', d);
    list.innerHTML = UI.spinner();
    try {
      const { data } = await API.get('/api/sbar/monitor?' + q.toString());
      if (!data.length) { list.innerHTML = UI.emptyState('Tidak ada laporan SBAR sesuai filter.', 'sbar'); return; }
      list.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>Perawat</th><th>Pasien</th><th>Situation</th><th>Tanggal</th><th>Status</th><th></th></tr></thead>
        <tbody>${data.map((r) => `<tr>
          <td><strong>${UI.escapeHtml(r.nurse_name)}</strong></td>
          <td>${UI.escapeHtml(r.patient_name)}<div class="text-xs text-muted">${UI.escapeHtml(r.patient_code)}</div></td>
          <td style="max-width:260px">${trunc(r.situation, 80)}</td>
          <td class="text-sm">${UI.fmtDateTime(r.created_at)}</td>
          <td>${UI.badge(r.status)}</td>
          <td class="text-right" style="white-space:nowrap"><button class="btn btn-sm btn-primary" data-view="${r.id}">Review</button> <button class="btn btn-sm btn-ghost" data-del="${r.id}" title="Hapus">${UI.icon('trash')}</button></td>
        </tr>`).join('')}</tbody></table></div>`;
      list.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => view(b.dataset.view));
      list.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => del(b.dataset.del));
    } catch (e) { list.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  async function view(id) {
    const { data: r } = await API.get('/api/sbar/' + id);
    const reviewed = r.status === 'reviewed';
    const o = UI.modal({ title: 'Review Laporan SBAR', size: 'lg', body: `
      <div class="detail-grid mb-4">
        <dt>Perawat</dt><dd><strong>${UI.escapeHtml(r.nurse_name)}</strong></dd>
        <dt>Pasien</dt><dd>${UI.escapeHtml(r.patient_name)} (${UI.escapeHtml(r.patient_code)})</dd>
        <dt>Tanggal</dt><dd>${UI.fmtDateTime(r.created_at)}</dd>
        <dt>Status</dt><dd>${UI.badge(r.status)}</dd>
      </div>
      ${blk('S — Situation', r.situation)}${blk('B — Background', r.background)}
      ${blk('A — Assessment', r.assessment)}${blk('R — Recommendation', r.recommendation)}
      <div class="field mt-4"><label>Catatan / Evaluasi Kepala Ruang</label>
        <textarea class="textarea" id="note" placeholder="Berikan catatan atau evaluasi atas laporan ini..." ${reviewed ? 'readonly' : ''}>${UI.escapeHtml(r.karu_note || '')}</textarea></div>`,
      footer: reviewed
        ? `<button class="btn btn-ghost" onclick="UI.closeModal()">Tutup</button>`
        : `<button class="btn btn-ghost" onclick="UI.closeModal()">Batal</button><button class="btn btn-success" id="reviewBtn">${UI.icon('check')} Tandai Direview</button>` });
    if (!reviewed) {
      o.querySelector('#reviewBtn').onclick = async () => {
        try { await API.post('/api/sbar/' + id + '/review', { karu_note: o.querySelector('#note').value.trim() });
          UI.closeModal(); UI.toast('Laporan berhasil direview.', 'success'); load(); Layout.refreshNotifBadge(); }
        catch (e) { UI.toast(e.message, 'error'); }
      };
    }
  }

  async function del(id) {
    if (!(await UI.confirmDialog('Hapus laporan SBAR ini secara permanen?'))) return;
    try { await API.del('/api/sbar/' + id); UI.toast('Laporan SBAR dihapus.', 'success'); load(); }
    catch (e) { UI.toast(e.message, 'error'); }
  }

  function blk(t, x) { return `<div class="mb-2"><div class="font-semibold text-sm" style="color:var(--primary-700)">${t}</div><div class="prose">${UI.escapeHtml(x)}</div></div>`; }
  function trunc(s, n) { s = s || ''; return UI.escapeHtml(s.length > n ? s.slice(0, n) + '…' : s); }
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
})();
