import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { PDFDocument } from 'pdf-lib'
import { execFileSync } from 'node:child_process'

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
  await page.goto('/')
  await expect(page.locator('.topic')).toHaveCount(23)
})
const item = (p: Page, s: string) => p.locator('.topic').filter({ hasText: s }).first()
const title = (p: Page, s: string) => p.locator('button[title^="' + s + '"]').first()
test('编辑、输入法选词、Tab / Enter、原生输入框快捷键与恢复', async ({ page }) => {
  const key = (s: string) => page.keyboard.press(s)
  await item(page, '内容策划').dblclick()
  const ed = page.locator('textarea')
  await expect(ed).toBeFocused()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.imeSetComposition', { text: 'zhongwen', selectionStart: 8, selectionEnd: 8 })
  await key('Enter')
  await expect(ed).toBeVisible()
  await cdp.send('Input.insertText', { text: '中文主题' })
  await key('Enter')
  await expect(ed).toHaveCount(0)
  await expect(item(page, '中文主题')).toBeVisible()
  await key('Tab')
  await ed.fill('新建子主题')
  await key('Enter')
  await key('Enter')
  await ed.fill('同级测试')
  await key('Shift+Enter')
  await page.keyboard.insertText('换行')
  await key('Enter')
  await expect(page.locator('.topic')).toHaveCount(25)
  await expect(item(page, '同级测试')).toContainText('换行')
  await key('Control+z')
  await expect(item(page, '同级测试')).toHaveCount(0)
  await key('Control+Shift+z')
  await expect(item(page, '同级测试')).toBeVisible()
  await key('Control+f')
  await page.getByPlaceholder('输入主题内容').fill('新建')
  await key('Enter')
  await expect(page.locator('.chosen')).toContainText('新建子主题')
  await key('F2')
  await key('Control+a')
  await page.keyboard.type('vfh')
  await key('Control+z')
  await key('Escape')
  await expect(item(page, '新建子主题')).toBeVisible()
  await expect(page.locator('.save-status')).toHaveText('已保存')
  await page.reload()
  await expect(page.locator('.topic')).toHaveCount(25)
  await expect(item(page, '同级测试')).toContainText('换行')
})
test('复制粘贴、管理文件、导出和重新导入 JSON', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await item(page, '产品准备').click()
  await page.keyboard.press('Control+c')
  await title(page, '我的导图').click()
  await page.getByText('新建', { exact: true }).click()
  await expect(page.locator('.topic')).toHaveCount(1)
  await page.keyboard.press('Control+v')
  await expect(page.locator('.topic')).toHaveCount(5)
  await title(page, '我的导图').click()
  await title(page, '重命名').click()
  await page.locator('.file-row input').fill('我的研发计划')
  await page.keyboard.press('Enter')
  await title(page, '关闭').click()
  await expect(page.locator('.filename')).toContainText('我的研发计划')
  await page.locator('.export').click()
  const dl = page.waitForEvent('download')
  await page.getByText('JSON 源文件').click()
  const path = await (await dl).path()
  expect(JSON.parse(readFileSync(path, 'utf8')).topics.length).toBe(5)
  await page.locator('.filename').click()
  await page.locator('input[type=file]').setInputFiles(path)
  await expect(page.locator('.modal')).toHaveCount(0)
  await page.locator('.filename').click()
  await expect(page.locator('.file-row')).toHaveCount(3)
  await title(page, '删除导图').click()
  await page.getByText('确认删除').click()
  await expect(page.locator('.file-row')).toHaveCount(2)
})
test('拖动并重新归属、折叠、重做、布局和样式', async ({ page }) => {
  const node = item(page, '目标用户'),
    dest = item(page, '产品准备')
  const a = (await node.boundingBox())!,
    b = (await dest.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 })
  await expect(page.locator('.drop')).toContainText('产品准备')
  await page.mouse.up()
  await dest.click()
  await page.keyboard.press('Control+/')
  await expect(node).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(node).toBeVisible()
  await page.keyboard.press('Control+y')
  await expect(node).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await title(page, '增大字号').click()
  await expect(dest).toHaveCSS('font-size', '18px')
  await page.getByText('画布', { exact: true }).click()
  await page.getByText('组织结构图', { exact: true }).click()
  await title(page, '深色模式').click()
  await expect(page.locator('.app')).toHaveClass(/dark/)
  await page.getByText('逻辑图', { exact: true }).click()
  await title(page, '适应画布').click()
  await expect(page.locator('.wires path')).toHaveCount(22)
})
async function exportFile(page: Page, type: string, opts?: () => Promise<void>) {
  await page.locator('.export').click()
  await page.locator('.export-menu button').filter({ hasText: type }).click()
  if (opts) await opts()
  const dl = page.waitForEvent('download', { timeout: 15000 })
  await page.getByText('确认导出').click()
  return await (await dl).path()
}
test('离线启动、视口外中文矢量 PDF、自定义边距、高清 PNG 和 SVG', async ({
  page,
  context,
}, testInfo) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.topic')).toHaveCount(23)
  await title(page, '放大').click()
  await page.mouse.move(150, 150)
  await page.mouse.down()
  await page.mouse.move(1100, 550, { steps: 10 })
  await page.mouse.up()
  const labels = await page.locator('.topic>span.whitespace-pre').allTextContents()
  expect(labels).toHaveLength(23)
  const file = await exportFile(page, 'PDF', async () => {
    await page.getByLabel('纸张尺寸').selectOption('自定义')
    await page.getByLabel('边长1').fill('180')
    await page.getByLabel('边长2').fill('310')
    await page.getByText('纵向').click()
    await page.getByLabel('边距').fill('20')
  })
  const pdf = await PDFDocument.load(readFileSync(file))
  expect(pdf.getPageCount()).toBe(1)
  expect(pdf.getPage(0).getWidth()).toBeCloseTo((180 * 72) / 25.4, 1)
  expect(pdf.getPage(0).getHeight()).toBeCloseTo((310 * 72) / 25.4, 1)
  await testInfo.attach('map.pdf', { path: file, contentType: 'application/pdf' })
  if (process.env.CHECK_PDF) {
    execFileSync('python', ['scripts/check_pdf.py', file])
    const text = execFileSync('pdftotext', [file, '-'], { encoding: 'utf8' }).replace(/\s/g, '')
    for (const label of labels) expect(text).toContain(label)
    expect(
      execFileSync('pdfimages', ['-list', file], { encoding: 'utf8' }).trim().split('\n'),
    ).toHaveLength(2)
  }
  const svg = readFileSync(await exportFile(page, 'SVG'), 'utf8')
  for (const label of labels) expect(svg).toContain(label)
  const png = readFileSync(await exportFile(page, 'PNG'))
  expect(png.readUInt32BE(16)).toBeGreaterThan(2800)
})

