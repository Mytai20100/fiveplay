import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os'
import { Readable } from 'stream'
const ROOT = path.dirname(new URL(import.meta.url).pathname), PORT = +(process.argv[2] || 8106)
const UP = (process.env.V4_UPSTREAM || 'https://v4.fiveplay.lol').replace(/\/+$/, '')
const PART = 268435456 // manifest.parts chunk size (make_manifest.py): files over 480 MB are read as <path>.part<k>
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.otf': 'font/otf', '.mp3': 'audio/mpeg', '.bin': 'application/octet-stream', '.rpf': 'application/octet-stream',
  '.dat': 'application/octet-stream', '.awc': 'application/octet-stream', '.bik': 'application/octet-stream',
  '.meta': 'text/plain', '.xml': 'application/xml', '.txt': 'text/plain', '.sps': 'text/plain' }
const H = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp',
  'cross-origin-resource-policy': 'cross-origin', 'accept-ranges': 'bytes' }
// The engine mounts /game/ and httpfs reads /data/<path>; build files (workers, shaders, title) live under /b/<hash>/.
const find = (u) => {
  for (const c of [u, u.replace(/^\/b\/[0-9a-f]{6,}\//, '/')]) {
    const f = path.join(ROOT, c)
    if (f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile()) return f
  }
  return null
}
// The multiplayer rendezvous (/rv) is PHP on the real host and absent here, so proxy it upstream.
// The protocol is plain HTTP (net_worker.js: GET a=list|online, POST a=signal|sync|announce|near|inbox|leave);
// the upstream answers CORS *, so a byte-streaming proxy is all a local page needs to join the real server.
// The edge cache paths (/data/rv/list.json, /data/rv/online.json — a second of CDN cache upstream) map to /rv too.
const RV = { '/rv': '/rv', '/rv_online.json': '/rv_online.json', '/data/rv/online.json': '/rv?a=online', '/data/rv/list.json': '/rv?a=list' }
const proxy = async (q, s) => {
  const [path, qs] = q.url.split('?')
  const inner = RV[path] // '/rv' or '/rv?a=...'
  const dest = UP + inner + (inner === '/rv' && qs ? (inner.includes('?') ? '&' : '?') + qs : (qs ? (inner.includes('?') ? '&' : '?') + qs : ''))
  try {
    const body = q.method === 'POST' ? await new Promise((ok, no) => { const c = []; q.on('data', (d) => c.push(d)); q.on('end', () => ok(Buffer.concat(c))); q.on('error', no) }) : undefined
    const r = await fetch(dest, { method: q.method, headers: q.headers['content-type'] ? { 'content-type': q.headers['content-type'] } : {}, body, signal: AbortSignal.timeout(30000), redirect: 'follow' })
    const buf = Buffer.from(await r.arrayBuffer())
    // Date must be the rendezvous's: the hub learns the network clock from it (net_worker.js noteServerDate)
    // and trust.js refuses a signed hello more than 2 minutes off the receiver's clock.
    const h = { ...H, 'content-type': r.headers.get('content-type') || 'application/json', 'cache-control': 'no-store', 'content-length': buf.length }
    const date = r.headers.get('date')
    if (date) h.date = date
    s.writeHead(r.status, h)
    s.end(buf)
  } catch (e) { s.writeHead(502, { ...H, 'content-type': 'text/plain' }).end('rendezvous unreachable: ' + e.message) }
}
// A localhost page sets LOCAL_PAGE (index.html), which drops the rendezvous URL entirely — the
// dev machine uses a WebSocket relay there instead. The clone has no relay; its /rv is proxied
// to the real host, so make the page behave as the public host: RV_URL = location.origin + '/rv'.
const PUB = 'const LOCAL_PAGE = false; // clone: behave as the public host so /rv (proxied) is used'
http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0])
  if (RV[u]) return proxy(q, s)
  if (u === '/log') { q.resume(); return s.writeHead(204, H).end() }
  // <path>.part<k> is a 256 MB slice of the whole file on disk
  let part = -1, file = u
  const pm = /\.part(\d+)$/.exec(u)
  if (pm) { part = +pm[1]; file = u.slice(0, pm.index) }
  const f = find(file === '/' || file === '/index' ? '/index.html' : file)
  if (!f) return s.writeHead(404, H).end()
  if (path.extname(f) === '.html') {
    const html = fs.readFileSync(f, 'utf8').replace(
      /const LOCAL_PAGE = \(location\.hostname === 'localhost' \|\| location\.hostname === '127\.0\.0\.1'\) && q\.get\('public'\) !== '1';/,
      PUB)
    s.writeHead(200, { ...H, 'content-type': 'text/html; charset=utf-8', 'content-length': Buffer.byteLength(html) })
    return q.method === 'HEAD' ? s.end() : s.end(html)
  }
  const full = fs.statSync(f).size
  const base = part >= 0 ? part * PART : 0
  const size = part >= 0 ? Math.max(0, Math.min(PART, full - base)) : full
  if (size === 0) return s.writeHead(416, { ...H, 'content-range': `bytes */${size}` }).end()
  const type = T[path.extname(f).toLowerCase()] || 'application/octet-stream'
  const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '')
  let start = 0, end = size - 1, code = 200
  if (m && (m[1] || m[2])) {
    start = m[1] ? +m[1] : Math.max(0, size - +m[2]); end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1
    if (start > end || start >= size) return s.writeHead(416, { ...H, 'content-range': `bytes */${size}` }).end()
    code = 206
  }
  const hdr = { ...H, 'content-type': type, 'content-length': end - start + 1 }
  if (code === 206) hdr['content-range'] = `bytes ${start}-${end}/${size}`
  s.writeHead(code, hdr)
  return q.method === 'HEAD' ? s.end() : fs.createReadStream(f, { start: base + start, end: base + end }).pipe(s)
}).listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal).map((n) => n.address)
  console.log(`http://localhost:${PORT}/`)
  for (const ip of ips) console.log(`http://${ip}:${PORT}/`)
})
