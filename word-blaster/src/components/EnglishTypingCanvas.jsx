import { useEffect, useMemo, useRef, useState } from 'react'
import './EnglishTypingCanvas.css'

const KEYBOARD_ROWS = [
  [
    { k: '`', shift: '~' }, { k: '1', shift: '!' }, { k: '2', shift: '@' },
    { k: '3', shift: '#' }, { k: '4', shift: '$' }, { k: '5', shift: '%' },
    { k: '6', shift: '^' }, { k: '7', shift: '&' }, { k: '8', shift: '*' },
    { k: '9', shift: '(' }, { k: '0', shift: ')' }, { k: '-', shift: '_' },
    { k: '=', shift: '+' }, { k: 'Backspace', label: '⌫', wide: 'w-2' }
  ],
  [
    { k: 'q' }, { k: 'w' }, { k: 'e' }, { k: 'r' }, { k: 't' },
    { k: 'y' }, { k: 'u' }, { k: 'i' }, { k: 'o' }, { k: 'p' },
    { k: '[', shift: '{' }, { k: ']', shift: '}' }
  ],
  [
    { k: 'a' }, { k: 's' }, { k: 'd' }, { k: 'f', home: true }, { k: 'g' },
    { k: 'h' }, { k: 'j', home: true }, { k: 'k' }, { k: 'l' },
    { k: ';', shift: ':' }, { k: "'", shift: '"' }
  ],
  [
    { k: 'ShiftLeft', label: 'Shift', wide: 'w-2', isShift: true },
    { k: 'z' }, { k: 'x' }, { k: 'c' }, { k: 'v' }, { k: 'b' },
    { k: 'n' }, { k: 'm' }, { k: ',', shift: '<' }, { k: '.', shift: '>' },
    { k: '/', shift: '?' },
    { k: 'ShiftRight', label: 'Shift', wide: 'w-2', isShift: true }
  ],
  [
    { k: ' ', label: 'Space', wide: 'w-space' }
  ]
]

function normalizeChar(ch) {
  if (ch === '’' || ch === '‘') return "'"
  if (ch === '“' || ch === '”') return '"'
  if (ch === '—' || ch === '–') return '-'
  return ch
}

function buildHighlightIndexSet(text, words = []) {
  const indices = new Set()
  if (!text || !Array.isArray(words) || words.length === 0) return indices
  const cleanWords = words.filter(Boolean).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!cleanWords.length) return indices
  const regex = new RegExp(`\\b(${cleanWords.join('|')})\\b`, 'gi')
  let match
  while ((match = regex.exec(text)) !== null) {
    for (let i = match.index; i < match.index + match[0].length; i += 1) {
      indices.add(i)
    }
  }
  return indices
}

