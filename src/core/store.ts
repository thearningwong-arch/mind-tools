import { create } from 'zustand'
import {
  newMap,
  id,
  subtree,
  branchInfo,
  resetOffsets,
  type MapFile,
  type Topic,
  type Style,
} from './model'
import { persist, readMaps, removeMap, readText, forgetText } from './storage'

type Entry = { doc: MapFile; selected: string | null }
type State = Entry & {
  ready: boolean
  files: MapFile[]
  past: Entry[]
  future: Entry[]
  editing: string | null
  initial?: string
  mode: 'select' | 'pan'
  dark: boolean
  panel: 'canvas' | 'style' | null
  fit: number
  save: 'idle' | 'busy' | 'error'
  toast: string
}
export const useMind = create<State>(() => ({
  ready: false,
  doc: newMap(),
  files: [],
  past: [],
  future: [],
  selected: null,
  editing: null,
  mode: 'select',
  dark: localStorage.getItem('theme') === 'dark',
  panel: window.innerWidth >= 980 ? 'canvas' : null,
  fit: 0,
  save: 'idle',
  toast: '',
}))
export const get = useMind.getState,
  set = useMind.setState
let timer: number
export function notify(toast: string) {
  set({ toast })
  clearTimeout(timer)
  timer = window.setTimeout(() => set({ toast: '' }), 2400)
}
export async function init() {
  try {
    const files = await readMaps()
    const doc = files.find((f) => f.id === localStorage.getItem('lastMap')) ?? files[0]
    set({ files, doc, ready: true })
    const draft = readText(doc)
    if (draft) patchTopic(draft.key, { text: draft.text })
    else forgetText()
  } catch {
    const doc = newMap(true)
    set({ ready: true, save: 'error', doc, files: [doc] })
    notify('本地存储不可用，请导出 JSON 备份')
  }
}
let writes = Promise.resolve()
const failed = new Set<string>()
let revision = 0
function save(doc: MapFile, remove = false) {
  const n = ++revision
  set({ save: 'busy' })
  writes = writes.then(async () => {
    try {
      if (remove) await removeMap(doc.id)
      else {
        await persist(doc)
        if (n === revision && !get().editing && doc.id === get().doc.id) forgetText()
      }
      failed.delete(doc.id)
    } catch {
      failed.add(doc.id)
      notify('本地存储失败，请导出 JSON 备份')
    }
    if (n === revision) set({ save: failed.size ? 'error' : 'idle' })
  })
}
function active(doc: MapFile) {
  const current = { ...doc, updated: Date.now() }
  set({ doc: current, files: [current, ...get().files.filter((f) => f.id !== doc.id)] })
  save(current)
}
export function openFile(doc: MapFile, created = false) {
  localStorage.setItem('lastMap', doc.id)
  set({
    doc,
    editing: null,
    selected: null,
    past: [],
    future: [],
    fit: get().fit + 1,
    mode: 'select',
    panel: get().panel ? 'canvas' : null,
  })
  if (created) active(doc)
}
export function deleteFile(file: MapFile) {
  const files = get().files.filter((f) => f.id !== file.id)
  set({ files })
  if (get().doc.id === file.id) openFile(files[0] ?? newMap(), !files.length)
  save(file, true)
}
export function rename(file: MapFile, name: string) {
  if (!name.trim() || name.trim() === file.name) return
  const next = { ...file, name: name.trim() }
  if (file.id === get().doc.id) change({ name: next.name })
  else {
    set({ files: get().files.map((f) => (f.id === file.id ? next : f)) })
    save(next)
  }
}
export function fit() {
  set({ fit: get().fit + 1 })
}
export function select(key: string | null, edit = false, initial?: string) {
  const panel = get().panel
  set({
    selected: key,
    editing: edit ? key : null,
    initial,
    panel: panel ? (key ? 'style' : 'canvas') : null,
  })
}
function entry(): Entry {
  const { doc, selected } = get()
  return { doc, selected }
}
export function change(patch: Partial<MapFile>) {
  set({ past: [...get().past.slice(-79), entry()], future: [] })
  active({ ...get().doc, ...patch })
}
export function history(redo = false) {
  const { past, future } = get(),
    target = (redo ? future : past).at(-1)
  if (!target) return
  set(
    redo
      ? { future: future.slice(0, -1), past: [...past, entry()] }
      : { past: past.slice(0, -1), future: [...future, entry()] },
  )
  const adjust = target.doc.layout !== get().doc.layout
  active(target.doc)
  select(target.selected)
  if (adjust) fit()
}
export function patchTopic(key: string, patch: Partial<Topic>) {
  change({ topics: get().doc.topics.map((t) => (t.id === key ? { ...t, ...patch } : t)) })
}
export function styleTopic(t: Topic, style: Style) {
  patchTopic(t.id, { style: { ...t.style, ...style } })
}
export function selectedTopic() {
  const { doc, selected } = get()
  return doc.topics.find((t) => t.id === selected) ?? doc.topics[0]
}
export function insert(sibling = false, text?: string) {
  const { topics } = get().doc,
    src = selectedTopic()
  const parent = (sibling ? src.parent : null) ?? src.id
  const first = parent === topics[0].id
  const node: Topic = { id: id(), parent, text: text ?? (first ? '分支主题' : '子主题') }
  if (first) Object.assign(node, branchInfo(topics), sibling && src.parent ? { side: src.side } : {})
  const next = topics.map((t) => (t.id === parent && t.collapsed ? { ...t, collapsed: false } : t))
  next.splice(sibling && src.parent ? topics.indexOf(src) + 1 : topics.length, 0, node)
  change({ topics: next })
  select(node.id, text === undefined)
}
export function erase() {
  const t = selectedTopic(),
    { topics } = get().doc
  if (!t.parent) return notify('中心主题不能删除')
  const ids = subtree(topics, t.id)
  change({ topics: topics.filter((v) => !ids.has(v.id)) })
  select(t.parent)
}
export function toggle(t: Topic) {
  if (!get().doc.topics.some((k) => k.parent === t.id)) return
  patchTopic(t.id, { collapsed: !t.collapsed })
  select(t.id)
}
export function switchLayout(layout: MapFile['layout']) {
  change({ layout, topics: resetOffsets(get().doc.topics) })
  fit()
}
export function move(key: string, parent: string | null, dx: number, dy: number, side: -1 | 1) {
  const { topics, layout } = get().doc,
    t = topics.find((k) => k.id === key)
  if (!t?.parent) return
  if (parent) {
    if (subtree(topics, key).has(parent)) return notify('无法归属到自身或子主题')
    const next = topics
      .filter((n) => n !== t)
      .map((n) => (n.id === parent ? { ...n, collapsed: false } : n))
    next.push({
      ...t,
      parent,
      dx: 0,
      dy: 0,
      ...(parent === topics[0].id ? { ...branchInfo(next), side } : {}),
    })
    change({ topics: next })
  } else if (t.parent === topics[0].id && layout === 'mind' && side !== t.side) {
    patchTopic(t.id, { side, dx: 0, dy: 0 })
  } else if (Math.hypot(dx, dy) > 2) patchTopic(t.id, { dx: (t.dx ?? 0) + dx, dy: (t.dy ?? 0) + dy })
  select(key)
}
let copied: Topic[] = []
export function copyBranch() {
  const t = selectedTopic(),
    { topics } = get().doc,
    ids = subtree(topics, t.id)
  copied = [t, ...topics.filter((n) => n !== t && ids.has(n.id))]
  navigator.clipboard?.writeText(t.text).catch(() => {})
  notify('已复制主题及分支')
}
export function pasteBranch(plain?: string) {
  if (plain && plain !== copied[0]?.text) return insert(false, plain)
  if (!copied.length) return notify('请先复制主题')
  const { topics } = get().doc,
    parent = selectedTopic().id,
    keys = new Map(copied.map((n) => [n.id, id()]))
  const pasted = copied.map((t, i) => ({
    ...t,
    id: keys.get(t.id)!,
    parent: i ? keys.get(t.parent!)! : parent,
    ...(!i ? { dx: 0, dy: 0, ...(parent === topics[0].id ? branchInfo(topics) : {}) } : {}),
  }))
  change({
    topics: [...topics.map((t) => (t.id === parent ? { ...t, collapsed: false } : t)), ...pasted],
  })
  select(pasted[0].id)
}
export function reveal(t: Topic) {
  const { topics } = get().doc,
    byId = new Map(topics.map((n) => [n.id, n])),
    parents = new Set<string>()
  let p = t.parent
  while (p) {
    parents.add(p)
    p = byId.get(p)?.parent ?? null
  }
  if (topics.some((n) => n.collapsed && parents.has(n.id)))
    change({ topics: topics.map((n) => (parents.has(n.id) ? { ...n, collapsed: false } : n)) })
  select(t.id)
}

// The desktop window waits for the active editor and queued IndexedDB writes.
if (import.meta.env.MODE === 'desktop') {
  Object.assign(window, {
    async flushMindLite() {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      await writes
      return get().save === 'idle'
    },
  })
}
