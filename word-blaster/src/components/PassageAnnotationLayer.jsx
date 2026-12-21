import { useCallback, useEffect, useRef } from 'react'
import { ANNOTATION_TOOLS, getAnnotationTool } from '../utils/passageAnnotations'
import './PassageAnnotationLayer.css'

function renderStrokesToCanvas(canvas, strokes, liveStroke, width, height) {
  if (!canvas || width <= 0 || height <= 0) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const targetW = Math.round(width * dpr)
  const targetH = Math.round(height * dpr)

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW
    canvas.height = targetH
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.save()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)

  const allStrokes = liveStroke ? [...(strokes || []), liveStroke] : (strokes || [])

  for (const stroke of allStrokes) {
    const pts = stroke?.points
    if (!Array.isArray(pts) || pts.length === 0) continue

    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    if (stroke.isEraser) {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.strokeStyle = 'rgba(0,0,0,1)'
      ctx.fillStyle = 'rgba(0,0,0,1)'
      ctx.globalAlpha = 1
    } else if (stroke.isHighlighter) {
      ctx.globalCompositeOperation = 'multiply'
      ctx.strokeStyle = stroke.color || '#f59e0b'
      ctx.fillStyle = stroke.color || '#f59e0b'
      ctx.globalAlpha = stroke.opacity ?? 0.34
    } else {
      ctx.globalCompositeOperation = 'source-over'
      ctx.strokeStyle = stroke.color || '#dc2626'
      ctx.fillStyle = stroke.color || '#dc2626'
      ctx.globalAlpha = stroke.opacity ?? 0.94
    }

    // Scale stroke width proportionally if the container is significantly narrower (e.g. Stage 2 reference pane)
    const refWidth = Number(stroke.refWidth) || 660
    const scaleFactor = Math.max(0.55, Math.min(1.25, width / refWidth))
    const baseWidth = (Number(stroke.width) || 2.5) * scaleFactor
    ctx.lineWidth = baseWidth

    if (pts.length === 1) {
      const px = pts[0].x * width
      const py = pts[0].y * height
      ctx.beginPath()
      ctx.arc(px, py, baseWidth / 2, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      continue
    }

    ctx.beginPath()
    ctx.moveTo(pts[0].x * width, pts[0].y * height)
    for (let i = 1; i < pts.length - 1; i += 1) {
      const x1 = pts[i].x * width
      const y1 = pts[i].y * height
      const x2 = pts[i + 1].x * width
      const y2 = pts[i + 1].y * height
      ctx.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2)
    }
    const last = pts[pts.length - 1]
    ctx.lineTo(last.x * width, last.y * height)
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore()
}

/**
 * Transparent per-paragraph stylus annotation canvas overlay.
 *
 * Uses normalized [0..1] coordinates so circled words, underlines, and margin notes
 * remain aligned across font-size toggles, resizes, and Stage 2 reference view.
 */
