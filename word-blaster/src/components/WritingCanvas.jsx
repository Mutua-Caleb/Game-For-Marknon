import { useRef, useState, useEffect, useCallback } from 'react'
import './WritingCanvas.css'

const PEN_STYLES = [
  { name: 'Pen', color: '#1a1a2e', width: 2.5, icon: '\u270F\uFE0F', isEraser: false },
  { name: 'Pencil', color: '#4a4a4a', width: 1.8, icon: '\u2712\uFE0F', isEraser: false },
  { name: 'Marker', color: '#2d3436', width: 4.5, icon: '\uD83D\uDD8D\uFE0F', isEraser: false },
  { name: 'Blue Pen', color: '#0984e3', width: 2.5, icon: '\uD83D\uDD35', isEraser: false },
  { name: 'Red Pen', color: '#d63031', width: 2.5, icon: '\uD83D\uDD34', isEraser: false },
  { name: 'Green Pen', color: '#00b894', width: 2.5, icon: '\uD83D\uDFE2', isEraser: false },
  { name: 'Eraser', color: '#ffffff', width: 18, icon: '\uD83E\uDDFD', isEraser: true }
]

const COMPACT_PEN_INDICES = [0, 3, 4, 6] // Pen, Blue Pen, Red Pen, Eraser

function WritingCanvas({
  guideLines = true,
  paperMode = 'lined', // 'lined' | 'grid' | 'blank'
  lineSpacing = 36,
  compact = false,
  readOnly = false,
  initialStrokes = null,
  onStrokesChange,
  height = 600,
  placeholderText = ''
}) {
  const canvasRef = useRef(null)
  const overlayRef = useRef(null)
  const containerRef = useRef(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [strokes, setStrokes] = useState(() => (Array.isArray(initialStrokes) ? initialStrokes : []))
  const [prevInitialStrokes, setPrevInitialStrokes] = useState(initialStrokes)
  const [currentStroke, setCurrentStroke] = useState(null)
  const [penStyle, setPenStyle] = useState(0)
  const [penOnly, setPenOnly] = useState(false)
  const [undoStack, setUndoStack] = useState([])
  const [canvasWidth, setCanvasWidth] = useState(800)
  const canvasHeight = Math.max(100, Number(height) || 600)
  const canvasSize = { width: canvasWidth, height: canvasHeight }

  if (initialStrokes !== prevInitialStrokes) {
    setPrevInitialStrokes(initialStrokes)
    if (Array.isArray(initialStrokes)) {
      setStrokes(initialStrokes)
    }
  }

  // Resize canvas width to fit container
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        setCanvasWidth(Math.max(300, Math.floor(rect.width)))
      }
    }
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  // Draw guide lines or maths squared grid on overlay canvas
  useEffect(() => {
    if (!overlayRef.current) return
    const ctx = overlayRef.current.getContext('2d')
    const width = canvasWidth
    const h = canvasHeight

    ctx.clearRect(0, 0, width, h)

    if (!guideLines || paperMode === 'blank') return

    if (paperMode === 'grid') {
      const cell = 24
      ctx.beginPath()
      ctx.setLineDash([])
      ctx.strokeStyle = 'rgba(99, 132, 198, 0.16)'
      ctx.lineWidth = 1

      for (let x = cell; x < width; x += cell) {
        ctx.moveTo(x + 0.5, 0)
        ctx.lineTo(x + 0.5, h)
      }
      for (let y = cell; y < h; y += cell) {
        ctx.moveTo(0, y + 0.5)
        ctx.lineTo(width, y + 0.5)
      }
      ctx.stroke()

      // Subtle major lines every 5 squares (120px)
      ctx.beginPath()
      ctx.strokeStyle = 'rgba(99, 132, 198, 0.28)'
      ctx.lineWidth = 1
      for (let x = cell * 5; x < width; x += cell * 5) {
        ctx.moveTo(x + 0.5, 0)
        ctx.lineTo(x + 0.5, h)
      }
      for (let y = cell * 5; y < h; y += cell * 5) {
        ctx.moveTo(0, y + 0.5)
        ctx.lineTo(width, y + 0.5)
      }
      ctx.stroke()
      return
    }

    // Default lined handwriting paper
    const safeSpacing = Math.max(24, Number(lineSpacing) || 36)
    const marginTop = 16

    for (let y = marginTop + safeSpacing; y < h; y += safeSpacing) {
      // Dotted midline
      ctx.beginPath()
      ctx.setLineDash([4, 8])
      ctx.strokeStyle = 'rgba(173, 216, 230, 0.45)'
      ctx.lineWidth = 0.6
      ctx.moveTo(40, y - safeSpacing / 2)
      ctx.lineTo(width - 20, y - safeSpacing / 2)
      ctx.stroke()

      // Solid baseline
      ctx.beginPath()
      ctx.setLineDash([])
      ctx.strokeStyle = 'rgba(100, 149, 237, 0.34)'
      ctx.lineWidth = 0.9
      ctx.moveTo(40, y)
      ctx.lineTo(width - 20, y)
      ctx.stroke()
    }

    // Left margin line
    ctx.beginPath()
    ctx.setLineDash([])
    ctx.strokeStyle = 'rgba(255, 100, 100, 0.3)'
    ctx.lineWidth = 1.5
    ctx.moveTo(40, 0)
    ctx.lineTo(40, h)
    ctx.stroke()
  }, [guideLines, paperMode, lineSpacing, canvasWidth, canvasHeight])

  // Redraw all strokes
  const redrawStrokes = useCallback((strokesToDraw) => {
    if (!canvasRef.current) return
    const ctx = canvasRef.current.getContext('2d')
    ctx.clearRect(0, 0, canvasWidth, canvasHeight)

    for (const stroke of strokesToDraw) {
      if (!stroke.points || stroke.points.length < 2) continue

      ctx.save()
      ctx.beginPath()
      if (stroke.isEraser) {
        ctx.globalCompositeOperation = 'destination-out'
        ctx.strokeStyle = 'rgba(0,0,0,1)'
      } else {
        ctx.globalCompositeOperation = 'source-over'
        ctx.strokeStyle = stroke.color
      }
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      const points = stroke.points
      ctx.moveTo(points[0].x, points[0].y)

      for (let i = 1; i < points.length; i++) {
        const p = points[i]
        const prevP = points[i - 1]

        // Pressure-sensitive width (eraser uses steady width)
        const pressure = stroke.isEraser ? 0.5 : (p.pressure || 0.5)
        ctx.lineWidth = stroke.isEraser ? stroke.width : stroke.width * (0.55 + pressure)

        const midX = (prevP.x + p.x) / 2
        const midY = (prevP.y + p.y) / 2
        ctx.quadraticCurveTo(prevP.x, prevP.y, midX, midY)
      }
      ctx.stroke()
      ctx.restore()
    }
  }, [canvasWidth, canvasHeight])

  // Redraw whenever strokes change
  useEffect(() => {
    redrawStrokes(strokes)
  }, [strokes, redrawStrokes])

  const getPointerPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pressure || 0.5,
      time: Date.now()
    }
  }

  const handlePointerDown = (e) => {
    if (readOnly) return
    if (penOnly && e.pointerType === 'touch') return
    e.preventDefault()
    canvasRef.current.setPointerCapture(e.pointerId)

    const point = getPointerPos(e)
    const style = PEN_STYLES[penStyle]
    const newStroke = {
      color: style.color,
      width: style.width,
      isEraser: Boolean(style.isEraser),
      points: [point]
    }
    setCurrentStroke(newStroke)
    setIsDrawing(true)
  }

  const handlePointerMove = (e) => {
    if (!isDrawing || readOnly || !currentStroke) return
    if (penOnly && e.pointerType === 'touch') return
    e.preventDefault()

    const point = getPointerPos(e)
    const updatedStroke = {
      ...currentStroke,
      points: [...currentStroke.points, point]
    }
    setCurrentStroke(updatedStroke)

    // Draw in real-time
    redrawStrokes([...strokes, updatedStroke])
  }

  const handlePointerUp = (e) => {
    if (!isDrawing || readOnly || !currentStroke) return
    e.preventDefault()

    if (currentStroke.points.length >= 2) {
      const newStrokes = [...strokes, currentStroke]
      setStrokes(newStrokes)
      setUndoStack([])
      if (onStrokesChange) onStrokesChange(newStrokes)
    }
    setCurrentStroke(null)
    setIsDrawing(false)
  }

  const handleUndo = () => {
    if (strokes.length === 0) return
    const removed = strokes[strokes.length - 1]
    const newStrokes = strokes.slice(0, -1)
    setStrokes(newStrokes)
    setUndoStack([...undoStack, removed])
    if (onStrokesChange) onStrokesChange(newStrokes)
  }

  const handleRedo = () => {
    if (undoStack.length === 0) return
    const restored = undoStack[undoStack.length - 1]
    const newStrokes = [...strokes, restored]
    setStrokes(newStrokes)
    setUndoStack(undoStack.slice(0, -1))
    if (onStrokesChange) onStrokesChange(newStrokes)
  }

  const handleClear = () => {
    setUndoStack([...undoStack, ...strokes])
    setStrokes([])
    if (onStrokesChange) onStrokesChange([])
  }

  // Generate thumbnail as data URL
  const getThumbnail = useCallback(() => {
    if (!canvasRef.current) return null
    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = 200
    tempCanvas.height = 150
    const ctx = tempCanvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 200, 150)
    ctx.drawImage(canvasRef.current, 0, 0, canvasWidth, canvasHeight, 0, 0, 200, 150)
    return tempCanvas.toDataURL('image/png', 0.6)
  }, [canvasWidth, canvasHeight])

  // Expose getThumbnail and getStrokes
  useEffect(() => {
    if (canvasRef.current) {
      canvasRef.current._getThumbnail = getThumbnail
      canvasRef.current._getStrokes = () => strokes
    }
  }, [getThumbnail, strokes])

  const visiblePenIndices = compact ? COMPACT_PEN_INDICES : PEN_STYLES.map((_, i) => i)
  const inkStrokeCount = strokes.filter(s => !s.isEraser).length

  return (
    <div className={`writing-canvas-wrapper ${compact ? 'is-compact' : ''}`} ref={containerRef}>
      {!readOnly && (
        <div className={`canvas-toolbar ${compact ? 'is-compact' : ''}`}>
          <div className="pen-styles">
            {visiblePenIndices.map((idx) => {
              const style = PEN_STYLES[idx]
              return (
                <button
                  key={idx}
                  type="button"
                  className={`pen-btn ${penStyle === idx ? 'active' : ''} ${style.isEraser ? 'is-eraser' : ''}`}
                  onClick={() => setPenStyle(idx)}
                  title={style.name}
                >
                  <span className="pen-icon">{style.icon}</span>
                  <span className="pen-label">{style.name}</span>
                </button>
              )
            })}
          </div>
          <div className="canvas-actions">
            {compact && (
              <button
                type="button"
                className={`action-btn palm-btn ${penOnly ? 'is-active' : ''}`}
                onClick={() => setPenOnly(v => !v)}
                title="Ignore finger touches while writing with a stylus pad"
              >
                {penOnly ? 'Stylus Only: ON' : 'Palm Reject'}
              </button>
            )}
            <button type="button" className="action-btn undo-btn" onClick={handleUndo} disabled={strokes.length === 0} title="Undo">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 10h10a5 5 0 015 5v2"/><path d="M3 10l5-5M3 10l5 5"/></svg>
              Undo
            </button>
            <button type="button" className="action-btn redo-btn" onClick={handleRedo} disabled={undoStack.length === 0} title="Redo">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10H11a5 5 0 00-5 5v2"/><path d="M21 10l-5-5M21 10l-5 5"/></svg>
              Redo
            </button>
            <button type="button" className="action-btn clear-btn" onClick={handleClear} disabled={strokes.length === 0} title="Clear All">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M8 6V4h8v2M5 6v14a2 2 0 002 2h10a2 2 0 002-2V6"/></svg>
              Clear
            </button>
          </div>
        </div>
      )}

      <div className={`canvas-container ${paperMode === 'grid' ? 'is-grid' : ''}`} style={{ height: canvasSize.height }}>
        {placeholderText && inkStrokeCount === 0 && !readOnly && (
          <div className="canvas-placeholder">{placeholderText}</div>
        )}
        {/* Guide lines / squared maths grid layer (behind) */}
        <canvas
          ref={overlayRef}
          width={canvasSize.width}
          height={canvasSize.height}
          className="guide-canvas"
        />
        {/* Drawing layer (front) */}
        <canvas
          ref={canvasRef}
          width={canvasSize.width}
          height={canvasSize.height}
          className={`drawing-canvas ${readOnly ? 'read-only' : ''} ${PEN_STYLES[penStyle]?.isEraser ? 'is-erasing' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          style={{ touchAction: 'none' }}
        />
      </div>

      {!readOnly && !compact && (
        <div className="canvas-hint">
          Use your tablet stylus, writing pad, or mouse to write. Stroke count: {strokes.length}
        </div>
      )}
    </div>
  )
}

export { WritingCanvas, PEN_STYLES }
export default WritingCanvas
