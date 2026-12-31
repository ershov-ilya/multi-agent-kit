#!/usr/bin/env node
// Checks a published clip: the CDN response, partial content, the cache and the CSP of the page. Needs Node 20+.
// node check-video.mjs https://site.example/ https://cdn.example/demo-v1.mp4 [https://cdn.example/demo-v1.jpg]
const [page, video, poster] = process.argv.slice(2);
if (!page || !video) {
  console.error('node check-video.mjs <page> <video> [poster]');
  process.exit(1);
}
let failed = false;
const say = (ok, text) => { if (!ok) failed = true; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };

// Simplified CSP matching: 'self', *, scheme, host, *.host. Ports and paths are not compared.
function allowed(csp, name, url) {
  const rules = new Map();
  for (const part of csp.split(';')) {
    const [key, ...values] = part.trim().split(/\s+/);
    if (key && !rules.has(key.toLowerCase())) rules.set(key.toLowerCase(), values);
  }
  const list = rules.get(name) ?? rules.get('default-src');
  if (!list) return true;
  const u = new URL(url);
  return list.some((s) => {
    if (s === '*') return /^https?:$/.test(u.protocol);
    if (s === "'self'") return u.origin === new URL(page).origin;
    if (/^[a-z][a-z0-9+.-]*:$/i.test(s)) return s.toLowerCase() === u.protocol;
    const m = /^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*\.)?([^/:]+)/i.exec(s);
    if (!m || s.startsWith("'")) return false;
    if (m[1] && `${m[1].toLowerCase()}:` !== u.protocol) return false;
    const host = m[3].toLowerCase();
    return m[2] ? u.hostname.endsWith(`.${host}`) : u.hostname === host; // *.site does not include site itself
  });
}

async function file(url, type, name, csps) {
  const res = await fetch(url, { headers: { Range: 'bytes=0-1' } });
  await res.body?.cancel();
  say(res.ok, `${url} → ${res.status}`);
  if (!res.ok) return;
  say((res.headers.get('content-type') ?? '').startsWith(type), `Content-Type: ${res.headers.get('content-type')}`);
  if (name === 'media-src') say(res.status === 206, 'partial content (206): without it Safari does not play and seeking does not work');
  console.log(`     Cache-Control: ${res.headers.get('cache-control') ?? 'none'}`);
  // After a redirect the browser checks both addresses against the CSP.
  for (const target of new Set([url, res.url])) {
    say(csps.every((c) => allowed(c, name, target)), `CSP ${name} allows ${new URL(target).origin}`);
  }
}

try {
  const res = await fetch(page);
  const html = await res.text();
  say(res.ok, `${page} → ${res.status}`);
  const header = res.headers.get('content-security-policy');
  // Several policies in one header are separated by a comma, all of them apply.
  const csps = header ? header.split(',') : [];
  if (!header) console.log('     no CSP header (the script does not read a policy in <meta>)');
  say(html.includes(video), 'the clip address is in the HTML (for an SPA check in the browser)');
  await file(video, 'video/', 'media-src', csps);
  if (poster) await file(poster, 'image/', 'img-src', csps);
} catch (e) {
  say(false, `${e.message}${e.cause ? `: ${e.cause.message}` : ''}`);
}
process.exit(failed ? 1 : 0);
