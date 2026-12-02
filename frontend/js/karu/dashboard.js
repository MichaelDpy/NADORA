/* Dashboard Kepala Ruang */
(async function () {
  const user = await Layout.init({ role: 'karu', active: 'dashboard', title: 'Dashboard Kepala Ruang', breadcrumb: 'Ringkasan supervisi & kinerja' });
  if (!user) return;
  const content = document.getElementById('content');

  let data;
  try {
    data = await API.get('/api/dashboard/karu');
  } catch (e) {
    content.innerHTML = UI.emptyState('Gagal memuat data: ' + e.message, 'info');
    return;
  }
  const c = data.cards;

  const card = (icon, color, value, label) => `
    <div class="card"><div class="stat">
      <div class="stat__icon ${color}">${UI.icon(icon)}</div>
      <div><div class="stat__value">${value}</div><div class="stat__label">${label}</div></div>
    </div></div>`;

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Selamat datang, ${UI.escapeHtml(shortName(user.full_name))}</h1>
      <p>Pusat kendali supervisi perawat — ${UI.escapeHtml(user.unit || '')} · ${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
    </div>

    <div class="grid grid-4 mb-4">
      ${card('users', 'blue', c.totalNurses, 'Total Perawat')}
      ${card('clock', 'green', c.onDutyToday, 'Bertugas Hari Ini')}
      ${card('absensi', 'orange', c.notCheckedIn, 'Belum Absensi')}
      ${card('file', 'blue', c.pendingVerif, 'Menunggu Verifikasi')}
    </div>
    <div class="grid grid-4 mb-4">
      ${card('sbar', 'blue', c.totalSbar, 'Total Laporan SBAR')}
      ${card('intervensi', 'green', c.totalIntervention, 'Dokumentasi Intervensi')}
      ${card('keluhan', 'red', c.openComplaints, 'Keluhan Aktif')}
      ${card('penilaian', 'orange', (c.avgPerformance || 0), 'Rata-rata Kinerja')}
    </div>

    <div class="grid grid-2 mb-4" style="grid-template-columns: 1.6fr 1fr">
      <div class="card">
        <div class="card__head"><div class="card__title">Tren Dokumentasi (7 Hari Terakhir)</div></div>
        <div class="chart-box"><canvas id="trendChart"></canvas></div>
      </div>
      <div class="card">
        <div class="card__head"><div class="card__title">Distribusi Kehadiran Bulan Ini</div></div>
        <div class="chart-box"><canvas id="attChart"></canvas></div>
      </div>
    </div>

    <div class="grid grid-2" style="grid-template-columns: 1fr 1.6fr">
      <div class="card">
        <div class="card__head"><div class="card__title">Predikat Kinerja Perawat</div></div>
        <div class="chart-box"><canvas id="gradeChart"></canvas></div>
      </div>
      <div class="card">
        <div class="card__head"><div class="card__title">Aksi Cepat</div></div>
        <div class="grid grid-2" style="gap:10px">
          <a class="btn btn-ghost" href="/karu/sbar.html">${UI.icon('sbar')} Monitoring SBAR</a>
          <a class="btn btn-ghost" href="/karu/intervensi.html">${UI.icon('intervensi')} Monitoring Intervensi</a>
          <a class="btn btn-ghost" href="/karu/penilaian.html">${UI.icon('penilaian')} Nilai Kinerja</a>
          <a class="btn btn-ghost" href="/karu/absensi.html">${UI.icon('absensi')} Cek Absensi</a>
          <a class="btn btn-ghost" href="/karu/jadwal.html">${UI.icon('jadwal')} Atur Jadwal</a>
          <a class="btn btn-ghost" href="/karu/keluhan.html">${UI.icon('keluhan')} Tangani Keluhan</a>
        </div>
      </div>
    </div>`;

  renderCharts(data.charts);

  function renderCharts(ch) {
    const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    const grid = css('--border');
    const tick = css('--text-muted');
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.color = tick;

    new Chart(document.getElementById('trendChart'), {
      type: 'line',
      data: {
        labels: ch.trend.map((d) => UI.fmtDate(d.day).replace(/ \d{4}$/, '')),
        datasets: [
          { label: 'SBAR', data: ch.trend.map((d) => d.sbar), borderColor: css('--primary'), backgroundColor: 'rgba(2,132,199,.12)', fill: true, tension: 0.35, borderWidth: 2.5, pointRadius: 3 },
          { label: 'Intervensi', data: ch.trend.map((d) => d.intervensi), borderColor: css('--accent'), backgroundColor: 'rgba(22,163,74,.10)', fill: true, tension: 0.35, borderWidth: 2.5, pointRadius: 3 },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: grid } }, x: { grid: { display: false } } } },
    });

    const att = ch.attendance;
    new Chart(document.getElementById('attChart'), {
      type: 'doughnut',
      data: {
        labels: ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpha'],
        datasets: [{ data: [att.hadir, att.terlambat, att.izin, att.sakit, att.alpha],
          backgroundColor: [css('--accent'), css('--warning'), css('--primary'), css('--secondary'), css('--danger')], borderWidth: 0 }],
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: '62%',
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, padding: 12 } } } },
    });

    const gradeColors = { 'Sangat Baik': css('--accent'), 'Baik': css('--primary'), 'Cukup': css('--warning'), 'Kurang': css('--danger'), 'Perlu Pembinaan': css('--text-muted') };
    const grades = ch.grades.length ? ch.grades : [{ grade: 'Belum ada', total: 0 }];
    new Chart(document.getElementById('gradeChart'), {
      type: 'bar',
      data: { labels: grades.map((g) => g.grade),
        datasets: [{ data: grades.map((g) => g.total), backgroundColor: grades.map((g) => gradeColors[g.grade] || css('--primary')), borderRadius: 6, barThickness: 34 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: grid } }, x: { grid: { display: false } } } },
    });
  }

  function shortName(n) { return (n || '').replace(/,.*$/, ''); }
})();
