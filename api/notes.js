// Shared mood note board: browser → this server function → Supabase.
// The Supabase secret key stays on the server and is never sent to the browser.

const MAX_NOTE_LENGTH = 500;
const MAX_NOTES = 100;

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ error: 'method not allowed' });
    return;
  }

  const url = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    res.status(500).json({ error: 'server not configured' });
    return;
  }

  const headers = {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
    'Content-Type': 'application/json',
  };

  try {
    if (req.method === 'GET') {
      const query = new URLSearchParams({
        select: 'id,text,created_at',
        order: 'created_at.desc',
        limit: String(MAX_NOTES),
      });
      const response = await fetch(`${url}/rest/v1/mood_notes?${query}`, { headers });
      if (!response.ok) {
        res.status(502).json({ error: 'db read failed' });
        return;
      }
      res.status(200).json(await response.json());
      return;
    }

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { body = {}; }
    }
    const raw = body && typeof body === 'object' && !Array.isArray(body) ? body.text : undefined;
    if (typeof raw !== 'string') {
      res.status(400).json({ error: 'invalid note' });
      return;
    }
    const text = raw.trim();
    if (text.length === 0 || text.length > MAX_NOTE_LENGTH) {
      res.status(400).json({ error: 'note length must be between 1 and 500 characters' });
      return;
    }

    const response = await fetch(`${url}/rest/v1/mood_notes`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) {
      res.status(502).json({ error: 'db insert failed' });
      return;
    }
    res.status(201).json({ ok: true });
  } catch {
    res.status(502).json({ error: 'upstream error' });
  }
}
