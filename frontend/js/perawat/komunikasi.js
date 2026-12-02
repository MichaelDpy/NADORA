/* Perawat — Communication Center */
(async function () {
  const ROLE = 'perawat';
  const user = await Layout.init({ role: ROLE, active: 'komunikasi', title: 'Komunikasi', breadcrumb: 'Koordinasi KARU & perawat' });
  if (!user) return;
  const content = document.getElementById('content');
  let contacts = [], current = null, meId = user.id;

  content.innerHTML = `
    <div class="page-head"><div><h1>Communication Center</h1><p>Ruang komunikasi untuk koordinasi pekerjaan.</p></div></div>
    <div class="card" style="padding:0;overflow:hidden">
      <div style="display:grid;grid-template-columns:280px 1fr;min-height:520px">
        <div style="border-right:1px solid var(--border);overflow-y:auto" id="contacts"><div class="spinner"></div></div>
        <div style="display:flex;flex-direction:column" id="chatPane">
          ${UI.emptyState('Pilih kontak untuk memulai percakapan.', 'komunikasi')}
        </div>
      </div>
    </div>`;

  contacts = (await API.get('/api/messages/contacts')).data;
  renderContacts();

  function renderContacts() {
    const el = document.getElementById('contacts');
    if (!contacts.length) { el.innerHTML = UI.emptyState('Belum ada kontak.', 'users'); return; }
    el.innerHTML = contacts.map((c) => `
      <div class="contact" data-id="${c.user_id}" style="display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;border-bottom:1px solid var(--border)">
        <div class="avatar" style="width:38px;height:38px;font-size:13px">${UI.initials(c.full_name)}</div>
        <div style="min-width:0"><div class="font-semibold text-sm" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${UI.escapeHtml(c.full_name)}</div>
        <div class="text-xs text-muted">${c.role === 'karu' ? 'Kepala Ruang' : 'Perawat'}</div></div>
      </div>`).join('');
    el.querySelectorAll('.contact').forEach((d) => d.onclick = () => openThread(Number(d.dataset.id), d));
  }

  async function openThread(userId, node) {
    current = userId;
    document.querySelectorAll('.contact').forEach((c) => c.style.background = '');
    if (node) node.style.background = 'var(--primary-50)';
    const c = contacts.find((x) => x.user_id === userId);
    const pane = document.getElementById('chatPane');
    pane.innerHTML = `
      <div style="padding:14px 16px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:10px">
        <div class="avatar" style="width:36px;height:36px;font-size:12px">${UI.initials(c.full_name)}</div>
        <div><div class="font-semibold text-sm">${UI.escapeHtml(c.full_name)}</div><div class="text-xs text-muted">${c.role === 'karu' ? 'Kepala Ruang' : 'Perawat'}</div></div>
      </div>
      <div id="messages" style="flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:8px;background:var(--surface-2)"></div>
      <form id="msgForm" style="display:flex;gap:8px;padding:12px 14px;border-top:1px solid var(--border)">
        <input class="input" id="msgInput" placeholder="Tulis pesan..." autocomplete="off" />
        <button class="btn btn-primary" type="submit">${UI.icon('send')}</button>
      </form>`;
    pane.querySelector('#msgForm').onsubmit = send;
    await loadMessages();
  }

  async function loadMessages() {
    const { data, me } = await API.get('/api/messages/thread/' + current);
    meId = me;
    const box = document.getElementById('messages');
    if (!box) return;
    if (!data.length) { box.innerHTML = '<div class="empty text-sm" style="margin:auto">Belum ada pesan. Mulai percakapan!</div>'; }
    else box.innerHTML = data.map((m) => {
      const mine = m.sender_id === meId;
      return `<div style="max-width:72%;align-self:${mine ? 'flex-end' : 'flex-start'}">
        <div style="background:${mine ? 'var(--primary)' : 'var(--surface)'};color:${mine ? '#fff' : 'var(--text)'};border:1px solid ${mine ? 'var(--primary)' : 'var(--border)'};padding:9px 12px;border-radius:12px;font-size:13.5px" class="prose">${UI.escapeHtml(m.body)}</div>
        <div class="text-xs text-muted" style="margin-top:2px;text-align:${mine ? 'right' : 'left'}">${UI.fmtTime(m.created_at)}</div></div>`;
    }).join('');
    box.scrollTop = box.scrollHeight;
    Layout.refreshNotifBadge();
  }

  async function send(e) {
    e.preventDefault();
    const input = document.getElementById('msgInput');
    const body = input.value.trim();
    if (!body) return;
    input.value = '';
    try { await API.post('/api/messages', { receiver_id: current, body }); await loadMessages(); }
    catch (err) { UI.toast(err.message, 'error'); }
  }
})();
