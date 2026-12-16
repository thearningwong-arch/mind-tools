import { branchInfo, id, subtree, type Topic, type MapFile, type Point } from './model'

// Topic order in the document defines sibling order, even for non-contiguous subtrees.
export function reordered(doc: MapFile, t: Topic, delta: -1 | 1) {
  const siblings = doc.topics.filter(
    (n) =>
      n.parent === t.parent &&
      (doc.layout !== 'mind' || t.parent !== doc.topics[0].id || (n.side ?? 1) === (t.side ?? 1)),
  )
  const other = siblings[siblings.indexOf(t) + delta]
  if (!other || !t.parent) return
  return doc.topics.map((n) =>
    n === other ? { ...t, dx: 0, dy: 0 } : n === t ? { ...other, dx: 0, dy: 0 } : n,
  )
}

export function removeTopic(doc: MapFile, t: Topic, only: boolean, pos: Point) {
  const removed = only ? new Set([t.id]) : subtree(doc.topics, t.id)
  const remaining = (keys: string[]) => keys.filter((k) => !removed.has(k))
  const promoted = only
    ? doc.topics
        .filter((n) => n.parent === t.id)
        .map((n, i) => ({
          ...n,
          parent: t.parent,
          side: t.side,
          branch: t.branch,
          dx: 0,
          dy: 0,
          free: t.parent ? undefined : { x: pos.x + i * 180, y: pos.y + i * 100 },
        }))
    : []
  const topics: Topic[] = []
  for (const n of doc.topics) {
    if (n === t) topics.push(...promoted)
    if (removed.has(n.id) || n.parent === t.id) continue
    if (n.summary?.some((k) => removed.has(k))) {
      const keys = remaining(n.summary)
      topics.push({ ...n, summary: keys.length ? keys : undefined })
    } else topics.push(n)
  }
  return {
    topics,
    relations: doc.relations?.filter((r) => !removed.has(r.from) && !removed.has(r.to)),
    frames: doc.frames
      ?.map((f) => ({ ...f, members: remaining(f.members) }))
      .filter((f) => f.members.length),
  }
}

export function branch(doc: MapFile, t: Topic) {
  const keys = subtree(doc.topics, t.id)
  return {
    topics: [t, ...doc.topics.filter((n) => n !== t && keys.has(n.id))],
    frames: doc.frames?.filter((f) => f.members.every((k) => keys.has(k))),
    relations: doc.relations?.filter((r) => keys.has(r.from) && keys.has(r.to)),
  }
}

export function cloneBranch(
  doc: MapFile,
  source: ReturnType<typeof branch>,
  target: Topic,
  sibling: boolean,
) {
  const parent = sibling ? target.parent : target.id
  const keys = new Map(source.topics.map((n) => [n.id, id()]))
  const remap = (k: string) => keys.get(k)!
  const pasted = source.topics.map((t, i): Topic => ({
    ...t,
    id: remap(t.id),
    parent: i ? remap(t.parent!) : parent,
    ...(!i
      ? {
          dx: 0,
          dy: 0,
          summary: undefined,
          free: !parent && target.free ? { x: target.free.x + 60, y: target.free.y + 90 } : undefined,
          ...(parent === doc.topics[0].id
            ? { ...branchInfo(doc.topics), ...(sibling ? { side: target.side } : {}) }
            : {}),
        }
      : {}),
  }))
  const topics = doc.topics.map((n) => (n.id === parent ? { ...n, collapsed: false } : n))
  topics.splice(sibling ? doc.topics.indexOf(target) + 1 : topics.length, 0, ...pasted)
  return {
    key: pasted[0].id,
    patch: {
      topics,
      frames: [
        ...(doc.frames ?? []),
        ...(source.frames ?? []).map((f) => ({ ...f, id: id(), members: f.members.map(remap) })),
      ],
      relations: [
        ...(doc.relations ?? []),
        ...(source.relations ?? []).map((r) => ({
          ...r,
          id: id(),
          from: remap(r.from),
          to: remap(r.to),
        })),
      ],
    },
  }
}
