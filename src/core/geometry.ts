import type { Box, Rect, Wire } from './layout'
import type { MapFile, Point, Relation, Topic } from './model'

export function extent(boxes: Rect[]): Rect {
  let x = Infinity,
    y = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const b of boxes) {
    x = Math.min(x, b.x)
    y = Math.min(y, b.y - ('art' in b ? Number(b.art) : 0))
    right = Math.max(right, b.x + b.w)
    bottom = Math.max(bottom, b.y + b.h)
  }
  return { x, y, w: right - x, h: bottom - y }
}
export function shift(boxes: Box[], dx: number, dy: number) {
  for (const b of boxes) {
    b.x += dx
    b.y += dy
  }
}
export function collect(ids: string[], byId: Map<string, Box>, children: Map<string, Topic[]>) {
  const result: Box[] = []
  const keys = new Set(ids)
  for (const key of keys) {
    const b = byId.get(key)
    if (!b) continue
    result.push(b)
    for (const child of children.get(key) ?? []) keys.add(child.id)
  }
  return result
}

export type Guide = { path: string; color: string; weight: number }
export function arrange(
  doc: MapFile,
  root: Box,
  byId: Map<string, Box>,
  children: Map<string, Topic[]>,
  guides: Guide[],
  extents: Rect[],
  custom: Map<string, Wire | null>,
) {
  if (doc.layout !== 'timeline' && doc.layout !== 'matrix') return
  const kids = (b: Box) =>
    (children.get(b.topic.id) ?? []).map((t) => byId.get(t.id)).filter((n): n is Box => !!n)
  const branches = kids(root)
  if (!branches.length) return
  const group = (b: Box) => collect([b.topic.id], byId, children)
  if (doc.layout === 'timeline') {
    // Alternate sides of the axis. Only subtrees on the same side need full width.
    const initial = root.x + root.w + 42
    const cursors = [initial, initial]
    let previous = initial - 100
    branches.forEach((b, i) => {
      const list = group(b),
        r = extent(list)
      const top = i % 2 === 0
      const dx =
        Math.max(cursors[i % 2] - r.x, previous + 94 - b.x - b.w / 2) + Math.max(-18, b.topic.dx ?? 0)
      const distance = Math.max(34, 56 + (top ? -1 : 1) * (b.topic.dy ?? 0))
      shift(list, dx, top ? -distance - r.y - r.h : distance - r.y)
      cursors[i % 2] = r.x + dx + r.w + 46
      const x = b.x + b.w / 2
      previous = x
      custom.set(b.topic.id, {
        path: `M${x} 0V${top ? b.y + b.h : b.y - b.art}`,
        dot: { x, y: 0 },
        weight: 2,
        color: b.stroke,
      })
    })
    const arrow = Math.max(...cursors) - 20
    guides.push({
      path: `M${root.x + root.w} 0H${arrow}m-9 -7l9 7-9 7`,
      color: root.stroke,
      weight: 2.5,
    })
    extents.push({ x: arrow, y: -7, w: 0, h: 14 })
    return
  }
  // Each branch is a column. Its children occupy aligned rows; their subtrees
  // stay together inside the cells.
  const heights: number[] = []
  const columns = branches.map((b) => {
    const cells = [[b], ...kids(b).map(group)].map((nodes, i) => {
      const rect = extent(nodes)
      heights[i] = Math.max(heights[i] ?? 0, rect.h + 44)
      custom.set(nodes[0].topic.id, null)
      return { nodes, rect }
    })
    return { cells, width: cells.reduce((w, c) => Math.max(w, c.rect.w + 58), 168) }
  })
  const w = columns.reduce((v, c) => v + c.width, 0),
    h = heights.reduce((a, b) => a + b, 0)
  const y = root.y + root.h + 40
  let x = -w / 2
  let path = `M${x} ${y}h${w}v${h}h${-w}Z`
  for (const column of columns) {
    let cy = y
    column.cells.forEach(({ nodes, rect }, row) => {
      shift(nodes, x + (column.width - rect.w) / 2 - rect.x, cy + (heights[row] - rect.h) / 2 - rect.y)
      cy += heights[row]
    })
    x += column.width
    if (x < w / 2) path += `M${x} ${y}v${h}`
  }
  let cy = y
  for (const height of heights.slice(0, -1)) {
    cy += height
    path += `M${-w / 2} ${cy}h${w}`
  }
  guides.push({ path, color: '#9896bc', weight: 1.15 })
  extents.push({ x: -w / 2, y, w, h })
}

