import { branch, cloneBranch, removeTopic, reordered } from './structure'
import type { Point, Relation } from './model'
import { layout } from './layout'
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
  extra: string[]
  connecting: string | null
  mark: string | null
  dialog: 'note' | 'link' | 'label' | null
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
  extra: [],
  connecting: null,
  mark: null,
  dialog: null,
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
    extra: [],
    connecting: null,
    mark: null,
    dialog: null,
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
    extra: [],
    connecting: null,
    mark: null,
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
export function insert(sibling = false, text?: string, before = false) {
  const { topics } = get().doc,
    src = selectedTopic()
  if (sibling && src.free) return floating({ x: src.free.x, y: src.free.y + (before ? -100 : 100) })
  const parent = (sibling ? src.parent : null) ?? src.id
  const first = parent === topics[0].id
  const node: Topic = { id: id(), parent, text: text ?? (first ? '分支主题' : '子主题') }
  if (first) Object.assign(node, branchInfo(topics), sibling && src.parent ? { side: src.side } : {})
  const next = topics.map((t) => (t.id === parent && t.collapsed ? { ...t, collapsed: false } : t))
  next.splice(sibling && src.parent ? topics.indexOf(src) + (before ? 0 : 1) : topics.length, 0, node)
  change({ topics: next })
  select(node.id, text === undefined)
}
export function erase(only = false) {
  const { doc, mark } = get()
  if (mark) {
    change({
      relations: doc.relations?.filter((r) => r.id !== mark),
      frames: doc.frames?.filter((f) => f.id !== mark),
    })
    select(null)
    return
  }
  const t = selectedTopic()
  if (t === doc.topics[0]) return notify('中心主题不能删除')
  const pos = only && t.free ? layout(doc).boxes.find((b) => b.topic.id === t.id) : undefined
  change(removeTopic(doc, t, only, pos ?? { x: 0, y: 0 }))
  select(t.parent)
}
export function insertParent() {
  const t = selectedTopic(),
    { topics } = get().doc
  if (t === topics[0]) return notify('中心主题没有父主题')
  const parent: Topic = {
    id: id(),
    text: '父主题',
    parent: t.parent,
    side: t.side,
    branch: t.branch,
    free: t.free,
    summary: t.summary,
    dx: t.dx,
    dy: t.dy,
  }
  const next = topics.slice()
  next.splice(topics.indexOf(t), 1, parent, {
    ...t,
    parent: parent.id,
    free: undefined,
    summary: undefined,
    dx: 0,
    dy: 0,
  })
  change({ topics: next })
  select(parent.id, true)
}
export function reorder(delta: -1 | 1) {
  const topics = reordered(get().doc, selectedTopic(), delta)
  if (topics) change({ topics })
}
export function floating(free: Point, summary?: string[]) {
  const t: Topic = { id: id(), parent: null, text: summary ? '概要' : '自由主题', free, summary }
  change({ topics: [...get().doc.topics, t] })
  select(t.id, true)
}
export function newDocument() {
  const doc = newMap()
  openFile(doc, true)
  select(doc.topics[0].id)
}
export function selectMore(key: string) {
  const { selected, extra } = get()
  const all = new Set([...extra, ...(selected ? [selected] : [])])
  if (all.has(key)) all.delete(key)
  else all.add(key)
  const keys = [...all]
  select(keys.pop() ?? null)
  set({ extra: keys })
}
function members() {
  return [...get().extra, selectedTopic().id]
}
export function summarize() {
  const ids = members()
  const b = layout(get().doc).boxes.find((b) => b.topic.id === ids[0])
  floating({ x: (b?.x ?? 0) + 230, y: b?.y ?? 0 }, ids)
}
export function chooseMark(key: string, edit = false) {
  select(null)
  set({ mark: key, dialog: edit ? 'label' : null })
}
export function frame() {
  const f = { id: id(), members: members(), text: '' }
  change({ frames: [...(get().doc.frames ?? []), f] })
  chooseMark(f.id)
}
export function beginRelation() {
  const t = selectedTopic()
  select(t.id)
  set({ connecting: t.id, mode: 'select' })
}
export function finishRelation(to: string) {
  const { connecting: from, doc } = get()
  if (!from || from === to) return notify('请点选另一个主题')
  const r = { id: id(), from, to, text: '' }
  change({ relations: [...(doc.relations ?? []), r] })
  chooseMark(r.id)
}
export function updateRelation(r: Relation) {
  if (r.from === r.to) return notify('联系需要两个不同的主题')
  change({ relations: get().doc.relations?.map((v) => (v.id === r.id ? r : v)) })
}
export function saveNow() {
  save(get().doc)
  return writes.then(() => {
    if (get().save === 'idle') notify('导图已保存到本机')
  })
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
  if (!t || t === topics[0]) return
  if (parent) {
    if (t.summary) return notify('概要可拖动调整位置')
    const branchIds = subtree(topics, key)
    if (branchIds.has(parent)) return notify('无法归属到自身或子主题')
    for (const n of sources(topics, parent)) {
      if (branchIds.has(n.id)) return notify('不能将主题放到它自己的概要下')
    }
    const next = topics
      .filter((n) => n !== t)
      .map((n) => (n.id === parent ? { ...n, collapsed: false } : n))
    next.push({
      ...t,
      free: undefined,
      parent,
      dx: 0,
      dy: 0,
      ...(parent === topics[0].id ? { ...branchInfo(next), side } : {}),
    })
    change({ topics: next })
  } else if (t.free && !t.summary) {
    patchTopic(t.id, { free: { x: t.free.x + dx, y: t.free.y + dy } })
  } else if (t.parent === topics[0].id && layout === 'mind' && side !== t.side) {
    patchTopic(t.id, { side, dx: 0, dy: 0 })
  } else if (Math.hypot(dx, dy) > 2) patchTopic(t.id, { dx: (t.dx ?? 0) + dx, dy: (t.dy ?? 0) + dy })
  select(key)
}
let copied: ReturnType<typeof branch> | undefined
export function copyBranch() {
  const t = selectedTopic()
  copied = branch(get().doc, t)
  navigator.clipboard?.writeText(t.text).catch(() => {})
  notify('已复制主题及分支')
}
export function pasteBranch(plain?: string) {
  if (plain && plain !== copied?.topics[0].text) return insert(false, plain)
  if (!copied) return notify('请先复制主题')
  const { patch, key } = cloneBranch(get().doc, copied, selectedTopic(), false)
  change(patch)
  select(key)
}
export function duplicate() {
  const { doc } = get(),
    t = selectedTopic()
  if (t === doc.topics[0]) return openFile({ ...doc, id: id(), name: doc.name + ' 副本' }, true)
  const { patch, key } = cloneBranch(doc, branch(doc, t), t, true)
  change(patch)
  select(key)
}
function* sources(topics: Topic[], key: string) {
  const byId = new Map(topics.map((n) => [n.id, n]))
  const dependencies = new Set([key])
  for (const id of dependencies) {
    const n = byId.get(id)!
    yield n
    if (n.parent) dependencies.add(n.parent)
    if (n.summary) for (const member of n.summary) dependencies.add(member)
  }
}
export function reveal(t: Topic) {
  const { topics } = get().doc
  const parents = new Set<string>()
  for (const n of sources(topics, t.id)) if (n.parent) parents.add(n.parent)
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
