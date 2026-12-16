import { arrange, decorate, extent, type Guide, type MarkShape } from './geometry'
import { imageBox } from './image'
import { childrenOf, fonts, palettes, type MapFile, type Topic, type Line } from './model'
import { icons } from './art'

export type Rect = { x: number; y: number; w: number; h: number }
export type Box = Rect & {
  topic: Topic
  depth: number
  side: number
  count: number
  color: string
  fill: string
  stroke: string
  size: number
  font: string
  bold: boolean
  radius: number
  lines: string[]
  lineHeight: number
  iconWidth: number
  art: number
  picture?: Rect
  captionOffset: number
  infoHeight: number
  border: string
  textWidth: number
}
export type Wire = {
  child?: string
  path: string
  color: string
  weight: number
  dot?: { x: number; y: number }
}
export type Scene = {
  marks: MarkShape[]
  guides: Guide[]
  boxes: Box[]
  wires: Wire[]
  bounds: Rect
  bg: string
  org: boolean
}
const tint = (hex: string, ratio: number, base: string) => {
  const rgb = [1, 3, 5].map((i) => {
    const at = (c: string) => parseInt(c.slice(i, i + 2), 16)
    return Math.round(at(hex) * ratio + at(base) * (1 - ratio))
      .toString(16)
      .padStart(2, '0')
  })
  return '#' + rgb.join('')
}
let ctx: CanvasRenderingContext2D | null
const cached = new Map<string, number>()
function wrap(text: string, font: string, size: number) {
  if (!ctx && typeof document !== 'undefined') ctx = document.createElement('canvas').getContext('2d')
  if (ctx) ctx.font = font
  const lines: string[] = []
  let max = 0
  for (const part of text.split('\n')) {
    let line = '',
      w = 0
    for (const ch of part) {
      const k = font + ch
      let cw = cached.get(k)
      if (!cw) {
        cw = ctx?.measureText(ch).width ?? size
        if (cached.size > 12000) cached.clear()
        cached.set(k, cw)
      }
      if (w + cw > Math.max(245, 6 * size) && line) {
        lines.push(line)
        max = Math.max(max, w)
        w = 0
        line = ''
      }
      line += ch
      w += cw
    }
    lines.push(line)
    max = Math.max(max, w)
  }
  return { lines, textWidth: Math.ceil(max) }
}
function isDark(hex: string) {
  return (
    0.299 * parseInt(hex.slice(1, 3), 16) +
      0.587 * parseInt(hex.slice(3, 5), 16) +
      0.114 * parseInt(hex.slice(5), 16) <
    150
  )
}
function box(
  topic: Topic,
  depth: number,
  side: number,
  count: number,
  accent: string,
  dark: boolean,
): Box {
  const s = topic.style ?? {},
    root = !depth,
    mid = depth === 1
  const size = s.size ?? (root ? 24 : mid ? 17 : 15),
    bold = s.bold ?? (root || mid)
  const font = fonts[s.font ?? 'sans'],
    lineHeight = Math.ceil(size * 1.5)
  const { lines, textWidth } = wrap(topic.text, (bold ? '700 ' : '400 ') + size + 'px ' + font, size)
  const image = topic.image && imageBox(topic.image)
  const art = !image && topic.icon === 'rocket' ? 106 : 0
  const iconWidth = topic.icon && Object.hasOwn(icons, topic.icon) ? size + 12 : 0
  const w = Math.max(
    art ? 148 : 0,
    image ? image.w + 24 : 0,
    root ? 172 : mid ? 112 : 50,
    textWidth + iconWidth + (root ? 60 : mid ? 36 : 26),
  )
  const captionOffset = image ? image.h + 8 : 0
  const padding = root ? 14 : mid ? 11 : image ? 10 : 6
  const infoHeight = topic.note || topic.link ? 24 : 0
  const h = infoHeight + lines.length * lineHeight + 2 * padding + captionOffset
  const fill =
    s.fill ??
    (root
      ? accent
      : mid
        ? tint(accent, dark ? 0.22 : 0.13, dark ? '#171820' : '#ffffff')
        : 'transparent')
  const color =
    s.color ??
    (s.fill
      ? isDark(s.fill)
        ? '#ffffff'
        : '#262637'
      : root
        ? '#ffffff'
        : mid
          ? tint(accent, dark ? 0.5 : 0.68, dark ? '#ffffff' : '#15152a')
          : dark
            ? '#e0e1ea'
            : '#303344')
  return {
    topic,
    x: 0,
    y: 0,
    w,
    h,
    depth,
    side,
    count,
    color,
    fill,
    size,
    font,
    bold,
    lines,
    textWidth,
    lineHeight,
    iconWidth,
    art,
    picture: image && { ...image, x: (w - image.w) / 2, y: padding },
    captionOffset,
    infoHeight,
    radius: Math.min(h / 2, w / 2, s.radius ?? (root ? 16 : mid ? 12 : 8)),
    border:
      mid && !s.fill ? tint(accent, dark ? 0.45 : 0.32, dark ? '#181822' : '#ffffff') : 'transparent',
    stroke: topic.style?.stroke ?? accent,
  }
}
export function connect(from: Box, to: Box, org: boolean, line: Line): Wire {
  const side = to.side
  const x = from.x + from.w * (org ? 0.5 : side === 1 ? 1 : 0),
    y = from.y + from.h * (org ? 1 : 0.5)
  const a = to.x + to.w * (org ? 0.5 : side === 1 ? 0 : 1),
    b = to.y + (org ? -to.art : to.h / 2)
  const mx = (x + a) / 2,
    my = (y + b) / 2
  const bend = org ? `C${x} ${my} ${a} ${my}` : `C${mx} ${y} ${mx} ${b}`
  const step = org ? `L${x} ${my} L${a} ${my} L` : `L${mx} ${y} L${mx} ${b} L`
  return {
    path: `M${x} ${y} ${line === 'curve' ? bend : line === 'step' ? step : 'L'} ${a} ${b}`,
    color: to.stroke,
    weight: to.topic.style?.weight ?? (to.depth === 1 ? 2.8 : 1.8),
    dot: to.depth > 1 ? { x: a, y: b } : undefined,
  }
}
// Iterative two-pass tree layout. Siblings reserve the entire cross-axis
// interval of their descendants, including artwork and manual displacement.
export function layout(doc: MapFile, dark = false): Scene {
  const { topics } = doc,
    org = doc.layout === 'org',
    children = childrenOf(topics)
  const colors = palettes[doc.palette],
    bg = doc.background ?? (dark ? '#181921' : '#fbfbfe')
  const boxes: Box[] = [],
    wires: Wire[] = [],
    byId = new Map<string, Box>()
  const queue = [{ topic: topics[0], depth: 0, side: 1, accent: colors[0] }]
  for (const topic of topics)
    if (topic.free) queue.push({ topic, depth: 1, side: 1, accent: colors[topic.summary ? 3 : 1] })
  for (const { topic, depth, side, accent } of queue) {
    const kids = children.get(topic.id) ?? [],
      b = box(topic, depth, side, kids.length, accent, doc.background ? isDark(bg) : dark)
    boxes.push(b)
    byId.set(topic.id, b)
    if (!topic.collapsed)
      kids.forEach((k, i) =>
        queue.push({
          topic: k,
          depth: depth + 1,
          side: depth === 0 && doc.layout === 'mind' ? (k.side ?? 1) : side,
          accent: depth === 0 ? colors[((k.branch ?? i) % 6) + 1] : accent,
        }),
      )
  }
  const spans = new Map<Box, { min: number; max: number }>(),
    offsets = new Map<Box, number>()
  for (let i = boxes.length - 1; i >= 0; i--) {
    const p = boxes[i],
      half = (org ? p.w : p.h) / 2
    let min = -half - (org ? 0 : p.art),
      max = half
    const kids = (children.get(p.topic.id) ?? []).map((k) => byId.get(k.id)).filter((k): k is Box => !!k)
    for (const side of [-1, 1]) {
      const group = kids.filter((k) => k.side === side)
      const gap = p.depth === 0 ? (org ? 54 : 74) : org ? 23 : 16
      const extents = group.map((k) => spans.get(k)!)
      const width = extents.reduce((sum, e) => sum + e.max - e.min + gap, 0) - gap
      let cursor = -width / 2,
        last = -Infinity
      const starts = group.map((_, j) => {
        const start = cursor
        cursor += extents[j].max - extents[j].min + gap
        return start
      })
      const delta = group.map((k) => (org ? k.topic.dx : k.topic.dy) ?? 0)
      for (let j = 0; j < starts.length; j++) starts[j] += Math.min(0, delta[j])
      for (let j = starts.length - 2; j >= 0; j--) {
        starts[j] = Math.min(
          starts[j],
          starts[j + 1] - extents[j].max + extents[j].min - Math.min(12, gap),
        )
      }
      group.forEach((k, j) => {
        const e = extents[j]
        const pos = Math.max(starts[j] + Math.max(0, delta[j]), last) - e.min
        offsets.set(k, pos)
        last = pos + e.max + Math.min(12, gap)
        min = Math.min(min, pos + e.min)
        max = Math.max(max, pos + e.max)
      })
    }
    spans.set(p, { min, max })
  }
  for (const b of boxes) {
    const t = b.topic,
      p = t.parent ? byId.get(t.parent) : null
    if (!p) {
      b.x = (t.free?.x ?? 0) - b.w / 2
      b.y = (t.free?.y ?? 0) - b.h / 2
    } else {
      const gap = org ? 64 : b.depth === 1 ? 92 : 51
      const pos = offsets.get(b)!
      if (org) {
        b.x = p.x + (p.w - b.w) / 2 + pos
        b.y = p.y + p.h + Math.max(28, gap + (t.dy ?? 0)) + b.art
      } else {
        b.y = p.y + (p.h - b.h) / 2 + pos
        const d = Math.max(28, gap + b.side * (t.dx ?? 0))
        b.x = b.side === 1 ? p.x + p.w + d : p.x - b.w - d
      }
    }
  }
  const guides: Guide[] = [],
    extents: Rect[] = [],
    custom = new Map<string, Wire | null>()
  arrange(doc, boxes[0], byId, children, guides, extents, custom)
  const marks = decorate(doc, byId, children, guides, extents)
  const visible = boxes.filter((b) => byId.has(b.topic.id))
  for (const b of visible) {
    const t = b.topic
    if (!t.parent) continue
    const wire = custom.has(t.id)
      ? custom.get(t.id)
      : connect(byId.get(t.parent)!, b, org, t.style?.line ?? doc.line)
    if (wire) wires.push({ ...wire, child: t.id })
  }
  return { boxes: visible, wires, marks, guides, bounds: extent([...visible, ...extents]), bg, org }
}