export type MarkShape = Guide & {
  id: string
  text: string
  kind: 'relation' | 'frame'
  label: Rect
  handles?: { start: Point; end: Point; bend: Point }
  arrow?: string
}
const label = (text: string, x: number, y: number): Rect => {
  const w = Math.max(
    26,
    Array.from(text).reduce((sum, c) => sum + (/^[ -~]$/.test(c) ? 9 : 14), 18),
  )
  return { x: x - w / 2, y: y - 12, w, h: 24 }
}
const center = (b: Rect) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
export function anchor(b: Rect, point: Point) {
  const c = center(b),
    dx = (point.x - c.x) / b.w,
    dy = (point.y - c.y) / b.h
  const scale = Math.max(Math.abs(dx), Math.abs(dy)) * 2
  return scale
    ? { x: Math.max(0, Math.min(1, 0.5 + dx / scale)), y: Math.max(0, Math.min(1, 0.5 + dy / scale)) }
    : { x: 1, y: 0.5 }
}
export function relationShape(r: Relation, a: Box, b: Box): MarkShape {
  const ac = center(a),
    bc = center(b)
  const { x: dx, y: dy } = { x: bc.x - ac.x, y: bc.y - ac.y }
  const len = Math.hypot(dx, dy) || 1
  const curve = Math.min(180, Math.max(80, len * 0.42))
  const offset = r.bend ?? { x: (dy / len) * curve, y: (-dx / len) * curve }
  const mid = { x: (ac.x + bc.x) / 2 + offset.x, y: (ac.y + bc.y) / 2 + offset.y }
  const at = (box: Box, p = anchor(box, mid)) => ({ x: box.x + p.x * box.w, y: box.y + p.y * box.h })
  const start = at(a, r.start),
    end = at(b, r.end)
  const bend = mid
  const x = (start.x + end.x + 2 * bend.x) / 4,
    y = (start.y + end.y + 2 * bend.y) / 4
  const angle = Math.atan2(end.y - bend.y, end.x - bend.x)
  const wing = (alpha: number) =>
    `${end.x - 10 * Math.cos(angle + alpha)} ${end.y - 10 * Math.sin(angle + alpha)}`
  return {
    id: r.id,
    text: r.text,
    kind: 'relation',
    color: '#9971ed',
    weight: 2,
    path: `M${start.x} ${start.y}Q${bend.x} ${bend.y} ${end.x} ${end.y}`,
    arrow: `M${wing(0.5)}L${end.x} ${end.y}L${wing(-0.5)}`,
    handles: { start, end, bend },
    label: label(r.text, x, y),
  }
}
export function decorate(
  doc: MapFile,
  byId: Map<string, Box>,
  children: Map<string, Topic[]>,
  guides: Guide[],
  extents: Rect[],
) {
  const marks: MarkShape[] = []
  const area = (keys: string[]) => collect(keys, byId, children)
  for (const topic of doc.topics) {
    if (!topic.summary) continue
    const summary = byId.get(topic.id)
    if (!summary) continue
    const nodes = area([topic.id]),
      own = new Set(nodes)
    const members = area(topic.summary).filter((b) => !own.has(b))
    if (!members.length) {
      for (const b of nodes) byId.delete(b.topic.id)
      continue
    }
    const r = extent(members)
    const left = doc.layout === 'mind' && r.x + r.w / 2 < 0
    const dir = left ? -1 : 1
    const x = left ? r.x - 28 : r.x + r.w + 28,
      y = r.y + r.h / 2
    const tip = x + dir * 12
    // A left-hand summary grows away from its source, including its children.
    if (left) {
      const axis = summary.x + summary.w / 2
      for (const b of nodes) {
        b.x = 2 * axis - b.x - b.w
        b.side = -1
      }
    }
    let targetX = tip + dir * 36 + (topic.dx ?? 0)
    const targetY = y + (topic.dy ?? 0)
    shift(nodes, targetX - summary.x - (left ? summary.w : 0), targetY - summary.y - summary.h / 2)
    if (!topic.dx && !topic.dy) {
      const pos = extent(nodes),
        originalX = pos.x
      const obstacles = [...byId.values()].filter(
        (b) => !own.has(b) && b.y + b.h + 10 > pos.y && b.y - b.art - 10 < pos.y + pos.h,
      )
      obstacles.sort((a, b) => (left ? b.x + b.w - a.x - a.w : a.x - b.x))
      for (const b of obstacles) {
        if (pos.x + pos.w + 18 <= b.x || b.x + b.w + 18 <= pos.x) continue
        const offset = left ? b.x - 24 - pos.x - pos.w : b.x + b.w + 24 - pos.x
        pos.x += offset
        targetX += offset
      }
      shift(nodes, pos.x - originalX, 0)
    }
    guides.push({
      color: summary.stroke,
      weight: 2,
      path: `M${x - dir * 9} ${r.y}Q${x} ${r.y} ${x} ${r.y + 9}V${y - 9}Q${x} ${y} ${tip} ${y}Q${x} ${y} ${x} ${y + 9}V${r.y + r.h - 9}Q${x} ${r.y + r.h} ${x - dir * 9} ${r.y + r.h}M${tip} ${y}L${targetX} ${targetY}`,
    })
    extents.push({ x: tip, y: r.y, w: 0, h: r.h })
  }
  for (const frame of doc.frames ?? []) {
    const nodes = area(frame.members)
    if (!nodes.length) continue
    const r = extent(nodes)
    const rect = { x: r.x - 16, y: r.y - 14, w: r.w + 32, h: r.h + 28 }
    const { x, y, w, h } = rect
    extents.push(rect)
    marks.push({
      id: frame.id,
      kind: 'frame',
      color: '#7791d9',
      weight: 1.7,
      text: frame.text,
      path: `M${x + 14} ${y}h${w - 28}q14 0 14 14v${h - 28}q0 14-14 14h${28 - w}q-14 0-14-14v${28 - h}q0-14 14-14Z`,
      label: label(frame.text, x + w / 2, y),
    })
  }
  for (const r of doc.relations ?? []) {
    const a = byId.get(r.from),
      b = byId.get(r.to)
    if (!a || !b) continue
    const mark = relationShape(r, a, b)
    marks.push(mark)
    extents.push({ ...mark.handles!.bend, w: 0, h: 0 })
  }
  for (const mark of marks) if (mark.text) extents.push(mark.label)
  return marks
}
