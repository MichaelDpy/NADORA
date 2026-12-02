/* Perawat — Profil Saya */
(async function () {
  const user = await Layout.init({ role: 'perawat', active: 'profil', title: 'Profil Saya', breadcrumb: 'Data pribadi & keamanan akun' });
  if (!user) return;
  const content = document.getElementById('content');

  const { data: p } = await API.get('/api/profile');

  content.innerHTML = `
    <div class="page-head"><div><h1>Profil Saya</h1><p>Kelola data pribadi dan kata sandi akun Anda.</p></div></div>
    <div class="grid grid-2" style="grid-template-columns:1fr 1.3fr;align-items:start">
      <div class="card" style="text-align:center">
        <div class="avatar" style="width:88px;height:88px;font-size:30px;margin:8px auto 14px">${UI.initials(p.full_name)}</div>
        <h2 style="font-size:19px">${UI.escapeHtml(p.full_name)}</h2>
        <div class="text-muted text-sm">${UI.escapeHtml(p.position || 'Perawat Pelaksana')}</div>
        <div class="divider"></div>
        <dl class="detail-grid" style="text-align:left">
          <dt>ID Pengguna</dt><dd>${UI.escapeHtml(p.username)}</dd>
          <dt>NIP</dt><dd>${UI.escapeHtml(p.nip || '-')}</dd>
          <dt>Unit</dt><dd>${UI.escapeHtml(p.unit || '-')}</dd>
          <dt>Bergabung</dt><dd>${p.join_date ? UI.fmtDate(p.join_date) : '-'}</dd>
        </dl>
      </div>
      <div>
        <div class="card mb-4">
          <div class="card__head"><div class="card__title">Data Pribadi</div></div>
          <form id="profForm">
            <div class="field"><label>Nama Lengkap *</label><input class="input" id="full_name" value="${UI.escapeHtml(p.full_name)}" /></div>
            <div class="form-row">
              <div class="field"><label>Email</label><input class="input" type="email" id="email" value="${UI.escapeHtml(p.email || '')}" /></div>
              <div class="field"><label>Telepon</label><input class="input" id="phone" value="${UI.escapeHtml(p.phone || '')}" /></div>
            </div>
            <button class="btn btn-primary" id="saveProf">Simpan Perubahan</button>
          </form>
        </div>
        <div class="card">
          <div class="card__head"><div class="card__title">Ubah Password</div></div>
          <form id="passForm">
            <div class="field"><label>Password Lama *</label>
              <div class="input-group"><input class="input" type="password" id="cur" style="padding-right:44px" /><button type="button" class="toggle-pass" id="eyeCur" aria-label="Tampilkan password"></button></div>
            </div>
            <div class="form-row">
              <div class="field"><label>Password Baru *</label>
                <div class="input-group"><input class="input" type="password" id="new1" style="padding-right:44px" /><button type="button" class="toggle-pass" id="eyeNew1" aria-label="Tampilkan password"></button></div>
              </div>
              <div class="field"><label>Konfirmasi *</label>
                <div class="input-group"><input class="input" type="password" id="new2" style="padding-right:44px" /><button type="button" class="toggle-pass" id="eyeNew2" aria-label="Tampilkan password"></button></div>
              </div>
            </div>
            <button class="btn btn-ghost" id="savePass">Ubah Password</button>
          </form>
        </div>
      </div>
    </div>`;

  UI.wireEye(document.getElementById('eyeCur'), document.getElementById('cur'));
  UI.wireEye(document.getElementById('eyeNew1'), document.getElementById('new1'));
  UI.wireEye(document.getElementById('eyeNew2'), document.getElementById('new2'));

  document.getElementById('saveProf').onclick = async (e) => {
    e.preventDefault();
    const body = { full_name: document.getElementById('full_name').value.trim(), email: document.getElementById('email').value.trim(), phone: document.getElementById('phone').value.trim() };
    if (!body.full_name) { UI.toast('Nama wajib diisi.', 'error'); return; }
    try { await API.put('/api/profile', body); UI.toast('Profil diperbarui.', 'success'); }
    catch (err) { UI.toast(err.message, 'error'); }
  };

  document.getElementById('savePass').onclick = async (e) => {
    e.preventDefault();
    const cur = document.getElementById('cur').value, n1 = document.getElementById('new1').value, n2 = document.getElementById('new2').value;
    if (n1.length < 6) { UI.toast('Password baru minimal 6 karakter.', 'error'); return; }
    if (n1 !== n2) { UI.toast('Konfirmasi password tidak cocok.', 'error'); return; }
    try { await API.post('/api/profile/change-password', { current_password: cur, new_password: n1 });
      UI.toast('Password berhasil diubah.', 'success'); document.getElementById('passForm').reset(); }
    catch (err) { UI.toast(err.message, 'error'); }
  };
})();
