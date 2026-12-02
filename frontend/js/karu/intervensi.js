/* KARU — Monitoring Intervensi */
(async function () {
  const user = await Layout.init({ role: 'karu', active: 'intervensi', title: 'Monitoring Intervensi', breadcrumb: 'Verifikasi dokumentasi intervensi' });
  if (!user) return;
  const content = document.getElementById('content');
  let nurses = [];

  content.innerHTML = `
    <div class="page-head"><div><h1>Monitoring Intervensi Keperawatan</h1><p>Tinjau dokumentasi intervensi perawat, lalu setujui atau minta revisi bila kurang lengkap.</p></div></div>
    <div class="toolbar">
      <input class="input search" id="search" placeholder="Cari pasien/perawat..." />
      <select class="select" id="nurseFilter"><option value="">Semua Perawat</option></select>
      <select class="select" id="statusFilter"><option value="">Semua Status</option><option value="submitted">Menunggu</option><option value="approved">Disetujui</option><option value="revision">Perlu Revisi</option></select>
      <input class="input" type="date" id="dateFilter" />
    </div>
    <div id="list"><div class="spinner"></div></div>`;

  try { nurses = (await API.get('/api/nurses')).data; } catch (_) {}
  document.getElementById('nurseFilter').innerHTML = '<option value="">Semua Perawat</option>' +
    nurses.map((n) => `<option value="${n.id}">${UI.escapeHtml(n.full_name)}</option>`).join('');
  ['search', 'nurseFilter', 'statusFilter', 'dateFilter'].forEach((id) => {
    const el = document.getElementById(id); el.oninput = debounce(load, 300); el.onchange = load;
  });
  load();

  async function load() {
    const list = document.getElementById('list');
    const q = new URLSearchParams();
    const s = document.getElementById('search').value.trim(); if (s) q.set('search', s);
    const n = document.getElementById('nurseFilter').value; if (n) q.set('nurse_id', n);
    const st = document.getElementById('statusFilter').value; if (st) q.set('status', st);
    const d = document.getElementById('dateFilter').value; if (d) q.set('date', d);
    list.innerHTML = UI.spinner();
    try {
      const { data } = await API.get('/api/interventions/monitor?' + q.toString());
      if (!data.length) { list.innerHTML = UI.emptyState('Tidak ada dokumentasi sesuai filter.', 'intervensi'); return; }
      list.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>Perawat</th><th>Pasien</th><th>Diagnosis</th><th>Jenis</th><th>Status</th><th></th></tr></thead>
        <tbody>${data.map((r) => `<tr>
          <td><strong>${UI.escapeHtml(r.nurse_name)}</strong></td>
          <td>${UI.escapeHtml(r.patient_name)}<div class="text-xs text-muted">${UI.escapeHtml(r.patient_code)}</div></td>
          <td style="max-width:220px">${trunc(r.nursing_diagnosis, 60)} ${r.is_plan ? '<span class="badge badge-gray">Rencana</span>' : ''}</td>
          <td class="text-sm">${UI.escapeHtml(r.intervention_type)}</td>
          <td>${UI.badge(r.status)}</td>
          <td class="text-right" style="white-space:nowrap"><button class="btn btn-sm btn-primary" data-view="${r.id}">Tinjau</button> <button class="btn btn-sm btn-ghost" data-del="${r.id}" title="Hapus">${UI.icon('trash')}</button></td>
        </tr>`).join('')}</tbody></table></div>`;
      list.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => view(b.dataset.view));
      list.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => del(b.dataset.del));
    } catch (e) { list.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  async function view(id) {
    const { data: r } = await API.get('/api/interventions/' + id);
    const done = r.status === 'approved';
    const o = UI.modal({ title: 'Tinjau Intervensi Keperawatan', size: 'lg', body: `
      <div class="detail-grid mb-4">
        <dt>Perawat</dt><dd><strong>${UI.escapeHtml(r.nurse_name)}</strong></dd>
        <dt>Pasien</dt><dd>${UI.escapeHtml(r.patient_name)} (${UI.escapeHtml(r.patient_code)})</dd>
        <dt>Diagnosis Keperawatan</dt><dd>${UI.escapeHtml(r.nursing_diagnosis)}</dd>
        <dt>Jenis Intervensi</dt><dd>${UI.escapeHtml(r.intervention_type)}</dd>
        <dt>Kategori</dt><dd>${r.is_plan ? 'Rencana (belum dilakukan)' : 'Tindakan sudah dilakukan'}</dd>
        ${r.goal ? `<dt>Tujuan</dt><dd>${UI.escapeHtml(r.goal)}</dd>` : ''}
        ${r.executed_at ? `<dt>Waktu Pelaksanaan</dt><dd>${UI.fmtDateTime(r.executed_at)}</dd>` : ''}
        <dt>Status</dt><dd>${UI.badge(r.status)}</dd>
      </div>
      ${blk('Penjelasan Detail Intervensi', r.detail_description)}
      ${r.patient_response ? blk('Respons Pasien', r.patient_response) : ''}
      ${r.result ? blk('Hasil Tindakan', r.result) : ''}
      ${r.evaluation ? blk('Evaluasi', r.evaluation) : ''}
      ${r.follow_up ? blk('Rencana Tindak Lanjut', r.follow_up) : ''}
      <div class="field mt-4"><label>Catatan Kepala Ruang ${done ? '' : '(wajib bila meminta revisi)'}</label>
        <textarea class="textarea" id="note" ${done ? 'readonly' : ''} placeholder="Catatan verifikasi / alasan revisi...">${UI.escapeHtml(r.karu_note || '')}</textarea></div>`,
      footer: done
        ? `<button class="btn btn-ghost" onclick="UI.closeModal()">Tutup</button>`
        : `<button class="btn btn-ghost" onclick="UI.closeModal()">Batal</button>
           <button class="btn btn-warning" id="revBtn">Minta Revisi</button>
           <button class="btn btn-success" id="appBtn">${UI.icon('check')} Setujui</button>` });
    if (!done) {
      o.querySelector('#appBtn').onclick = () => decide(id, 'approved', o);
      o.querySelector('#revBtn').onclick = () => decide(id, 'revision', o);
    }
  }

  async function decide(id, decision, o) {
    const note = o.querySelector('#note').value.trim();
    if (decision === 'revision' && note.length < 3) { UI.toast('Catatan revisi wajib diisi.', 'error'); return; }
    try {
      await API.post('/api/interventions/' + id + '/verify', { decision, karu_note: note });
      UI.closeModal();
      UI.toast(decision === 'approved' ? 'Intervensi disetujui.' : 'Permintaan revisi terkirim.', 'success');
      load(); Layout.refreshNotifBadge();
    } catch (e) { UI.toast(e.message, 'error'); }
  }

  async function del(id) {
    if (!(await UI.confirmDialog('Hapus dokumentasi intervensi ini secara permanen?'))) return;
    try { await API.del('/api/interventions/' + id); UI.toast('Dokumentasi dihapus.', 'success'); load(); }
    catch (e) { UI.toast(e.message, 'error'); }
  }

  function blk(t, x) { return `<div class="mb-2"><div class="font-semibold text-sm" style="color:var(--primary-700)">${t}</div><div class="prose">${UI.escapeHtml(x)}</div></div>`; }
  function trunc(s, n) { s = s || ''; return UI.escapeHtml(s.length > n ? s.slice(0, n) + '…' : s); }
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
})();
