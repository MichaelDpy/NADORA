/* Layout & guard bersama. Setiap halaman memanggil Layout.init(...). */
const Layout = (() => {
  const NAV = {
    karu: [
      { section: 'Utama' },
      { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: 'dashboard.html' },
      { section: 'Supervisi' },
      { key: 'dokumentasi', label: 'Dokumentasi Pasien', icon: 'pasien', href: 'dokumentasi.html' },
      { key: 'sbar', label: 'Monitoring SBAR', icon: 'sbar', href: 'sbar.html' },
      { key: 'intervensi', label: 'Monitoring Intervensi', icon: 'intervensi', href: 'intervensi.html' },
      { key: 'absensi', label: 'Monitoring Absensi', icon: 'absensi', href: 'absensi.html' },
      { key: 'jadwal', label: 'Manajemen Jadwal', icon: 'jadwal', href: 'jadwal.html' },
      { key: 'penilaian', label: 'Penilaian Kinerja', icon: 'penilaian', href: 'penilaian.html' },
      { key: 'keluhan', label: 'Keluhan & Kendala', icon: 'keluhan', href: 'keluhan.html' },
      { section: 'Lainnya' },
      { key: 'komunikasi', label: 'Komunikasi', icon: 'komunikasi', href: 'komunikasi.html' },
      { key: 'notifikasi', label: 'Notifikasi', icon: 'notifikasi', href: 'notifikasi.html' },
      { key: 'audit', label: 'Audit Trail', icon: 'audit', href: 'audit.html' },
    ],
    perawat: [
      { section: 'Utama' },
      { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: 'dashboard.html' },
      { section: 'Dokumentasi' },
      { key: 'sbar', label: 'Laporan SBAR', icon: 'sbar', href: 'sbar.html' },
      { key: 'intervensi', label: 'Intervensi Keperawatan', icon: 'intervensi', href: 'intervensi.html' },
      { key: 'dokumentasi', label: 'Dokumentasi Pasien', icon: 'pasien', href: 'dokumentasi.html' },
      { section: 'Aktivitas' },
      { key: 'absensi', label: 'Absensi', icon: 'absensi', href: 'absensi.html' },
      { key: 'jadwal', label: 'Jadwal Dinas', icon: 'jadwal', href: 'jadwal.html' },
      { key: 'keluhan', label: 'Keluhan & Kendala', icon: 'keluhan', href: 'keluhan.html' },
      { key: 'penilaian', label: 'Evaluasi Kinerja', icon: 'penilaian', href: 'penilaian.html' },
      { section: 'Lainnya' },
      { key: 'komunikasi', label: 'Komunikasi', icon: 'komunikasi', href: 'komunikasi.html' },
      { key: 'notifikasi', label: 'Notifikasi', icon: 'notifikasi', href: 'notifikasi.html' },
      { key: 'profil', label: 'Profil Saya', icon: 'profil', href: 'profil.html' },
    ],
  };

  let currentUser = null;

  async function init({ role, active, title, breadcrumb = '' }) {
    // Terapkan tema tersimpan.
    applyTheme(localStorage.getItem('nc-theme') || 'light');

    // Guard: pastikan login & peran sesuai.
    try {
      const { user } = await API.get('/api/auth/me');
      currentUser = user;
      if (user.role !== role) {
        window.location.href = user.role === 'karu' ? '/karu/dashboard.html' : '/perawat/dashboard.html';
        return null;
      }
    } catch (e) {
      window.location.href = '/login.html';
      return null;
    }

    renderSidebar(role, active);
    renderTopbar(title, breadcrumb);
    refreshNotifBadge();
    return currentUser;
  }

  function renderSidebar(role, active) {
    const items = NAV[role];
    const roleLabel = role === 'karu' ? 'Kepala Ruang' : 'Perawat Pelaksana';
    let html = `
      <div class="sidebar__brand">
        <div class="sidebar__logo">${UI.icon('heart')}</div>
        <div>
          <div class="sidebar__title">NADORA</div>
          <div class="sidebar__subtitle">Nursing Assessment, Documentation, and Responsive Action</div>
        </div>
      </div>
      <div class="sidebar__role">${UI.icon(role === 'karu' ? 'monitoring' : 'profil')}<span>${roleLabel} · ${UI.escapeHtml(currentUser.unit || '')}</span></div>
      <ul class="nav">`;
    items.forEach((it) => {
      if (it.section) { html += `<li class="nav__section">${it.section}</li>`; return; }
      const isActive = it.key === active ? ' active' : '';
      const badge = it.key === 'notifikasi' ? '<span class="nav__badge" id="navNotifBadge" hidden>0</span>' : '';
      html += `<li><a class="nav__link${isActive}" href="/${role}/${it.href}">${UI.icon(it.icon, 'nav__icon')}<span>${it.label}</span>${badge}</a></li>`;
    });
    html += `</ul>
      <div style="padding:0 12px 16px">
        <a class="nav__link" href="#" id="logoutBtn">${UI.icon('logout', 'nav__icon')}<span>Keluar</span></a>
      </div>`;
    const sb = document.getElementById('sidebar');
    sb.className = 'sidebar';
    sb.innerHTML = html;
    document.getElementById('logoutBtn').onclick = logout;
  }

  function renderTopbar(title, breadcrumb) {
    const tb = document.getElementById('topbar');
    tb.innerHTML = `
      <button class="topbar__menu" id="menuToggle" aria-label="Menu">${UI.icon('menu')}</button>
      <div>
        <div class="topbar__title">${UI.escapeHtml(title)}</div>
        ${breadcrumb ? `<div class="topbar__crumb">${UI.escapeHtml(breadcrumb)}</div>` : ''}
      </div>
      <div class="topbar__spacer"></div>
      <button class="topbar__action" id="themeToggle" aria-label="Ganti tema" title="Ganti tema">${UI.icon('moon')}</button>
      <button class="topbar__action" id="notifBtn" aria-label="Notifikasi" title="Notifikasi">${UI.icon('bell')}<span class="dot" id="notifDot" hidden></span></button>
      <div class="topbar__user" id="userMenu">
        <div class="avatar">${UI.initials(currentUser.full_name)}</div>
        <div>
          <div class="topbar__user-name">${UI.escapeHtml(shortName(currentUser.full_name))}</div>
          <div class="topbar__user-role">${currentUser.role === 'karu' ? 'Kepala Ruang' : 'Perawat'}</div>
        </div>
      </div>`;

    // Drawer mobile
    const sidebar = document.getElementById('sidebar');
    let scrim = document.querySelector('.scrim');
    if (!scrim) { scrim = document.createElement('div'); scrim.className = 'scrim'; document.body.appendChild(scrim); }
    document.getElementById('menuToggle').onclick = () => { sidebar.classList.add('open'); scrim.classList.add('open'); };
    scrim.onclick = () => { sidebar.classList.remove('open'); scrim.classList.remove('open'); };

    document.getElementById('themeToggle').onclick = toggleTheme;
    document.getElementById('notifBtn').onclick = () => { window.location.href = `/${currentUser.role}/notifikasi.html`; };
    document.getElementById('userMenu').onclick = () => {
      window.location.href = currentUser.role === 'perawat' ? '/perawat/profil.html' : '/karu/dashboard.html';
    };
  }

  function shortName(name) {
    if (!name) return '';
    return name.length > 22 ? name.slice(0, 22) + '…' : name;
  }

  async function refreshNotifBadge() {
    try {
      const { count } = await API.get('/api/notifications/unread-count');
      const dot = document.getElementById('notifDot');
      const navBadge = document.getElementById('navNotifBadge');
      if (count > 0) {
        if (dot) dot.hidden = false;
        if (navBadge) { navBadge.hidden = false; navBadge.textContent = count; }
      } else {
        if (dot) dot.hidden = true;
        if (navBadge) navBadge.hidden = true;
      }
    } catch (_) { /* abaikan */ }
  }

  async function logout(e) {
    if (e) e.preventDefault();
    try { await API.post('/api/auth/logout'); } catch (_) {}
    window.location.href = '/login.html';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }
  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(cur);
    localStorage.setItem('nc-theme', cur);
  }

  return { init, refreshNotifBadge, user: () => currentUser };
})();
