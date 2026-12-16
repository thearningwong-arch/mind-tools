const { app, BrowserWindow, Menu, protocol, session, dialog, shell } = require('electron')
const { readFile } = require('node:fs/promises')
const path = require('node:path')

// Keep the storage origin stable when the executable is moved or upgraded.
const origin = 'mindlite://app'
protocol.registerSchemesAsPrivileged([
  { scheme: 'mindlite', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])
const mime = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  ttf: 'font/ttf',
}
async function asset(request) {
  const url = new URL(request.url)
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
  const type = mime[path.extname(file).slice(1)]
  if (url.host !== 'app' || !type || !/^(?:assets\/)?[\w.-]+$/.test(file))
    return new Response(null, { status: 404 })
  try {
    return new Response(await readFile(path.join(__dirname, 'web', file)), {
      headers: {
        'Content-Type': type,
        'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-src 'none'",
      },
    })
  } catch {
    return new Response(null, { status: 404 })
  }
}

let win
let quitting = false
const mac = process.platform === 'darwin'
function openWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 800, minHeight: 600,
    title: 'Mind Lite', backgroundColor: '#fbfbfe',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  win.webContents.setWindowOpenHandler(({url}) => {
    if (URL.canParse(url)) {
      const target = new URL(url)
      if (['https:', 'http:'].includes(target.protocol) && !target.username && !target.password)
        void shell.openExternal(target.href).catch(() => dialog.showErrorBox('打开失败', '请检查默认浏览器设置。'))
    }
    return {action:'deny'}
  })
  win.webContents.on('will-navigate', event => event.preventDefault())
  let closing = false
  win.on('close', async event => {
    if (win.webContents.isCrashed()) return
    event.preventDefault()
    if (closing) return
    closing = true
    const saved = await win.webContents.executeJavaScript('window.flushMindLite?.()').catch(() => false)
    if (saved === false) {
      const { response } = await dialog.showMessageBox(win, {
        type: 'warning', message: '有改动未能保存，建议先导出 JSON 备份。',
        buttons: ['返回编辑', '仍然退出'], defaultId: 0, cancelId: 0,
      })
      if (response === 0) {
        closing = quitting = false
        return
      }
    }
    win.destroy()
  })
  win.on('closed', () => { win = null })
  win.loadURL(origin + '/')
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('before-quit', () => { quitting = true })
  app.on('window-all-closed', () => { if (!mac || quitting) app.quit() })
  app.on('second-instance', () => {
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })
  app.whenReady().then(() => {
    protocol.handle('mindlite', asset)
    const ses = session.defaultSession
    ses.setPermissionRequestHandler((_, permission, callback) => callback(permission === 'clipboard-sanitized-write'))
    ses.on('will-download', (event, item) => {
      if (!item.getURL().startsWith('blob:' + origin + '/') || !/\.(pdf|json|png|svg|md)$/i.test(item.getFilename())) {
        event.preventDefault()
        return
      }
      item.setSaveDialogOptions({ title:'导出导图', defaultPath:path.join(app.getPath('downloads'),path.basename(item.getFilename())) })
      item.once('done', (_, state) => {
        if (state === 'interrupted') dialog.showErrorBox('导出失败', '请检查目标文件夹的写入权限和剩余空间。')
      })
    })
    Menu.setApplicationMenu(mac ? Menu.buildFromTemplate([
      {role:'appMenu'}, {role:'editMenu'}, {role:'windowMenu'}
    ]) : null)
    openWindow()
    app.on('activate', () => { if (!win) openWindow() })
  })
}
