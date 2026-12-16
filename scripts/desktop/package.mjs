import { packager } from '@electron/packager'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync, readdirSync, createReadStream, renameSync } from 'node:fs'
import { resolve, join, relative } from 'node:path'
import metadata from '../../desktop/package.json' with { type: 'json' }
import project from '../../package.json' with { type: 'json' }
import hashes from '../../node_modules/electron/checksums.json' with { type: 'json' }

const out = resolve('release')
const { version, productName: name } = metadata
const electronVersion = project.devDependencies.electron
const electronZipDir = process.env.ELECTRON_ZIP_DIR
const run = (bin, args, cwd = process.cwd()) => execFileSync(bin, args, { cwd, stdio: 'inherit' })
const zip = (dir, file, items) => {
  const target = join(out, file)
  const tmp = target + '.' + process.pid + '.zip'
  run('zip', ['-qry', tmp, ...items], dir)
  run('unzip', ['-tq', tmp])
  renameSync(tmp, target)
}
async function checkElectron(platform, arch) {
  if (!electronZipDir) return
  const file = 'electron-v' + electronVersion + '-' + platform + '-' + arch + '.zip'
  const digest = createHash('sha256')
  for await (const chunk of createReadStream(join(electronZipDir, file))) digest.update(chunk)
  if (digest.digest('hex') !== hashes[file]) throw Error('Electron checksum mismatch: ' + file)
}

// Remove only files delivered by this installer. User maps live in a separate profile.
function uninstall(dir, base = dir) {
  const lines = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name)
    const winPath = relative(base, file).replaceAll('/', '\\')
    if (entry.isDirectory()) lines.push(...uninstall(file, base))
    lines.push((entry.isDirectory() ? 'RMDir' : 'Delete') + ' "$INSTDIR\\' + winPath + '"')
  }
  return lines
}

const targets = process.argv.slice(2)
if (!targets.length) targets.push(process.platform + '-' + process.arch)
for (const target of targets) {
  if (!['darwin-arm64', 'darwin-x64', 'win32-x64', 'linux-x64'].includes(target))
    throw Error('Unsupported target: ' + target)
  const [platform, arch] = target.split('-')
  await checkElectron(platform, arch)
  const [dir] = await packager({
    name,
    platform,
    arch,
    out,
    electronVersion,
    electronZipDir,
    dir: 'desktop',
    overwrite: true,
    prune: false,
    asar: true,
    appVersion: version,
    appBundleId: 'com.thearningwong.mindlite',
    appCategoryType: 'public.app-category.productivity',
    icon: platform === 'linux' ? undefined : resolve('scripts/desktop/icon'),
    darwinDarkModeSupport: true,
    win32metadata: { CompanyName: 'Mind Lite' },
  })
  if (platform === 'win32') {
    const list = join(out, 'uninstall.nsh')
    writeFileSync(list, uninstall(dir).join('\n') + '\n')
    const flag = process.platform === 'win32' ? '/' : '-'
    const args = [
      'V2',
      'DVERSION=' + version,
      'DAPPDIR=' + dir,
      'DFILELIST=' + list,
      'DOUTFILE=' + join(out, 'Mind-Lite-Windows-x64-Setup.exe'),
    ]
    run(process.env.MAKENSIS || 'makensis', [
      ...args.map((a) => flag + a),
      'scripts/desktop/installer.nsi',
    ])
  } else if (platform === 'darwin') {
    const app = name + '.app'
    const bundle = join(dir, app)
    if (process.platform === 'darwin') {
      run('codesign', ['--force', '--deep', '--sign', '-', bundle])
      run('codesign', ['--verify', '--strict', '--deep', bundle])
    } else {
      const rc = process.env.RCODESIGN || 'rcodesign'
      run(rc, ['sign', '--timestamp-url', 'none', bundle])
      run('python3', ['scripts/desktop/check_mac.py', bundle, arch])
    }
    zip(dir, 'Mind-Lite-Mac-' + (arch === 'arm64' ? 'Apple-Silicon' : 'Intel') + '.zip', [
      app,
      ...['LICENSE', 'LICENSES.chromium.html'].filter((f) => existsSync(join(dir, f))),
    ])
  }
  console.log('Packaged', dir)
}
