/* Komponen UI bersama: ikon SVG, toast, modal, format, helper. */
const UI = (() => {
  // --- Ikon SVG (Lucide-style, stroke) ---
  const ICONS = {
    dashboard: '<path d="M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z"/>',
    sbar: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
    intervensi: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    absensi: '<path d="M16 2v4M8 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="m9 16 2 2 4-4"/>',
    jadwal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
    penilaian: '<path d="m12 2 2.4 7.4H22l-6 4.6 2.3 7.4-6.3-4.6L5.7 21 8 14 2 9.4h7.6z"/>',
    keluhan: '<path d="M10.3 3.1 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.1a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    notifikasi: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    komunikasi: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    pasien: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    audit: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13l-4 4-2-2"/>',
    profil: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    monitoring: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c6.5 0 10 7 10 7a18 18 0 0 1-3 3.9M6.6 6.6A18 18 0 0 0 2 11s3.5 7 10 7a10.9 10.9 0 0 0 3.1-.4M3 3l18 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.5 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.5A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.5z"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
  };

  function icon(name, cls = '') {
    const path = ICONS[name] || ICONS.info;
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  // --- Toast ---
  function toast(message, type = 'info', timeout = 3500) {
    let stack = document.querySelector('.toast-stack');
    if (!stack) { stack = document.createElement('div'); stack.className = 'toast-stack'; document.body.appendChild(stack); }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `${icon(type === 'success' ? 'check' : type === 'error' ? 'close' : 'info', '')}<div class="toast__msg">${escapeHtml(message)}</div>`;
    el.querySelector('svg').style.cssText = 'width:18px;height:18px;flex-shrink:0;color:var(--' + (type === 'success' ? 'accent' : type === 'error' ? 'danger' : type === 'warning' ? 'warning' : 'primary') + ')';
    stack.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(20px)'; setTimeout(() => el.remove(), 250); }, timeout);
  }

  // --- Modal ---
  function modal({ title, body, footer = '', size = '' }) {
    closeModal();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay open';
    overlay.innerHTML = `
      <div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="modal__head">
          <h3 class="modal__title">${escapeHtml(title)}</h3>
          <button class="modal__close" aria-label="Tutup">${icon('close')}</button>
        </div>
        <div class="modal__body">${body}</div>
        ${footer ? `<div class="modal__foot">${footer}</div>` : ''}
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('.modal__close').onclick = closeModal;
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) closeModal(); });
    document.addEventListener('keydown', escClose);
    return overlay;
  }
  function escClose(e) { if (e.key === 'Escape') closeModal(); }
  function closeModal() {
    const o = document.querySelector('.modal-overlay');
    if (o) o.remove();
    document.removeEventListener('keydown', escClose);
  }

  function confirmDialog(message, { okText = 'Ya, lanjutkan', okClass = 'btn-danger', title = 'Konfirmasi' } = {}) {
    return new Promise((resolve) => {
      const o = modal({
        title,
        body: `<p style="margin:0">${escapeHtml(message)}</p>`,
        footer: `<button class="btn btn-ghost" data-act="cancel">Batal</button><button class="btn ${okClass}" data-act="ok">${escapeHtml(okText)}</button>`,
      });
      o.querySelector('[data-act="cancel"]').onclick = () => { closeModal(); resolve(false); };
      o.querySelector('[data-act="ok"]').onclick = () => { closeModal(); resolve(true); };
    });
  }

  // --- Format helpers ---
  function escapeHtml(s) {
    if (s == null) return '';
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function fmtDate(v) {
    if (!v) return '-';
    const d = new Date(v.replace(' ', 'T'));
    if (isNaN(d)) return v;
    return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }
  function fmtDateTime(v) {
    if (!v) return '-';
    const d = new Date(v.replace(' ', 'T'));
    if (isNaN(d)) return v;
    return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
  }
  function fmtTime(v) {
    if (!v) return '-';
    const d = new Date(v.replace(' ', 'T'));
    if (isNaN(d)) return v;
    return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
  }
  function initials(name) {
    if (!name) return '?';
    const clean = name.replace(/Ns\.|S\.Kep|A\.Md\.Kep|,/g, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
  }

  const STATUS_BADGE = {
    draft: ['badge-gray', 'Draft'], submitted: ['badge-orange', 'Menunggu'],
    reviewed: ['badge-green', 'Direview'], approved: ['badge-green', 'Disetujui'],
    revision: ['badge-red', 'Perlu Revisi'],
    baru: ['badge-orange', 'Baru'], diproses: ['badge-blue', 'Diproses'], selesai: ['badge-green', 'Selesai'],
    hadir: ['badge-green', 'Hadir'], terlambat: ['badge-orange', 'Terlambat'],
    izin: ['badge-blue', 'Izin'], sakit: ['badge-blue', 'Sakit'], alpha: ['badge-red', 'Alpha'],
    diajukan: ['badge-orange', 'Diajukan'], disetujui: ['badge-green', 'Disetujui'], ditolak: ['badge-red', 'Ditolak'],
    pagi: ['badge-blue', 'Pagi'], siang: ['badge-orange', 'Siang'], malam: ['badge-gray', 'Malam'], libur: ['badge-gray', 'Libur'],
  };
  function badge(status) {
    const [cls, label] = STATUS_BADGE[status] || ['badge-gray', status || '-'];
    return `<span class="badge ${cls}">${escapeHtml(label)}</span>`;
  }

  function emptyState(message, iconName = 'inbox') {
    return `<div class="empty">${icon(iconName)}<p>${escapeHtml(message)}</p></div>`;
  }
  function spinner() { return '<div class="spinner" role="status" aria-label="Memuat"></div>'; }

  /** Hubungkan tombol mata untuk show/hide sebuah input password. */
  function wireEye(btn, input) {
    if (!btn || !input) return;
    btn.type = 'button';
    const render = () => {
      btn.innerHTML = icon(input.type === 'password' ? 'eye' : 'eyeoff', '');
      const svg = btn.querySelector('svg'); if (svg) svg.style.cssText = 'width:18px;height:18px';
    };
    render();
    btn.addEventListener('click', () => {
      input.type = input.type === 'password' ? 'text' : 'password';
      btn.setAttribute('aria-label', input.type === 'password' ? 'Tampilkan password' : 'Sembunyikan password');
      render();
    });
  }

  return { icon, toast, modal, closeModal, confirmDialog, escapeHtml, fmtDate, fmtDateTime, fmtTime, initials, badge, emptyState, spinner, wireEye };
})();
