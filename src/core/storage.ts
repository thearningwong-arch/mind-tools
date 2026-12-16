import { openDB } from 'idb'
import { newMap, type MapFile } from './model'

const db = openDB('mind-lite', 1, {
  upgrade(d) {
    d.createObjectStore('maps', { keyPath: 'id' })
  },
})
export async function readMaps(): Promise<MapFile[]> {
  const files: MapFile[] = await (await db).getAll('maps')
  if (!files.length) {
    const first = newMap(true)
    await persist(first)
    return [first]
  }
  return files.sort((a, b) => b.updated - a.updated)
}
export async function persist(doc: MapFile) {
  await (await db).put('maps', doc)
}
export async function removeMap(id: string) {
  await (await db).delete('maps', id)
}

// A tab-local draft covers reloads while the textarea is still focused, before
// the asynchronous IndexedDB commit completes. Never restore over a newer edit.
export function rememberText(file: string, topic: string, base: string, text: string) {
  try {
    sessionStorage.setItem('text-draft', JSON.stringify({ file, topic, base, text }))
  } catch {
    /* IndexedDB remains the primary store. */
  }
}
export function forgetText() {
  try {
    sessionStorage.removeItem('text-draft')
  } catch {
    /* Private browsing may disable storage. */
  }
}
export function readText(doc: MapFile) {
  try {
    const draft = JSON.parse(sessionStorage.getItem('text-draft') ?? 'null')
    if (
      draft?.file === doc.id &&
      typeof draft.text === 'string' &&
      draft.text.trim() &&
      draft.text.trim() !== draft.base &&
      doc.topics.some((t) => t.id === draft.topic && t.text === draft.base)
    ) {
      return { key: draft.topic as string, text: draft.text.trim() as string }
    }
  } catch {
    /* Ignore malformed session data. */
  }
}
