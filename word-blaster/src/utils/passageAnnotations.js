/**
 * Local 24-hour persistence for Learner English Passage Stylus Annotations.
 *
 * Annotations are strictly private to the learner's device (never sent to Admin
 * or stored in Postgres) and automatically expire after 24 hours.
 */

export const ANNOTATION_TTL_MS = 24 * 60 * 60 * 1000
const STORAGE_PREFIX = 'wb-passage-annotations-v1:'

export const ANNOTATION_TOOLS = [
  { id: 'black', label: 'Black', color: '#111827', width: 2.5, opacity: 0.94, isEraser: false, isHighlighter: false },
  { id: 'red', label: 'Red', color: '#dc2626', width: 2.6, opacity: 0.94, isEraser: false, isHighlighter: false },
  { id: 'blue', label: 'Blue', color: '#2563eb', width: 2.6, opacity: 0.94, isEraser: false, isHighlighter: false },
  { id: 'green', label: 'Green', color: '#16a34a', width: 2.6, opacity: 0.94, isEraser: false, isHighlighter: false },
  { id: 'highlighter', label: 'Highlight', color: '#f59e0b', width: 16, opacity: 0.34, isEraser: false, isHighlighter: true },
  { id: 'eraser', label: 'Eraser', color: '#000000', width: 22, opacity: 1, isEraser: true, isHighlighter: false }
]

export function getAnnotationTool(toolId) {
  return ANNOTATION_TOOLS.find(t => t.id === toolId) || ANNOTATION_TOOLS[1] // default Red
}

export function createEmptyAnnotations() {
  return {
    paragraphs: {},
    history: [],
    updatedAt: 0,
    expiresAt: 0
  }
}

function storageKey(learnerKey, passageId) {
  return `${STORAGE_PREFIX}${learnerKey || 'learner'}:${passageId}`
}

export function pruneExpiredPassageAnnotations(now = Date.now()) {
  try {
    const keysToRemove = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key || !key.startsWith(STORAGE_PREFIX)) continue
      try {
        const parsed = JSON.parse(localStorage.getItem(key))
        if (!parsed || (parsed.expiresAt && Number(parsed.expiresAt) <= now)) {
          keysToRemove.push(key)
        }
      } catch {
        keysToRemove.push(key)
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k))
  } catch {
    // Ignore storage access errors
  }
}

export function readPassageAnnotations(learnerKey, passageId, now = Date.now()) {
  if (!passageId) return createEmptyAnnotations()
  try {
    const key = storageKey(learnerKey, passageId)
    const raw = localStorage.getItem(key)
    if (!raw) return createEmptyAnnotations()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      localStorage.removeItem(key)
      return createEmptyAnnotations()
    }
    if (parsed.expiresAt && Number(parsed.expiresAt) <= now) {
      localStorage.removeItem(key)
      return createEmptyAnnotations()
    }
    return {
      paragraphs: parsed.paragraphs && typeof parsed.paragraphs === 'object' ? parsed.paragraphs : {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
      updatedAt: Number(parsed.updatedAt) || 0,
      expiresAt: Number(parsed.expiresAt) || 0
    }
  } catch {
    return createEmptyAnnotations()
  }
}

export function savePassageAnnotations(learnerKey, passageId, data, now = Date.now()) {
  if (!passageId) return createEmptyAnnotations()
  const normalized = {
    paragraphs: data?.paragraphs && typeof data.paragraphs === 'object' ? data.paragraphs : {},
    history: Array.isArray(data?.history) ? data.history.slice(-400) : [],
    updatedAt: now,
    expiresAt: now + ANNOTATION_TTL_MS
  }

  const hasAnyStrokes = Object.values(normalized.paragraphs).some(
    list => Array.isArray(list) && list.length > 0
  )

  try {
    const key = storageKey(learnerKey, passageId)
    if (!hasAnyStrokes) {
      localStorage.removeItem(key)
      return createEmptyAnnotations()
    }
    localStorage.setItem(key, JSON.stringify(normalized))
  } catch {
    // If quota is tight, prune expired entries once and retry
    pruneExpiredPassageAnnotations(now)
    try {
      localStorage.setItem(storageKey(learnerKey, passageId), JSON.stringify(normalized))
    } catch {
      // Ignore persistent storage quota errors
    }
  }

  return normalized
}

export function clearPassageAnnotations(learnerKey, passageId) {
  if (!passageId) return createEmptyAnnotations()
  try {
    localStorage.removeItem(storageKey(learnerKey, passageId))
  } catch {
    // Ignore storage errors
  }
  return createEmptyAnnotations()
}

export function countAnnotationStrokes(data) {
  if (!data?.paragraphs) return 0
  let total = 0
  for (const list of Object.values(data.paragraphs)) {
    if (Array.isArray(list)) {
      total += list.filter(s => !s?.isEraser).length
    }
  }
  return total
}
