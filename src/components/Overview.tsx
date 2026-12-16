import { useLayoutEffect, useMemo, useRef } from 'react'
import { useStore } from '@xyflow/react'
import type { Scene } from '../core/layout'

// Keep the entire map navigable at thumbnail scale without thousands of DOM nodes.
export function Overview({ scene }: { scene: Scene }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const width = useStore((s) => s.width),
    height = useStore((s) => s.height)
  const [x, y, k] = useStore((s) => s.transform)
  const paths = useMemo(() => {
    const groups = new Map<string, Path2D>()
    for (const { color, path } of [...scene.wires, ...scene.guides, ...scene.marks]) {
      if (!groups.has(color)) groups.set(color, new Path2D())
      groups.get(color)!.addPath(new Path2D(path))
    }
    return groups
  }, [scene])
  useLayoutEffect(() => {
    const c = ref.current!.getContext('2d')!
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, width * 2, height * 2)
    c.setTransform(k * 2, 0, 0, k * 2, x * 2, y * 2)
    c.lineWidth = Math.max(2, 0.5 / k)
    for (const [color, path] of paths) {
      c.strokeStyle = color
      c.stroke(path)
    }
    for (const b of scene.boxes) {
      if (
        b.x * k + x > width ||
        b.y * k + y > height ||
        (b.x + b.w) * k + x < 0 ||
        (b.y + b.h) * k + y < 0
      )
        continue
      c.fillStyle = b.fill === 'transparent' ? scene.bg : b.fill
      c.fillRect(b.x, b.y, b.w, b.h)
      c.fillStyle = b.color
      if (k * b.size < 5) c.fillRect(b.x + 8, b.y + b.h * 0.38, b.w - 16, b.h * 0.24)
      else {
        c.font = b.size + 'px ' + b.font
        c.textAlign = 'center'
        c.fillText(b.lines[0], b.x + b.w / 2, b.y + (b.h + b.size * 0.7) / 2)
      }
    }
  }, [scene, paths, width, height, x, y, k])
  return (
    <canvas
      className="absolute inset-0 pointer-events-none z-1 w-full h-full"
      aria-label="大型导图总览"
      width={width * 2}
      height={height * 2}
      ref={ref}
    />
  )
}
