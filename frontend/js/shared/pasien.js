/* Detail Dokumentasi Pasien — tab Info, SBAR, Intervensi, Timeline. */
(async function () {
  const role = location.pathname.indexOf('/karu/') === 0 ? 'karu' : 'perawat';
  const id = new URLSearchParams(location.search).get('id');
  const user = await Layout.init({ role, active: 'dokumentasi', title: 'Detail Dokumentasi Pasien', breadcrumb: 'Riwayat dokumentasi keperawatan' });
  if (!user) return;
  const content = document.getElementById('content');
  const isKaru = role === 'karu';
  const cache = {};

  if (!id) { content.innerHTML = UI.emptyState('Pasien tidak ditemukan.', 'pasien'); return; }

  let patient;
  try { patient = (await API.get('/api/documentation/patients/' + id)).data; }
  catch (e) { content.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); return; }

  content.innerHTML = `
    <style>
      .tabs{display:flex;gap:4px;border-bottom:1px solid var(--border);margin-bottom:18px;overflow-x:auto}
      .tab{padding:10px 16px;border:none;background:none;font:inherit;font-weight:600;font-size:14px;color:var(--text-muted);cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap}
      .tab.on{color:var(--primary-700);border-bottom-color:var(--primary)}
      .tl{position:relative;padding-left:26px}
      .tl::before{content:'';position:absolute;left:8px;top:6px;bottom:6px;width:2px;background:var(--border)}
      .tl-item{position:relative;padding:0 0 18px}
      .tl-dot{position:absolute;left:-22px;top:3px;width:12px;height:12px;border-radius:50%;border:2px solid var(--surface)}
    </style>
    <a href="/${role}/dokumentasi.html" class="btn btn-ghost btn-sm mb-4">← Kembali ke daftar</a>
    <div class="card mb-4">
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
        <div class="stat__icon blue" style="width:52px;height:52px">${UI.icon('pasien')}</div>
        <div style="flex:1;min-width:200px">
          <h1 style="font-size:21px">${UI.escapeHtml(patient.name)}</h1>
          <div class="text-sm text-muted">${UI.escapeHtml(patient.code)} · ${UI.escapeHtml(patient.room || patient.unit || '-')} · ${patient.gender === 'L' ? 'Laki-laki' : 'Perempuan'}</div>
        </div>
        <div class="flex gap-3">
          <div style="text-align:center"><div class="stat__value" style="font-size:20px">${patient.sbar_count}</div><div class="lab text-xs text-muted">SBAR</div></div>
          <div style="text-align:center"><div class="stat__value" style="font-size:20px">${patient.int_count}</div><div class="lab text-xs text-muted">Intervensi</div></div>
        </div>
      </div>
    </div>
    <div class="tabs">
      <button class="tab on" data-tab="info">Informasi Pasien</button>
      <button class="tab" data-tab="sbar">Riwayat SBAR</button>
      <button class="tab" data-tab="intervensi">Riwayat Intervensi</button>
      <button class="tab" data-tab="timeline">Timeline Perawatan</button>
    </div>
    <div id="tabContent"></div>`;

  const tabs = content.querySelectorAll('.tab');
  tabs.forEach((t) => t.onclick = () => activate(t.dataset.tab));
  activate('info');

  function activate(name) {
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
    const box = document.getElementById('tabContent');
    if (name === 'info') return renderInfo(box);
    box.innerHTML = UI.spinner();
    if (name === 'sbar') return loadSbar(box);
    if (name === 'intervensi') return loadInterventions(box);
    if (name === 'timeline') return loadTimeline(box);
  }

  function renderInfo(box) {
    box.innerHTML = `
      <div class="card">
        <dl class="detail-grid">
          <dt>Nama Pasien</dt><dd><strong>${UI.escapeHtml(patient.name)}</strong></dd>
          <dt>Kode Rekam Medis</dt><dd>${UI.escapeHtml(patient.code)}</dd>
          <dt>Jenis Kelamin</dt><dd>${patient.gender === 'L' ? 'Laki-laki' : 'Perempuan'}</dd>
          <dt>Tanggal Lahir</dt><dd>${patient.birth_date ? UI.fmtDate(patient.birth_date) : '-'}</dd>
          <dt>Ruangan</dt><dd>${UI.escapeHtml(patient.room || patient.unit || '-')}${patient.bed ? ' · Bed ' + UI.escapeHtml(patient.bed) : ''}</dd>
          <dt>Diagnosis Medis</dt><dd>${UI.escapeHtml(patient.medical_diagnosis || '-')}</dd>
          <dt>Diagnosis Keperawatan</dt><dd>${patient.diagnoses && patient.diagnoses.length ? patient.diagnoses.map((d) => `<div>• ${UI.escapeHtml(d)}</div>`).join('') : '<span class="text-muted">Belum ada</span>'}</dd>
        </dl>
      </div>`;
  }

  async function loadSbar(box) {
    try {
      const { data } = cache.sbar || (cache.sbar = await API.get('/api/documentation/patients/' + id + '/sbar'));
      if (!data.length) { box.innerHTML = UI.emptyState('Belum ada laporan SBAR untuk pasien ini.', 'sbar'); return; }
      box.innerHTML = data.map((r) => `
        <div class="card mb-4">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
            <div><strong>${UI.escapeHtml(r.nurse_name)}</strong> <span class="text-xs text-muted">· ${UI.escapeHtml(r.nurse_unit || '')}</span>
              <div class="text-xs text-muted">${UI.fmtDateTime(r.created_at)}</div></div>
            <div class="flex gap-2 items-center">${UI.badge(r.status)}
              ${isKaru ? `<button class="btn btn-sm btn-ghost" data-del-sbar="${r.id}" title="Hapus">${UI.icon('trash')}</button>` : ''}</div>
          </div>
          <div class="divider"></div>
          ${blk('S — Situation', r.situation)}${blk('B — Background', r.background)}
          ${blk('A — Assessment', r.assessment)}${blk('R — Recommendation', r.recommendation)}
          ${r.karu_note ? `<div class="card" style="background:var(--primary-50);padding:10px;margin-top:8px"><strong class="text-sm">Catatan KARU${r.reviewer_name ? ' (' + UI.escapeHtml(r.reviewer_name) + ')' : ''}:</strong><div class="prose text-sm">${UI.escapeHtml(r.karu_note)}</div></div>` : ''}
        </div>`).join('');
      if (isKaru) box.querySelectorAll('[data-del-sbar]').forEach((b) => b.onclick = () => delDoc('sbar', b.dataset.delSbar, box));
    } catch (e) { box.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  async function loadInterventions(box) {
    try {
      const { data } = cache.int || (cache.int = await API.get('/api/documentation/patients/' + id + '/interventions'));
      if (!data.length) { box.innerHTML = UI.emptyState('Belum ada intervensi untuk pasien ini.', 'intervensi'); return; }
      box.innerHTML = data.map((r) => `
        <div class="card mb-4">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
            <div><strong>${UI.escapeHtml(r.nurse_name)}</strong> <span class="text-xs text-muted">· ${UI.escapeHtml(r.intervention_type)}</span>
              <div class="text-xs text-muted">${r.is_plan ? 'Rencana · ' : ''}${UI.fmtDateTime(r.executed_at || r.created_at)}</div></div>
            <div class="flex gap-2 items-center">${UI.badge(r.status)}
              ${isKaru ? `<button class="btn btn-sm btn-ghost" data-del-int="${r.id}" title="Hapus">${UI.icon('trash')}</button>` : ''}</div>
          </div>
          <div class="divider"></div>
          ${blk('Diagnosis Keperawatan', r.nursing_diagnosis)}
          ${r.goal ? blk('Tujuan', r.goal) : ''}
          ${blk('Penjelasan Detail Intervensi', r.detail_description)}
          ${r.patient_response ? blk('Respons Pasien', r.patient_response) : ''}
          ${r.result ? blk('Hasil Tindakan', r.result) : ''}
          ${r.evaluation ? blk('Evaluasi', r.evaluation) : ''}
          ${r.follow_up ? blk('Rencana Tindak Lanjut', r.follow_up) : ''}
          ${r.karu_note ? `<div class="card" style="background:${r.status === 'revision' ? 'var(--danger-soft)' : 'var(--primary-50)'};padding:10px;margin-top:8px"><strong class="text-sm">Catatan KARU:</strong><div class="prose text-sm">${UI.escapeHtml(r.karu_note)}</div></div>` : ''}
        </div>`).join('');
      if (isKaru) box.querySelectorAll('[data-del-int]').forEach((b) => b.onclick = () => delDoc('interventions', b.dataset.delInt, box));
    } catch (e) { box.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  async function loadTimeline(box) {
    try {
      const { data } = await API.get('/api/documentation/patients/' + id + '/timeline');
      if (!data.length) { box.innerHTML = UI.emptyState('Belum ada aktivitas dokumentasi.', 'clock'); return; }
      box.innerHTML = `<div class="card"><div class="tl">${data.map((e) => {
        const color = e.kind === 'sbar' ? 'var(--primary)' : 'var(--accent)';
        return `<div class="tl-item">
          <span class="tl-dot" style="background:${color}"></span>
          <div class="text-xs text-muted">${UI.fmtDateTime(e.ts)}</div>
          <div class="font-semibold text-sm">${UI.escapeHtml(e.title)} <span class="text-xs text-muted">· ${UI.escapeHtml(e.nurse_name)}</span></div>
          <div class="text-sm text-muted">${UI.escapeHtml((e.detail || '').slice(0, 160))}${(e.detail || '').length > 160 ? '…' : ''}</div>
        </div>`;
      }).join('')}</div></div>`;
    } catch (e) { box.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  async function delDoc(kind, docId, box) {
    const label = kind === 'sbar' ? 'laporan SBAR' : 'dokumentasi intervensi';
    if (!(await UI.confirmDialog('Hapus ' + label + ' ini secara permanen?'))) return;
    try {
      await API.del('/api/' + (kind === 'sbar' ? 'sbar' : 'interventions') + '/' + docId);
      UI.toast('Dokumentasi dihapus.', 'success');
      cache.sbar = null; cache.int = null;
      // muat ulang info (jumlah) & tab aktif
      patient = (await API.get('/api/documentation/patients/' + id)).data;
      activate(kind === 'sbar' ? 'sbar' : 'intervensi');
    } catch (e) { UI.toast(e.message, 'error'); }
  }

  function blk(t, x) { return `<div class="mb-2"><div class="font-semibold text-sm" style="color:var(--primary-700)">${t}</div><div class="prose text-sm">${UI.escapeHtml(x)}</div></div>`; }
})();
