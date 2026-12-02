/**
 * Controller Communication Center (pesan KARU <-> Perawat).
 */
const { query, queryOne } = require('../config/db');
const { notifyUser } = require('../utils/notify');

/** GET /api/messages/contacts — lawan bicara yang relevan dengan peran */
async function contacts(req, res) {
  const u = req.session.user;
  let rows;
  if (u.role === 'karu') {
    rows = await query(
      `SELECT un.id AS user_id, un.full_name, un.photo_url, n.unit, 'perawat' AS role
         FROM nurses n JOIN users un ON un.id = n.user_id
        WHERE n.head_nurse_id = ? ORDER BY un.full_name`, [u.head_nurse_id]);
  } else {
    rows = await query(
      `SELECT un.id AS user_id, un.full_name, un.photo_url, hn.unit, 'karu' AS role
         FROM nurses n JOIN head_nurses hn ON hn.id = n.head_nurse_id JOIN users un ON un.id = hn.user_id
        WHERE n.id = ?`, [u.nurse_id]);
  }
  res.json({ data: rows });
}

/** GET /api/messages/thread/:userId */
async function thread(req, res) {
  const me = req.session.user.id;
  const other = Number(req.params.userId);
  const data = await query(
    `SELECT * FROM messages
      WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
      ORDER BY created_at ASC LIMIT 300`,
    [me, other, other, me]
  );
  // Tandai pesan masuk sebagai dibaca.
  await query('UPDATE messages SET is_read = 1 WHERE receiver_id = ? AND sender_id = ?', [me, other]);
  res.json({ data, me });
}

/** POST /api/messages  { receiver_id, body } */
async function send(req, res) {
  const me = req.session.user;
  const { receiver_id, body } = req.body;
  if (!receiver_id || !body || !body.trim()) return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });

  // Validasi relasi: hanya boleh berkirim dengan lawan bicara yang sah.
  const ok = await isValidPair(me, Number(receiver_id));
  if (!ok) return res.status(403).json({ error: 'Tidak dapat mengirim pesan ke pengguna ini.' });

  const r = await query('INSERT INTO messages (sender_id, receiver_id, body) VALUES (?, ?, ?)',
    [me.id, receiver_id, body.trim()]);
  await notifyUser(receiver_id, {
    type: 'pesan', title: 'Pesan baru', message: `${me.full_name}: ${body.trim().slice(0, 60)}`,
    link: me.role === 'karu' ? '/karu/komunikasi.html' : '/perawat/komunikasi.html',
  });
  res.status(201).json({ message: 'Pesan terkirim.', id: r.insertId });
}

async function isValidPair(me, otherId) {
  if (me.role === 'karu') {
    const n = await queryOne(
      'SELECT n.id FROM nurses n JOIN users un ON un.id = n.user_id WHERE un.id = ? AND n.head_nurse_id = ?',
      [otherId, me.head_nurse_id]);
    return !!n;
  }
  const h = await queryOne(
    `SELECT hn.id FROM nurses n JOIN head_nurses hn ON hn.id = n.head_nurse_id JOIN users un ON un.id = hn.user_id
      WHERE n.id = ? AND un.id = ?`, [me.nurse_id, otherId]);
  return !!h;
}

module.exports = { contacts, thread, send };
