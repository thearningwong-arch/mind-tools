import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const sections = []
for (const [dir, pkg] of Object.entries(lock.packages)) {
  if (!dir || pkg.dev || dir.includes('/@types/')) continue
  const license = readdirSync(dir).find((n) => /^licen[cs]e(\..*)?$/i.test(n))
  if (dir === 'node_modules/@pdf-lib/fontkit') {
    sections.push(
      '@pdf-lib/fontkit ' + pkg.version + '\n' + readFileSync('scripts/fontkit.LICENSE', 'utf8'),
    )
    continue
  }
  if (!license) throw new Error('Missing license in ' + dir)
  sections.push(
    dir.split('node_modules/').at(-1) +
      ' ' +
      pkg.version +
      '\n' +
      readFileSync(dir + '/' + license, 'utf8'),
  )
}
writeFileSync('public/THIRD_PARTY_NOTICES.txt', sections.join('\n\n'))
