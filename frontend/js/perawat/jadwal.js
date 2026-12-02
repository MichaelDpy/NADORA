/* Perawat — Jadwal Dinas */
(async function () {
  const user = await Layout.init({ role: 'perawat', active: 'jadwal', title: 'Jadwal Dinas', breadcrumb: 'Jadwal dinas pribadi' });
  if (!user) return;
  const content = document.getElementById('content');

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Jadwal Dinas Saya</h1><p>Lihat jadwal dinas Anda dan ajukan permohonan tukar jadwal kepada Kepala Ruang.</p></div>
      <button class="btn btn-primary" id="swapBtn">${UI.icon('edit')} Ajukan Tukar Jadwal</button>
    </div>
    <div class="grid grid-2 mb-4" style="grid-template-columns:1.6fr 1fr">
      <div class="card">
        <div class="card__head"><div class="card__title">Jadwal 14 Hari ke Depan</div></div>
        <div id="list"><div class="spinner"></div></div>
      </div>
      <div class="card">
        <div class="card__head"><div class="card__title">Status Permohonan Tukar</div></div>
        <div id="swaps"><div class="spinner"></div></div>
      </div>
    </div>`;

  document.getElementById('swapBtn').onclick = swapModal;
  load(); loadSwaps();

  async function load() {
    const from = new Date().toISOString().slice(0, 10);
    const to = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
    const list = document.getElementById('list');
    try {
      const { data } = await API.get(`/api/schedules/mine?from=${from}&to=${to}`);
      if (!data.length) { list.innerHTML = UI.emptyState('Belum ada jadwal dinas.', 'jadwal'); return; }
      list.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>Tanggal</th><th>Shift</th><th>Kepala Ruang</th><th>Catatan</th></tr></thead>
        <tbody>${data.map((r) => {
          const isToday = r.work_date === from;
          return `<tr${isToday ? ' style="background:var(--primary-50)"' : ''}>
            <td>${UI.fmtDate(r.work_date)}${isToday ? ' <span class="badge badge-blue">Hari ini</span>' : ''}</td>
            <td>${UI.badge(r.shift)}</td><td class="text-sm">${UI.escapeHtml(r.head_nurse_name || '-')}</td>
            <td class="text-sm text-muted">${UI.escapeHtml(r.note || '-')}</td></tr>`;
        }).join('')}</tbody></table></div>`;
    } catch (e) { list.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  async function loadSwaps() {
    const el = document.getElementById('swaps');
    try {
      const { data } = await API.get('/api/schedules/swaps');
      if (!data.length) { el.innerHTML = UI.emptyState('Belum ada permohonan.', 'inbox'); return; }
      el.innerHTML = data.map((s) => `<div style="padding:10px 0;border-bottom:1px solid var(--border)">
        <div style="display:flex;justify-content:space-between;align-items:center"><span class="text-sm text-muted">${UI.fmtDate(s.created_at)}</span>${UI.badge(s.status)}</div>
        <div class="text-sm">${UI.escapeHtml(s.reason)}</div>
        ${s.karu_note ? `<div class="text-xs text-muted mt-4">Catatan KARU: ${UI.escapeHtml(s.karu_note)}</div>` : ''}</div>`).join('');
    } catch (e) { el.innerHTML = UI.emptyState('Gagal memuat.'); }
  }

  function swapModal() {
    const o = UI.modal({ title: 'Ajukan Tukar Jadwal', body: `
      <div class="field"><label>Alasan Pertukaran *</label><textarea class="textarea" id="reason" placeholder="Jelaskan alasan permohonan tukar jadwal..."></textarea></div>
      <div class="form-row">
        <div class="field"><label>Tanggal yang Diinginkan</label><input class="input" type="date" id="ddate" /></div>
        <div class="field"><label>Shift yang Diinginkan</label><select class="select" id="dshift"><option value="">—</option><option value="pagi">Pagi</option><option value="siang">Siang</option><option value="malam">Malam</option><option value="libur">Libur</option></select></div>
      </div>
      <p class="text-sm text-muted">Permohonan akan ditinjau oleh Kepala Ruang. Anda tidak dapat mengubah jadwal secara langsung.</p>`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Batal</button><button class="btn btn-primary" id="sendSwap">Kirim Permohonan</button>` });
    o.querySelector('#sendSwap').onclick = async () => {
      const reason = o.querySelector('#reason').value.trim();
      if (reason.length < 5) { UI.toast('Alasan wajib diisi.', 'error'); return; }
      try {
        await API.post('/api/schedules/swap', { reason, desired_date: o.querySelector('#ddate').value || null, desired_shift: o.querySelector('#dshift').value || null });
        UI.closeModal(); UI.toast('Permohonan terkirim.', 'success'); loadSwaps();
      } catch (e) { UI.toast(e.message, 'error'); }
    };
  }
})();
