import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os'
const ROOT = path.dirname(new URL(import.meta.url).pathname), PORT = +(process.argv[2] || 8100)
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.otf': 'font/otf', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' }
// COOP/COEP + CORP: the engines need SharedArrayBuffer (crossOriginIsolated) for their threads.
const H = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp',
  'cross-origin-resource-policy': 'cross-origin', 'accept-ranges': 'bytes' }
const find = (u) => {
  const f = path.join(ROOT, u)
  return f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile() ? f : null
}
http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0])
  const f = find(u === '/' || u === '/index' ? '/index.html' : u)
  if (!f) return s.writeHead(404, H).end()
  const size = fs.statSync(f).size, type = T[path.extname(f).toLowerCase()] || 'application/octet-stream'
  const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '')
  if (m && (m[1] || m[2])) {
    const start = m[1] ? +m[1] : Math.max(0, size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1
    if (start > end || start >= size) return s.writeHead(416, H).end()
    s.writeHead(206, { ...H, 'content-type': type, 'content-length': end - start + 1, 'content-range': `bytes ${start}-${end}/${size}` })
    return fs.createReadStream(f, { start, end }).pipe(s)
  }
  s.writeHead(200, { ...H, 'content-type': type, 'content-length': size })
  return q.method === 'HEAD' ? s.end() : fs.createReadStream(f).pipe(s)
}).listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal).map((n) => n.address)
  console.log(`http://localhost:${PORT}/`)
  for (const ip of ips) console.log(`http://${ip}:${PORT}/`)
})
