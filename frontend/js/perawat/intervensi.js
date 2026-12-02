/* Perawat — Dokumentasi Intervensi Keperawatan */
(async function () {
  const user = await Layout.init({ role: 'perawat', active: 'intervensi', title: 'Intervensi Keperawatan', breadcrumb: 'Dokumentasi tindakan keperawatan' });
  if (!user) return;
  const content = document.getElementById('content');
  let patients = [];

  const PLACEHOLDER = `Contoh: Melakukan perawatan luka pada ulkus kaki kanan dengan teknik aseptik. `
    + `Luka dibersihkan menggunakan NaCl 0.9%, dilakukan debridement konservatif pada jaringan nekrotik, `
    + `kemudian diberikan topikal sesuai advis dan ditutup kasa steril.\n\n`
    + `Jelaskan: alasan tindakan, proses pelaksanaan langkah demi langkah, respons pasien selama tindakan, serta hasil yang diamati.`;

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Intervensi Keperawatan</h1><p>Dokumentasikan tindakan keperawatan secara detail, atau catat rencana intervensi yang akan dilakukan.</p></div>
      <button class="btn btn-primary" id="newBtn">${UI.icon('plus')} Dokumentasi Baru</button>
    </div>
    <div class="toolbar">
      <input class="input search" id="search" placeholder="Cari pasien/diagnosis..." />
      <select class="select" id="typeFilter"><option value="">Semua Jenis</option><option value="done">Sudah Dilakukan</option><option value="plan">Rencana</option></select>
      <select class="select" id="statusFilter"><option value="">Semua Status</option><option value="draft">Draft</option><option value="submitted">Menunggu</option><option value="approved">Disetujui</option><option value="revision">Perlu Revisi</option></select>
    </div>
    <div id="list"><div class="spinner"></div></div>`;

  document.getElementById('newBtn').onclick = () => openForm();
  document.getElementById('search').oninput = debounce(load, 350);
  document.getElementById('typeFilter').onchange = load;
  document.getElementById('statusFilter').onchange = load;

  try { patients = (await API.get('/api/patients')).data; } catch (_) {}
  load();

  async function load() {
    const list = document.getElementById('list');
    const q = new URLSearchParams();
    const s = document.getElementById('search').value.trim(); if (s) q.set('search', s);
    const t = document.getElementById('typeFilter').value; if (t) q.set('type', t);
    const st = document.getElementById('statusFilter').value; if (st) q.set('status', st);
    list.innerHTML = UI.spinner();
    try {
      const { data } = await API.get('/api/interventions/mine?' + q.toString());
      if (!data.length) { list.innerHTML = UI.emptyState('Belum ada dokumentasi intervensi.', 'intervensi'); return; }
      list.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>Pasien</th><th>Diagnosis Keperawatan</th><th>Jenis</th><th>Kategori</th><th>Status</th><th></th></tr></thead>
        <tbody>${data.map(rowHtml).join('')}</tbody></table></div>`;
      list.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => view(b.dataset.view));
      list.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => openForm(b.dataset.edit));
      list.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => del(b.dataset.del));
    } catch (e) { list.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  function rowHtml(r) {
    const canEdit = r.status !== 'approved';
    const kind = r.is_plan ? '<span class="badge badge-gray">Rencana</span>' : '<span class="badge badge-blue">Tindakan</span>';
    return `<tr>
      <td><strong>${UI.escapeHtml(r.patient_name)}</strong><div class="text-xs text-muted">${UI.escapeHtml(r.patient_code)}</div></td>
      <td style="max-width:240px">${trunc(r.nursing_diagnosis, 70)}</td>
      <td class="text-sm">${UI.escapeHtml(r.intervention_type)}</td>
      <td>${kind}</td>
      <td>${UI.badge(r.status)}${r.status === 'revision' ? '' : ''}</td>
      <td class="text-right" style="white-space:nowrap">
        <button class="btn btn-sm btn-ghost" data-view="${r.id}">Lihat</button>
        ${canEdit ? `<button class="btn btn-sm btn-ghost" data-edit="${r.id}">${UI.icon('edit')}</button>` : ''}
        ${r.status === 'draft' ? `<button class="btn btn-sm btn-ghost" data-del="${r.id}">${UI.icon('trash')}</button>` : ''}
      </td></tr>`;
  }

  async function view(id) {
    const { data: r } = await API.get('/api/interventions/' + id);
    UI.modal({ title: 'Detail Intervensi', size: 'lg', body: `
      <div class="detail-grid mb-4">
        <dt>Pasien</dt><dd><strong>${UI.escapeHtml(r.patient_name)}</strong> (${UI.escapeHtml(r.patient_code)})</dd>
        <dt>Diagnosis Keperawatan</dt><dd>${UI.escapeHtml(r.nursing_diagnosis)}</dd>
        <dt>Jenis Intervensi</dt><dd>${UI.escapeHtml(r.intervention_type)}</dd>
        <dt>Kategori</dt><dd>${r.is_plan ? 'Rencana (belum dilakukan)' : 'Tindakan yang sudah dilakukan'}</dd>
        ${r.goal ? `<dt>Tujuan</dt><dd>${UI.escapeHtml(r.goal)}</dd>` : ''}
        ${r.executed_at ? `<dt>Waktu Pelaksanaan</dt><dd>${UI.fmtDateTime(r.executed_at)}</dd>` : ''}
        <dt>Status</dt><dd>${UI.badge(r.status)}</dd>
      </div>
      ${blk('Penjelasan Detail Intervensi', r.detail_description)}
      ${r.patient_response ? blk('Respons Pasien', r.patient_response) : ''}
      ${r.result ? blk('Hasil Tindakan', r.result) : ''}
      ${r.evaluation ? blk('Evaluasi', r.evaluation) : ''}
      ${r.follow_up ? blk('Rencana Tindak Lanjut', r.follow_up) : ''}
      ${r.karu_note ? `<div class="card" style="background:${r.status === 'revision' ? 'var(--danger-soft)' : 'var(--primary-50)'};margin-top:12px"><strong>Catatan Kepala Ruang:</strong><div class="prose">${UI.escapeHtml(r.karu_note)}</div></div>` : ''}`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Tutup</button>` });
  }

  function openForm(id) {
    const popt = patients.map((p) => `<option value="${p.id}">${UI.escapeHtml(p.name)} — ${UI.escapeHtml(p.code)}</option>`).join('');
    const o = UI.modal({ title: id ? 'Edit Dokumentasi Intervensi' : 'Dokumentasi Intervensi Keperawatan', size: 'lg', body: `
      <form id="iForm">
        <div class="form-row">
          <div class="field"><label>Pasien *</label><select class="select" id="f_patient" required><option value="">— Pilih pasien —</option>${popt}</select></div>
          <div class="field"><label>Jenis Intervensi *</label><input class="input" id="f_type" placeholder="Mis. Perawatan Luka, Manajemen Nyeri" required /></div>
        </div>
        <div class="field"><label>Diagnosis Keperawatan *</label><input class="input" id="f_diag" placeholder="Mis. Kerusakan integritas jaringan b.d. ..." required /></div>
        <div class="field"><label>Tujuan Intervensi</label><input class="input" id="f_goal" placeholder="Mis. Luka bersih dan granulasi membaik dalam 5 hari" /></div>

        <div class="card" style="background:var(--surface-2);padding:14px 16px;margin-bottom:16px">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:600">
            <input type="checkbox" id="f_isplan" style="width:18px;height:18px" />
            Ini adalah <strong>RENCANA</strong> intervensi (belum dilakukan)
          </label>
          <div class="hint">Centang bila tindakan belum dilaksanakan. Jangan menandai tindakan sebagai selesai bila belum benar-benar dilakukan.</div>
        </div>
        <div class="field" id="execWrap"><label>Tanggal &amp; Waktu Pelaksanaan *</label><input class="input" type="datetime-local" id="f_exec" /></div>

        <div class="field">
          <label>Penjelasan Detail Intervensi *</label>
          <textarea class="textarea textarea-lg" id="f_detail" placeholder="${PLACEHOLDER.replace(/"/g, '&quot;')}" required></textarea>
          <div class="hint">Uraikan tindakan secara lengkap: alasan, proses pelaksanaan, dan hal penting selama tindakan (minimal 20 karakter).</div>
        </div>
        <div class="field"><label>Respons Pasien terhadap Tindakan</label><textarea class="textarea" id="f_response" placeholder="Bagaimana reaksi/respons pasien selama & setelah tindakan..."></textarea></div>
        <div class="field"><label>Hasil Tindakan</label><textarea class="textarea" id="f_result" placeholder="Hasil objektif yang diamati setelah tindakan..."></textarea></div>
        <div class="field"><label>Evaluasi Keperawatan</label><textarea class="textarea" id="f_eval" placeholder="Apakah masalah teratasi / teratasi sebagian / belum teratasi..."></textarea></div>
        <div class="field"><label>Rencana Tindak Lanjut</label><textarea class="textarea" id="f_follow" placeholder="Tindakan selanjutnya yang direncanakan..."></textarea></div>
      </form>`,
      footer: `<button class="btn btn-ghost" id="saveDraft">Simpan Draft</button><button class="btn btn-primary" id="submitBtn">${UI.icon('send')} Kirim ke KARU</button>` });

    const execWrap = o.querySelector('#execWrap');
    const isPlan = o.querySelector('#f_isplan');
    const toggleExec = () => { execWrap.style.display = isPlan.checked ? 'none' : 'block'; };
    isPlan.onchange = toggleExec; toggleExec();

    o.querySelector('#saveDraft').onclick = () => save(id, false, o);
    o.querySelector('#submitBtn').onclick = () => save(id, true, o);

    if (id) API.get('/api/interventions/' + id).then(({ data: r }) => {
      o.querySelector('#f_patient').value = r.patient_id;
      o.querySelector('#f_type').value = r.intervention_type;
      o.querySelector('#f_diag').value = r.nursing_diagnosis;
      o.querySelector('#f_goal').value = r.goal || '';
      isPlan.checked = !!r.is_plan; toggleExec();
      if (r.executed_at) o.querySelector('#f_exec').value = r.executed_at.replace(' ', 'T').slice(0, 16);
      o.querySelector('#f_detail').value = r.detail_description;
      o.querySelector('#f_response').value = r.patient_response || '';
      o.querySelector('#f_result').value = r.result || '';
      o.querySelector('#f_eval').value = r.evaluation || '';
      o.querySelector('#f_follow').value = r.follow_up || '';
    });
  }

  async function save(id, submit, o) {
    const isPlan = o.querySelector('#f_isplan').checked;
    const body = {
      patient_id: o.querySelector('#f_patient').value,
      intervention_type: o.querySelector('#f_type').value.trim(),
      nursing_diagnosis: o.querySelector('#f_diag').value.trim(),
      goal: o.querySelector('#f_goal').value.trim(),
      is_plan: isPlan ? 1 : 0,
      executed_at: isPlan ? null : (o.querySelector('#f_exec').value || null),
      detail_description: o.querySelector('#f_detail').value.trim(),
      patient_response: o.querySelector('#f_response').value.trim(),
      result: o.querySelector('#f_result').value.trim(),
      evaluation: o.querySelector('#f_eval').value.trim(),
      follow_up: o.querySelector('#f_follow').value.trim(),
      submit,
    };
    if (!body.patient_id) return UI.toast('Pilih pasien terlebih dahulu.', 'error');
    if (!body.nursing_diagnosis) return UI.toast('Diagnosis keperawatan wajib diisi.', 'error');
    if (body.detail_description.length < 20) return UI.toast('Penjelasan detail minimal 20 karakter.', 'error');
    if (!isPlan && !body.executed_at) return UI.toast('Tanggal/waktu pelaksanaan wajib diisi untuk tindakan yang sudah dilakukan.', 'error');
    try {
      if (id) await API.put('/api/interventions/' + id, body);
      else await API.post('/api/interventions', body);
      UI.closeModal();
      UI.toast(submit ? 'Dokumentasi terkirim ke KARU.' : 'Draft tersimpan.', 'success');
      load();
    } catch (e) { UI.toast(e.message, 'error'); }
  }

  async function del(id) {
    if (!(await UI.confirmDialog('Hapus draft dokumentasi ini?'))) return;
    try { await API.del('/api/interventions/' + id); UI.toast('Draft dihapus.', 'success'); load(); }
    catch (e) { UI.toast(e.message, 'error'); }
  }

  function blk(t, x) { return `<div class="mb-2"><div class="font-semibold text-sm" style="color:var(--primary-700)">${t}</div><div class="prose">${UI.escapeHtml(x)}</div></div>`; }
  function trunc(s, n) { s = s || ''; return UI.escapeHtml(s.length > n ? s.slice(0, n) + '…' : s); }
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
})();
