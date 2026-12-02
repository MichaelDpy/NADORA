/* Perawat — Evaluasi Kinerja Pribadi */
(async function () {
  const user = await Layout.init({ role: 'perawat', active: 'penilaian', title: 'Evaluasi Kinerja', breadcrumb: 'Hasil penilaian kinerja Anda' });
  if (!user) return;
  const content = document.getElementById('content');

  content.innerHTML = `
    <div class="page-head"><div><h1>Evaluasi Kinerja Saya</h1><p>Lihat hasil penilaian dari Kepala Ruang beserta rekomendasi peningkatan. Nilai tidak dapat diubah.</p></div></div>
    <div id="summary"></div>
    <div class="grid grid-2 mb-4" style="grid-template-columns:1.4fr 1fr">
      <div class="card"><div class="card__head"><div class="card__title">Perkembangan Nilai</div></div><div class="chart-box sm" id="chartWrap"></div></div>
      <div class="card"><div class="card__head"><div class="card__title">Rekomendasi Terbaru</div></div><div id="reco"></div></div>
    </div>
    <div class="card"><div class="card__head"><div class="card__title">Riwayat Penilaian</div></div><div id="history"><div class="spinner"></div></div></div>`;

  const { data } = await API.get('/api/assessments/mine');
  const summary = document.getElementById('summary');
  if (!data.length) {
    summary.innerHTML = '';
    document.getElementById('chartWrap').innerHTML = UI.emptyState('Belum ada penilaian.', 'penilaian');
    document.getElementById('reco').innerHTML = UI.emptyState('Belum ada rekomendasi.', 'info');
    document.getElementById('history').innerHTML = UI.emptyState('Belum ada riwayat penilaian kinerja.', 'penilaian');
    return;
  }

  const latest = data[0];
  summary.innerHTML = `<div class="grid grid-4 mb-4">
    <div class="card"><div class="stat"><div class="stat__icon green">${UI.icon('penilaian')}</div><div><div class="stat__value">${latest.final_score}</div><div class="stat__label">Nilai Terakhir</div></div></div></div>
    <div class="card"><div class="stat"><div class="stat__icon blue">${UI.icon('check')}</div><div><div style="margin-bottom:4px">${gradeBadge(latest.grade)}</div><div class="stat__label">Predikat</div></div></div></div>
    <div class="card"><div class="stat"><div class="stat__icon orange">${UI.icon('file')}</div><div><div class="stat__value">${data.length}</div><div class="stat__label">Total Penilaian</div></div></div></div>
    <div class="card"><div class="stat"><div class="stat__icon blue">${UI.icon('clock')}</div><div><div class="stat__value" style="font-size:16px">${UI.fmtDate(latest.created_at)}</div><div class="stat__label">Periode Terakhir</div></div></div></div>
  </div>`;

  document.getElementById('reco').innerHTML = latest.recommendation
    ? `<div class="prose">${UI.escapeHtml(latest.recommendation)}</div>`
    : UI.emptyState('Tidak ada rekomendasi khusus.', 'info');

  document.getElementById('history').innerHTML = `<div class="table-wrap"><table class="table">
    <thead><tr><th>Periode</th><th>Skor</th><th>Predikat</th><th>Tanggal</th><th></th></tr></thead>
    <tbody>${data.map((a) => `<tr><td>${UI.escapeHtml(a.period_label || '-')}</td><td><strong>${a.final_score}</strong></td>
      <td>${gradeBadge(a.grade)}</td><td class="text-sm">${UI.fmtDate(a.created_at)}</td>
      <td class="text-right"><button class="btn btn-sm btn-ghost" data-view="${a.id}">Detail</button></td></tr>`).join('')}</tbody></table></div>`;
  document.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => viewDetail(b.dataset.view));

  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const wrap = document.getElementById('chartWrap');
  wrap.innerHTML = '<canvas id="pChart"></canvas>';
  const asc = [...data].reverse();
  new Chart(document.getElementById('pChart'), {
    type: 'line', data: { labels: asc.map((a, i) => a.period_label || `#${i + 1}`),
      datasets: [{ data: asc.map((a) => a.final_score), borderColor: css('--accent'), backgroundColor: 'rgba(22,163,74,.12)', fill: true, tension: 0.35, borderWidth: 2.5, pointRadius: 4 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, max: 100 } } } });

  async function viewDetail(id) {
    const { data: a } = await API.get('/api/assessments/' + id);
    UI.modal({ title: 'Detail Penilaian Kinerja', size: 'lg', body: `
      <div class="flex items-center gap-3 mb-4">
        <div style="text-align:center;padding:14px 20px;background:var(--primary-50);border-radius:12px">
          <div style="font-family:var(--font-head);font-size:34px;font-weight:700;color:var(--primary-700)">${a.final_score}</div>
          <div class="text-sm">${gradeBadge(a.grade)}</div></div>
        <div><div class="text-sm text-muted">Periode</div><strong>${UI.escapeHtml(a.period_label || '-')}</strong>
        <div class="text-sm text-muted mt-4">Dinilai oleh</div><div class="text-sm">${UI.escapeHtml(a.assessor_name || '-')}</div></div>
      </div>
      <div class="table-wrap mb-4"><table class="table"><thead><tr><th>Aspek</th><th>Skor</th><th>Bobot</th></tr></thead>
        <tbody>${a.details.map((d) => `<tr><td>${UI.escapeHtml(d.aspect_label)}</td><td><strong>${d.score}</strong>/5</td><td>${d.weight}%</td></tr>`).join('')}</tbody></table></div>
      ${a.evaluation_note ? `<div class="mb-2"><strong>Catatan Evaluasi:</strong><div class="prose">${UI.escapeHtml(a.evaluation_note)}</div></div>` : ''}
      ${a.recommendation ? `<div class="card" style="background:var(--accent-soft)"><strong>Rekomendasi Perbaikan:</strong><div class="prose">${UI.escapeHtml(a.recommendation)}</div></div>` : ''}`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Tutup</button>` });
  }

  function gradeBadge(g) {
    const map = { 'Sangat Baik': 'badge-green', 'Baik': 'badge-blue', 'Cukup': 'badge-orange', 'Kurang': 'badge-red', 'Perlu Pembinaan': 'badge-gray' };
    return `<span class="badge ${map[g] || 'badge-gray'}">${UI.escapeHtml(g || '-')}</span>`;
  }
})();
