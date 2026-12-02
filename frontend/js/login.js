/* Logika halaman login. */
(function () {
  // Terapkan tema tersimpan agar konsisten.
  document.documentElement.setAttribute('data-theme', localStorage.getItem('nc-theme') || 'light');

  const form = document.getElementById('loginForm');
  const alertBox = document.getElementById('loginAlert');
  const alertMsg = document.getElementById('loginAlertMsg');
  const btn = document.getElementById('loginBtn');
  const toggle = document.getElementById('togglePass');
  const passInput = document.getElementById('password');

  // Jika sudah login, arahkan langsung.
  API.get('/api/auth/me').then(({ user }) => {
    if (user) window.location.href = user.role === 'karu' ? '/karu/dashboard.html' : '/perawat/dashboard.html';
  }).catch(() => { /* belum login, tetap di halaman */ });

  toggle.addEventListener('click', () => {
    const show = passInput.type === 'password';
    passInput.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
    toggle.innerHTML = show
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c6.5 0 10 7 10 7a18 18 0 0 1-3 3.9M6.6 6.6A18 18 0 0 0 2 11s3.5 7 10 7a10.9 10.9 0 0 0 3.1-.4M3 3l18 18"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
  });

  function showError(msg) {
    alertMsg.textContent = msg;
    alertBox.classList.add('show');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.classList.remove('show');
    const username = document.getElementById('username').value.trim();
    const password = passInput.value;

    if (!username || !password) { showError('ID pengguna dan password wajib diisi.'); return; }

    btn.disabled = true;
    btn.textContent = 'Memproses...';
    try {
      await API.ensureCsrf();
      const res = await API.post('/api/auth/login', { username, password });
      btn.textContent = 'Berhasil! Mengalihkan...';
      window.location.href = res.redirect;
    } catch (err) {
      showError(err.message || 'Gagal masuk. Coba lagi.');
      btn.disabled = false;
      btn.textContent = 'Masuk';
      passInput.select();
    }
  });
})();
