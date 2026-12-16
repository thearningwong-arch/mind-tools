import { describe, it, expect } from 'vitest'
import { layout, type Scene } from '../src/core/layout'
import { newMap, importMap, subtree } from '../src/core/model'
import { pageMetrics, svgImage, graphics } from '../src/export/graphics'

function checkScene({ boxes, wires, bounds }: Scene) {
  expect(wires).toHaveLength(boxes.length - 1)
  for (const [i, b] of boxes.entries()) {
    expect(
      b.x >= bounds.x &&
        b.y - b.art >= bounds.y &&
        b.x + b.w <= bounds.x + bounds.w &&
        b.y + b.h <= bounds.y + bounds.h,
    ).toBe(true)
    for (let j = 0; j < i; j++) {
      const a = boxes[j]
      if (a.x + a.w > b.x && b.x + b.w > a.x && a.y + a.h > b.y - b.art && b.y + b.h > a.y - a.art)
        throw Error('主题重叠 ' + a.topic.text + ' / ' + b.topic.text)
    }
  }
}
describe('布局与导出', () => {
  for (const type of ['mind', 'tree', 'org'] as const)
    it(type + ' 在多层、长文本和手动偏移下不重叠', () => {
      const doc = newMap(true)
      doc.layout = type
      for (let i = 0; i < 180; i++)
        doc.topics.push({
          id: String(i),
          parent: doc.topics[i % 37].id,
          text: '测试' + i + '研讨'.repeat(i % 19),
          icon: i % 15 === 0 ? 'rocket' : undefined,
          dx: 170 - i * 2,
          dy: 150 - i * 2,
          style: { size: 12 + (i % 25) },
        })
      const scene = layout(doc)
      checkScene(scene)
      expect(scene.boxes.length).toBe(doc.topics.length)
      const { scale, left, top, width, height } = pageMetrics(scene, {
        width: 297,
        height: 210,
        landscape: true,
        margin: 12,
      })
      const m = (12 * 72) / 25.4
      for (const b of scene.boxes) {
        expect(
          left + b.x * scale >= m &&
            left + (b.x + b.w) * scale <= width - m &&
            top + (b.y - b.art) * scale >= m &&
            top + (b.y + b.h) * scale <= height - m,
        ).toBe(true)
      }
    })
  it('折叠只隐藏子树，SVG 转义用户文本', async () => {
    const doc = newMap(true)
    doc.topics[1].collapsed = true
    doc.topics[0].text = '<script>&'
    const scene = layout(doc)
    expect(subtree(doc.topics, doc.topics[1].id).size).toBe(4)
    expect(scene.boxes).toHaveLength(20)
    const svg = await svgImage(scene).blob.text()
    expect(svg).not.toContain('目标用户')
    expect(svg).toContain('&lt;script&gt;&amp;')
    expect(() => pageMetrics(scene, { width: 100, height: 100, landscape: false, margin: 50 })).toThrow()
  })
  it('JSON 保留样式并拒绝孤立、重复、循环引用和非法颜色', () => {
    const doc = newMap(true)
    doc.topics[3].style = { color: '#12da25', size: 32, line: 'step', fill: 'red" onload="alert(1)' }
    const read = () => importMap(JSON.stringify(doc))
    expect(read().topics[3].style).toEqual({ color: '#12da25', size: 32, line: 'step' })
    doc.topics[1].parent = 'missing'
    expect(read).toThrow()
    doc.topics[1].parent = doc.topics[2].id
    expect(read).toThrow()
    doc.topics[1].id = doc.topics[0].id
    expect(read).toThrow()
  })
  it('一万节点布局和图形生成，无递归栈限制', () => {
    const doc = newMap()
    for (let i = 1; i < 10000; i++)
      doc.topics.push({ id: String(i), parent: doc.topics[i - 1].id, text: '深度测试' + i })
    const start = performance.now(),
      scene = layout(doc)
    console.log('10k layout ms:', Math.round(performance.now() - start))
    expect(scene.boxes).toHaveLength(10000)
    expect(graphics(scene).labels.length).toBe(10000)
  })
})

describe('主题图片', () => {
  const image = {
    data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+sL9sAAAAASUVORK5CYII=',
    width: 1,
    height: 1,
    size: 160 as const,
  }
  it('图片在三种布局中占位，收起后不导出子主题图片', () => {
    const doc = newMap(true)
    for (const t of doc.topics) t.image = image
    for (const type of ['mind', 'tree', 'org'] as const) {
      doc.layout = type
      const scene = layout(importMap(JSON.stringify(doc)))
      checkScene(scene)
      expect(graphics(scene).images).toHaveLength(23)
      expect(scene.boxes[0].art).toBe(0)
      for (const b of scene.boxes) {
        const p = b.picture!
        expect(p.x).toBeGreaterThanOrEqual(0)
        expect(p.y + p.h).toBeLessThanOrEqual(b.h - b.lineHeight)
      }
    }
    doc.topics[0].collapsed = true
    expect(graphics(layout(doc)).images).toHaveLength(1)
  })
  it('拒绝远程资源、SVG、属性注入和超大尺寸', () => {
    const doc = newMap()
    for (const patch of [
      { data: 'https://example.com/image.png' },
      { data: 'data:image/svg+xml,<svg/>' },
      { data: image.data + '" onload="foo' },
      { height: 1601 },
      { width: 0 },
      { size: -1 },
    ]) {
      Object.assign(doc.topics[0], { image: { ...image, ...patch } })
      expect(() => importMap(JSON.stringify(doc))).toThrow()
    }
  })
})
