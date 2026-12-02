/* KARU — Penilaian Kinerja Perawat */
(async function () {
  const user = await Layout.init({ role: 'karu', active: 'penilaian', title: 'Penilaian Kinerja', breadcrumb: 'Evaluasi kinerja perawat' });
  if (!user) return;
  const content = document.getElementById('content');
  let nurses = [], aspects = [];

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Penilaian Kinerja Perawat</h1><p>Nilai 9 aspek kinerja (skala 1–5). Skor akhir dihitung otomatis berdasarkan bobot aspek.</p></div>
      <button class="btn btn-primary" id="newBtn">${UI.icon('plus')} Beri Penilaian</button>
    </div>
    <div class="card">
      <div class="card__head"><div class="card__title">Riwayat Penilaian per Perawat</div>
        <select class="select" id="nurseSel" style="width:auto"><option value="">— Pilih perawat —</option></select></div>
      <div id="history">${UI.emptyState('Pilih perawat untuk melihat riwayat penilaian.', 'penilaian')}</div>
    </div>`;

  [nurses, aspects] = await Promise.all([
    API.get('/api/nurses').then((r) => r.data).catch(() => []),
    API.get('/api/assessments/config').then((r) => r.aspects).catch(() => []),
  ]);
  const nopt = nurses.map((n) => `<option value="${n.id}">${UI.escapeHtml(n.full_name)}</option>`).join('');
  document.getElementById('nurseSel').innerHTML = '<option value="">— Pilih perawat —</option>' + nopt;
  document.getElementById('nurseSel').onchange = (e) => loadHistory(e.target.value);
  document.getElementById('newBtn').onclick = () => openForm();

  async function loadHistory(nurseId) {
    const el = document.getElementById('history');
    if (!nurseId) { el.innerHTML = UI.emptyState('Pilih perawat untuk melihat riwayat.', 'penilaian'); return; }
    el.innerHTML = UI.spinner();
    const { data } = await API.get('/api/assessments/nurse/' + nurseId);
    if (!data.length) { el.innerHTML = UI.emptyState('Belum ada penilaian untuk perawat ini.', 'penilaian'); return; }
    el.innerHTML = `<div class="chart-box sm mb-4"><canvas id="hChart"></canvas></div>
      <div class="table-wrap"><table class="table">
      <thead><tr><th>Periode</th><th>Skor Akhir</th><th>Predikat</th><th>Tanggal</th><th></th></tr></thead>
      <tbody>${data.map((a) => `<tr>
        <td>${UI.escapeHtml(a.period_label || '-')}</td>
        <td><strong style="font-size:15px">${a.final_score}</strong></td>
        <td>${gradeBadge(a.grade)}</td><td class="text-sm">${UI.fmtDate(a.created_at)}</td>
        <td class="text-right"><button class="btn btn-sm btn-ghost" data-view="${a.id}">Detail</button></td></tr>`).join('')}</tbody></table></div>`;
    el.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => viewDetail(b.dataset.view));
    const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    const asc = [...data].reverse();
    new Chart(document.getElementById('hChart'), {
      type: 'line', data: { labels: asc.map((a, i) => a.period_label || `#${i + 1}`),
        datasets: [{ data: asc.map((a) => a.final_score), borderColor: css('--primary'), backgroundColor: 'rgba(2,132,199,.12)', fill: true, tension: 0.35, borderWidth: 2.5, pointRadius: 4 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, max: 100 } } } });
  }

  async function viewDetail(id) {
    const { data: a } = await API.get('/api/assessments/' + id);
    UI.modal({ title: 'Detail Penilaian — ' + UI.escapeHtml(a.nurse_name), size: 'lg', body: `
      <div class="flex items-center gap-3 mb-4">
        <div style="text-align:center;padding:14px 20px;background:var(--primary-50);border-radius:12px">
          <div style="font-family:var(--font-head);font-size:34px;font-weight:700;color:var(--primary-700)">${a.final_score}</div>
          <div class="text-sm">${gradeBadge(a.grade)}</div></div>
        <div><div class="text-sm text-muted">Periode</div><strong>${UI.escapeHtml(a.period_label || '-')}</strong>
        <div class="text-sm text-muted mt-4">Penilai</div><div class="text-sm">${UI.escapeHtml(a.assessor_name || '-')}</div></div>
      </div>
      <div class="table-wrap mb-4"><table class="table"><thead><tr><th>Aspek</th><th>Skor</th><th>Bobot</th></tr></thead>
        <tbody>${a.details.map((d) => `<tr><td>${UI.escapeHtml(d.aspect_label)}</td><td><strong>${d.score}</strong>/5</td><td>${d.weight}%</td></tr>`).join('')}</tbody></table></div>
      ${a.evaluation_note ? `<div class="mb-2"><strong>Catatan Evaluasi:</strong><div class="prose">${UI.escapeHtml(a.evaluation_note)}</div></div>` : ''}
      ${a.recommendation ? `<div class="card" style="background:var(--accent-soft)"><strong>Rekomendasi Perbaikan:</strong><div class="prose">${UI.escapeHtml(a.recommendation)}</div></div>` : ''}`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Tutup</button>` });
  }

  function openForm() {
    const nopt2 = nurses.map((n) => `<option value="${n.id}">${UI.escapeHtml(n.full_name)}</option>`).join('');
    const aspectRows = aspects.map((a) => `
      <tr>
        <td>${UI.escapeHtml(a.label)}<div class="text-xs text-muted">Bobot ${a.weight}%</div></td>
        <td style="width:220px">
          <div class="rating" data-key="${a.key}" data-weight="${a.weight}" data-label="${UI.escapeHtml(a.label)}">
            ${[1, 2, 3, 4, 5].map((v) => `<button type="button" class="rate-btn" data-v="${v}">${v}</button>`).join('')}
          </div>
        </td>
      </tr>`).join('');

    const o = UI.modal({ title: 'Beri Penilaian Kinerja', size: 'lg', body: `
      <style>
        .rating{display:flex;gap:6px}
        .rate-btn{width:36px;height:36px;border:1.5px solid var(--border);background:var(--surface);border-radius:8px;cursor:pointer;font-weight:600;color:var(--text-muted);transition:var(--transition)}
        .rate-btn:hover{border-color:var(--primary)}
        .rate-btn.on{background:var(--primary);color:#fff;border-color:var(--primary)}
      </style>
      <div class="form-row">
        <div class="field"><label>Perawat *</label><select class="select" id="a_nurse"><option value="">— Pilih —</option>${nopt2}</select></div>
        <div class="field"><label>Periode</label><input class="input" id="a_period" placeholder="Mis. November 2026" /></div>
      </div>
      <div class="table-wrap mb-4"><table class="table"><thead><tr><th>Aspek Penilaian</th><th>Skor (1–5)</th></tr></thead><tbody>${aspectRows}</tbody></table></div>
      <div class="card" style="background:var(--primary-50);text-align:center;margin-bottom:16px">
        <div class="text-sm text-muted">Skor Akhir (otomatis)</div>
        <div style="font-family:var(--font-head);font-size:32px;font-weight:700;color:var(--primary-700)" id="liveScore">—</div>
        <div id="liveGrade"></div>
      </div>
      <div class="field"><label>Catatan Evaluasi</label><textarea class="textarea" id="a_note" placeholder="Hasil evaluasi menyeluruh atas kinerja perawat..."></textarea></div>
      <div class="field"><label>Rekomendasi Perbaikan</label><textarea class="textarea" id="a_reco" placeholder="Saran konkret untuk peningkatan kinerja..."></textarea></div>`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Batal</button><button class="btn btn-primary" id="a_save">${UI.icon('check')} Simpan Penilaian</button>` });

    o.querySelectorAll('.rating').forEach((r) => r.querySelectorAll('.rate-btn').forEach((b) => b.onclick = () => {
      r.querySelectorAll('.rate-btn').forEach((x) => x.classList.remove('on'));
      for (const x of r.querySelectorAll('.rate-btn')) { x.classList.add('on'); if (x === b) break; }
      r.dataset.score = b.dataset.v; updateScore(o);
    }));
    o.querySelector('#a_save').onclick = () => save(o);
  }

  function collect(o) {
    const details = [];
    o.querySelectorAll('.rating').forEach((r) => { if (r.dataset.score) details.push({ aspect_key: r.dataset.key, aspect_label: r.dataset.label, weight: Number(r.dataset.weight), score: Number(r.dataset.score) }); });
    return details;
  }
  function updateScore(o) {
    const details = collect(o);
    if (details.length !== aspects.length) { o.querySelector('#liveScore').textContent = '—'; o.querySelector('#liveGrade').innerHTML = '<span class="text-sm text-muted">Lengkapi semua aspek</span>'; return; }
    let t = 0, w = 0; details.forEach((d) => { t += (d.score / 5) * d.weight; w += d.weight; });
    const final = Math.round((t / w) * 100 * 100) / 100;
    o.querySelector('#liveScore').textContent = final;
    o.querySelector('#liveGrade').innerHTML = gradeBadge(grade(final));
  }

  async function save(o) {
    const nurse_id = o.querySelector('#a_nurse').value;
    const details = collect(o);
    if (!nurse_id) { UI.toast('Pilih perawat terlebih dahulu.', 'error'); return; }
    if (details.length !== aspects.length) { UI.toast('Semua aspek wajib dinilai.', 'error'); return; }
    try {
      const res = await API.post('/api/assessments', {
        nurse_id, period_label: o.querySelector('#a_period').value.trim(),
        evaluation_note: o.querySelector('#a_note').value.trim(), recommendation: o.querySelector('#a_reco').value.trim(), details,
      });
      UI.closeModal();
      UI.toast(`Penilaian tersimpan. Skor ${res.final_score} (${res.grade}).`, 'success');
      document.getElementById('nurseSel').value = nurse_id; loadHistory(nurse_id);
    } catch (e) { UI.toast(e.message, 'error'); }
  }

  function grade(s) { return s >= 90 ? 'Sangat Baik' : s >= 80 ? 'Baik' : s >= 70 ? 'Cukup' : s >= 60 ? 'Kurang' : 'Perlu Pembinaan'; }
  function gradeBadge(g) {
    const map = { 'Sangat Baik': 'badge-green', 'Baik': 'badge-blue', 'Cukup': 'badge-orange', 'Kurang': 'badge-red', 'Perlu Pembinaan': 'badge-gray' };
    return `<span class="badge ${map[g] || 'badge-gray'}">${UI.escapeHtml(g || '-')}</span>`;
  }
})();
