import { _electron as electron, expect } from '@playwright/test'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { PDFDocument } from 'pdf-lib'

const profile = await mkdtemp(path.join(tmpdir(), 'mind-lite-test-'))
async function start() {
  const app = await electron.launch({
    executablePath: process.env.TEST_ELECTRON,
    args: [...(process.env.TEST_PACKAGED ? [] : ['desktop']), '--user-data-dir=' + profile],
    timeout: 15000,
  })
  const page = await app.firstWindow()
  page.setDefaultTimeout(12000)
  page.on('pageerror', console.error)
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text())
  })
  await expect(page.locator('.topic')).toHaveCount(23)
  await expect(page).toHaveURL('mindlite://app/')
  expect(await page.evaluate(() => typeof window.require)).toBe('undefined')
  return { app, page }
}

const { app, page } = await start()
try {
  await page.locator('.level0').click()
  const chooser = page.waitForEvent('filechooser')
  await page.locator('.image-action').click()
  const buffer = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#00b4b2'
    ctx.fillRect(0, 0, 300, 150)
    return canvas.toDataURL().split(',')[1]
  })
  await (
    await chooser
  ).setFiles({ name: 'image.png', mimeType: 'image/png', buffer: Buffer.from(buffer, 'base64') })
  await expect(page.locator('.topic img')).toBeVisible()
  await page.locator('.level0').dblclick()
  await page.locator('textarea').fill('桌面版测试')
} finally {
  await app.close()
}

const next = await start()
try {
  const p = next.page
  await expect(p.locator('.level0')).toContainText('桌面版测试')
  await expect(p.locator('.topic img')).toBeVisible()
  await next.app.evaluate(({ session }, dir) => {
    session.defaultSession.on('will-download', (_event, item) => {
      item.setSavePath(dir + '/' + item.getFilename())
    })
  }, profile)
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
  await p.locator('.level0').click()
  await p.keyboard.press(mod + '+Shift+n')
  await p.locator('.note-editor').fill('桌面笔记')
  await p.keyboard.press(mod + '+Enter')
  await p.keyboard.press(mod + '+Shift+r')
  await p.locator('.level1').first().click()
  await expect(p.locator('.mark-handle')).toHaveCount(3)
  await p.keyboard.press('Space')
  await p.locator('.modal input').fill('桌面联系')
  await p.keyboard.press('Enter')
  for (const type of ['JSON', 'PDF', 'PNG', 'SVG', 'Markdown']) {
    await p.locator('.export').click()
    await p.locator('.export-menu button').filter({ hasText: type }).click()
    if (type !== 'JSON' && type !== 'Markdown') await p.getByText('确认导出').click()
    const file = path.join(profile, '产品发布计划.' + (type === 'Markdown' ? 'md' : type.toLowerCase()))
    await expect
      .poll(async () => (await readFile(file).catch(() => [])).length, { timeout: 10000 })
      .toBeGreaterThan(100)
    const bytes = await readFile(file)
    if (type === 'Markdown') {
      expect(bytes.toString()).toContain('桌面笔记')
      expect(bytes.toString()).toContain('桌面联系')
    }
    if (type === 'JSON') expect(JSON.parse(bytes).topics[0].image.data).toMatch(/^data:image/)
    if (type === 'PDF') expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1)
    if (type === 'PNG') expect(bytes.toString('ascii', 1, 4)).toBe('PNG')
    if (type === 'SVG') expect(bytes.toString()).toContain('<image ')
  }
  await p.keyboard.press(mod + '+n')
  await expect(p.locator('.level0')).toHaveText('中心主题')
  await p.screenshot({ path: path.join(profile, 'desktop.png') })
  console.log('Desktop launch, image, close, restore shortcuts and 5 exports passed.', profile)
} finally {
  await next.app.close()
}
