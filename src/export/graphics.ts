import { fonts } from '../core/model'
import { icons, rocket } from '../core/art'
import type { Scene, Rect } from '../core/layout'

export type Shape = {
  d: string
  x: number
  y: number
  fill?: string
  stroke?: string
  width?: number
  scale?: number
}
export type Label = {
  x: number
  y: number
  text: string
  size: number
  font: string
  color: string
  bold: boolean
  italic: boolean
  width: number
}
export function graphics(scene: Scene) {
  const shapes: Shape[] = [],
    labels: Label[] = [],
    images: (Rect & { data: string })[] = []
  for (const g of scene.guides) shapes.push({ x: 0, y: 0, d: g.path, stroke: g.color, width: g.weight })
  for (const wire of scene.wires) {
    const { path, weight, color, dot } = wire
    shapes.push({ x: 0, y: 0, d: path, stroke: color, width: weight })
    if (dot) shapes.push({ ...dot, d: 'M-3.3 0a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0', fill: color })
  }
  for (const b of scene.boxes) {
    const { x, y, w, h, fill, radius: r, topic } = b
    if (fill !== 'transparent') {
      const d = `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`
      shapes.push({ x, y, d, fill, stroke: b.border === 'transparent' ? undefined : b.border, width: 1 })
    }
    if (b.art)
      for (const [color, d] of rocket) shapes.push({ x: x + w / 2 - 72, y: y - b.art, d, fill: color })
    if (b.picture && topic.image) {
      const p = b.picture
      images.push({ ...p, x: x + p.x, y: y + p.y, data: topic.image.data })
    }
    const centerY = y + (h + b.captionOffset - b.infoHeight) / 2
    if (b.infoHeight)
      labels.push({
        x: x + w / 2,
        y: y + h - 9,
        text: [topic.note && '笔记', topic.link && '链接'].filter(Boolean).join(' · '),
        size: 11,
        font: fonts.sans,
        color: b.color,
        bold: false,
        italic: false,
        width: w,
      })
    const iconSize = b.iconWidth - 9
    if (b.iconWidth)
      shapes.push({
        x: x + (w - b.textWidth - b.iconWidth) / 2,
        y: centerY - iconSize / 2,
        d: icons[topic.icon!],
        stroke: b.depth ? b.stroke : b.color,
        scale: iconSize / 24,
        width: 2,
      })
    b.lines.forEach((text, i) => {
      if (text)
        labels.push({
          text,
          x: x + (w + b.iconWidth) / 2,
          y: centerY + (i - (b.lines.length - 1) / 2) * b.lineHeight + b.size * 0.36,
          size: b.size,
          font: b.font,
          color: b.color,
          bold: b.bold,
          italic: !!topic.style?.italic,
          width: b.textWidth + 3,
        })
    })
  }
  for (const m of scene.marks) {
    shapes.push({ x: 0, y: 0, d: m.path, stroke: m.color, width: m.weight })
    if (m.arrow) shapes.push({ x: 0, y: 0, d: m.arrow, stroke: m.color, width: m.weight })
    if (m.text) {
      const { x, y, w, h } = m.label
      shapes.push({ x, y, d: 'M0 0H' + w + 'V' + h + 'H0Z', stroke: m.color, fill: scene.bg, width: 1 })
      labels.push({
        x: x + w / 2,
        y: y + 16.5,
        text: m.text,
        size: 13,
        font: fonts.sans,
        color: m.color,
        bold: false,
        italic: false,
        width: w,
      })
    }
  }
  return { shapes, labels, images }
}
function esc(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
export function svgImage(scene: Scene) {
  const { shapes, labels, images } = graphics(scene)
  const { x, y, w, h } = scene.bounds,
    width = Math.ceil(w + 80),
    height = Math.ceil(h + 80)
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x - 40} ${y - 40} ${width} ${height}">
  <rect x="${x - 40}" y="${y - 40}" width="${width}" height="${height}" fill="${scene.bg}"/>
  <g stroke-linejoin="round" stroke-linecap="round">
  ${shapes.map((s) => `<path transform="translate(${s.x},${s.y}) scale(${s.scale ?? 1})" fill="${s.fill ?? 'none'}" stroke="${s.stroke ?? 'none'}" stroke-width="${s.width ?? 0}" d="${s.d}"/>`).join('\n')}
  </g>
  ${images.map((p) => `<image x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" href="${esc(p.data)}"/>`).join('\n')}
  ${labels.map((l) => `<text xml:space="preserve" text-anchor="middle" x="${l.x}" y="${l.y}" font-size="${l.size}" font-family="${esc(l.font)}" fill="${l.color}" font-weight="${l.bold ? 700 : 400}" font-style="${l.italic ? 'italic' : 'normal'}">${esc(l.text)}</text>`).join('\n')}
  </svg>`
  return { blob: new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }), width, height }
}
export async function pngImage(scene: Scene, scale: number) {
  const { blob, width, height } = svgImage(scene)
  if (Math.max(width, height) * scale > 32767 || width * height * scale * scale > 80000000)
    throw Error('图片超出浏览器画布上限，请降低倍率或使用 SVG / PDF')
  const img = new Image(),
    url = URL.createObjectURL(blob)
  try {
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width * scale
    canvas.height = height * scale
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(Error('PNG 生成失败，请降低倍率')))),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}
export type PageSettings = { width: number; height: number; margin: number; landscape: boolean }
export function pageMetrics(scene: Scene, o: PageSettings) {
  const width = o.landscape ? Math.max(o.width, o.height) : Math.min(o.width, o.height)
  const height = o.landscape ? Math.min(o.width, o.height) : Math.max(o.width, o.height)
  const margin = o.margin,
    pt = 72 / 25.4
  if (
    ![width, height, margin].every(Number.isFinite) ||
    height < 10 ||
    width > 5000 ||
    margin < 0 ||
    margin * 2 >= height
  )
    throw Error('纸张边长须为 10–5000 mm，边距须小于短边的一半')
  const b = scene.bounds
  const scale = Math.min(
    ((width - 2 * margin) * pt) / (b.w + 6),
    ((height - 2 * margin) * pt) / (b.h + 6),
  )
  return {
    width: width * pt,
    height: height * pt,
    scale,
    left: (width * pt - b.w * scale) / 2 - b.x * scale,
    top: (height * pt - b.h * scale) / 2 - b.y * scale,
  }
}
