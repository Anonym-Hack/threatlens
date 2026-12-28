import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnv();

const PORT = Number(process.env.PORT || 8787);
const MODEL = '@cf/black-forest-labs/flux-1-schnell';

const server = http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/generate-image') {
    const accountId = process.env.CF_ACCOUNT_ID;
    const apiToken = process.env.CF_API_TOKEN;
    if (!accountId || !apiToken) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Missing CF_ACCOUNT_ID or CF_API_TOKEN in .env' }));
      return;
    }

    let body = '';
    for await (const chunk of req) {
      body += chunk;
    }

    let parsed = {};
    try {
      parsed = JSON.parse(body || '{}');
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid JSON body' }));
      return;
    }

    const prompt = typeof parsed.prompt === 'string' ? parsed.prompt.trim() : '';
    if (!prompt) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Prompt is required' }));
      return;
    }

    try {
      const cfRes = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ prompt }),
        }
      );

      if (!cfRes.ok) {
        const errText = await cfRes.text();
        res.writeHead(cfRes.status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Cloudflare AI error: ${errText}` }));
        return;
      }

      const contentType = cfRes.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = await cfRes.json();
        const b64 = json?.result?.image;
        if (!b64) {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Unexpected Cloudflare AI JSON response' }));
          return;
        }
        const buf = Buffer.from(b64, 'base64');
        res.writeHead(200, { 'Content-Type': 'image/png' });
        res.end(buf);
        return;
      }

      const arrayBuf = await cfRes.arrayBuffer();
      res.writeHead(200, { 'Content-Type': contentType || 'image/png' });
      res.end(Buffer.from(arrayBuf));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Server error' }));
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`ThreatLens API server listening on http://127.0.0.1:${PORT}`);
});
