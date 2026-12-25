// Serves the production build (.build/, or SITE_DIR) with the real static/_headers, for the browser tests.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

export const SITE = path.resolve(process.env.SITE_DIR || '.build');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml', '.pdf': 'application/pdf',
};

// ---- static server applying _headers the way Netlify does (a path gets every matching block)
function parseHeaders() {
  const rules = [];
  for (const line of fs.readFileSync(path.join(SITE, '_headers'), 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) rules.push({ pattern: line.trim(), headers: [] });
    else { const i = line.indexOf(':'); rules.at(-1).headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); }
  }
  return rules.map(r => ({ ...r, re: new RegExp('^' + r.pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$') }));
}

export function serve() {
  const rules = parseHeaders();
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    // Netlify Forms stand-in: the contact form POSTs to /.
    if (req.method === 'POST') {
      let body = '';
      req.on('data', c => { body += c; });
      req.on('end', () => { server.posts.push({ url, type: req.headers['content-type'], body }); res.writeHead(200); res.end('ok'); });
      return;
    }
    let file = path.join(SITE, url.endsWith('/') ? url + 'index.html' : url);
    let status = 200;
    if (!file.startsWith(SITE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { file = path.join(SITE, '404.html'); status = 404; }
    // The upgrade-insecure-requests directive would send the browser to https on this
    // plain-http test server; everything else in the policy is enforced as deployed.
    for (const r of rules) if (r.re.test(url)) for (const [k, v] of r.headers) {
      res.setHeader(k, k === 'Content-Security-Policy' ? v.replace(/;\s*upgrade-insecure-requests/, '') : v);
    }
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.writeHead(status);
    fs.createReadStream(file).pipe(res);
  });
  server.posts = [];
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}
