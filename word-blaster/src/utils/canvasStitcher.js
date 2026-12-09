/**
 * Token-saving handwritten Maths canvas cropper & stitcher.
 *
 * Strips empty whitespace around handwritten strokes, renders high-contrast ink on
 * clean white (without faint grid lines), and composites multiple questions into a
 * single vertically stacked labelled PNG strip:
 * - `adminSheetImage`: includes ALL questions on the page (mental + multi-mark) so
 *   Admin can inspect every single working.
 * - `aiSheetImage`: includes ONLY multi-mark questions with strokes so Gemini Vision
 *   uses minimal image tokens.
 */

export function hasInkStrokes(strokes = []) {
  return Array.isArray(strokes) && strokes.some(s => !s.isEraser && Array.isArray(s.points) && s.points.length >= 2)
}

/**
 * Deterministic short digest of strokes so identical resubmissions hit the server cache.
 */
export function buildStrokeDigest(strokes = []) {
  if (!Array.isArray(strokes) || strokes.length === 0) return 'empty'
  let hash = 2166136261
  for (const s of strokes) {
    const pts = s.points || []
    hash ^= pts.length
    hash = Math.imul(hash, 16777619)
    // Sample start, middle, end points
    const sampleIdx = [0, Math.floor(pts.length / 2), pts.length - 1]
    for (const idx of sampleIdx) {
      const p = pts[idx]
      if (!p) continue
      hash ^= (Math.round(p.x) << 16) ^ Math.round(p.y)
      hash = Math.imul(hash, 16777619)
    }
  }
  return `${strokes.length}_${(hash >>> 0).toString(16)}`
}

function getInkBounds(strokes = []) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const s of strokes) {
    if (s.isEraser || !Array.isArray(s.points)) continue
    for (const p of s.points) {
      if (p.x < minX) minX = p.x
      if (p.y < minY) minY = p.y
      if (p.x > maxX) maxX = p.x
      if (p.y > maxY) maxY = p.y
    }
  }

  if (!Number.isFinite(minX)) return null
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(40, maxX - minX),
    height: Math.max(30, maxY - minY)
  }
}

function renderCroppedWorkingCanvas(strokes, { maxWidth = 880, padding = 20 } = {}) {
  const bounds = getInkBounds(strokes)
  if (!bounds) return null

  const rawW = bounds.width + padding * 2
  const rawH = bounds.height + padding * 2
  const scale = rawW > maxWidth ? maxWidth / rawW : 1
  const outW = Math.max(120, Math.round(rawW * scale))
  const outH = Math.max(60, Math.round(rawH * scale))

  const off = document.createElement('canvas')
  off.width = outW
  off.height = outH
  const ctx = off.getContext('2d')

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, outW, outH)

  ctx.save()
  ctx.scale(scale, scale)
  ctx.translate(-bounds.minX + padding, -bounds.minY + padding)

  for (const stroke of strokes) {
    if (!stroke.points || stroke.points.length < 2) continue
    ctx.beginPath()
    ctx.strokeStyle = stroke.isEraser ? '#ffffff' : (stroke.color || '#111827')
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const pts = stroke.points
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i += 1) {
      const p = pts[i]
      const prev = pts[i - 1]
      const pressure = stroke.isEraser ? 0.5 : (p.pressure || 0.5)
      ctx.lineWidth = stroke.isEraser ? stroke.width : Math.max(2.2, stroke.width * (0.65 + pressure))
      const midX = (prev.x + p.x) / 2
      const midY = (prev.y + p.y) / 2
      ctx.quadraticCurveTo(prev.x, prev.y, midX, midY)
    }
    ctx.stroke()
  }

  ctx.restore()
  return off
}

/**
 * Stitches a list of `{ label, headerText, strokes, emptyNote }` items into 1 compact PNG data URL.
 */
export function stitchQuestionCanvases(items = [], { includeEmpty = false, maxWidth = 920 } = {}) {
  if (typeof document === 'undefined') return null

  const sections = []
  const headerHeight = 36
  const emptyBoxHeight = 44
  const sectionPad = 14

  for (const item of items) {
    const cropped = renderCroppedWorkingCanvas(item.strokes || [], {
      maxWidth: maxWidth - 32,
      padding: 18
    })
    if (!cropped && !includeEmpty) continue
    sections.push({
      label: item.label || 'Q',
      headerText: item.headerText || '',
      cropped,
      emptyNote: item.emptyNote || 'No handwritten working drawn.'
    })
  }

  if (sections.length === 0) return null

  const totalHeight = sections.reduce((sum, sec) => {
    const bodyH = sec.cropped ? sec.cropped.height + sectionPad * 2 : emptyBoxHeight
    return sum + headerHeight + bodyH + 10
  }, 16)

  const strip = document.createElement('canvas')
  strip.width = maxWidth
  strip.height = totalHeight
  const ctx = strip.getContext('2d')

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, maxWidth, totalHeight)

  let y = 8
  for (const sec of sections) {
    // Crisp dark header band so Vision LLM and Admin can cleanly separate Q1..Q5
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(10, y, maxWidth - 20, headerHeight)

    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 15px system-ui, -apple-system, sans-serif'
    ctx.fillText(sec.label, 22, y + 23)

    if (sec.headerText) {
      ctx.fillStyle = '#cbd5e1'
      ctx.font = '13px system-ui, -apple-system, sans-serif'
      ctx.fillText(sec.headerText.slice(0, 95), 76, y + 23)
    }

    y += headerHeight

    if (sec.cropped) {
      ctx.drawImage(sec.cropped, 16, y + sectionPad)
      const boxH = sec.cropped.height + sectionPad * 2
      ctx.strokeStyle = '#cbd5e1'
      ctx.lineWidth = 1.5
      ctx.strokeRect(10, y, maxWidth - 20, boxH)
      y += boxH + 10
    } else {
      ctx.strokeStyle = '#e2e8f0'
      ctx.lineWidth = 1
      ctx.strokeRect(10, y, maxWidth - 20, emptyBoxHeight)
      ctx.fillStyle = '#94a3b8'
      ctx.font = 'italic 13px system-ui, -apple-system, sans-serif'
      ctx.fillText(sec.emptyNote, 24, y + 27)
      y += emptyBoxHeight + 10
    }
  }

  return strip.toDataURL('image/png')
}
