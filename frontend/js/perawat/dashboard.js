/* Dashboard Perawat */
(async function () {
  const user = await Layout.init({ role: 'perawat', active: 'dashboard', title: 'Dashboard Perawat', breadcrumb: 'Ringkasan tugas & dokumentasi' });
  if (!user) return;
  const content = document.getElementById('content');

  let data;
  try { data = await API.get('/api/dashboard/perawat'); }
  catch (e) { content.innerHTML = UI.emptyState('Gagal memuat data: ' + e.message); return; }
  const c = data.cards;

  const attBadge = c.attendanceStatus === 'belum' ? UI.badge('alpha').replace('Alpha', 'Belum Absen') : UI.badge(c.attendanceStatus);
  const card = (icon, color, value, label) => `
    <div class="card"><div class="stat"><div class="stat__icon ${color}">${UI.icon(icon)}</div>
    <div><div class="stat__value">${value}</div><div class="stat__label">${label}</div></div></div></div>`;

  content.innerHTML = `
    <div class="card mb-4" style="background:linear-gradient(135deg,var(--primary),var(--secondary));color:#fff;border:none">
      <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap">
        <div class="avatar" style="width:64px;height:64px;font-size:22px;background:rgba(255,255,255,.2);color:#fff">${UI.initials(user.full_name)}</div>
        <div style="flex:1;min-width:200px">
          <h1 style="color:#fff;font-size:22px">${UI.escapeHtml(user.full_name)}</h1>
          <p style="opacity:.9;margin:2px 0 0">ID: ${UI.escapeHtml(user.username)} · ${UI.escapeHtml(user.unit || '')}</p>
        </div>
        <div style="text-align:right">
          <div style="opacity:.85;font-size:13px">Shift hari ini</div>
          <div style="font-family:var(--font-head);font-size:20px;font-weight:700;text-transform:capitalize">${c.scheduleToday || 'Tidak ada jadwal'}</div>
        </div>
      </div>
    </div>

    <div class="grid grid-4 mb-4">
      <div class="card"><div class="stat"><div class="stat__icon green">${UI.icon('absensi')}</div>
        <div><div style="margin-bottom:4px">${attBadge}</div><div class="stat__label">Status Kehadiran${c.checkIn ? ' · masuk ' + UI.fmtTime(c.checkIn) : ''}</div></div></div></div>
      ${card('sbar', 'blue', c.totalSbar, 'Laporan SBAR')}
      ${card('intervensi', 'green', c.totalIntervention, 'Dokumentasi Intervensi')}
      ${card('file', 'orange', c.pendingVerif, 'Menunggu Verifikasi')}
    </div>

    <div class="grid grid-4 mb-4">
      ${card('edit', 'red', c.needRevision, 'Perlu Revisi')}
      ${card('notifikasi', 'blue', c.unreadNotif, 'Notifikasi Baru')}
      ${card('penilaian', 'green', (c.lastScore != null ? c.lastScore : '—'), 'Nilai Kinerja Terakhir')}
      <div class="card"><div class="stat"><div class="stat__icon orange">${UI.icon('penilaian')}</div>
        <div><div style="margin-bottom:4px">${c.lastGrade ? UI.badge('reviewed').replace('Direview', c.lastGrade) : '<span class="text-muted">Belum dinilai</span>'}</div><div class="stat__label">Predikat Kinerja</div></div></div></div>
    </div>

    <div class="grid grid-2 mb-4">
      <div class="card">
        <div class="card__head"><div class="card__title">Aktivitas Dokumentasi (7 Hari)</div></div>
        <div class="chart-box sm"><canvas id="actChart"></canvas></div>
      </div>
      <div class="card">
        <div class="card__head"><div class="card__title">Perkembangan Nilai Kinerja</div></div>
        <div class="chart-box sm" id="perfWrap"><canvas id="perfChart"></canvas></div>
      </div>
    </div>

    <div class="card">
      <div class="card__head"><div class="card__title">Aksi Cepat</div></div>
      <div class="grid grid-4" style="gap:10px">
        <a class="btn btn-primary" href="/perawat/sbar.html">${UI.icon('plus')} Buat SBAR</a>
        <a class="btn btn-ghost" href="/perawat/intervensi.html">${UI.icon('intervensi')} Dokumentasi Intervensi</a>
        <a class="btn btn-ghost" href="/perawat/absensi.html">${UI.icon('absensi')} Absensi</a>
        <a class="btn btn-ghost" href="/perawat/keluhan.html">${UI.icon('keluhan')} Lapor Kendala</a>
      </div>
    </div>`;

  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  Chart.defaults.font.family = "'Inter', sans-serif"; Chart.defaults.color = css('--text-muted');
  const grid = css('--border');

  new Chart(document.getElementById('actChart'), {
    type: 'bar',
    data: { labels: data.charts.actTrend.map((d) => UI.fmtDate(d.day).replace(/ \d{4}$/, '')),
      datasets: [
        { label: 'SBAR', data: data.charts.actTrend.map((d) => d.sbar), backgroundColor: css('--primary'), borderRadius: 4 },
        { label: 'Intervensi', data: data.charts.actTrend.map((d) => d.intervensi), backgroundColor: css('--accent'), borderRadius: 4 },
      ] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: grid } }, x: { grid: { display: false } } } },
  });

  const perf = data.charts.perfTrend;
  if (perf.length) {
    new Chart(document.getElementById('perfChart'), {
      type: 'line',
      data: { labels: perf.map((p, i) => p.period_label || `#${i + 1}`),
        datasets: [{ label: 'Nilai', data: perf.map((p) => p.final_score), borderColor: css('--accent'),
          backgroundColor: 'rgba(22,163,74,.12)', fill: true, tension: 0.35, borderWidth: 2.5, pointRadius: 4 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, max: 100, grid: { color: grid } }, x: { grid: { display: false } } } },
    });
  } else {
    document.getElementById('perfWrap').innerHTML = UI.emptyState('Belum ada data penilaian kinerja.', 'penilaian');
  }
})();
