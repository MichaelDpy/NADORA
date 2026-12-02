/* API client ringan untuk NADORA.
   Menangani CSRF token, parsing JSON, dan error terpusat. */
const API = (() => {
  let csrfToken = null;

  async function ensureCsrf() {
    if (csrfToken) return csrfToken;
    const res = await fetch('/api/csrf-token', { credentials: 'same-origin' });
    const data = await res.json();
    csrfToken = data.csrfToken;
    return csrfToken;
  }

  // Mencegah pengiriman ganda: request mutasi (POST/PUT/DELETE) yang identik
  // dan masih berjalan akan memakai promise yang sama, bukan membuat baris baru.
  const inFlight = new Map();

  async function request(method, url, body) {
    if (method !== 'GET') {
      const key = method + ' ' + url + ' ' + (body !== undefined ? JSON.stringify(body) : '');
      if (inFlight.has(key)) return inFlight.get(key);
      const p = doRequest(method, url, body).finally(() => inFlight.delete(key));
      inFlight.set(key, p);
      return p;
    }
    return doRequest(method, url, body);
  }

  async function doRequest(method, url, body) {
    const opts = {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
    };
    if (method !== 'GET') {
      opts.headers['X-CSRF-Token'] = await ensureCsrf();
    }
    if (body !== undefined) opts.body = JSON.stringify(body);

    const res = await fetch(url, opts);
    // Sesi berakhir → kembali ke login.
    if (res.status === 401 && !url.includes('/auth/')) {
      window.location.href = '/login.html';
      throw new Error('Sesi berakhir.');
    }
    let data = null;
    try { data = await res.json(); } catch (_) { /* no body */ }
    if (!res.ok) {
      const msg = (data && data.error) || `Kesalahan (${res.status}).`;
      throw new Error(msg);
    }
    return data;
  }

  return {
    get: (url) => request('GET', url),
    post: (url, body) => request('POST', url, body),
    put: (url, body) => request('PUT', url, body),
    del: (url) => request('DELETE', url),
    ensureCsrf,
  };
})();
