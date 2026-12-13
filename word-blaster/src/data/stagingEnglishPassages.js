/**
 * Staging English Studio v2 — 10 Authentic Public Domain Classics for UK Year 7–8 (Age 12–13)
 *
 * - 100% Public Domain literary works (all authors died >= 90 years ago; texts extracted
 *   verbatim from Project Gutenberg into publicDomainTexts.json).
 * - Strictly 8 paragraphs per passage (80 paragraphs total).
 * - 10 illuminated margin vocabulary words per passage (100 words total).
 * - 10 UK Year 7–8 open-ended written comprehension questions per passage (100 questions total)
 *   with mark schemes & model answers for stylus handwriting and Parent Review.
 * - ZERO MCQs & Comprehension-First: Stage 1 (Illuminated Read & Margin Vocab) ->
 *   Stage 2 (Handwritten Comprehension, All 10 Required) -> Stage 3 (Listen & Write Vocab, All 10 Required).
 */

import PUBLIC_DOMAIN_TEXTS from './publicDomainTexts.json'
import { PUBLIC_DOMAIN_META_A } from './stagingPublicDomainMetaA.js'
import { PUBLIC_DOMAIN_META_B } from './stagingPublicDomainMetaB.js'

const ALL_META = [...PUBLIC_DOMAIN_META_A, ...PUBLIC_DOMAIN_META_B]

export const STAGING_ENGLISH_PASSAGES = ALL_META.map(meta => ({
  ...meta,
  paragraphs: PUBLIC_DOMAIN_TEXTS[meta.id] || []
}))

export const TOTAL_STAGING_VOCAB_COUNT = STAGING_ENGLISH_PASSAGES.reduce(
  (sum, p) => sum + p.vocab.length,
  0
)

export const TOTAL_STAGING_COMPREHENSION_COUNT = STAGING_ENGLISH_PASSAGES.reduce(
  (sum, p) => sum + (p.comprehension?.length || 0),
  0
)

const STAGING_ENGLISH_PROGRESS_KEY = 'wb-staging-english-v2-progress'

export function readStagingEnglishProgress() {
  try {
    const raw = localStorage.getItem(STAGING_ENGLISH_PROGRESS_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function saveStagingEnglishProgress(map) {
  try {
    localStorage.setItem(STAGING_ENGLISH_PROGRESS_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage quota errors
  }
  return map
}

export function getStagingPassageProgress(progressMap, passageId) {
  return {
    hasReadPassage: false,
    exploredVocabIds: [],
    recalledVocabIds: [],
    comprehensionBestScore: 0,
    comprehensionMaxMarks: 0,
    comprehensionSubmitted: false,
    updatedAt: 0,
    ...(progressMap?.[passageId] || {})
  }
}

export function updateStagingPassageProgress(passageId, updater) {
  const all = readStagingEnglishProgress()
  const prev = getStagingPassageProgress(all, passageId)
  const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
  all[passageId] = { ...next, updatedAt: Date.now() }
  return saveStagingEnglishProgress(all)
}
