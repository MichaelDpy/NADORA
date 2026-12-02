/* Perawat — Laporan SBAR */
(async function () {
  const user = await Layout.init({ role: 'perawat', active: 'sbar', title: 'Laporan SBAR', breadcrumb: 'Dokumentasi komunikasi SBAR' });
  if (!user) return;
  const content = document.getElementById('content');
  let patients = [];

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Laporan SBAR</h1><p>Buat dan kelola laporan komunikasi Situation-Background-Assessment-Recommendation.</p></div>
      <button class="btn btn-primary" id="newBtn">${UI.icon('plus')} Buat Laporan SBAR</button>
    </div>
    <div class="toolbar">
      <div class="input-group"><input class="input search" id="search" placeholder="Cari nama/kode pasien..." /></div>
      <select class="select" id="statusFilter">
        <option value="">Semua Status</option>
        <option value="draft">Draft</option>
        <option value="submitted">Menunggu</option>
        <option value="reviewed">Direview</option>
      </select>
    </div>
    <div id="list"><div class="spinner"></div></div>`;

  document.getElementById('newBtn').onclick = () => openForm();
  document.getElementById('search').oninput = debounce(load, 350);
  document.getElementById('statusFilter').onchange = load;

  await loadPatients();
  load();

  async function loadPatients() {
    try { patients = (await API.get('/api/patients')).data; } catch (_) { patients = []; }
  }

  async function load() {
    const list = document.getElementById('list');
    const q = new URLSearchParams();
    const s = document.getElementById('search').value.trim();
    const st = document.getElementById('statusFilter').value;
    if (s) q.set('search', s);
    if (st) q.set('status', st);
    list.innerHTML = UI.spinner();
    try {
      const { data } = await API.get('/api/sbar/mine?' + q.toString());
      if (!data.length) { list.innerHTML = UI.emptyState('Belum ada laporan SBAR. Klik "Buat Laporan SBAR" untuk memulai.', 'sbar'); return; }
      list.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>Pasien</th><th>Situation</th><th>Tanggal</th><th>Status</th><th></th></tr></thead>
        <tbody>${data.map(rowHtml).join('')}</tbody></table></div>`;
      list.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => view(b.dataset.view));
      list.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => openForm(b.dataset.edit));
      list.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => del(b.dataset.del));
    } catch (e) { list.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  function rowHtml(r) {
    const canEdit = r.status !== 'reviewed';
    return `<tr>
      <td><strong>${UI.escapeHtml(r.patient_name)}</strong><div class="text-xs text-muted">${UI.escapeHtml(r.patient_code)} · ${UI.escapeHtml(r.patient_room || '-')}</div></td>
      <td style="max-width:280px">${truncate(r.situation, 90)}</td>
      <td class="text-sm">${UI.fmtDateTime(r.created_at)}</td>
      <td>${UI.badge(r.status)}</td>
      <td class="text-right" style="white-space:nowrap">
        <button class="btn btn-sm btn-ghost" data-view="${r.id}">Lihat</button>
        ${canEdit ? `<button class="btn btn-sm btn-ghost" data-edit="${r.id}">${UI.icon('edit')}</button>` : ''}
        ${r.status === 'draft' ? `<button class="btn btn-sm btn-ghost" data-del="${r.id}">${UI.icon('trash')}</button>` : ''}
      </td></tr>`;
  }

  async function view(id) {
    try {
      const { data: r } = await API.get('/api/sbar/' + id);
      UI.modal({ title: 'Detail Laporan SBAR', size: 'lg', body: `
        <div class="detail-grid mb-4">
          <dt>Pasien</dt><dd><strong>${UI.escapeHtml(r.patient_name)}</strong> (${UI.escapeHtml(r.patient_code)})</dd>
          <dt>Tanggal</dt><dd>${UI.fmtDateTime(r.created_at)}</dd>
          <dt>Status</dt><dd>${UI.badge(r.status)}</dd>
        </div>
        ${block('S — Situation', r.situation)}
        ${block('B — Background', r.background)}
        ${block('A — Assessment', r.assessment)}
        ${block('R — Recommendation', r.recommendation)}
        ${r.karu_note ? `<div class="card" style="background:var(--primary-50);margin-top:12px"><strong>Catatan Kepala Ruang:</strong><div class="prose">${UI.escapeHtml(r.karu_note)}</div></div>` : ''}`,
        footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Tutup</button>` });
    } catch (e) { UI.toast(e.message, 'error'); }
  }

  function openForm(id) {
    const patientOptions = patients.map((p) => `<option value="${p.id}">${UI.escapeHtml(p.name)} — ${UI.escapeHtml(p.code)}</option>`).join('');
    const o = UI.modal({ title: id ? 'Edit Laporan SBAR' : 'Buat Laporan SBAR', size: 'lg', body: `
      <form id="sbarForm">
        <div class="field">
          <label>Pasien *</label>
          <div style="display:flex;gap:8px">
            <select class="select" id="f_patient" required><option value="">— Pilih pasien —</option>${patientOptions}</select>
            <button type="button" class="btn btn-ghost btn-sm" id="addPatient" title="Tambah pasien">${UI.icon('plus')}</button>
          </div>
          <div class="error-text">Pasien wajib dipilih.</div>
        </div>
        <fieldset class="sbar-block"><legend>S — Situation</legend>
          <textarea class="textarea" id="f_situation" placeholder="Kondisi/keluhan pasien saat ini dan masalah utama yang terjadi..." required></textarea></fieldset>
        <fieldset class="sbar-block"><legend>B — Background</legend>
          <textarea class="textarea" id="f_background" placeholder="Riwayat kondisi, diagnosis medis, riwayat penyakit relevan..." required></textarea></fieldset>
        <fieldset class="sbar-block"><legend>A — Assessment</legend>
          <textarea class="textarea" id="f_assessment" placeholder="Hasil pengkajian, tanda-tanda vital, analisis kondisi pasien..." required></textarea></fieldset>
        <fieldset class="sbar-block"><legend>R — Recommendation</legend>
          <textarea class="textarea" id="f_recommendation" placeholder="Tindakan yang direkomendasikan, hal yang perlu ditindaklanjuti..." required></textarea></fieldset>
      </form>`,
      footer: `<button class="btn btn-ghost" id="saveDraft">Simpan Draft</button><button class="btn btn-primary" id="submitBtn">${UI.icon('send')} Kirim ke KARU</button>` });

    o.querySelector('#addPatient').onclick = () => addPatientModal(o);
    o.querySelector('#saveDraft').onclick = () => save(id, false, o);
    o.querySelector('#submitBtn').onclick = () => save(id, true, o);

    if (id) {
      API.get('/api/sbar/' + id).then(({ data: r }) => {
        o.querySelector('#f_patient').value = r.patient_id;
        o.querySelector('#f_situation').value = r.situation;
        o.querySelector('#f_background').value = r.background;
        o.querySelector('#f_assessment').value = r.assessment;
        o.querySelector('#f_recommendation').value = r.recommendation;
      });
    }
  }

  async function save(id, submit, o) {
    const body = {
      patient_id: o.querySelector('#f_patient').value,
      situation: o.querySelector('#f_situation').value.trim(),
      background: o.querySelector('#f_background').value.trim(),
      assessment: o.querySelector('#f_assessment').value.trim(),
      recommendation: o.querySelector('#f_recommendation').value.trim(),
      submit,
    };
    if (!body.patient_id) { o.querySelector('.field').classList.add('has-error'); UI.toast('Pilih pasien terlebih dahulu.', 'error'); return; }
    try {
      if (id) await API.put('/api/sbar/' + id, body);
      else await API.post('/api/sbar', body);
      UI.closeModal();
      UI.toast(submit ? 'Laporan SBAR terkirim ke KARU.' : 'Draft tersimpan.', 'success');
      load();
    } catch (e) { UI.toast(e.message, 'error'); }
  }

  function addPatientModal(parent) {
    const o = UI.modal({ title: 'Tambah Pasien', body: `
      <form id="pForm">
        <div class="form-row"><div class="field"><label>Kode/No. RM *</label><input class="input" id="p_code" required /></div>
        <div class="field"><label>Nama *</label><input class="input" id="p_name" required /></div></div>
        <div class="form-row"><div class="field"><label>Jenis Kelamin *</label><select class="select" id="p_gender"><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div>
        <div class="field"><label>Ruang</label><input class="input" id="p_room" /></div></div>
        <div class="field"><label>Diagnosis Medis</label><input class="input" id="p_diag" /></div>
      </form>`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Batal</button><button class="btn btn-primary" id="pSave">Simpan</button>` });
    o.querySelector('#pSave').onclick = async () => {
      const body = { code: o.querySelector('#p_code').value.trim(), name: o.querySelector('#p_name').value.trim(),
        gender: o.querySelector('#p_gender').value, room: o.querySelector('#p_room').value.trim(),
        medical_diagnosis: o.querySelector('#p_diag').value.trim() };
      if (!body.code || !body.name) { UI.toast('Kode dan nama wajib diisi.', 'error'); return; }
      try {
        const res = await API.post('/api/patients', body);
        await loadPatients();
        UI.closeModal();
        const sel = parent.querySelector('#f_patient');
        sel.innerHTML = '<option value="">— Pilih pasien —</option>' + patients.map((p) => `<option value="${p.id}">${UI.escapeHtml(p.name)} — ${UI.escapeHtml(p.code)}</option>`).join('');
        sel.value = res.id;
        UI.toast('Pasien ditambahkan.', 'success');
      } catch (e) { UI.toast(e.message, 'error'); }
    };
  }

  async function del(id) {
    if (!(await UI.confirmDialog('Hapus draft laporan SBAR ini?'))) return;
    try { await API.del('/api/sbar/' + id); UI.toast('Draft dihapus.', 'success'); load(); }
    catch (e) { UI.toast(e.message, 'error'); }
  }

  function block(title, text) { return `<div class="mb-2"><div class="font-semibold text-sm" style="color:var(--primary-700)">${title}</div><div class="prose">${UI.escapeHtml(text)}</div></div>`; }
  function truncate(s, n) { s = s || ''; return UI.escapeHtml(s.length > n ? s.slice(0, n) + '…' : s); }
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
})();
