// Vercel serverless CORS proxy. Sirf neeche wali allowed hosts pe forward karta hai.
// Extra host chahiye to Vercel env var PROXY_ALLOW me comma-separated daalo.
const ALLOW = [
  'integrate.api.nvidia.com', 'api.openai.com', 'api.deepseek.com', 'api.groq.com', 'openrouter.ai',
  'api.mistral.ai', 'api.cerebras.ai', 'api.together.xyz', 'api.fireworks.ai', 'api.x.ai',
  'generativelanguage.googleapis.com', 'api.anthropic.com',
  ...(process.env.PROXY_ALLOW || '').split(',').map(s => s.trim()).filter(Boolean)
];
const FORWARD = ['authorization', 'content-type', 'x-goog-api-key', 'x-api-key', 'anthropic-version'];

function out(res, status, obj) {
  res.setHeader('x-strategist-proxy', '1');
  res.status(status).json(obj);
}

module.exports = async (req, res) => {
  try {
    let u;
    try { u = new URL(req.headers['x-target-url']); } catch (e) { return out(res, 400, { error: { message: 'x-target-url missing/invalid' } }); }
    if (u.protocol !== 'https:' || !ALLOW.includes(u.hostname)) return out(res, 403, { error: { message: 'Host allowed nahi hai: ' + u.hostname } });
    const headers = {};
    for (const h of FORWARD) if (req.headers[h]) headers[h] = req.headers[h];
    const init = { method: req.method, headers };
    if (req.method !== 'GET' && req.method !== 'HEAD') init.body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    const r = await fetch(u, init);
    res.writeHead(r.status, {
      'content-type': r.headers.get('content-type') || 'application/json',
      'cache-control': 'no-cache',
      'x-strategist-proxy': '1'
    });
    if (!r.body) return res.end();
    for await (const chunk of r.body) res.write(chunk);
    res.end();
  } catch (e) {
    if (res.headersSent) return res.end();
    out(res, 502, { error: { message: 'Proxy error: ' + e.message } });
  }
};
