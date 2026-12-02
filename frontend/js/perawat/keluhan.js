/* Perawat — Keluhan & Kendala */
(async function () {
  const user = await Layout.init({ role: 'perawat', active: 'keluhan', title: 'Keluhan & Kendala', breadcrumb: 'Laporkan kendala kepada KARU' });
  if (!user) return;
  const content = document.getElementById('content');
  const CATS = [
    ['tenaga', 'Kekurangan Tenaga Perawat'], ['fasilitas', 'Kendala Fasilitas'], ['alat', 'Kekurangan Alat Kesehatan'],
    ['dokumentasi', 'Kendala Dokumentasi'], ['komunikasi', 'Masalah Komunikasi'], ['beban_kerja', 'Beban Kerja'],
    ['pelayanan', 'Kendala Pelayanan Pasien'], ['lainnya', 'Keluhan Lainnya'],
  ];
  const catLabel = (k) => (CATS.find((c) => c[0] === k) || [k, k])[1];

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Keluhan &amp; Kendala</h1><p>Sampaikan kendala yang Anda hadapi kepada Kepala Ruang dan pantau penanganannya.</p></div>
      <button class="btn btn-primary" id="newBtn">${UI.icon('plus')} Lapor Kendala</button>
    </div>
    <div id="list"><div class="spinner"></div></div>`;

  document.getElementById('newBtn').onclick = openForm;
  load();

  async function load() {
    const list = document.getElementById('list');
    const { data } = await API.get('/api/complaints/mine');
    if (!data.length) { list.innerHTML = UI.emptyState('Belum ada keluhan yang dilaporkan.', 'keluhan'); return; }
    list.innerHTML = `<div class="grid grid-2">${data.map((c) => `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
          <div><span class="badge badge-blue">${catLabel(c.category)}</span>
          <h3 style="font-size:16px;margin:8px 0 4px">${UI.escapeHtml(c.title)}</h3></div>${UI.badge(c.status)}</div>
        <div class="prose text-sm text-muted" style="margin:6px 0">${UI.escapeHtml(c.description)}</div>
        <div class="text-xs text-muted">${UI.fmtDateTime(c.created_at)} · Prioritas ${c.priority}</div>
        ${c.karu_response ? `<div class="card mt-4" style="background:var(--primary-50);padding:12px"><strong class="text-sm">Tanggapan KARU:</strong><div class="prose text-sm">${UI.escapeHtml(c.karu_response)}</div></div>` : ''}
      </div>`).join('')}</div>`;
  }

  function openForm() {
    const opts = CATS.map((c) => `<option value="${c[0]}">${c[1]}</option>`).join('');
    const o = UI.modal({ title: 'Laporkan Kendala', body: `
      <div class="form-row">
        <div class="field"><label>Kategori *</label><select class="select" id="c_cat">${opts}</select></div>
        <div class="field"><label>Prioritas</label><select class="select" id="c_pri"><option value="rendah">Rendah</option><option value="sedang" selected>Sedang</option><option value="tinggi">Tinggi</option></select></div>
      </div>
      <div class="field"><label>Judul *</label><input class="input" id="c_title" placeholder="Ringkasan singkat kendala" /></div>
      <div class="field"><label>Penjelasan *</label><textarea class="textarea" id="c_desc" placeholder="Jelaskan kendala yang Anda hadapi secara rinci..."></textarea></div>
      <div class="field"><label>Tautan Bukti (opsional)</label><input class="input" id="c_img" placeholder="URL gambar bukti (jika ada)" /></div>`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Batal</button><button class="btn btn-primary" id="c_save">Kirim</button>` });
    o.querySelector('#c_save').onclick = async () => {
      const body = { category: o.querySelector('#c_cat').value, priority: o.querySelector('#c_pri').value,
        title: o.querySelector('#c_title').value.trim(), description: o.querySelector('#c_desc').value.trim(), image_url: o.querySelector('#c_img').value.trim() || null };
      if (!body.title) { UI.toast('Judul wajib diisi.', 'error'); return; }
      if (body.description.length < 10) { UI.toast('Penjelasan minimal 10 karakter.', 'error'); return; }
      try { await API.post('/api/complaints', body); UI.closeModal(); UI.toast('Keluhan terkirim.', 'success'); load(); }
      catch (e) { UI.toast(e.message, 'error'); }
    };
  }
})();
