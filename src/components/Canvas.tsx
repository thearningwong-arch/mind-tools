import { TopicTools } from './TopicTools'
import { saveDocument } from '../export/Dialog'
import { Marks } from './Marks'
import { selectMore, finishRelation, floating } from '../core/store'
import { StickyNote, Link2 } from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  ViewportPortal,
  useReactFlow,
  useStore,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import { Minus, Plus, Scan, Expand, Shrink, CircleHelp, Maximize2 } from 'lucide-react'
import { Overview } from './Overview'
import { icons, rocket } from '../core/art'
import { get, set, useMind, select, insert, patchTopic, toggle, move, fit } from '../core/store'
import { connect, type Box, type Scene } from '../core/layout'
import { rememberText, forgetText } from '../core/storage'
import { subtree } from '../core/model'

type Data = { b: Box; selected: boolean; editing: boolean; org: boolean; target: boolean }
type MindNode = Node<Data, 'topic'>

function Editor({ b }: { b: Box }) {
  const el = useRef<HTMLTextAreaElement>(null),
    ended = useRef(false),
    ime = useRef(false)
  const initial = useMind((s) => s.initial)
  useLayoutEffect(() => {
    const t = el.current!
    t.focus({ preventScroll: true })
    if (initial === undefined) t.select()
    else t.setSelectionRange(t.value.length, t.value.length)
  }, [initial])
  const finish = (cancel = false) => {
    if (ended.current) return
    ended.current = true
    const text = el.current!.value.trim()
    if (!cancel && text && text !== b.topic.text) patchTopic(b.topic.id, { text })
    else forgetText()
    set({ editing: null })
  }
  useEffect(() => {
    const flush = () => finish()
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  })
  return (
    <textarea
      className="nodrag nopan nowheel editor"
      ref={el}
      aria-label="编辑主题"
      defaultValue={initial ?? b.topic.text}
      style={{
        width: Math.max(146, b.w),
        height: Math.max(b.h, b.lineHeight * 2 + 16),
        lineHeight: b.lineHeight + 'px',
      }}
      onChange={(e) => rememberText(get().doc.id, b.topic.id, b.topic.text, e.currentTarget.value)}
      onCompositionStart={() => (ime.current = true)}
      onCompositionEnd={() => (ime.current = false)}
      onBlur={() => finish()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (ime.current || e.nativeEvent.isComposing || e.keyCode === 229) return
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault()
          finish()
          saveDocument()
          return
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          finish(true)
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          finish()
        }
        if (e.key === 'Tab') {
          e.preventDefault()
          finish()
          insert()
        }
      }}
    />
  )
}
export function SymbolIcon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  )
}
export function Rocket() {
  return (
    <svg className="rocket" width="144" height="106" viewBox="0 0 144 106" aria-hidden>
      {rocket.map(([fill, d], i) => (
        <path key={i} d={d} fill={fill} />
      ))}
    </svg>
  )
}
const TopicNode = memo(function TopicNode({
  data: { b, selected, editing, org, target },
}: NodeProps<MindNode>) {
  const t = b.topic
  return (
    <div
      data-topic={t.id}
      className={`topic level${Math.min(b.depth, 2)} ${selected ? 'chosen' : ''} ${target ? 'drop' : ''}`}
      style={{
        width: b.w,
        height: b.h,
        paddingTop: b.captionOffset,
        paddingBottom: b.infoHeight,
        fontFamily: b.font,
        fontSize: b.size,
        fontWeight: b.bold ? 700 : 400,
        lineHeight: b.lineHeight + 'px',
        color: b.color,
        background: b.fill,
        borderRadius: b.radius,
        borderColor: b.border,
        fontStyle: t.style?.italic ? 'italic' : 'normal',
      }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        select(t.id, true)
      }}
    >
      {!!b.art && <Rocket />}
      {b.picture && t.image && (
        <img
          className="topic-image"
          alt="主题图片"
          draggable={false}
          src={t.image.data}
          style={{ width: b.picture.w, height: b.picture.h, top: b.picture.y - 1 }}
        />
      )}
      {!!b.iconWidth && (
        <span style={{ color: b.depth ? b.stroke : b.color, marginRight: 9 }}>
          <SymbolIcon name={t.icon!} size={b.iconWidth - 9} />
        </span>
      )}
      <span className="whitespace-pre text-center">{b.lines.join('\n')}</span>
      {b.infoHeight > 0 && (
        <div className="topic-info nodrag nopan" onDoubleClick={(e) => e.stopPropagation()}>
          {t.note && (
            <button
              title={'笔记 · ' + t.note.slice(0, 120)}
              onClick={() => {
                select(t.id)
                set({ dialog: 'note' })
              }}
            >
              <StickyNote size={15} />
            </button>
          )}
          {t.link && (
            <a href={t.link} target="_blank" rel="noopener noreferrer" title={'打开链接 · ' + t.link}>
              <Link2 size={16} />
            </a>
          )}
        </div>
      )}
      {editing && <Editor b={b} />}
      {!editing && (
        <div
          className={
            'node-actions nodrag nopan ' +
            (org ? 'south' : b.side < 0 ? 'west' : 'east') +
            (t.collapsed ? ' folded' : '')
          }
        >
          {b.count > 0 && (
            <button
              title={t.collapsed ? '展开分支' : '折叠分支'}
              onClick={(e) => {
                e.stopPropagation()
                toggle(t)
              }}
            >
              {t.collapsed ? b.count : <Minus size={13} />}
            </button>
          )}
          <button
            title="添加子主题 (Tab)"
            onClick={(e) => {
              e.stopPropagation()
              select(t.id)
              insert()
            }}
          >
            <Plus size={14} />
          </button>
        </div>
      )}
    </div>
  )
})
const nodeTypes = { topic: TopicNode }
type Drag = { key: string; ids: Set<string>; x: number; y: number; target: string | null }
const MIN = 0.00001
export function Canvas({
  scene,
  zen,
  setZen,
  help,
  context,
}: {
  scene: Scene
  zen: boolean
  setZen: (v: boolean) => void
  help: () => void
  context: (x: number, y: number) => void
}) {
  const rf = useReactFlow<MindNode>(),
    width = useStore((s) => s.width),
    height = useStore((s) => s.height)
  const selected = useMind((s) => s.selected),
    editing = useMind((s) => s.editing),
    mode = useMind((s) => s.mode),
    tick = useMind((s) => s.fit)
  const grid = useMind((s) => s.doc.grid),
    dark = useMind((s) => s.dark)
  const extra = useMind((s) => s.extra),
    connecting = useMind((s) => s.connecting)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [zoom, setZoom] = useState(1)
  const { boxes, bounds, org } = scene
  const lookup = useMemo(() => new Map(boxes.map((b) => [b.topic.id, b])), [boxes])
  const moving = useRef<Drag | null>(null)
  const prev = useRef({ width: 0, height: 0, tick: -1 })
  useLayoutEffect(() => {
    if (!width || !height) return
    const prior = prev.current
    if (tick !== prior.tick || !prior.width) {
      const z = Math.max(
        MIN,
        Math.min(
          tick === 0 ? 1 : 1.2,
          (width - (width < 720 ? 72 : 146)) / bounds.w,
          (height - 142) / bounds.h,
        ),
      )
      const cx = width / 2 + (width < 720 ? 0 : 18)
      rf.setViewport({
        x: cx - (bounds.x + bounds.w / 2) * z,
        y: height / 2 - 5 - (bounds.y + bounds.h / 2) * z,
        zoom: z,
      })
      setZoom(z)
    } else if (width !== prior.width || height !== prior.height) {
      const v = rf.getViewport()
      rf.setViewport({ ...v, x: v.x + (width - prior.width) / 2, y: v.y + (height - prior.height) / 2 })
    }
    prev.current = { width, height, tick }
  }, [rf, width, height, tick, bounds])
  useEffect(() => {
    if (!selected) return
    const b = lookup.get(selected)
    if (!b) return
    const v = rf.getViewport(),
      x = b.x * v.zoom + v.x,
      y = b.y * v.zoom + v.y
    if (
      x < 42 ||
      x + b.w * v.zoom > width - 38 ||
      y < 74 ||
      y + b.h * v.zoom > height - 50 ||
      v.zoom < 0.48
    ) {
      rf.setCenter(b.x + b.w / 2, b.y + b.h / 2, { zoom: Math.max(0.8, v.zoom), duration: 160 })
    }
  }, [selected, editing, rf, lookup.get(selected ?? '')?.topic.image])
  const large = boxes.length > 300
  const overview = large && zoom < 0.28 && !editing && !drag
  const transform = useStore((s) => (large && !overview ? s.transform : null))
  const visible = useMemo(() => {
    if (overview) return []
    if (!transform) return boxes
    const [x, y, k] = transform
    return boxes.filter(
      (b) =>
        b.topic.id === selected ||
        drag?.ids.has(b.topic.id) ||
        (x + b.x * k < width + 160 &&
          x + (b.x + b.w) * k > -160 &&
          y + (b.y - b.art) * k < height + 160 &&
          y + (b.y + b.h) * k > -160),
    )
  }, [overview, transform, boxes, selected, drag, width, height])
  const nodes = useMemo(
    () =>
      visible.map((b): MindNode => {
        const id = b.topic.id,
          active = id === selected || extra.includes(id),
          moved = drag?.ids.has(id)
        return {
          id,
          type: 'topic',
          width: b.w,
          height: b.h,
          position: { x: b.x + (moved ? drag!.x : 0), y: b.y + (moved ? drag!.y : 0) },
          draggable: mode === 'select' && b.depth > 0 && !editing && !connecting,
          zIndex: active ? 5 : moved ? 4 : 0,
          data: { b, selected: active, editing: id === editing, org, target: drag?.target === id },
        }
      }),
    [visible, selected, editing, drag, org, mode, extra, connecting],
  )
  const wires = useMemo(() => {
    if (overview) return []
    if (transform && !drag) {
      const [x, y, k] = transform
      return scene.wires.filter((wire) => {
        const b = lookup.get(wire.child!)!,
          p = lookup.get(b.topic.parent!)!
        return (
          x + Math.min(p.x, b.x) * k < width + 60 &&
          x + Math.max(p.x + p.w, b.x + b.w) * k > -60 &&
          y + Math.min(p.y, b.y) * k < height + 60 &&
          y + Math.max(p.y + p.h, b.y + b.h) * k > -60
        )
      })
    }
    if (!drag) return scene.wires
    const m = (b: Box) => (drag.ids.has(b.topic.id) ? { ...b, x: b.x + drag.x, y: b.y + drag.y } : b)
    return scene.wires.map((wire) => {
      const b = lookup.get(wire.child!)!
      return drag.ids.has(b.topic.id)
        ? connect(m(lookup.get(b.topic.parent!)!), m(b), org, b.topic.style?.line ?? get().doc.line)
        : wire
    })
  }, [drag, boxes, org, scene.wires, lookup, overview, transform, width, height])
  const start = (n: MindNode) => {
    moving.current = { key: n.id, ids: subtree(get().doc.topics, n.id), x: 0, y: 0, target: null }
    select(n.id)
  }
  function onDrag(_: MouseEvent | TouchEvent, n: MindNode) {
    const d = moving.current,
      b = lookup.get(n.id)
    if (!d || !b) return
    const x = n.position.x - b.x,
      y = n.position.y - b.y
    const cx = n.position.x + b.w / 2,
      cy = n.position.y + b.h / 2
    const target =
      boxes.find(
        (k) =>
          !d.ids.has(k.topic.id) &&
          cx >= k.x - 8 &&
          cx <= k.x + k.w + 8 &&
          cy >= k.y - 8 &&
          cy <= k.y + k.h + 8,
      )?.topic.id ?? null
    moving.current = { ...d, x, y, target }
    setDrag(moving.current)
  }
  return (
    <main
      onDoubleClick={(e) => {
        if (
          !overview &&
          mode === 'select' &&
          e.target instanceof Element &&
          e.target.classList.contains('react-flow__pane')
        ) {
          floating(rf.screenToFlowPosition({ x: e.clientX, y: e.clientY }))
        }
      }}
      className={'canvas flex-1 relative min-w-0 ' + mode}
      style={{ background: scene.bg }}
    >
      {(!zen || connecting) && <TopicTools />}
      <ReactFlow<MindNode>
        nodes={nodes}
        nodeTypes={nodeTypes}
        minZoom={MIN}
        maxZoom={4}
        nodesConnectable={false}
        edgesFocusable={false}
        nodesFocusable={false}
        elementsSelectable={false}
        zoomOnDoubleClick={false}
        deleteKeyCode={null}
        panOnDrag
        panActivationKeyCode={null}
        preventScrolling
        proOptions={{ hideAttribution: true }}
        onMove={(_, v) => setZoom(v.zoom)}
        onNodeDragStart={(_, n) => start(n)}
        onNodeDrag={onDrag}
        onNodeDragStop={(_, n) => {
          const d = moving.current
          if (d) move(d.key, d.target, d.x, d.y, n.position.x + n.width! / 2 < 0 ? -1 : 1)
          moving.current = null
          setDrag(null)
        }}
        onNodeContextMenu={(e, n) => {
          e.preventDefault()
          select(n.id)
          context(e.clientX, e.clientY)
        }}
        onNodeClick={(e, n) => {
          if ((e.target as HTMLElement).closest('textarea,button,a')) return
          if (connecting) return finishRelation(n.id)
          if (e.ctrlKey || e.metaKey || e.shiftKey) return selectMore(n.id)
          if (mode === 'select' && get().editing !== n.id) select(n.id)
        }}
        onPaneClick={(e) => {
          select(null)
          if (overview && mode === 'select') {
            const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
            rf.setCenter(p.x, p.y, { zoom: 0.9, duration: 160 })
          }
        }}
      >
        {grid && zoom > 0.25 && (
          <Background
            variant={BackgroundVariant.Dots}
            size={1.4}
            gap={21}
            color={dark ? '#3b3e50' : '#dfe1ea'}
          />
        )}
        <ViewportPortal>
          <svg className="wires" width="1" height="1" overflow="visible">
            {!overview &&
              scene.guides.map((g, i) => (
                <path
                  key={'guide' + i}
                  d={g.path}
                  fill="none"
                  stroke={g.color}
                  strokeWidth={g.weight}
                  strokeLinejoin="round"
                />
              ))}
            {wires.map(({ path, color, weight, dot }, i) => (
              <g key={i}>
                <path
                  d={path}
                  fill="none"
                  stroke={color}
                  strokeWidth={weight}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {dot && <circle cx={dot.x} cy={dot.y} r={3.3} fill={color} />}
              </g>
            ))}
          </svg>
          {!overview && <Marks scene={scene} lookup={lookup} />}
        </ViewportPortal>
      </ReactFlow>
      {overview && <Overview scene={scene} />}
      {overview && mode === 'select' && (
        <span className="overview-note">总览模式 · 点击画布放大编辑</span>
      )}
      {!zen && (
        <div className="canvas-info flex items-center gap-3">
          <button onClick={help} className="btn" title="快捷键 (?)">
            <CircleHelp size={19} />
          </button>
          <span>{get().doc.topics.length} 个主题</span>
        </div>
      )}
      <div className="zoom-tools flex items-center surface">
        <button title="缩小" onClick={() => rf.zoomOut({ duration: 130 })}>
          <Minus />
        </button>
        <button
          className="scale-value"
          title="重置到 100%"
          onClick={() => rf.zoomTo(1, { duration: 180 })}
        >
          {+(zoom * 100).toFixed(zoom < 0.01 ? 3 : zoom < 0.1 ? 1 : 0)}%
        </button>
        <button title="放大" onClick={() => rf.zoomIn({ duration: 130 })}>
          <Plus />
        </button>
        <i />
        <button title="适应画布 (1)" onClick={fit}>
          <Scan />
        </button>
        <button title="专注模式 (F)" onClick={() => setZen(!zen)}>
          {zen ? <Shrink /> : <Expand />}
        </button>
      </div>
      {mode === 'pan' && (
        <span className="pan-message">
          <Maximize2 size={14} /> 拖动画布 · 按 V 返回选择
        </span>
      )}
    </main>
  )
}