test('三千节点导入、缩放总览、查找末端主题及完整导出', async ({ page }) => {
  const start = Date.now()
  const topics = Array.from({ length: 3000 }, (_, i) => ({
    id: 'k' + i,
    parent: i ? 'k' + Math.floor((i - 1) / 6) : null,
    text: '主题编号' + i,
    side: i % 2 ? 1 : -1,
  }))
  await page.locator('.filename').click()
  await page.locator('input[type=file]').setInputFiles({
    name: '3k.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, name: '大图测试', topics })),
  })
  await expect(page.locator('.overview-note')).toBeVisible()
  console.log('3000 nodes → overview ms:', Date.now() - start)
  await page.keyboard.press('Control+f')
  await page.getByPlaceholder('输入主题内容').fill('主题编号2999')
  await page.keyboard.press('Enter')
  await expect(page.locator('.chosen')).toContainText('主题编号2999')
  await expect(page.locator('.chosen')).toBeInViewport()
  expect(await page.locator('.topic').count()).toBeLessThan(500)
  const svg = readFileSync(await exportFile(page, 'SVG'), 'utf8')
  expect(svg.match(/<text /g)).toHaveLength(3000)
  if (process.env.CHECK_PDF) {
    const path = await exportFile(page, 'PDF')
    const text = execFileSync('pdftotext', ['-raw', path, '-'], { encoding: 'utf8' }).replace(/\s/g, '')
    expect(text.match(/主题编号/g)).toHaveLength(3000)
  }
  await page.keyboard.press('Escape') // 选中时直接输入数字会编辑主题
  await page.keyboard.press('1')
  await expect(page.locator('.overview-note')).toBeVisible()
})

test('输入过程中刷新恢复草稿，取消编辑不会覆盖', async ({ page }) => {
  await item(page, '目标定位').dblclick()
  await page.locator('textarea').fill('未失焦的中文草稿')
  await page.reload()
  await expect(item(page, '未失焦的中文草稿')).toBeVisible()
  await item(page, '未失焦的中文草稿').dblclick()
  await page.locator('textarea').fill('取消输入')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(item(page, '未失焦的中文草稿')).toBeVisible()
})

