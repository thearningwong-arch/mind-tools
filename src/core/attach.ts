import { get, notify, patchTopic, select, selectedTopic } from './store'
import { imageTypes, readImage } from './image'

export function chooseImage() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = imageTypes
  const topic = selectedTopic()
  input.onchange = () => {
    const file = input.files?.[0]
    if (file) void attachImage(file, topic.id)
  }
  input.click()
}

export async function attachImage(file: File, key = selectedTopic().id) {
  const doc = get().doc
  const target = doc.topics.find((t) => t.id === key)
  if (!target) return
  try {
    const image = await readImage(file)
    const active = get().doc
    if (doc.id !== active.id || active.topics.find((t) => t.id === key) !== target) {
      notify('目标主题已更改，请重新添加图片')
      return
    }
    if (target.image) image.size = target.image.size
    patchTopic(key, { image })
    select(key)
    notify(target.image ? '已替换图片' : '已添加图片')
  } catch (e) {
    notify(e instanceof Error ? e.message : '添加图片失败')
  }
}
