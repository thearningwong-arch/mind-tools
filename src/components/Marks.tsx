import { useState, type PointerEvent } from 'react'
import { useReactFlow } from '@xyflow/react'
import { anchor, relationShape, type MarkShape } from '../core/geometry'
import type { Box, Scene } from '../core/layout'
import type { Point, Relation } from '../core/model'
import { chooseMark, updateRelation, useMind } from '../core/store'

type Handle = 'start' | 'end' | 'bend'
function reshape(r: Relation, key: Handle, point: Point, boxes: Box[], a: Box, b: Box): Relation {
  if (key === 'bend')
    return {
      ...r,
      bend: {
        x: point.x - (a.x + a.w / 2 + b.x + b.w / 2) / 2,
        y: point.y - (a.y + a.h / 2 + b.y + b.h / 2) / 2,
      },
    }
  const target =
    boxes.find(
      (n) =>
        point.x >= n.x - 6 && point.x <= n.x + n.w + 6 && point.y >= n.y - 6 && point.y <= n.y + n.h + 6,
    ) ?? (key === 'start' ? a : b)
  const id = target.topic.id
  if (id === (key === 'start' ? r.to : r.from)) return r
  return { ...r, [key === 'start' ? 'from' : 'to']: id, [key]: anchor(target, point) }
}

export function Marks({ scene, lookup }: { scene: Scene; lookup: Map<string, Box> }) {
  const rf = useReactFlow()
  const selected = useMind((s) => s.mark)
  const relations = useMind((s) => s.doc.relations)
  const [preview, setPreview] = useState<Relation | null>(null)
  function drag(e: PointerEvent<SVGCircleElement>, key: Handle, r: Relation) {
    e.stopPropagation()
    e.preventDefault()
    const circle = e.currentTarget
    circle.setPointerCapture(e.pointerId)
    const at = (ev: globalThis.PointerEvent) =>
      reshape(
        r,
        key,
        rf.screenToFlowPosition({ x: ev.clientX, y: ev.clientY }),
        scene.boxes,
        lookup.get(r.from)!,
        lookup.get(r.to)!,
      )
    circle.onpointermove = (ev) => setPreview(at(ev))
    circle.onpointerup = (ev) => {
      if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 2) updateRelation(at(ev))
    }
    circle.onlostpointercapture = () => {
      circle.onpointermove = circle.onpointerup = circle.onlostpointercapture = null
      setPreview(null)
    }
  }
  function draw(m: MarkShape) {
    const active = m.id === selected
    const r = active ? relations?.find((r) => r.id === m.id) : undefined
    if (preview && preview.id === m.id)
      m = relationShape(preview, lookup.get(preview.from)!, lookup.get(preview.to)!)
    const { handles, label: l } = m
    const stroke = active ? '#8054ef' : m.color
    return (
      <g
        key={m.id}
        className={'mark nopan ' + m.kind + (active ? ' active' : '')}
        data-mark={m.id}
        onClick={(e) => {
          e.stopPropagation()
          chooseMark(m.id)
        }}
        onDoubleClick={(e) => {
          e.stopPropagation()
          chooseMark(m.id, true)
        }}
      >
        <path
          d={m.path}
          stroke={stroke}
          strokeWidth={active ? 2.6 : m.weight}
          fill="none"
          strokeDasharray={m.kind === 'frame' ? '7 4' : '6 4'}
        />
        {m.arrow && <path d={m.arrow} stroke={stroke} strokeWidth={2} fill="none" />}
        <path className="mark-hit" d={m.path} stroke="transparent" strokeWidth={16} fill="none" />
        {(m.text || active) && (
          <g className="mark-label">
            <rect x={l.x} y={l.y} width={l.w} height={l.h} rx={7} fill={scene.bg} stroke={stroke} />
            <text x={l.x + l.w / 2} y={l.y + 16.5} textAnchor="middle" fontSize={13} fill={stroke}>
              {m.text || '✎'}
            </text>
          </g>
        )}
        {handles && active && r && (
          <>
            <path
              d={`M${handles.start.x} ${handles.start.y}L${handles.bend.x} ${handles.bend.y}L${handles.end.x} ${handles.end.y}`}
              stroke={stroke}
              strokeDasharray="3 5"
              fill="none"
              opacity=".55"
            />
            {(['start', 'end', 'bend'] as const).map((key, i) => (
              <circle
                key={key}
                className="mark-handle"
                cx={handles[key].x}
                cy={handles[key].y}
                r={6.5}
                data-handle={key}
                fill={i === 2 ? stroke : 'white'}
                stroke={stroke}
                strokeWidth={2}
                onPointerDown={(e) => drag(e, key, r)}
              >
                <title>{i === 2 ? '拖动调整曲线' : '拖到主题边缘或另一个主题'}</title>
              </circle>
            ))}
          </>
        )}
      </g>
    )
  }
  if (!scene.marks.length) return null
  return (
    <svg width={1} height={1} className="mark-layer" overflow="visible">
      {scene.marks.map(draw)}
    </svg>
  )
}
