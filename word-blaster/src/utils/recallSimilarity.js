/**
 * Fuzzy recall & closeness grading engine for the Admin Staging English Memory Lab.
 *
 * Design principles:
 * - Ignores punctuation (full stops, commas, quotes, hyphens), capitalization, and extra whitespace.
 * - Uses word-level dynamic programming sequence alignment (Needleman-Wunsch) so skipping a single
 *   word never shifts or penalizes the rest of the paragraph.
 * - Forgives small spelling typos (flagging them gently in amber for review) while blocking
 *   random clicking, empty submissions, or word-spamming via precision/recall F1 scoring.
 */

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'by', 'for', 'with',
  'from', 'into', 'onto', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'it', 'its', 'that', 'this', 'these', 'those', 'as', 'so', 'or', 'and',
  'very', 'really', 'just', 'something', 'things', 'thing', 'someone', 'when'
])

/**
 * Normalizes a single token for fair comparison:
 * lowercase, unified apostrophes/dashes, stripped of all punctuation.
 */
export function normalizeWord(raw = '') {
  return String(raw)
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”"]/g, '')
    .replace(/[—–]/g, ' ')
    .replace(/[^a-z0-9']/g, '')
    .replace(/^'+|'+$/g, '')
    .replace(/'/g, '')
}

/**
 * Splits text into word tokens while preserving original display text.
 */
export function tokenizeWords(text = '') {
  const cleaned = String(text || '')
    .replace(/[—–]/g, ' ')
    .replace(/[-/]/g, ' ')
    .trim()
  if (!cleaned) return []

  const rawParts = cleaned.split(/\s+/).filter(Boolean)
  const tokens = []
  for (const raw of rawParts) {
    const norm = normalizeWord(raw)
    if (!norm) continue
    tokens.push({ raw, norm })
  }
  return tokens
}

/**
 * Splits a paragraph into sentences for sentence-by-sentence neural audio playback.
 */
export function splitIntoSentences(text = '') {
  const trimmed = String(text || '').trim()
  if (!trimmed) return []
  const matches = trimmed.match(/[^.!?]+[.!?]+["”’']?|[^.!?]+$/g)
  return (matches || [trimmed]).map(s => s.trim()).filter(Boolean)
}

/**
 * Standard Levenshtein edit distance between two lowercase strings.
 */
export function levenshteinDistance(a = '', b = '') {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length

  const prev = new Array(b.length + 1)
  const curr = new Array(b.length + 1)
  for (let j = 0; j <= b.length; j += 1) prev[j] = j

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i
    const chA = a[i - 1]
    for (let j = 1; j <= b.length; j += 1) {
      const cost = chA === b[j - 1] ? 0 : 1
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      )
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j]
  }

  return prev[b.length]
}

/**
 * Light morphological stemmer so plural/tense slips (e.g. "passes" vs "pass")
 * still register as close rather than completely wrong.
 */
function lightStem(word = '') {
  if (word.length <= 3) return word
  if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y'
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3)
  if (word.endsWith('ed') && word.length > 4) return word.slice(0, -2)
  if (word.endsWith('es') && word.length > 4) return word.slice(0, -2)
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) return word.slice(0, -1)
  return word
}

/**
 * Evaluates closeness between two normalized words.
 * Returns { status: 'exact' | 'close' | 'miss', weight: number }.
 */
export function wordMatchScore(typedNorm, expectedNorm) {
  if (!typedNorm || !expectedNorm) return { status: 'miss', weight: 0 }
  if (typedNorm === expectedNorm) return { status: 'exact', weight: 1 }

  const maxLen = Math.max(typedNorm.length, expectedNorm.length)
  const dist = levenshteinDistance(typedNorm, expectedNorm)

  // Gentle typo tolerance: 1 edit for 4+ letters, 2 edits for 8+ letters
  if ((maxLen >= 4 && dist === 1) || (maxLen >= 8 && dist <= 2)) {
    return { status: 'close', weight: 0.88 }
  }

  // Morphological closeness (e.g. soak/soaked, pass/passes)
  const stemA = lightStem(typedNorm)
  const stemB = lightStem(expectedNorm)
  if (stemA.length >= 3 && stemA === stemB) {
    return { status: 'close', weight: 0.9 }
  }

  return { status: 'miss', weight: 0 }
}

/**
 * Aligns typed word tokens to target word tokens using Needleman-Wunsch DP
 * so dropped or extra words do not cascade errors down the rest of the text.
 */
export function alignWordSequences(typedTokens, targetTokens) {
  const m = targetTokens.length
  const n = typedTokens.length

  const dp = Array.from({ length: m + 1 }, () => new Float32Array(n + 1))
  const back = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1))
  // back codes: 1 = diagonal (match/sub), 2 = up (missing target), 3 = left (extra typed)

  const GAP_MISS = -0.65
  const GAP_EXTRA = -0.55

  for (let i = 1; i <= m; i += 1) {
    dp[i][0] = i * GAP_MISS
    back[i][0] = 2
  }
  for (let j = 1; j <= n; j += 1) {
    dp[0][j] = j * GAP_EXTRA
    back[0][j] = 3
  }

  for (let i = 1; i <= m; i += 1) {
    const expNorm = targetTokens[i - 1].norm
    for (let j = 1; j <= n; j += 1) {
      const typNorm = typedTokens[j - 1].norm
      const match = wordMatchScore(typNorm, expNorm)
      const diagScore = dp[i - 1][j - 1] + (match.weight > 0 ? match.weight * 2.0 : -1.4)
      const upScore = dp[i - 1][j] + GAP_MISS
      const leftScore = dp[i][j - 1] + GAP_EXTRA

      if (diagScore >= upScore && diagScore >= leftScore) {
        dp[i][j] = diagScore
        back[i][j] = 1
      } else if (upScore >= leftScore) {
        dp[i][j] = upScore
        back[i][j] = 2
      } else {
        dp[i][j] = leftScore
        back[i][j] = 3
      }
    }
  }

  const alignment = []
  let i = m
  let j = n
  while (i > 0 || j > 0) {
    const dir = back[i][j]
    if (i > 0 && j > 0 && dir === 1) {
      const exp = targetTokens[i - 1]
      const typ = typedTokens[j - 1]
      const match = wordMatchScore(typ.norm, exp.norm)
      if (match.status === 'exact' || match.status === 'close') {
        alignment.push({
          status: match.status,
          expected: exp.raw,
          expectedNorm: exp.norm,
          typed: typ.raw,
          typedNorm: typ.norm,
          weight: match.weight
        })
      } else {
        // Treat complete substitution as both a missed expected word and an extra wrong word
        alignment.push({
          status: 'extra',
          expected: null,
          expectedNorm: null,
          typed: typ.raw,
          typedNorm: typ.norm,
          weight: 0
        })
        alignment.push({
          status: 'missing',
          expected: exp.raw,
          expectedNorm: exp.norm,
          typed: null,
          typedNorm: null,
          weight: 0
        })
      }
      i -= 1
      j -= 1
    } else if (i > 0 && (j === 0 || dir === 2)) {
      const exp = targetTokens[i - 1]
      alignment.push({
        status: 'missing',
        expected: exp.raw,
        expectedNorm: exp.norm,
        typed: null,
        typedNorm: null,
        weight: 0
      })
      i -= 1
    } else {
      const typ = typedTokens[j - 1]
      alignment.push({
        status: 'extra',
        expected: null,
        expectedNorm: null,
        typed: typ.raw,
        typedNorm: typ.norm,
        weight: 0
      })
      j -= 1
    }
  }

  alignment.reverse()
  return alignment
}

