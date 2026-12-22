// Simple download proxy for ICAI study-material PDFs.
//
// Why: the Study page must DOWNLOAD chapter PDFs (so they can be shared into
// the user's notes app on a tablet). ICAI's CDN does not send CORS headers,
// so the browser cannot fetch the file directly — this function fetches it
// server-side and streams it back with permissive CORS headers. It stores
// nothing; it only relays the one requested file.
//
// Usage: GET /api/book?url=<encoded ICAI CDN pdf url>&name=<download filename>

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  let target;
  try {
    target = new URL(String(req.query?.url || ''));
  } catch {
    return res.status(400).json({ error: 'Bad url' });
  }

  // Only relay PDFs from ICAI's resource CDN (prevents open-proxy abuse).
  if (
    target.protocol !== 'https:' ||
    target.hostname !== 'resource.cdn.icai.org' ||
    !target.pathname.toLowerCase().endsWith('.pdf')
  ) {
    return res.status(400).json({ error: 'Only ICAI CDN PDF links are allowed' });
  }

  try {
    const upstream = await fetch(target.toString(), {
      headers: { 'User-Agent': 'YOURS-Study-App/1.0' },
    });
    if (!upstream.ok) {
      return res.status(502).json({ error: `ICAI responded ${upstream.status}` });
    }
    const buf = Buffer.from(await upstream.arrayBuffer());

    const requestedName = String(req.query?.name || '')
      .replace(/["\r\n/\\]/g, '')
      .slice(0, 140);
    const baseName = target.pathname.split('/').pop() || 'book.pdf';
    const fileName =
      requestedName && requestedName.toLowerCase().endsWith('.pdf') ? requestedName : baseName;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(buf.length));
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'private, max-age=86400');
    return res.status(200).send(buf);
  } catch (err) {
    console.error('book proxy error:', err);
    return res.status(502).json({ error: 'Download failed' });
  }
}
