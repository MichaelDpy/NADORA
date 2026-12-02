/* KARU — Keluhan & Kendala */
(async function () {
  const user = await Layout.init({ role: 'karu', active: 'keluhan', title: 'Keluhan & Kendala', breadcrumb: 'Penanganan kendala perawat' });
  if (!user) return;
  const content = document.getElementById('content');
  const CATS = { tenaga: 'Kekurangan Tenaga', fasilitas: 'Fasilitas', alat: 'Alat Kesehatan', dokumentasi: 'Dokumentasi', komunikasi: 'Komunikasi', beban_kerja: 'Beban Kerja', pelayanan: 'Pelayanan Pasien', lainnya: 'Lainnya' };

  content.innerHTML = `
    <div class="page-head"><div><h1>Keluhan &amp; Kendala Perawat</h1><p>Baca, tanggapi, dan kelola status keluhan dari perawat di unit Anda.</p></div></div>
    <div class="toolbar">
      <select class="select" id="statusFilter"><option value="">Semua Status</option><option value="baru">Baru</option><option value="diproses">Diproses</option><option value="selesai">Selesai</option></select>
      <select class="select" id="catFilter"><option value="">Semua Kategori</option>${Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
    </div>
    <div id="list"><div class="spinner"></div></div>`;

  document.getElementById('statusFilter').onchange = load;
  document.getElementById('catFilter').onchange = load;
  load();

  async function load() {
    const list = document.getElementById('list');
    const q = new URLSearchParams();
    const s = document.getElementById('statusFilter').value; if (s) q.set('status', s);
    const c = document.getElementById('catFilter').value; if (c) q.set('category', c);
    list.innerHTML = UI.spinner();
    const { data } = await API.get('/api/complaints?' + q.toString());
    if (!data.length) { list.innerHTML = UI.emptyState('Tidak ada keluhan sesuai filter.', 'keluhan'); return; }
    list.innerHTML = `<div class="grid grid-2">${data.map((c) => `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
          <div><span class="badge badge-blue">${CATS[c.category] || c.category}</span> ${priBadge(c.priority)}
          <h3 style="font-size:16px;margin:8px 0 4px">${UI.escapeHtml(c.title)}</h3>
          <div class="text-xs text-muted">${UI.escapeHtml(c.nurse_name)} · ${UI.fmtDateTime(c.created_at)}</div></div>${UI.badge(c.status)}</div>
        <div class="prose text-sm" style="margin:8px 0">${UI.escapeHtml(c.description)}</div>
        ${c.karu_response ? `<div class="card" style="background:var(--primary-50);padding:10px"><strong class="text-sm">Tanggapan:</strong> <span class="text-sm">${UI.escapeHtml(c.karu_response)}</span></div>` : ''}
        <div class="flex gap-2 mt-4">
          ${c.status !== 'selesai' ? `<button class="btn btn-sm btn-primary" data-respond="${c.id}">Tanggapi</button>` : ''}
          <button class="btn btn-sm btn-ghost" data-del="${c.id}">${UI.icon('trash')} Hapus</button>
        </div>
      </div>`).join('')}</div>`;
    list.querySelectorAll('[data-respond]').forEach((b) => b.onclick = () => respond(b.dataset.respond));
    list.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => del(b.dataset.del));
  }

  async function del(id) {
    if (!(await UI.confirmDialog('Hapus keluhan ini?'))) return;
    try { await API.del('/api/complaints/' + id); UI.toast('Keluhan dihapus.', 'success'); load(); }
    catch (e) { UI.toast(e.message, 'error'); }
  }

  async function respond(id) {
    const { data: c } = await API.get('/api/complaints/' + id);
    const o = UI.modal({ title: 'Tanggapi Keluhan', body: `
      <div class="mb-4"><span class="badge badge-blue">${CATS[c.category] || c.category}</span>
      <h3 style="margin:8px 0 4px">${UI.escapeHtml(c.title)}</h3>
      <div class="prose text-sm text-muted">${UI.escapeHtml(c.description)}</div></div>
      <div class="field"><label>Tanggapan</label><textarea class="textarea" id="resp" placeholder="Tanggapan atau tindak lanjut...">${UI.escapeHtml(c.karu_response || '')}</textarea></div>
      <div class="field"><label>Ubah Status</label><select class="select" id="st"><option value="diproses">Diproses</option><option value="selesai">Selesai</option></select></div>`,
      footer: `<button class="btn btn-ghost" onclick="UI.closeModal()">Batal</button><button class="btn btn-primary" id="save">Simpan</button>` });
    o.querySelector('#st').value = c.status === 'selesai' ? 'selesai' : 'diproses';
    o.querySelector('#save').onclick = async () => {
      try { await API.post('/api/complaints/' + id + '/respond', { status: o.querySelector('#st').value, karu_response: o.querySelector('#resp').value.trim() });
        UI.closeModal(); UI.toast('Tanggapan tersimpan.', 'success'); load(); Layout.refreshNotifBadge(); }
      catch (e) { UI.toast(e.message, 'error'); }
    };
  }

  function priBadge(p) { const m = { rendah: 'badge-gray', sedang: 'badge-orange', tinggi: 'badge-red' }; return `<span class="badge ${m[p] || 'badge-gray'}">${p}</span>`; }
})();