export function PassageAnnotationCanvas({
  strokes = [],
  active = false,
  readOnly = false,
  visible = true,
  toolId = 'red',
  penOnly = false,
  onStrokeComplete
}) {
  const hostRef = useRef(null)
  const canvasRef = useRef(null)
  const liveStrokeRef = useRef(null)
  const activePointerIdRef = useRef(null)
  const sizeRef = useRef({ width: 0, height: 0 })

  const redraw = useCallback(() => {
    const { width, height } = sizeRef.current
    renderStrokesToCanvas(canvasRef.current, strokes, liveStrokeRef.current, width, height)
  }, [strokes])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined

    const measureAndDraw = () => {
      const rect = host.getBoundingClientRect()
      const w = Math.floor(rect.width)
      const h = Math.floor(rect.height)
      if (w > 0 && h > 0) {
        sizeRef.current = { width: w, height: h }
        renderStrokesToCanvas(canvasRef.current, strokes, liveStrokeRef.current, w, h)
      }
    }

    measureAndDraw()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureAndDraw) : null
    observer?.observe(host)
    window.addEventListener('resize', measureAndDraw)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measureAndDraw)
    }
  }, [strokes])

  useEffect(() => {
    redraw()
  }, [redraw, visible])

  const getNormalizedPoint = (e) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    return { x, y, rectWidth: rect.width }
  }

  const handlePointerDown = (e) => {
    if (!active || readOnly || !visible) return
    if (penOnly && e.pointerType !== 'pen') return
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return

    const pt = getNormalizedPoint(e)
    if (!pt) return

    e.preventDefault()
    e.stopPropagation()

    try {
      canvasRef.current?.setPointerCapture(e.pointerId)
    } catch {
      // Ignore synthetic capture failures
    }

    const tool = getAnnotationTool(toolId)
    // Support hardware stylus eraser tip (buttons === 32 or pointerType pen with eraser)
    const isHardwareEraser = e.pointerType === 'pen' && e.buttons === 32
    const effectiveTool = isHardwareEraser ? getAnnotationTool('eraser') : tool
    const pressureBoost = e.pointerType === 'pen' && e.pressure > 0
      ? 0.75 + Math.min(1, e.pressure) * 0.5
      : 1

    activePointerIdRef.current = e.pointerId
    liveStrokeRef.current = {
      id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      toolId: effectiveTool.id,
      color: effectiveTool.color,
      width: Number((effectiveTool.width * pressureBoost).toFixed(2)),
      opacity: effectiveTool.opacity,
      isEraser: effectiveTool.isEraser,
      isHighlighter: effectiveTool.isHighlighter,
      refWidth: Math.round(pt.rectWidth),
      points: [{ x: Number(pt.x.toFixed(4)), y: Number(pt.y.toFixed(4)) }]
    }

    redraw()
  }

  const handlePointerMove = (e) => {
    if (!liveStrokeRef.current || activePointerIdRef.current !== e.pointerId) return
    const pt = getNormalizedPoint(e)
    if (!pt) return

    e.preventDefault()
    const pts = liveStrokeRef.current.points
    const prev = pts[pts.length - 1]
    const dx = (pt.x - prev.x) * sizeRef.current.width
    const dy = (pt.y - prev.y) * sizeRef.current.height
    // Skip tiny sub-pixel jitter to keep localStorage compact and curves smooth
    if (dx * dx + dy * dy < 2.25) return

    pts.push({ x: Number(pt.x.toFixed(4)), y: Number(pt.y.toFixed(4)) })
    redraw()
  }

  const finishStroke = (e) => {
    if (!liveStrokeRef.current) return
    if (e && activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return

    const completed = liveStrokeRef.current
    liveStrokeRef.current = null
    activePointerIdRef.current = null

    try {
      if (e) canvasRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      // Ignore release failures
    }

    if (onStrokeComplete) {
      onStrokeComplete(completed)
    } else {
      redraw()
    }
  }

  const isInteractive = active && !readOnly && visible

  return (
    <div
      ref={hostRef}
      className={`pal-overlay-host ${isInteractive ? 'is-drawing-active' : ''} ${!visible ? 'is-hidden' : ''}`}
      aria-hidden={!isInteractive}
    >
      <canvas
        ref={canvasRef}
        className={`pal-overlay-canvas ${toolId === 'eraser' ? 'is-eraser-cursor' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
      />
    </div>
  )
}

/**
 * Sticky floating stylus annotation toolbar for the English Reader.
 */
export function PassageAnnotationToolbar({
  isAnnotating,
  onToggleAnnotating,
  toolId,
  onSelectTool,
  penOnly,
  onTogglePenOnly,
  showInk,
  onToggleShowInk,
  canUndo,
  onUndo,
  strokeCount,
  onClearAll
}) {
  return (
    <div className={`pal-toolbar-wrap ${isAnnotating ? 'is-annotating' : ''}`} role="region" aria-label="Passage stylus annotation tools">
      <div className="pal-toolbar-inner">
        {/* Mode Switch: Read / Scroll vs Annotate with Stylus */}
        <div className="pal-mode-switch" role="group" aria-label="Reader interaction mode">
          <button
            type="button"
            className={`pal-mode-btn ${!isAnnotating ? 'is-active' : ''}`}
            onClick={() => onToggleAnnotating(false)}
            title="Scroll passage & tap vocabulary words"
          >
            <span>📖 Read</span>
          </button>
          <button
            type="button"
            className={`pal-mode-btn is-annotate ${isAnnotating ? 'is-active' : ''}`}
            onClick={() => onToggleAnnotating(true)}
            title="Circle words, underline points & jot notes with your stylus"
          >
            <span>✍️ Annotate</span>
          </button>
        </div>

        {/* Color & Tool Palette */}
        <div className="pal-tools-group" role="group" aria-label="Annotation ink colors and tools">
          {ANNOTATION_TOOLS.map((tool) => {
            const selected = isAnnotating && toolId === tool.id
            return (
              <button
                key={tool.id}
                type="button"
                className={`pal-tool-btn ${selected ? 'is-selected' : ''} ${tool.isHighlighter ? 'is-highlighter' : ''} ${tool.isEraser ? 'is-eraser' : ''}`}
                onClick={() => {
                  onSelectTool(tool.id)
                  if (!isAnnotating) onToggleAnnotating(true)
                  if (!showInk) onToggleShowInk(true)
                }}
                title={`${tool.label}${tool.isHighlighter ? ' (translucent)' : ''}`}
                aria-label={tool.label}
                aria-pressed={selected}
              >
                {tool.isEraser ? (
                  <span className="pal-tool-icon" aria-hidden="true">🧽</span>
                ) : tool.isHighlighter ? (
                  <span className="pal-tool-icon" aria-hidden="true">🖍️</span>
                ) : (
                  <span
                    className="pal-color-swatch"
                    style={{ background: tool.color }}
                    aria-hidden="true"
                  />
                )}
                <span className="pal-tool-label">{tool.label}</span>
              </button>
            )
          })}
        </div>

        {/* Utility Controls */}
        <div className="pal-utils-group">
          <button
            type="button"
            className={`pal-util-btn ${penOnly ? 'is-on' : ''}`}
            onClick={() => onTogglePenOnly(!penOnly)}
            title="Palm rejection: draw only with stylus pen (ignore finger touch)"
          >
            <span>🖊️ Pen Only</span>
          </button>

          <button
            type="button"
            className={`pal-util-btn ${!showInk ? 'is-muted' : ''}`}
            onClick={() => onToggleShowInk(!showInk)}
            title={showInk ? 'Temporarily hide your annotations' : 'Show your annotations'}
          >
            <span>{showInk ? '👁 Ink On' : '🙈 Ink Hidden'}</span>
          </button>

          <button
            type="button"
            className="pal-util-btn"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo last annotation stroke"
          >
            <span>↩ Undo</span>
          </button>

          <button
            type="button"
            className="pal-util-btn is-danger"
            disabled={strokeCount === 0}
            onClick={onClearAll}
            title="Clear all annotations on this passage"
          >
            <span>🗑 Clear</span>
          </button>

          <span className="pal-save-pill" title="Your notes stay on this device for 24 hours and are not sent to Admin">
            {strokeCount > 0 ? `${strokeCount} mark${strokeCount === 1 ? '' : 's'} · 24h` : 'Saves 24h'}
          </span>
        </div>
      </div>
    </div>
  )
}
