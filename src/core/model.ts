import { parseImage, type TopicImage } from './image'

export const layouts = ['mind', 'tree', 'org', 'timeline', 'matrix'] as const
export type Layout = (typeof layouts)[number]
export type Point = { x: number; y: number }
export type Relation = {
  id: string
  from: string
  to: string
  text: string
  start?: Point
  end?: Point
  bend?: Point
}
export type Frame = { id: string; members: string[]; text: string }

export function webLink(value: string) {
  try {
    const url = new URL(value)
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href
  } catch {
    /* incomplete URL */
  }
}

export type Line = 'curve' | 'step' | 'straight'
export type Style = {
  size?: number
  font?: 'sans' | 'serif' | 'mono'
  bold?: boolean
  italic?: boolean
  color?: string
  fill?: string
  radius?: number
  stroke?: string
  line?: Line
  weight?: number
}
export type Topic = {
  id: string
  parent: string | null
  text: string
  side?: -1 | 1
  collapsed?: boolean
  icon?: string
  image?: TopicImage
  note?: string
  link?: string
  free?: Point
  summary?: string[]
  style?: Style
  dx?: number
  dy?: number
  branch?: number
}
export type MapFile = {
  version: 1
  id: string
  name: string
  updated: number
  topics: Topic[]
  layout: Layout
  palette: number
  line: Line
  grid: boolean
  background?: string
  relations?: Relation[]
  frames?: Frame[]
}
export const palettes = [
  ['#7255ed', '#9563ec', '#518ef5', '#26b8ac', '#ff9147', '#f06d93', '#5fbc75'],
  ['#4376e6', '#6185ff', '#46acd9', '#62c8bf', '#4d8bfe', '#5e70c5', '#6dafe6'],
  ['#ed8054', '#fc916a', '#f7ae43', '#ef7479', '#efa74f', '#ef829a', '#e67658'],
  ['#289b82', '#54b283', '#95be68', '#4bbfbb', '#52ba90', '#22ab9b', '#89b868'],
  ['#c3619a', '#da70a0', '#ab78d9', '#f38b9e', '#e87389', '#d076cb', '#a781eb'],
  ['#475569', '#64748b', '#93a0b3', '#64748b', '#526076', '#8590a5', '#4b576e'],
]
export const id = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
export const fonts = {
  sans: '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  serif: '"Songti SC", SimSun, "Noto Serif CJK SC", serif',
  mono: 'Consolas, "Noto Sans Mono CJK SC", monospace',
}
export function newMap(sample = false): MapFile {
  const name = sample ? '产品发布计划' : '未命名导图'
  const root: Topic = {
    id: id(),
    parent: null,
    text: sample ? name : '中心主题',
    icon: sample ? 'rocket' : undefined,
  }
  const topics = [root]
  if (sample)
    [
      ['目标定位', 'target', '目标用户', '核心价值', '成功指标'],
      ['产品准备', 'box', '功能验收', '体验优化', '性能测试'],
      ['设计资源', 'pen', '品牌视觉', '宣传物料'],
      ['营销推广', 'megaphone', '渠道策略', '内容策划', '社媒预热'],
      ['上线执行', 'calendar', '上线检查', '正式发布', '应急预案'],
      ['数据复盘', 'chart', '数据监测', '用户反馈'],
    ].forEach(([text, icon, ...items], branch) => {
      const parent = id()
      topics.push({ id: parent, text, parent: root.id, icon, branch, side: branch < 3 ? -1 : 1 })
      for (const t of items) topics.push({ id: id(), text: t, parent })
    })
  return {
    version: 1,
    id: id(),
    name,
    topics,
    layout: 'mind',
    palette: 0,
    line: 'curve',
    grid: true,
    updated: Date.now(),
  }
}
export function childrenOf(topics: Topic[]) {
  const children = new Map<string, Topic[]>()
  for (const t of topics)
    if (t.parent !== null) {
      if (!children.has(t.parent)) children.set(t.parent, [])
      children.get(t.parent)!.push(t)
    }
  return children
}
export function subtree(topics: Topic[], key: string) {
  const children = childrenOf(topics),
    ids = new Set([key])
  for (const k of ids) for (const t of children.get(k) ?? []) ids.add(t.id)
  return ids
}
export function branchInfo(topics: Topic[]) {
  const branches = topics.filter((t) => t.parent === topics[0].id)
  const left = branches.filter((t) => t.side === -1).length
  return { branch: branches.length % 6, side: (left * 2 < branches.length ? -1 : 1) as -1 | 1 }
}
export function resetOffsets(ts: Topic[]) {
  return ts.map((t) => (t.dx || t.dy ? { ...t, dx: 0, dy: 0 } : t))
}
export function validColor(c: unknown): c is string {
  return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
}
const validLine = (l: unknown) => l === 'curve' || l === 'straight' || l === 'step'
export function importMap(data: string): MapFile {
  const a = JSON.parse(data)
  const bad = (): never => {
    throw Error('文件格式无效，请选择 Mind Lite 导出的 JSON')
  }
  if (
    a?.version !== 1 ||
    !Array.isArray(a.topics) ||
    a.topics[0]?.parent !== null ||
    typeof a.name !== 'string'
  )
    bad()
  function point(p?: Point, anchor = false) {
    if (p === undefined) return
    if (
      !p ||
      ![p.x, p.y].every((n) => Number.isFinite(n) && (anchor ? n >= 0 && n <= 1 : Math.abs(n) < 1e7))
    )
      return bad()
    return { x: p.x, y: p.y }
  }
  const ids = new Set<string>()
  const topics: Topic[] = a.topics.map((t: Topic) => {
    if (
      !t ||
      typeof t.id !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(t.id) ||
      ids.has(t.id) ||
      typeof t.text !== 'string'
    )
      bad()
    ids.add(t.id)
    const s = t.style ?? {},
      style: Style = {}
    for (const f of ['color', 'stroke', 'fill'] as const) if (validColor(s[f])) style[f] = s[f]
    if (s.font === 'serif' || s.font === 'mono') style.font = s.font
    if (typeof s.bold === 'boolean') style.bold = s.bold
    if (typeof s.italic === 'boolean') style.italic = s.italic
    if (validLine(s.line)) style.line = s.line
    for (const [key, min, max] of [
      ['size', 10, 60],
      ['radius', 0, 40],
      ['weight', 1, 8],
    ] as const) {
      const n = s[key]
      if (typeof n === 'number' && n >= min && n <= max) style[key] = n
    }
    const offset = (n?: number) => (typeof n === 'number' && Math.abs(n) < 1e6 ? n : 0)
    return {
      id: t.id,
      parent: t.parent,
      free: point(t.free),
      summary: t.summary,
      note: typeof t.note === 'string' ? t.note : undefined,
      link: typeof t.link === 'string' ? webLink(t.link) : undefined,
      text: t.text,
      side: t.side === -1 ? -1 : 1,
      style,
      icon: typeof t.icon === 'string' ? t.icon.slice(0, 40) : undefined,
      image: t.image === undefined ? undefined : parseImage(t.image),
      collapsed: !!t.collapsed,
      branch: Number.isInteger(t.branch) ? Math.abs(t.branch!) % 6 : undefined,
      dx: offset(t.dx),
      dy: offset(t.dy),
    }
  })
  function members(keys: string[]) {
    if (!Array.isArray(keys) || !keys.length || !keys.every((k) => ids.has(k))) return bad()
    return [...new Set(keys)]
  }
  for (const t of topics) {
    if (t.parent !== null && !ids.has(t.parent)) bad()
    if (!!t.free !== (t !== topics[0] && t.parent === null)) bad()
    if (t.summary !== undefined) {
      if (!t.free || !Array.isArray(t.summary) || t.summary.includes(t.id)) bad()
      t.summary = members(t.summary)
    }
  }
  // Reject cycles through summary membership as well as ordinary parent cycles.
  const dependents = new Map<string, string[]>()
  const pending = new Map<string, number>()
  const ready: string[] = []
  for (const t of topics) {
    const dependencies = t.parent ? [t.parent] : (t.summary ?? [])
    if (!dependencies.length) ready.push(t.id)
    pending.set(t.id, dependencies.length)
    for (const id of dependencies) {
      if (!dependents.has(id)) dependents.set(id, [])
      dependents.get(id)!.push(t.id)
    }
  }
  for (const id of ready)
    for (const child of dependents.get(id) ?? []) {
      const count = pending.get(child)! - 1
      pending.set(child, count)
      if (!count) ready.push(child)
    }
  if (ready.length !== topics.length) bad()
  const marks = new Set<string>()
  function mark(m: Frame | Relation) {
    if (
      !m ||
      typeof m.id !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(m.id) ||
      marks.has(m.id) ||
      typeof m.text !== 'string'
    )
      return bad()
    marks.add(m.id)
    return { id: m.id, text: m.text }
  }
  if (!Array.isArray(a.frames ?? []) || !Array.isArray(a.relations ?? [])) bad()
  const frames = (a.frames ?? []).map((f: Frame) => ({ ...mark(f), members: members(f.members) }))
  const relations = (a.relations ?? []).map((r: Relation) => {
    if (!r || !ids.has(r.from) || !ids.has(r.to) || r.from === r.to) return bad()
    return {
      ...mark(r),
      from: r.from,
      to: r.to,
      start: point(r.start, true),
      end: point(r.end, true),
      bend: point(r.bend),
    }
  })
  return {
    ...newMap(),
    name: a.name.trim().slice(0, 100) || '导入的导图',
    topics,
    frames,
    relations,
    layout: layouts.includes(a.layout) ? a.layout : 'mind',
    palette: Number.isInteger(a.palette) && palettes[a.palette] ? a.palette : 0,
    line: validLine(a.line) ? a.line : 'curve',
    grid: a.grid !== false,
    background: validColor(a.background) ? a.background : undefined,
  }
}
