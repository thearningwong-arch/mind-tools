import { readFileSync, writeFileSync, renameSync } from 'node:fs'
const asset = (name, encoding = 'utf8') => readFileSync('public/' + name, encoding)
const html = readFileSync('portable/index.html', 'utf8')
const licenses = asset('OFL.txt') + '\n' + asset('THIRD_PARTY_NOTICES.txt')
const embedded =
  '<script id="pdf-font" type="text/plain">' +
  asset('MindSans.ttf', 'base64') +
  '</script>' +
  '<script type="text/plain" id="licenses">' +
  licenses.replaceAll('</script>', '<\\/script>') +
  '</script>'
const app = html
  .replace(
    /href="(?:\.\/|\/)logo.svg"/,
    'href="data:image/svg+xml;base64,' + asset('logo.svg', 'base64') + '"',
  )
  .replace('</body>', () => embedded + '</body>')
writeFileSync('portable/index.html', app)
renameSync('portable/index.html', 'portable/Mind-Lite.html')
