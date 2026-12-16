import {
  PDFDocument,
  type PDFImage,
  rgb,
  LineCapStyle,
  degrees,
  pushGraphicsState,
  popGraphicsState,
  setTextRenderingMode,
  TextRenderingMode,
  setLineWidth,
  setStrokingColor,
  beginText,
  endText,
} from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { graphics, pageMetrics, type PageSettings } from './graphics'
import type { Scene } from '../core/layout'

const color = (hex: string) =>
  rgb(
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5), 16) / 255,
  )
export async function pdfImage(scene: Scene, options: PageSettings) {
  const { width, height, scale, left, top } = pageMetrics(scene, options)
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  const data = document.getElementById('pdf-font')?.textContent
  const res = data
    ? new Response(Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0)))
    : await fetch(import.meta.env.BASE_URL + 'MindSans.ttf')
  if (!res.ok) throw Error('无法加载本地中文字体')
  const font = await pdf.embedFont(await res.arrayBuffer(), { subset: true })
  const page = pdf.addPage([width, height])
  page.setFont(font)
  const { shapes, labels, images } = graphics(scene)
  page.drawRectangle({ x: 0, y: 0, width, height, color: color(scene.bg) })
  for (const s of shapes) {
    const size = (s.scale ?? 1) * scale
    page.drawSvgPath(s.d, {
      x: left + s.x * scale,
      y: height - top - s.y * scale,
      scale: size,
      color: s.fill ? color(s.fill) : undefined,
      borderColor: s.stroke ? color(s.stroke) : undefined,
      borderWidth: s.stroke ? s.width : 0,
      borderLineCap: LineCapStyle.Round,
    })
  }
  const embedded = new Map<string, PDFImage>()
  for (const p of images) {
    let image = embedded.get(p.data)
    if (!image) {
      image = p.data.startsWith('data:image/png')
        ? await pdf.embedPng(p.data)
        : await pdf.embedJpg(p.data)
      embedded.set(p.data, image)
    }
    page.drawImage(image, {
      x: left + p.x * scale,
      y: height - top - (p.y + p.h) * scale,
      width: p.w * scale,
      height: p.h * scale,
    })
  }
  for (const l of labels) {
    const text = l.text.replaceAll('\t', '    ')
    const unit = font.widthOfTextAtSize(text, 1)
    const size = Math.min(l.size, l.width / (unit || 1)) * scale
    const x = left + l.x * scale - (unit * size) / 2,
      y = height - top - l.y * scale
    if (l.bold)
      page.pushOperators(
        pushGraphicsState(),
        setStrokingColor(color(l.color)),
        setLineWidth(size * 0.026),
        beginText(),
        setTextRenderingMode(TextRenderingMode.FillAndOutline),
        endText(),
      )
    page.drawText(text, { x, y, size, color: color(l.color), ySkew: degrees(l.italic ? 10 : 0) })
    if (l.bold) page.pushOperators(popGraphicsState())
  }
  return new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' })
}