function EnglishTypingCanvas({
  targetText,
  highlightWords = [],
  label = 'Type the text below',
  size = 'lg',
  showKeyboard = true,
  autoFocus = true,
  disabled = false,
  onKeystroke,
  onMetricsChange,
  onComplete
}) {
  const [cursorIndex, setCursorIndex] = useState(0)
  const [errorIndices, setErrorIndices] = useState(() => new Set())
  const [hasErrorOnCurrent, setHasErrorOnCurrent] = useState(false)
  const [isFocused, setIsFocused] = useState(true)

  const inputRef = useRef(null)
  const startTimeRef = useRef(null)
  const totalsRef = useRef({ total: 0, correct: 0, errors: 0 })
  const completedRef = useRef(false)

  const powerCharSet = useMemo(
    () => buildHighlightIndexSet(targetText, highlightWords),
    [targetText, highlightWords]
  )

  // Focus the hidden input cleanly on mount when enabled
  useEffect(() => {
    if (autoFocus && !disabled) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 40)
      return () => window.clearTimeout(id)
    }
    return undefined
  }, [autoFocus, disabled])

  const emitMetrics = (nextCursor) => {
    const { total, correct } = totalsRef.current
    const elapsedMs = startTimeRef.current ? Math.max(1000, Date.now() - startTimeRef.current) : 0
    const wpm = startTimeRef.current && correct > 0
      ? Math.min(200, Math.round((correct / 5) / (elapsedMs / 60000)))
      : 0
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 100
    const progress = targetText.length > 0 ? Math.round((nextCursor / targetText.length) * 100) : 0
    const snapshot = { wpm, accuracy, progress, errors: totalsRef.current.errors, totalChars: targetText.length }
    onMetricsChange?.(snapshot)
    return snapshot
  }

  const handleKeyDown = (e) => {
    if (disabled || completedRef.current) return
    if (e.ctrlKey || e.metaKey || e.altKey) return

    if (e.key === 'Backspace') {
      e.preventDefault()
      if (hasErrorOnCurrent) {
        setHasErrorOnCurrent(false)
      } else if (cursorIndex > 0) {
        setCursorIndex(prev => prev - 1)
      }
      return
    }

    if (e.key.length !== 1) return
    e.preventDefault()

    const expected = targetText[cursorIndex]
    if (expected === undefined) return

    if (startTimeRef.current === null) {
      startTimeRef.current = Date.now()
    }

    const isMatch = normalizeChar(e.key) === normalizeChar(expected)
    totalsRef.current.total += 1

    if (isMatch) {
      totalsRef.current.correct += 1
      setHasErrorOnCurrent(false)
      const nextIdx = cursorIndex + 1
      setCursorIndex(nextIdx)
      onKeystroke?.(true, expected, e.key)
      const snapshot = emitMetrics(nextIdx)

      if (nextIdx >= targetText.length) {
        completedRef.current = true
        onComplete?.(snapshot)
      }
    } else {
      totalsRef.current.errors += 1
      setHasErrorOnCurrent(true)
      setErrorIndices(prev => {
        const next = new Set(prev)
        next.add(cursorIndex)
        return next
      })
      onKeystroke?.(false, expected, e.key)
      emitMetrics(cursorIndex)
    }
  }

  // Group target text into words + spaces so words never break mid-word across lines
  const tokens = useMemo(() => {
    const list = []
    let idx = 0
    const parts = targetText.split(/(\s+)/)
    for (const part of parts) {
      if (!part) continue
      const isSpace = /^\s+$/.test(part)
      list.push({ text: part, start: idx, isSpace })
      idx += part.length
    }
    return list
  }, [targetText])

  const nextCharRaw = targetText[cursorIndex] ?? null
  const nextChar = nextCharRaw ? normalizeChar(nextCharRaw) : null
  const needsShift = Boolean(
    nextChar &&
    (/[A-Z]/.test(nextChar) || '~!@#$%^&*()_+{}|:"<>?'.includes(nextChar))
  )

  return (
    <div className="etc-wrapper">
      <div
        className={`etc-canvas ${isFocused && !disabled ? 'is-focused' : ''} ${disabled ? 'is-disabled' : ''}`}
        onClick={() => inputRef.current?.focus()}
      >
        <div className="etc-canvas-header">
          <span className="etc-canvas-label">{label}</span>
          <span className="etc-canvas-status">
            {disabled
              ? 'Completed ✓'
              : isFocused
                ? `${cursorIndex} / ${targetText.length} chars`
                : 'Click box to resume typing'}
          </span>
        </div>

        <input
          ref={inputRef}
          type="text"
          value=""
          onChange={() => {}}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          disabled={disabled}
          aria-label={label}
          className="etc-hidden-input"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
        />

        <div className={`etc-text-stage is-${size}`} aria-hidden="true">
          {tokens.map((tok) => (
            <span
              key={tok.start}
              className={tok.isSpace ? 'etc-space-token' : 'etc-word-token'}
            >
              {tok.text.split('').map((char, offset) => {
                const idx = tok.start + offset
                const isPower = powerCharSet.has(idx)
                let stateClass = 'is-pending'
                if (idx < cursorIndex) {
                  stateClass = errorIndices.has(idx) ? 'is-corrected' : 'is-correct'
                } else if (idx === cursorIndex && !disabled) {
                  stateClass = hasErrorOnCurrent ? 'is-error' : 'is-active'
                }
                return (
                  <span
                    key={idx}
                    className={`etc-char ${stateClass} ${isPower ? 'is-power-word' : ''}`}
                  >
                    {char === ' ' ? '\u00A0' : char}
                  </span>
                )
              })}
            </span>
          ))}
        </div>
      </div>

      {showKeyboard && (
        <div className="etc-keyboard" aria-hidden="true">
          {KEYBOARD_ROWS.map((row, rowIdx) => (
            <div key={rowIdx} className="etc-kb-row">
              {row.map((keyDef) => {
                const isShiftActive = keyDef.isShift && needsShift
                const isKeyActive = Boolean(
                  nextChar &&
                  !keyDef.isShift &&
                  (
                    keyDef.k.toLowerCase() === nextChar.toLowerCase() ||
                    (keyDef.shift && keyDef.shift === nextChar)
                  )
                )
                return (
                  <div
                    key={keyDef.k}
                    className={`etc-key ${keyDef.wide || ''} ${isKeyActive || isShiftActive ? 'is-target' : ''} ${keyDef.home ? 'is-home' : ''}`}
                  >
                    <span>{keyDef.label || keyDef.k.toUpperCase()}</span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default EnglishTypingCanvas
