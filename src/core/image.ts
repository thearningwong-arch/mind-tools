// Keep the document self-contained. Only normalized PNG/JPEG bytes reach the
// canvas and export code, never a user-provided path, remote URL or SVG.
export type TopicImage = {
  data: string
  width: number
  height: number
  size: 96 | 160 | 256
}
export const imageTypes = 'image/png,image/jpeg,image/webp'
const maxSide = 1600
export function parseImage(value: TopicImage): TopicImage {
  const { data, width, height, size } = value
  if (
    typeof data !== 'string' ||
    data.length > 16 * 1024 * 1024 ||
    !/^data:image\/(?:png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)[A-Za-z0-9+/]+={0,2}$/.test(data) ||
    ![width, height].every((n) => Number.isInteger(n) && n > 0 && n <= maxSide) ||
    ![96, 160, 256].includes(size)
  )
    throw Error('导图中的图片格式无效')
  return { data, width, height, size }
}

export async function readImage(file: File): Promise<TopicImage> {
  if (!imageTypes.split(',').includes(file.type)) throw Error('请选择 PNG、JPEG 或 WebP 图片')
  if (file.size > 20 * 1024 * 1024) throw Error('图片过大，请选择 20 MB 以内的图片')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error('无法读取图片，请检查文件是否损坏')
  })
  try {
    const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    const width = (canvas.width = Math.max(1, Math.round(bitmap.width * ratio)))
    const height = (canvas.height = Math.max(1, Math.round(bitmap.height * ratio)))
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, width, height)
    const data = canvas.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.91)
    return parseImage({ data, width, height, size: 160 })
  } finally {
    bitmap.close()
  }
}

export async function verifyImage(image: TopicImage) {
  const img = new Image()
  img.src = image.data
  await img.decode()
  if (img.naturalWidth !== image.width || img.naturalHeight !== image.height)
    throw Error('图片尺寸与文件内容不符')
}

export function imageBox(image: TopicImage) {
  const scale = image.size / Math.max(image.width, image.height)
  return {
    w: Math.max(1, Math.round(image.width * scale)),
    h: Math.max(1, Math.round(image.height * scale)),
  }
}
