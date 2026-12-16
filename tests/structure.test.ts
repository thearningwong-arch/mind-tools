import { it, expect } from 'vitest'
import { layout } from '../src/core/layout'
import { newMap, importMap, webLink } from '../src/core/model'
import { removeTopic, branch, cloneBranch } from '../src/core/structure'
import { markdown } from '../src/export/markdown'

for (const type of ['timeline', 'matrix'] as const)
  it(type + ' 布局适配多级分支和长文本', () => {
    const doc = newMap(true)
    doc.layout = type
    for (let i = 0; i < 45; i++)
      doc.topics.push({
        id: 't' + i,
        parent: doc.topics[i + 1].id,
        text: '更多信息'.repeat(5),
        note: '备注',
        style: { size: 24 },
      })
    const { boxes, guides } = layout(doc)
    expect(boxes.length).toBe(doc.topics.length)
    expect(guides.length).toBeGreaterThan(0)
    for (const [i, b] of boxes.entries()) {
      for (const a of boxes.slice(0, i))
        expect(
          a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y - b.art || b.y + b.h <= a.y - a.art,
        ).toBe(true)
    }
  })
it('复制分支时重建内部联系与外框，删除清理失效引用', () => {
  const doc = newMap(true)
  const [, t, a, b] = doc.topics
  doc.relations = [{ id: 'l', text: '查阅', from: a.id, to: b.id }]
  doc.frames = [{ id: 'f', text: '参考', members: [a.id, b.id] }]
  const { patch } = cloneBranch(doc, branch(doc, t), t, true)
  const next = importMap(JSON.stringify({ ...doc, ...patch }))
  expect(next.frames).toHaveLength(2)
  expect(next.relations?.[1].from).not.toBe(a.id)
  expect(next.relations?.[1].from).toBe(next.frames?.[1].members[0])
  const kept = removeTopic(doc, a, false, { x: 0, y: 0 })
  expect(kept.frames?.[0].members).toEqual([b.id])
  expect(kept.relations).toHaveLength(0)
})
it('折叠时隐藏未显示主题的联系和概要，Markdown 保留其内容', () => {
  const doc = newMap(true)
  const [, t, a, b] = doc.topics
  doc.topics.push({ id: 's', parent: null, text: '归纳', free: { x: 0, y: 0 }, summary: [a.id, b.id] })
  doc.relations = [{ id: 'l', from: a.id, to: b.id, text: '联系' }]
  t.collapsed = true
  const visible = layout(doc)
  expect(visible.marks).toHaveLength(0)
  expect(visible.boxes.some((b) => b.topic.id === 's')).toBe(false)
  expect(markdown(doc)).toContain('归纳')
  doc.topics.push({ id: 'child', parent: 's', text: '子主题' })
  doc.topics.at(-2)!.summary = ['child']
  expect(() => importMap(JSON.stringify(doc))).toThrow()
})
it('外部链接只接受不含凭据的 HTTP(S)，导入时移除危险协议', () => {
  for (const url of [
    'data:text/html,a',
    'file:///local',
    'javascript:alert(1)',
    'https://a:b@localhost',
  ])
    expect(webLink(url)).toBeUndefined()
  const doc = newMap()
  doc.topics[0].link = 'javascript:alert(1)'
  doc.topics[0].text = '<script>'
  const imported = importMap(JSON.stringify(doc))
  expect(imported.topics[0].link).toBeUndefined()
  expect(markdown(imported)).toContain('&lt;script&gt;')
})
