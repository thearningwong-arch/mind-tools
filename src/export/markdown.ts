import { childrenOf, type MapFile } from '../core/model'

function escape(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/([\\*\x60_[\]~#|!])/g, '\\$1')
    .replace(/\r?\n/g, '<br>')
}

// Include collapsed branches and independent trees, in document order.
export function markdown(doc: MapFile) {
  const children = childrenOf(doc.topics)
  const names = new Map(doc.topics.map((t) => [t.id, escape(t.text)]))
  const name = (id: string) => names.get(id)!
  const lines: string[] = []
  for (const root of doc.topics.filter((t) => !t.parent)) {
    const stack = [{ t: root, depth: 0 }]
    while (stack.length) {
      const { t, depth } = stack.pop()!
      const title = t.link ? '[' + name(t.id) + '](<' + t.link + '>)' : name(t.id)
      const pad = '  '.repeat(Math.min(64, Math.max(0, depth - 1)))
      if (!depth) {
        lines.push((t.summary ? '## 概要 · ' : t.free ? '## 自由主题 · ' : '# ') + title, '')
        if (t.summary) lines.push('归纳自 ' + t.summary.map(name).join('、'), '')
      } else lines.push(pad + '- ' + (depth > 65 ? '第 ' + depth + ' 层 · ' : '') + title)
      const prefix = depth ? pad + '  ' : ''
      if (t.note)
        lines.push('', ...t.note.split(/\r?\n/).map((line) => prefix + '> ' + escape(line)), '')
      if (t.image) lines.push('', prefix + '![主题图片](' + t.image.data + ')', '')
      const kids = children.get(t.id) ?? []
      for (let i = kids.length - 1; i >= 0; i--) stack.push({ t: kids[i], depth: depth + 1 })
    }
    lines.push('')
  }
  if (doc.frames?.length)
    lines.push(
      '## 外框',
      '',
      ...doc.frames.map(
        (f) => '- ' + (f.text ? escape(f.text) + ' · ' : '') + f.members.map(name).join('、'),
      ),
      '',
    )
  if (doc.relations?.length)
    lines.push(
      '## 联系',
      '',
      ...doc.relations.map(
        (r) => '- ' + name(r.from) + ' → ' + name(r.to) + (r.text ? ' · ' + escape(r.text) : ''),
      ),
      '',
    )
  return lines.join('\n')
}
