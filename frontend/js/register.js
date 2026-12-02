/* Logika halaman daftar akun. */
(function () {
  document.documentElement.setAttribute('data-theme', localStorage.getItem('nc-theme') || 'light');

  const form = document.getElementById('registerForm');
  const alertBox = document.getElementById('alert');
  const alertMsg = document.getElementById('alertMsg');
  const btn = document.getElementById('submitBtn');
  const pass = document.getElementById('password');
  const toggle = document.getElementById('togglePass');
  const unitSel = document.getElementById('unit');

  // Jika sudah login, langsung ke dashboard.
  API.get('/api/auth/me').then(({ user }) => {
    if (user) window.location.href = user.role === 'karu' ? '/karu/dashboard.html' : '/perawat/dashboard.html';
  }).catch(() => {});

  // Muat daftar unit/ruangan.
  API.get('/api/auth/units').then(({ data }) => {
    if (!data || !data.length) {
      unitSel.innerHTML = '<option value="">Belum ada unit tersedia</option>';
      return;
    }
    unitSel.innerHTML = '<option value="">— Pilih unit —</option>' +
      data.map((u) => `<option value="${esc(u.unit)}">${esc(u.unit)}${u.karu_name ? ' · KARU: ' + esc(u.karu_name) : ''}</option>`).join('');
  }).catch(() => { unitSel.innerHTML = '<option value="">Gagal memuat unit</option>'; });

  toggle.addEventListener('click', () => {
    const show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
  });

  function showError(msg) { alertMsg.textContent = msg; alertBox.classList.add('show'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.classList.remove('show');
    const full_name = document.getElementById('full_name').value.trim();
    const username = document.getElementById('username').value.trim().toLowerCase();
    const unit = unitSel.value;
    const password = pass.value;
    const confirm = document.getElementById('confirm').value;

    if (!full_name || full_name.length < 3) return showError('Nama lengkap minimal 3 karakter.');
    if (!/^[a-z0-9_.]{4,30}$/.test(username)) return showError('ID pengguna 4–30 karakter: huruf kecil, angka, titik, atau garis bawah.');
    if (!unit) return showError('Pilih unit/ruangan terlebih dahulu.');
    if (password.length < 6) return showError('Password minimal 6 karakter.');
    if (password !== confirm) return showError('Konfirmasi password tidak cocok.');

    btn.disabled = true;
    btn.textContent = 'Memproses…';
    try {
      await API.ensureCsrf();
      await API.post('/api/auth/register', { full_name, username, password, unit });
      btn.textContent = 'Berhasil! Mengalihkan…';
      UI.toast('Pendaftaran berhasil. Silakan login.', 'success');
      setTimeout(() => { window.location.href = '/login.html'; }, 1200);
    } catch (err) {
      showError(err.message || 'Gagal mendaftar. Coba lagi.');
      btn.disabled = false;
      btn.textContent = 'Daftar';
    }
  });
})();
