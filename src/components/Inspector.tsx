import { chooseImage } from '../core/attach'
import {
  Bold,
  ImagePlus,
  RefreshCw,
  Italic,
  ChevronDown,
  PanelRightClose,
  Check,
  RotateCcw,
  Plus,
  Minus,
  ChevronUp,
  Pipette,
} from 'lucide-react'
import { get, set, useMind, change, styleTopic, patchTopic, select, switchLayout } from '../core/store'
import { layouts, palettes, type Line, type Style } from '../core/model'
import type { Scene } from '../core/layout'
import { icons } from '../core/art'
import { SymbolIcon } from './Canvas'

const colors = ['灵动紫', '晴空蓝', '暖日橙', '青森林', '蔷薇粉', '石墨灰']
const paths = ['M10 19C28 19 25 7 40 7', 'M10 19H25V7H40', 'M10 19L40 7']
const lines: Line[] = ['curve', 'step', 'straight']
function LinePicker({ value, update }: { value: Line; update: (line: Line) => void }) {
  return (
    <div className="seg flex">
      {lines.map((l, i) => (
        <button
          key={l}
          title={['曲线', '折线', '直线'][i]}
          onClick={() => update(l)}
          className={l === value ? 'active' : ''}
        >
          <svg
            width="42"
            height="24"
            viewBox="0 0 50 26"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
          >
            <path d={paths[i]} />
            <circle cx="10" cy="19" r="2" fill="currentColor" />
            <circle cx="40" cy="7" r="2" fill="currentColor" />
          </svg>
        </button>
      ))}
    </div>
  )
}
function LayoutIcon({ i }: { i: number }) {
  if (i === 3)
    return (
      <svg width="48" height="34" viewBox="0 0 48 34" fill="currentColor">
        <path d="M3 17H45M10 17V8M24 17V26M38 17V8" stroke="currentColor" strokeWidth="2" />
        {[10, 24, 38].map((x) => (
          <rect key={x} x={x - 6} y={x === 24 ? 24 : 3} width="12" height="7" rx="2" />
        ))}
      </svg>
    )
  if (i === 4)
    return (
      <svg width="48" height="34" viewBox="0 0 48 34" fill="currentColor">
        {[4, 18, 32].flatMap((x) =>
          [4, 14, 24].map((y) => (
            <rect
              key={x + '-' + y}
              x={x}
              y={y}
              rx={2}
              width={12}
              height={7}
              opacity={y === 4 ? 1 : 0.52}
            />
          )),
        )}
      </svg>
    )
  return (
    <svg width="48" height="34" viewBox="0 0 48 34" fill="currentColor">
      <path
        d={
          [
            'M6 6C18 6 10 17 24 17S30 6 42 6 M6 28C18 28 10 17 24 17S30 28 42 28',
            'M10 17C30 17 16 6 34 6M10 17H34M10 17C30 17 16 28 34 28',
            'M24 6V27 M7 26V17H41V26',
          ][i]
        }
        stroke="currentColor"
        strokeWidth="1.7"
        fill="none"
      />
      <rect x={[17, 2, 16][i]} y={i === 2 ? 2 : 12} width={i ? 16 : 14} height="10" rx="3" />
      {[
        [
          [1, 3],
          [1, 25],
          [37, 3],
          [37, 25],
        ],
        [
          [32, 3],
          [32, 14],
          [32, 25],
        ],
        [
          [1, 24],
          [18, 24],
          [35, 24],
        ],
      ][i].map(([x, y]) => (
        <rect key={x + '-' + y} x={x} y={y} width={i ? 12 : 10} height="7" rx="2" opacity=".78" />
      ))}
    </svg>
  )
}
export function IconPicker({ choose }: { choose: (name: string) => void }) {
  return (
    <div className="icon-picker grid grid-cols-6 gap-1">
      {Object.keys(icons).map((name) => (
        <button key={name} onClick={() => choose(name)} title={name}>
          <SymbolIcon name={name} />
        </button>
      ))}
      <button title="火箭插画" onClick={() => choose('rocket')}>
        🚀
      </button>
    </div>
  )
}
function Color({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (s: string) => void
  label: string
}) {
  return (
    <label className="color-control flex items-center gap-2">
      <span style={{ background: value }} />
      {value === 'transparent' ? '透明' : value.toUpperCase()}
      <ChevronDown size={14} className="ml-auto" />
      <input
        type="color"
        aria-label={label}
        value={value === 'transparent' ? '#ffffff' : value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
function ThemePanel({ bg }: { bg: string }) {
  const doc = useMind((s) => s.doc)
  return (
    <>
      <section>
        <h3>布局结构</h3>
        <div className="grid grid-cols-3 gap-2">
          {layouts.map((l, i) => (
            <button
              key={l}
              onClick={() => switchLayout(l)}
              className={'layout-btn ' + (doc.layout === l ? 'active' : '')}
            >
              <em>
                <LayoutIcon i={i} />
              </em>
              {['思维导图', '逻辑图', '组织结构图', '时间轴', '矩阵'][i]}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>主题配色</h3>
        <div className="grid grid-cols-2 gap-2.5">
          {palettes.map((colorset, i) => (
            <button
              title={colors[i]}
              key={i}
              onClick={() => change({ palette: i })}
              className={'palette ' + (doc.palette === i ? 'active' : '')}
            >
              {colorset
                .filter((_, j) => [0, 2, 3, 4, 5].includes(j))
                .map((c, j) => (
                  <i key={j} style={{ background: c }} />
                ))}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>连线样式</h3>
        <LinePicker value={doc.line} update={(line) => change({ line })} />
      </section>
      <section>
        <h3>画布背景</h3>
        <div className="swatches flex justify-between items-center">
          {[
            get().dark ? '#181921' : '#fbfbfe',
            '#ffffff',
            '#f5f6fa',
            '#f0f6ff',
            '#ecf9f5',
            '#fff7e9',
          ].map((c, i) => (
            <button
              key={i}
              title={i ? c : '默认背景'}
              className={c === bg ? 'active' : ''}
              style={{ background: c }}
              onClick={() => change({ background: i ? c : undefined })}
            >
              {bg === c && <Check size={15} />}
            </button>
          ))}
          <label title="自定义背景">
            <Pipette size={14} />
            <input
              aria-label="自定义背景"
              type="color"
              value={bg}
              onChange={(e) => change({ background: e.target.value })}
            />
          </label>
        </div>
        <div className="row mt-5">
          显示网格
          <button
            aria-label="显示网格"
            role="switch"
            aria-checked={doc.grid}
            className="toggle"
            onClick={() => change({ grid: !doc.grid })}
          >
            <i />
          </button>
        </div>
      </section>
    </>
  )
}
function StylePanel({ scene }: { scene: Scene }) {
  const selected = useMind((s) => s.selected)
  const b = scene.boxes.find((b) => b.topic.id === selected) ?? scene.boxes[0]
  const t = b.topic,
    st = t.style ?? {},
    update = (s: Style) => styleTopic(t, s)
  return (
    <>
      <section>
        <h3>
          文字{' '}
          <button
            className="flat ml-auto"
            title="重置样式"
            onClick={() => patchTopic(t.id, { style: {} })}
          >
            <RotateCcw size={14} />
          </button>
        </h3>
        <div className="row">
          <select
            aria-label="字体"
            value={st.font ?? 'sans'}
            onChange={(e) => update({ font: e.target.value as Style['font'] })}
          >
            <option value="sans">无衬线</option>
            <option value="serif">宋体</option>
            <option value="mono">等宽字体</option>
          </select>
          <div className="stepper flex items-center">
            <button title="减小字号" onClick={() => update({ size: Math.max(10, b.size - 1) })}>
              <Minus />
            </button>
            <span>{b.size}</span>
            <button title="增大字号" onClick={() => update({ size: Math.min(60, b.size + 1) })}>
              <Plus />
            </button>
          </div>
        </div>
        <div className="row mt-3">
          <Color label="文字颜色" value={b.color} onChange={(color) => update({ color })} />
          <div className="flex gap-2">
            <button
              className={'square ' + (b.bold ? 'active' : '')}
              title="加粗"
              onClick={() => update({ bold: !b.bold })}
            >
              <Bold />
            </button>
            <button
              className={'square ' + (st.italic ? 'active' : '')}
              title="斜体"
              onClick={() => update({ italic: !st.italic })}
            >
              <Italic />
            </button>
          </div>
        </div>
      </section>
      <section>
        <h3>
          主题图片
          {t.image && (
            <button className="flat ml-auto" onClick={() => patchTopic(t.id, { image: undefined })}>
              移除图片
            </button>
          )}
        </h3>
        {t.image ? (
          <>
            <button className="image-action" onClick={chooseImage}>
              <img alt="" src={t.image.data} />
              <RefreshCw size={14} /> 替换图片
            </button>
            <div className="seg flex mt-3">
              {([96, 160, 256] as const).map((size, i) => (
                <button
                  key={size}
                  className={t.image!.size === size ? 'active' : ''}
                  aria-pressed={t.image!.size === size}
                  onClick={() => patchTopic(t.id, { image: { ...t.image!, size } })}
                >
                  {['小图', '中图', '大图'][i]}
                </button>
              ))}
            </div>
          </>
        ) : (
          <button className="image-action" onClick={chooseImage}>
            <ImagePlus size={18} /> 添加图片
          </button>
        )}
        <p className="hint mt-2">可拖到主题上或直接粘贴图片</p>
      </section>
      <section>
        <h3>主题外观</h3>
        <div className="row">
          背景
          <Color label="主题背景" value={b.fill} onChange={(fill) => update({ fill })} />
        </div>
        <div className="row mt-3">
          圆角
          <input
            aria-label="圆角"
            type="range"
            min={0}
            max={Math.min(40, Math.ceil(b.h / 2))}
            value={b.radius}
            onChange={(e) => update({ radius: +e.target.value })}
          />
          {b.radius} px
        </div>
      </section>
      {b.depth > 0 && (
        <section>
          <h3>连接线</h3>
          <LinePicker value={st.line ?? get().doc.line} update={(line) => update({ line })} />
          <div className="row mt-3">
            <Color label="连线颜色" value={b.stroke} onChange={(stroke) => update({ stroke })} />
            <select
              aria-label="线宽"
              value={st.weight ?? ''}
              onChange={(e) => update({ weight: Number(e.target.value) || undefined })}
            >
              <option value="">默认</option>
              {[1, 2, 3, 4, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n} px
                </option>
              ))}
            </select>
          </div>
        </section>
      )}
      <section>
        <h3>
          主题图标{' '}
          <button className="flat ml-auto" onClick={() => patchTopic(t.id, { icon: undefined })}>
            移除
          </button>
        </h3>
        <IconPicker choose={(icon) => patchTopic(t.id, { icon })} />
      </section>
    </>
  )
}
export function Inspector({ scene }: { scene: Scene }) {
  const panel = useMind((s) => s.panel)
  if (!panel) return null
  return (
    <aside className="inspector">
      <div className="tabs flex items-center">
        <button className={panel === 'canvas' ? 'active' : ''} onClick={() => set({ panel: 'canvas' })}>
          画布
        </button>
        <button
          className={panel === 'style' ? 'active' : ''}
          onClick={() => {
            if (!get().selected) select(get().doc.topics[0].id)
            set({ panel: 'style' })
          }}
        >
          样式
        </button>
        <button className="btn ml-auto" title="收起属性面板" onClick={() => set({ panel: null })}>
          <PanelRightClose size={17} />
        </button>
      </div>
      {panel === 'canvas' ? <ThemePanel bg={scene.bg} /> : <StylePanel scene={scene} />}
      <button className="to-top" onClick={(e) => e.currentTarget.parentElement?.scrollTo(0, 0)}>
        <ChevronUp size={16} />
      </button>
    </aside>
  )
}