test('单文件版在没有其他资源时可编辑和导出 PDF', async ({ page, context }) => {
  const html = readFileSync('portable/Mind-Lite.html')
  const external: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) external.push(r.url())
  })
  const url = 'http://localhost:4175/'
  await page.route(url, (r) => r.fulfill({ body: html, contentType: 'text/html' }))
  await context.setOffline(true)
  await page.goto(url)
  await expect(page.locator('.topic')).toHaveCount(23)
  await item(page, '营销推广').dblclick()
  await page.locator('textarea').fill('离线应用')
  await page.keyboard.press('Enter')
  await expect(page.locator('.save-status')).toHaveText('已保存')
  await page.reload()
  await expect(item(page, '离线应用')).toBeVisible()
  const file = await exportFile(page, 'PDF')
  expect((await PDFDocument.load(readFileSync(file))).getPageCount()).toEqual(1)
  expect(external.filter((u) => u !== url)).toEqual([])
})

async function sampleImage(page: Page, mimeType = 'image/png') {
  const data = await page.evaluate((type) => {
    const canvas = document.createElement('canvas')
    canvas.width = 2000
    canvas.height = 1000
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#12fe45'
    ctx.fillRect(0, 0, 2000, 1000)
    return canvas.toDataURL(type).split(',')[1]
  }, mimeType)
  return { name: '示例.' + mimeType.split('/')[1], mimeType, buffer: Buffer.from(data, 'base64') }
}
test('添加、调整、撤销、持久化、导出和导入主题图片', async ({ page }, testInfo) => {
  const node = item(page, '品牌视觉')
  await node.click()
  const chooser = page.waitForEvent('filechooser')
  await title(page, '添加图片').click()
  await (await chooser).setFiles(await sampleImage(page))
  const img = node.locator('img')
  await expect(img).toHaveJSProperty('naturalWidth', 1600)
  await expect(img).toHaveCSS('height', '80px')
  await page.getByText('大图', { exact: true }).click()
  await expect(img).toHaveCSS('width', '256px')
  await page.getByText('移除图片', { exact: true }).click()
  await expect(img).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(img).toHaveCSS('width', '256px')
  await expect(page.locator('.save-status')).toHaveText('已保存')
  await page.reload()
  await expect(img).toHaveJSProperty('naturalHeight', 800)
  await testInfo.attach('with-image', { body: await page.screenshot(), contentType: 'image/png' })
  const dl = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const path = await (await dl).path()
  await page.locator('.filename').click()
  await page.locator('input[type=file]').setInputFiles(path)
  await expect(page.locator('.modal')).toHaveCount(0)
  await expect(img).toHaveJSProperty('naturalWidth', 1600)
  expect(readFileSync(await exportFile(page, 'SVG'), 'utf8')).toContain('href="data:image/png;base64,')
  const png = readFileSync(await exportFile(page, 'PNG')).toString('base64')
  const pixels = await page.evaluate(async (src) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, img.width, img.height).data
    let green = 0
    for (let i = 0; i < data.length; i += 4)
      if (data[i] === 18 && data[i + 1] === 254 && data[i + 2] === 69) green++
    return green
  }, png)
  expect(pixels).toBeGreaterThan(256 * 128 * 8)
  const pdf = await exportFile(page, 'PDF')
  expect(readFileSync(pdf).toString('latin1')).toContain('/Subtype /Image')
  if (process.env.CHECK_PDF)
    expect(execFileSync('pdfimages', ['-list', pdf], { encoding: 'utf8' })).toMatch(/1600\s+800/)
})
test('拖入 WebP、粘贴 JPEG、保留分支图片和拒绝无效图片', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const node = item(page, '产品准备')
  for (const [type, mime] of [
    ['drop', 'image/webp'],
    ['paste', 'image/jpeg'],
  ]) {
    const f = await sampleImage(page, mime)
    await node.evaluate(
      (target, { type, mime, data }) => {
        const transfer = new DataTransfer()
        transfer.items.add(
          new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], 'image', { type: mime }),
        )
        target.dispatchEvent(
          type === 'drop'
            ? new DragEvent(type, { bubbles: true, dataTransfer: transfer })
            : new ClipboardEvent(type, { bubbles: true, clipboardData: transfer }),
        )
      },
      { type, mime, data: f.buffer.toString('base64') },
    )
    await expect(node.locator('img')).toHaveAttribute(
      'src',
      mime.endsWith('jpeg') ? /^data:image\/jpeg/ : /^data:image\/png/,
    )
  }
  const chooser = page.waitForEvent('filechooser')
  await title(page, '替换图片').click()
  await (await chooser).setFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('oops') })
  await expect(page.locator('.toast')).toContainText('无法读取')
  await page.keyboard.press('Control+c')
  await item(page, '营销推广').click()
  await page.keyboard.press('Control+v')
  await expect(page.locator('.topic img')).toHaveCount(2)
  await expect(page.locator('.chosen img')).toHaveAttribute('src', /^data:image\/jpeg/)
  expect(readFileSync(await exportFile(page, 'PDF')).toString('latin1')).toContain('/DCTDecode')
})
