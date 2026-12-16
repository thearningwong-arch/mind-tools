import { useState } from 'react'
import { Download, LoaderCircle } from 'lucide-react'
import { Modal, type Close } from '../components/Dialogs'
import { markdown } from './markdown'
import { get, notify, saveNow } from '../core/store'
import type { MapFile } from '../core/model'
import type { Scene } from '../core/layout'
import { pageMetrics, pngImage, svgImage } from './graphics'
function download(name: string, blob: Blob) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob)
  a.download = name.replace(/[\\/:*?"<>|]/g, '-')
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function exportJson(doc: MapFile) {
  download(doc.name + '.json', new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }))
}
export function saveDocument() {
  void saveNow()
  exportJson(get().doc)
}
export function exportMarkdown(doc: MapFile) {
  download(doc.name + '.md', new Blob([markdown(doc)], { type: 'text/markdown;charset=utf-8' }))
}
const papers: Record<string, number[]> = {
  A4: [210, 297],
  A3: [297, 420],
  A2: [420, 594],
  Letter: [215.9, 279.4],
}
export function ExportDialog({
  format,
  scene,
  close,
}: {
  format: 'pdf' | 'png' | 'svg'
  scene: Scene
  close: Close
}) {
  const [paper, setPaper] = useState('A4'),
    [landscape, rotate] = useState(scene.bounds.w >= scene.bounds.h)
  const [dims, dimensions] = useState(papers.A4),
    [margin, setMargin] = useState(12),
    [scale, setScale] = useState(3)
  const [busy, start] = useState(false),
    [error, fail] = useState('')
  const [width, height] = dims,
    settings = { width, height, margin, landscape }
  const b = scene.bounds
  async function run() {
    const name = get().doc.name
    start(true)
    fail('')
    try {
      let blob: Blob
      if (format === 'pdf') {
        pageMetrics(scene, settings)
        const { pdfImage } = await import('./pdf')
        blob = await pdfImage(scene, settings)
      } else if (format === 'png') blob = await pngImage(scene, scale)
      else blob = svgImage(scene).blob
      download(name + '.' + format, blob)
      notify('已生成 ' + format.toUpperCase() + ' 文件')
      close()
    } catch (e) {
      fail(e instanceof Error ? e.message : '导出失败，请重试')
    } finally {
      start(false)
    }
  }
  return (
    <Modal
      title={'导出 ' + format.toUpperCase()}
      close={() => {
        if (!busy) close()
      }}
    >
      <div className="export-form flex flex-col gap-4">
        {format === 'pdf' && (
          <>
            <div className="row">
              纸张尺寸
              <select
                aria-label="纸张尺寸"
                value={paper}
                onChange={(e) => {
                  setPaper(e.target.value)
                  dimensions(papers[e.target.value] ?? dims)
                }}
              >
                {Object.keys(papers).map((k) => (
                  <option key={k}>{k}</option>
                ))}
                <option>自定义</option>
              </select>
            </div>
            {paper === '自定义' && (
              <div className="row">
                边长 (mm)
                <div className="flex items-center gap-2">
                  {dims.map((n, i) => (
                    <label key={i}>
                      {i ? ' × ' : ''}
                      <input
                        className="field"
                        aria-label={'边长' + (i + 1)}
                        type="number"
                        min={10}
                        max={5000}
                        value={n || ''}
                        onChange={(e) => dimensions(dims.map((v, j) => (i === j ? +e.target.value : v)))}
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="row">
              页面方向
              <div className="seg flex">
                {['横向', '纵向'].map((t, i) => (
                  <button
                    key={i}
                    className={landscape === !i ? 'active' : ''}
                    onClick={() => rotate(!i)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="row">
              边距 (mm)
              <input
                className="field"
                aria-label="边距"
                type="number"
                min={0}
                value={margin}
                onChange={(e) => setMargin(+e.target.value)}
              />
            </div>
          </>
        )}
        {format === 'png' && (
          <div className="row">
            导出倍率
            <select aria-label="导出倍率" value={scale} onChange={(e) => setScale(+e.target.value)}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n}× · {Math.ceil(b.w + 80) * n} × {Math.ceil(b.h + 80) * n} px
                </option>
              ))}
            </select>
          </div>
        )}
        <p className="hint">
          将导出全部 {scene.boxes.length} 个可见主题，不含已折叠的子主题。
          {format === 'pdf' ? '矢量图形与内嵌中文字体，自动适应单页。' : '导出范围不受视口限制。'}
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy} onClick={run}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
          {busy ? '生成中…' : '确认导出'}
        </button>
      </div>
    </Modal>
  )
}