/**
 * Evaluates a student's paragraph (or 2-paragraph) recall attempt against the model text.
 * Punctuation, capitalization, and spacing differences are ignored.
 */
export function evaluateParagraphRecall(typedText, targetText, { passThreshold = 90 } = {}) {
  const targetTokens = tokenizeWords(targetText)
  const typedTokens = tokenizeWords(typedText)

  if (targetTokens.length === 0) {
    return {
      score: 0,
      recallPct: 0,
      precisionPct: 0,
      passed: false,
      passThreshold,
      targetWordCount: 0,
      typedWordCount: typedTokens.length,
      exactCount: 0,
      closeCount: 0,
      missingCount: 0,
      extraCount: 0,
      spellingNotes: [],
      alignment: []
    }
  }

  if (typedTokens.length === 0) {
    return {
      score: 0,
      recallPct: 0,
      precisionPct: 0,
      passed: false,
      passThreshold,
      targetWordCount: targetTokens.length,
      typedWordCount: 0,
      exactCount: 0,
      closeCount: 0,
      missingCount: targetTokens.length,
      extraCount: 0,
      spellingNotes: [],
      alignment: targetTokens.map(t => ({
        status: 'missing',
        expected: t.raw,
        expectedNorm: t.norm,
        typed: null,
        typedNorm: null,
        weight: 0
      }))
    }
  }

  const alignment = alignWordSequences(typedTokens, targetTokens)

  let matchedWeight = 0
  let exactCount = 0
  let closeCount = 0
  let missingCount = 0
  let extraCount = 0
  const spellingMap = new Map()

  for (const item of alignment) {
    if (item.status === 'exact') {
      matchedWeight += item.weight
      exactCount += 1
    } else if (item.status === 'close') {
      matchedWeight += item.weight
      closeCount += 1
      const key = `${item.typedNorm}->${item.expectedNorm}`
      if (!spellingMap.has(key)) {
        spellingMap.set(key, {
          typed: item.typed.replace(/[^a-zA-Z0-9'-]/g, '') || item.typed,
          expected: item.expected.replace(/[^a-zA-Z0-9'-]/g, '') || item.expected
        })
      }
    } else if (item.status === 'missing') {
      missingCount += 1
    } else if (item.status === 'extra') {
      extraCount += 1
    }
  }

  const recall = matchedWeight / targetTokens.length
  const precision = matchedWeight / Math.max(typedTokens.length, 1)
  const f1 = recall + precision > 0 ? (2 * recall * precision) / (recall + precision) : 0
  const score = Math.min(100, Math.round(f1 * 100))

  return {
    score,
    recallPct: Math.min(100, Math.round(recall * 100)),
    precisionPct: Math.min(100, Math.round(precision * 100)),
    passed: score >= passThreshold,
    passThreshold,
    targetWordCount: targetTokens.length,
    typedWordCount: typedTokens.length,
    exactCount,
    closeCount,
    missingCount,
    extraCount,
    spellingNotes: Array.from(spellingMap.values()),
    alignment
  }
}

/**
 * Automatically builds fallback concept groups for vocabulary items that do not
 * define custom conceptGroups (e.g., existing passages in englishPassagesBankA/B).
 */
function deriveConceptGroups(vocabItem) {
  if (Array.isArray(vocabItem.conceptGroups) && vocabItem.conceptGroups.length > 0) {
    return vocabItem.conceptGroups
  }
  const defTokens = tokenizeWords(vocabItem.simpleDefinition || '')
    .filter(t => !STOP_WORDS.has(t.norm) && t.norm.length >= 3)
  const clues = (vocabItem.plainClues || [])
    .map(c => normalizeWord(c))
    .filter(Boolean)

  const groups = []
  const seen = new Set()
  for (const t of defTokens) {
    if (seen.has(t.norm)) continue
    seen.add(t.norm)
    groups.push([t.norm])
    if (groups.length >= 4) break
  }

  // Merge plainClues into the first group as valid synonym alternatives
  if (clues.length > 0) {
    if (groups.length > 0) {
      groups[0] = Array.from(new Set([...groups[0], ...clues]))
    } else {
      groups.push(clues)
    }
  }

  return groups
}

/**
 * Evaluates a student's vocabulary definition typed from memory.
 * Combines:
 * 1. Content-weighted closeness to the target definition (punctuation/casing ignored)
 * 2. Conceptual meaning match (so accurate rephrasing in own words also earns credit)
 */
export function evaluateDefinitionRecall(
  typedText,
  vocabItem,
  { passThreshold = 85, mode = 'balanced' } = {}
) {
  const targetDef = vocabItem?.simpleDefinition || ''
  const targetTokens = tokenizeWords(targetDef)
  const typedTokens = tokenizeWords(typedText)

  if (!typedTokens.length) {
    return {
      score: 0,
      textCloseness: 0,
      conceptCloseness: 0,
      passed: false,
      passThreshold,
      matchedConcepts: 0,
      totalConcepts: 0,
      spellingNotes: [],
      alignment: [],
      feedback: 'Type what the word means from memory before checking.'
    }
  }

  // Guard against pasting just the target word itself as the "definition"
  const vocabNorm = normalizeWord(vocabItem?.word || '')
  const nonTargetTyped = typedTokens.filter(t => t.norm !== vocabNorm)
  if (nonTargetTyped.length < 2) {
    return {
      score: 12,
      textCloseness: 12,
      conceptCloseness: 0,
      passed: false,
      passThreshold,
      matchedConcepts: 0,
      totalConcepts: deriveConceptGroups(vocabItem).length,
      spellingNotes: [],
      alignment: alignWordSequences(typedTokens, targetTokens),
      feedback: 'Write a full short meaning (at least a few words) — do not just repeat the word.'
    }
  }

  // 1. Content-weighted closeness to canonical definition
  const alignment = alignWordSequences(typedTokens, targetTokens)
  let totalTargetWeight = 0
  let matchedTargetWeight = 0
  const spellingMap = new Map()

  for (const item of alignment) {
    if (item.expectedNorm) {
      const importance = STOP_WORDS.has(item.expectedNorm) ? 0.35 : 1.0
      totalTargetWeight += importance
      if (item.status === 'exact' || item.status === 'close') {
        matchedTargetWeight += importance * item.weight
      }
      if (item.status === 'close') {
        const key = `${item.typedNorm}->${item.expectedNorm}`
        if (!spellingMap.has(key)) {
          spellingMap.set(key, {
            typed: item.typed.replace(/[^a-zA-Z0-9'-]/g, '') || item.typed,
            expected: item.expected.replace(/[^a-zA-Z0-9'-]/g, '') || item.expected
          })
        }
      }
    }
  }

  const weightedRecall = totalTargetWeight > 0 ? matchedTargetWeight / totalTargetWeight : 0
  // Penalize excessive word-spam beyond reasonable definition length
  const lengthRatio = typedTokens.length > targetTokens.length * 1.7
    ? (targetTokens.length * 1.7) / typedTokens.length
    : 1
  const textCloseness = Math.min(100, Math.round(weightedRecall * lengthRatio * 100))

  // 2. Meaning-anchor / synonym concept match (for own-words understanding)
  const conceptGroups = deriveConceptGroups(vocabItem)
  let matchedConcepts = 0
  for (const group of conceptGroups) {
    const hit = group.some(anchor => {
      const anchorNorm = normalizeWord(anchor)
      return nonTargetTyped.some(t => wordMatchScore(t.norm, anchorNorm).weight >= 0.85)
    })
    if (hit) matchedConcepts += 1
  }

  // Synonym direct bonus if student wrote 2+ plainClues accurately
  const clueHits = (vocabItem?.plainClues || []).filter(clue => {
    const clueNorm = normalizeWord(clue)
    return nonTargetTyped.some(t => wordMatchScore(t.norm, clueNorm).weight >= 0.85)
  }).length

  const rawConceptRatio = conceptGroups.length > 0 ? matchedConcepts / conceptGroups.length : 0
  const clueBoost = clueHits >= 2 ? 0.15 : clueHits === 1 ? 0.06 : 0
  const spamGuard = typedTokens.length > Math.max(24, targetTokens.length * 2.2) ? 0.65 : 1
  const conceptCloseness = Math.min(
    100,
    Math.round(Math.min(1, rawConceptRatio + clueBoost) * spamGuard * 100)
  )

  const score = mode === 'strict-text'
    ? textCloseness
    : Math.max(textCloseness, conceptCloseness)

  const passed = score >= passThreshold

  let feedback = ''
  if (passed && score >= 95) {
    feedback = 'Spot on! You recalled the meaning clearly and accurately.'
  } else if (passed && conceptCloseness > textCloseness) {
    feedback = 'Great understanding in your own words — you captured all the key ideas.'
  } else if (passed) {
    feedback = 'Mastered! Very close to the exact definition (punctuation & minor slips forgiven).'
  } else if (score >= passThreshold - 15) {
    feedback = 'Almost there! Check the highlighted missing words below and try once more.'
  } else {
    feedback = 'Not quite yet — review the key meaning words below, then rewrite it from memory.'
  }

  return {
    score,
    textCloseness,
    conceptCloseness,
    passed,
    passThreshold,
    matchedConcepts,
    totalConcepts: conceptGroups.length,
    spellingNotes: Array.from(spellingMap.values()),
    alignment,
    feedback
  }
}

/**
 * Generates structured first-letter or sentence-starter hints for 1 or 2 paragraphs.
 * Returns array of paragraphs, each with array of hint tokens for clean UI display.
 */
export function buildParagraphHints(paragraphs = [], hintMode = 'first-letter') {
  return paragraphs.map(para => {
    const sentences = splitIntoSentences(para.text)
    if (hintMode === 'audio-only') {
      return {
        id: para.id,
        heading: para.heading,
        wordCount: tokenizeWords(para.text).length,
        sentences: sentences.map((s, idx) => ({
          index: idx,
          text: s,
          hintWords: []
        }))
      }
    }

    return {
      id: para.id,
      heading: para.heading,
      wordCount: tokenizeWords(para.text).length,
      sentences: sentences.map((sentence, sIdx) => {
        const words = sentence.split(/\s+/).filter(Boolean)
        const hintWords = words.map((raw, wIdx) => {
          const leading = (raw.match(/^[^A-Za-z0-9]+/) || [''])[0]
          const trailing = (raw.match(/[^A-Za-z0-9]+$/) || [''])[0]
          const core = raw.slice(leading.length, raw.length - trailing.length)

          if (!core) return { display: raw, norm: '', isAnchor: false }

          if (hintMode === 'first-word') {
            if (wIdx === 0) {
              return { display: raw, norm: normalizeWord(raw), isAnchor: true }
            }
            const maskLen = Math.max(2, Math.min(core.length, 6))
            return {
              display: `${'·'.repeat(maskLen)}${trailing}`,
              norm: normalizeWord(raw),
              isAnchor: false
            }
          }

          // Default: 'first-letter' — first letter of every word + underscores
          const firstChar = core.charAt(0)
          const restLen = Math.max(0, Math.min(core.length - 1, 9))
          const masked = restLen > 0 ? `${firstChar}${'_'.repeat(restLen)}` : firstChar
          return {
            display: `${leading}${masked}${trailing}`,
            norm: normalizeWord(raw),
            isAnchor: wIdx === 0
          }
        })

        return {
          index: sIdx,
          text: sentence,
          hintWords
        }
      })
    }
  })
}

/**
 * Evaluates Stage 3 Essay Imitation / Applied Writing practice.
 * Checks target vocabulary usage, sentence count, length, and anti-repetition variety.
 */
export function evaluateEssayPractice(
  typedText,
  vocabList = [],
  { minVocabUsed = 3, minSentences = 3, minWords = 35 } = {}
) {
  const tokens = tokenizeWords(typedText)
  const sentences = splitIntoSentences(typedText).filter(s => tokenizeWords(s).length >= 3)
  const uniqueNorms = new Set(tokens.map(t => t.norm))
  const uniqueRatio = tokens.length > 0 ? uniqueNorms.size / tokens.length : 0

  const usedVocab = []
  const missingVocab = []

  for (const v of vocabList) {
    const forms = (v.matchForms && v.matchForms.length > 0 ? v.matchForms : [v.word])
      .map(f => normalizeWord(f))
      .filter(Boolean)
    const found = forms.some(form =>
      tokens.some(t => wordMatchScore(t.norm, form).weight >= 0.88)
    )
    if (found) usedVocab.push(v.word)
    else missingVocab.push(v.word)
  }

  const checks = {
    vocab: usedVocab.length >= Math.min(minVocabUsed, vocabList.length),
    sentences: sentences.length >= minSentences,
    words: tokens.length >= minWords,
    variety: tokens.length >= 15 && uniqueRatio >= 0.45
  }

  const passedCount = Object.values(checks).filter(Boolean).length
  const score = Math.round((passedCount / 4) * 100)
  const passed = checks.vocab && checks.sentences && checks.words && checks.variety

  return {
    score,
    passed,
    wordCount: tokens.length,
    sentenceCount: sentences.length,
    uniquePercent: Math.round(uniqueRatio * 100),
    usedVocab,
    missingVocab,
    checks
  }
}
