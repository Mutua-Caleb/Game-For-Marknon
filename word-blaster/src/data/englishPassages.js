/**
 * Unified UK Year 9–10 (Age 14–15) Copyright-Free English Reading,
 * Margin Vocabulary, Typing, and Context MCQ Dataset + Progress Store.
 */

import { ENGLISH_PASSAGES_BANK_A } from './englishPassagesBankA.js'
import { ENGLISH_PASSAGES_BANK_B } from './englishPassagesBankB.js'

export const ENGLISH_PASSAGES = [
  ...ENGLISH_PASSAGES_BANK_A,
  ...ENGLISH_PASSAGES_BANK_B
]

export const TOTAL_ENGLISH_VOCAB_COUNT = ENGLISH_PASSAGES.reduce(
  (sum, p) => sum + p.vocab.length,
  0
)

const ENGLISH_PROGRESS_KEY = 'wb-english-studio-progress-v1'

export function readEnglishProgress() {
  try {
    const raw = localStorage.getItem(ENGLISH_PROGRESS_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function saveEnglishProgress(map) {
  try {
    localStorage.setItem(ENGLISH_PROGRESS_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage quota errors
  }
  return map
}

function defaultPassageRecord() {
  return {
    hasReadPassage: false,
    exploredVocabIds: [],
    typedVocabIds: [],
    typedParagraphIds: [],
    mcqMasteredIds: [],
    bestMcqScore: 0,
    bestMcqTotal: 0,
    bestWpm: 0,
    bestAccuracy: 0,
    updatedAt: 0
  }
}

export function getPassageProgress(progressMap, passageId) {
  return {
    ...defaultPassageRecord(),
    ...(progressMap?.[passageId] || {})
  }
}

export function updateEnglishPassageProgress(passageId, updater) {
  const all = readEnglishProgress()
  const prev = getPassageProgress(all, passageId)
  const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
  all[passageId] = {
    ...next,
    updatedAt: Date.now()
  }
  return saveEnglishProgress(all)
}

export function computeEnglishMasterySummary(progressMap = readEnglishProgress()) {
  const totalPassages = ENGLISH_PASSAGES.length
  const totalVocab = TOTAL_ENGLISH_VOCAB_COUNT
  let passagesRead = 0
  let vocabTyped = 0
  let vocabMcqMastered = 0
  let bestWpm = 0

  for (const p of ENGLISH_PASSAGES) {
    const rec = getPassageProgress(progressMap, p.id)
    if (rec.hasReadPassage) passagesRead += 1
    vocabTyped += Math.min(p.vocab.length, rec.typedVocabIds.length)
    vocabMcqMastered += Math.min(p.vocab.length, rec.mcqMasteredIds.length)
    if (rec.bestWpm > bestWpm) bestWpm = rec.bestWpm
  }

  // Balanced mastery: 30% reading, 35% typing vocab, 35% MCQ vocab mastery
  const readPct = totalPassages > 0 ? passagesRead / totalPassages : 0
  const typedPct = totalVocab > 0 ? vocabTyped / totalVocab : 0
  const mcqPct = totalVocab > 0 ? vocabMcqMastered / totalVocab : 0
  const percent = Math.min(100, Math.round((readPct * 0.3 + typedPct * 0.35 + mcqPct * 0.35) * 100))

  return {
    totalPassages,
    passagesRead,
    totalVocab,
    vocabTyped,
    vocabMcqMastered,
    bestWpm,
    percent
  }
}
