// Builds the deployable portal into public/ (GitHub Pages / Cloudflare Pages).
// The 34 GB of game payloads stay out: both hosts cap out long before that.
// Game links come from FIVEPLAY_URLS, e.g. {"8102":"https://gta4.example.com"};
// without it the portal falls back to http://<current host>:<port> (LAN use).
import fs from 'fs'
const urls = process.env.FIVEPLAY_URLS || ''
fs.rmSync('public', { recursive: true, force: true })
fs.cpSync('beta', 'public/beta', { recursive: true })
fs.cpSync('branding', 'public/branding', { recursive: true })
let html = fs.readFileSync('index.html', 'utf8')
  .replace(/(src|href)="\/(beta|branding)\//g, '$1="$2/') // relative, so /repo/ subpaths work
  .replace(/href="\/"/g, 'href="./"')
if (urls) {
  JSON.parse(urls) // fail the build on a malformed map instead of shipping a broken page
  html = html.replace('</head>', `  <script>window.FP_DEPLOY=${urls}</script>\n</head>`)
}
// subpath-safe: no absolute /beta or /branding left (Pages serves under /<repo>/)
const abs = html.match(/(src|href)="\/(beta|branding)\//g)
if (abs) throw new Error('absolute asset refs left: ' + abs.join(', '))
fs.writeFileSync('public/index.html', html)
console.log('public/ ready', urls ? '+ deploy map' : '(LAN fallback)')
