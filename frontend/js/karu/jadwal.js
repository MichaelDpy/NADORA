/* KARU — Manajemen Jadwal Dinas */
(async function () {
  const user = await Layout.init({ role: 'karu', active: 'jadwal', title: 'Manajemen Jadwal', breadcrumb: 'Pengaturan jadwal dinas perawat' });
  if (!user) return;
  const content = document.getElementById('content');
  let nurses = [];

  const monday = startOfWeek();
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Manajemen Jadwal Dinas</h1><p>Atur shift pagi, siang, dan malam. Sistem mendeteksi jadwal bentrok otomatis.</p></div>
      <button class="btn btn-primary" id="addBtn">${UI.icon('plus')} Tambah Jadwal</button>
    </div>
    <div class="grid grid-2 mb-4" style="grid-template-columns:1fr 1.4fr">
      <div class="card">
        <div class="card__head"><div class="card__title">Distribusi Shift</div><input class="input" type="date" id="distDate" style="width:auto"/></div>
        <div id="dist"></div>
      </div>
      <div class="card">
        <div class="card__head"><div class="card__title">Permohonan Tukar Jadwal</div></div>
        <div id="swaps" style="max-height:220px;overflow:auto"></div>
      </div>
    </div>
    <div class="card">
      <div class="toolbar">
        <label class="text-sm">Dari <input class="input" type="date" id="from" value="${monday}" style="width:auto"/></label>
        <label class="text-sm">Sampai <input class="input" type="date" id="to" value="${addDays(monday, 6)}" style="width:auto"/></label>
        <select class="select" id="nurseFilter"><option value="">Semua Perawat</option></select>
      </div>
      <div id="list"><div class="spinner"></div></div>
    </div>`;

  try { nurses = (await API.get('/api/nurses')).data; } catch (_) {}
  document.getElementById('nurseFilter').innerHTML = '<option value="">Semua Perawat</option>' +
    nurses.map((n) => `<option value="${n.id}">${UI.escapeHtml(n.full_name)}</option>`).join('');
  document.getElementById('distDate').value = new Date().toISOString().slice(0, 10);
  document.getElementById('addBtn').onclick = () => openForm();
  document.getElementById('distDate').onchange = loadDist;
  ['from', 'to', 'nurseFilter'].forEach((id) => document.getElementById(id).onchange = load);

  load(); loadDist(); loadSwaps();

  async function load() {
    const list = document.getElementById('list');
    const q = new URLSearchParams({ from: document.getElementById('from').value, to: document.getElementById('to').value });
    const n = document.getElementById('nurseFilter').value; if (n) q.set('nurse_id', n);
    list.innerHTML = UI.spinner();
    try {
      const { data } = await API.get('/api/schedules?' + q.toString());
      if (!data.length) { list.innerHTML = UI.emptyState('Belum ada jadwal pada rentang ini.', 'jadwal'); return; }
      list.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>Tanggal</th><th>Perawat</th><th>Shift</th><th>Catatan</th><th></th></tr></thead>
        <tbody>${data.map((r) => `<tr>
          <td>${UI.fmtDate(r.work_date)}</td><td><strong>${UI.escapeHtml(r.nurse_name)}</strong></td>
          <td>${UI.badge(r.shift)}</td><td class="text-sm text-muted">${UI.escapeHtml(r.note || '-')}</td>
          <td class="text-right" style="white-space:nowrap">
            <button class="btn btn-sm btn-ghost" data-edit="${r.id}" data-nurse="${r.nurse_id}" data-date="${r.work_date}" data-shift="${r.shift}" data-note="${UI.escapeHtml(r.note || '')}">${UI.icon('edit')}</button>
            <button class="btn btn-sm btn-ghost" data-del="${r.id}">${UI.icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>`;
      list.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => openForm(b.dataset));
      list.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => del(b.dataset.del));
    } catch (e) { list.innerHTML = UI.emptyState('Gagal memuat: ' + e.message); }
  }

  async function loadDist() {
    const date = document.getElementById('distDate').value;
    const { data } = await API.get('/api/schedules/distribution?date=' + date);
    const bar = (label, val, color) => `<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between" class="text-sm"><span>${label}</span><strong>${val} perawat</strong></div>
      <div style="height:8px;background:var(--muted-soft);border-radius:4px;margin-top:4px"><div style="height:100%;width:${Math.min(val * 25, 100)}%;background:${color};border-radius:4px"></div></div></div>`;
    document.getElementById('dist').innerHTML = bar('Pagi', data.pagi, 'var(--primary)') + bar('Siang', data.siang, 'var(--warning)') +
      bar('Malam', data.malam, 'var(--secondary)') + bar('Libur', data.libur, 'var(--text-muted)');
  }

  async function loadSwaps() {
    const el = document.getElementById('swaps');
    const { data } = await API.get('/api/schedules/swaps');
    if (!data.length) { el.innerHTML = UI.emptyState('Tidak ada permohonan.', 'inbox'); return; }
    el.innerHTML = data.map((s) => `<div style="padding:10px 0;border-bottom:1px solid var(--border)">
      <div style="display:flex;justify-content:space-between;align-items:center"><strong class="text-sm">${UI.escapeHtml(s.nurse_name)}</strong>${UI.badge(s.status)}</div>
      <div class="text-sm text-muted">${UI.escapeHtml(s.reason)}</div>
      ${s.status === 'diajukan' ? `<div class="flex gap-2 mt-4"><button class="btn btn-sm btn-success" data-ok="${s.id}">Setujui</button><button class="btn btn-sm btn-ghost" data-no="${s.id}">Tolak</button></div>` : ''}</div>`).join('');
    el.querySelectorAll('[data-ok]').forEach((b) => b.onclick = () => handleSwap(b.dataset.ok, 'disetujui'));
    el.querySelectorAll('[data-no]').forEach((b) => b.onclick = () => handleSwap(b.dataset.no, 'ditolak'));
  }
  async function handleSwap(id, decision) {
    try { await API.post('/api/schedules/swaps/' + id + '/handle', { decision }); UI.toast('Permohonan ' + decision + '.', 'success'); loadSwaps(); }
    catch (e) { UI.toast(e.message, 'error'); }
  }

  function openForm(d) {
    const edit = d && d.edit;
    const popt = nurses.map((n) => `<option value="${n.id}">${UI.escapeHtml(n.full_name)}</option>`).join('');
    const o = UI.modal({ title: edit ? 'Edit Jadwal' : 'Tambah Jadwal Dinas', body: `
      <div class="field"><label>Perawat *</label><select class="select" id="s_nurse" ${edit ? 'disabled' : ''}><option value="">— Pilih —</option>${popt}</select></div>
      <div class="form-row">
        <div class="field"><label>Tanggal *</label><input class="input" type="date" id="s_date" /></div>
        <div class="field"><label>Shift *</label><select class="select" id="s_shift"><option value="pagi">Pagi</option><option value="siang">Siang</option><option value="malam">Malam</option><option value="libur">Libur</option></select></div>
      </div>
      <div class="field"><label>Catatan</label><input class="input" id="s_note" /></div>`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Batal</button><button class="btn btn-primary" id="s_save">Simpan</button>` });
    if (edit) { o.querySelector('#s_nurse').value = d.nurse; o.querySelector('#s_date').value = d.date; o.querySelector('#s_shift').value = d.shift; o.querySelector('#s_note').value = d.note; }
    o.querySelector('#s_save').onclick = async () => {
      const body = { nurse_id: o.querySelector('#s_nurse').value, work_date: o.querySelector('#s_date').value,
        shift: o.querySelector('#s_shift').value, note: o.querySelector('#s_note').value.trim() };
      if (!body.nurse_id || !body.work_date) { UI.toast('Perawat dan tanggal wajib diisi.', 'error'); return; }
      try {
        if (edit) await API.put('/api/schedules/' + d.edit, { shift: body.shift, note: body.note, work_date: body.work_date });
        else await API.post('/api/schedules', body);
        UI.closeModal(); UI.toast('Jadwal tersimpan.', 'success'); load(); loadDist();
      } catch (e) { UI.toast(e.message, 'error'); }
    };
  }

  async function del(id) {
    if (!(await UI.confirmDialog('Hapus jadwal ini?'))) return;
    try { await API.del('/api/schedules/' + id); UI.toast('Jadwal dihapus.', 'success'); load(); loadDist(); }
    catch (e) { UI.toast(e.message, 'error'); }
  }

  function startOfWeek() { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); return d.toISOString().slice(0, 10); }
  function addDays(s, n) { const d = new Date(s); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
})();
