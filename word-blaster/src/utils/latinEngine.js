/**
 * Guided Restored Classical Latin Curriculum Engine
 * Galore Park — Latin for Common Entrance One (Chapters 1–6 · 191 Items)
 *
 * Mirrors the French Atelier architecture (frenchEngine.js):
 * 1. Sequential Chapter Lock-Out (80% mastery auto-locks completed chapter & unlocks next;
 *    Admin toggle allows inspecting any chapter freely).
 * 2. Mixed 3-Phase 9-Question Rounds:
 *      - Phase 1: Typing (Copy & Learn with Restored Classical audio + Latin text visible)
 *      - Phase 2: Translation (English prompt -> recall & type Latin from memory)
 *      - Phase 3: Dictation (Listen in Restored Classical Latin -> type what you hear)
 * 3. SM-2 Spaced Repetition (1d -> 3d -> 7d -> 14d -> 30d) so mastered words resurface.
 * 4. Smart Macron Grading (optional macrons by default with coaching; strict mode toggle).
 */

import CURRICULUM_DATA from '../data/latinCurriculum.json'
import { stripLatinMacrons } from './latinPhonetics'

export const LATIN_META = CURRICULUM_DATA.meta || {}
export const LATIN_AUDITION_SAMPLES = CURRICULUM_DATA.voiceAuditionSamples || []
export const LATIN_GRAMMAR_GUIDES = CURRICULUM_DATA.grammarGuides || []

export const LATIN_MACRON_CHARS = [
  'ā', 'ē', 'ī', 'ō', 'ū', 'Ā', 'Ē', 'Ī', 'Ō', 'Ū'
]

export const LATIN_DEFAULT_MASTERY_PCT = 80
export const LATIN_ROUND_SIZE = 9 // 3 Typing + 3 Translation + 3 Dictation

const DAY_MS = 24 * 60 * 60 * 1000
const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30]

export const LATIN_CHAPTERS = (CURRICULUM_DATA.chapters || []).map((chapter, idx) => {
  const lessons = (chapter.lessons || []).map((lesson, lIdx) => {
    const items = (lesson.items || []).map(item => ({
      ...item,
      chapterId: chapter.id,
      chapterNumber: chapter.number,
      chapterTitle: chapter.title,
      lessonId: lesson.id,
      lessonNumber: lesson.number,
      lessonTitle: lesson.title
    }))
    return {
      ...lesson,
      lessonIndex: lIdx,
      chapterId: chapter.id,
      chapterNumber: chapter.number,
      items
    }
  })

  const allItems = lessons.flatMap(l => l.items)
  return {
    ...chapter,
    levelNumber: idx + 1,
    lessons,
    items: allItems,
    totalItems: allItems.length
  }
})

export const ALL_LATIN_ITEMS = LATIN_CHAPTERS.flatMap(ch => ch.items)
export const TOTAL_LATIN_ITEMS = ALL_LATIN_ITEMS.length
export const LATIN_ITEM_BY_ID = Object.fromEntries(ALL_LATIN_ITEMS.map(item => [item.id, item]))

export function normalizeLatinText(raw = '', { ignoreMacrons = false } = {}) {
  let s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[«»""]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[.!?…]+$/g, '')
    .replace(/[,;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (ignoreMacrons) {
    s = stripLatinMacrons(s)
  }
  return s
}

export function gradeLatinAnswer(given, expected, { strictMacrons = false } = {}) {
  const cleanGivenExact = normalizeLatinText(given, { ignoreMacrons: false })
  const cleanExpectedExact = normalizeLatinText(expected, { ignoreMacrons: false })

  if (!cleanGivenExact) {
    return {
      isCorrect: false,
      macronPerfect: false,
      macronCoaching: false,
      feedback: 'Type your Latin answer before checking.'
    }
  }

  if (cleanGivenExact === cleanExpectedExact) {
    return {
      isCorrect: true,
      macronPerfect: true,
      macronCoaching: false,
      feedback: 'Optime! Exact Classical Latin spelling and macrons.'
    }
  }

  const cleanGivenPlain = normalizeLatinText(given, { ignoreMacrons: true })
  const cleanExpectedPlain = normalizeLatinText(expected, { ignoreMacrons: true })

  if (cleanGivenPlain === cleanExpectedPlain) {
    if (strictMacrons) {
      return {
        isCorrect: false,
        macronPerfect: false,
        macronCoaching: true,
        feedback: `Almost! Check the long vowel macron(s): "${expected}"`
      }
    }
    return {
      isCorrect: true,
      macronPerfect: false,
      macronCoaching: true,
      feedback: `Bene! Notice the long vowel macron(s): "${expected}"`
    }
  }

  return {
    isCorrect: false,
    macronPerfect: false,
    macronCoaching: false,
    feedback: `Expected: "${expected}"`
  }
}

export function normalizeLatinProgressState(raw) {
  const base = raw && typeof raw === 'object' ? raw : {}
  return {
    items: base.items && typeof base.items === 'object' ? base.items : {},
    roundsCompleted: Number(base.roundsCompleted) || 0,
    totalCorrect: Number(base.totalCorrect) || 0,
    totalAttempted: Number(base.totalAttempted) || 0,
    lastPracticedAt: Number(base.lastPracticedAt) || 0
  }
}

export function applyLatinItemResult(prevStateRaw, itemId, mode, isCorrect, now = Date.now()) {
  const prevState = normalizeLatinProgressState(prevStateRaw)
  const prev = prevState.items[itemId] || {
    seenCount: 0,
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    intervalDays: 0,
    nextReviewAt: 0,
    lastReviewedAt: 0,
    modesPassed: [],
    mastered: false
  }

  const nextModes = new Set(prev.modesPassed || [])
  if (isCorrect) nextModes.add(mode)

  let nextStreak = prev.streak || 0
  let nextIntervalDays = prev.intervalDays || 0
  let nextMastered = Boolean(prev.mastered)

  if (mode === 'typing') {
    if (!isCorrect) {
      nextStreak = 0
      nextIntervalDays = 0
    } else if (!prev.nextReviewAt) {
      nextIntervalDays = 0
    }
  } else {
    if (isCorrect) {
      nextStreak = (prev.streak || 0) + 1
      const stepIdx = Math.min(REVIEW_INTERVALS_DAYS.length - 1, Math.max(0, nextStreak - 1))
      nextIntervalDays = REVIEW_INTERVALS_DAYS[stepIdx]
      nextMastered = true
    } else {
      nextStreak = 0
      nextIntervalDays = 0
      nextMastered = false
    }
  }

  const nextReviewAt = nextIntervalDays > 0 ? now + nextIntervalDays * DAY_MS : now

  return {
    ...prevState,
    totalAttempted: prevState.totalAttempted + 1,
    totalCorrect: prevState.totalCorrect + (isCorrect ? 1 : 0),
    lastPracticedAt: now,
    items: {
      ...prevState.items,
      [itemId]: {
        seenCount: (prev.seenCount || 0) + 1,
        correctCount: (prev.correctCount || 0) + (isCorrect ? 1 : 0),
        wrongCount: (prev.wrongCount || 0) + (isCorrect ? 0 : 1),
        streak: nextStreak,
        intervalDays: nextIntervalDays,
        nextReviewAt,
        lastReviewedAt: now,
        modesPassed: Array.from(nextModes),
        mastered: nextMastered
      }
    }
  }
}

export function computeLatinChapterSummaries(
  progressRaw,
  { masteryThreshold = LATIN_DEFAULT_MASTERY_PCT, adminOverrideLocks = false, now = Date.now() } = {}
) {
  const progress = normalizeLatinProgressState(progressRaw)
  const summaries = []
  let activeAssigned = false

  for (let i = 0; i < LATIN_CHAPTERS.length; i += 1) {
    const ch = LATIN_CHAPTERS[i]
    let masteredCount = 0
    let seenCount = 0
    let dueReviewCount = 0

    const lessonStats = ch.lessons.map((lesson) => {
      let lMastered = 0
      for (const item of lesson.items) {
        const rec = progress.items[item.id]
        if (rec?.mastered) lMastered += 1
      }
      const lPct = lesson.items.length > 0 ? Math.round((lMastered / lesson.items.length) * 100) : 0
      return {
        ...lesson,
        masteredCount: lMastered,
        pct: lPct,
        isComplete: lPct >= masteryThreshold
      }
    })

    for (const item of ch.items) {
      const rec = progress.items[item.id]
      if (!rec) continue
      if (rec.seenCount > 0) seenCount += 1
      if (rec.mastered) {
        masteredCount += 1
        if (rec.nextReviewAt && rec.nextReviewAt <= now) {
          dueReviewCount += 1
        }
      }
    }

    const pct = ch.totalItems > 0 ? Math.round((masteredCount / ch.totalItems) * 100) : 0
    const isMasteredClosed = pct >= masteryThreshold

    let status = 'upcoming'
    if (isMasteredClosed) {
      status = 'mastered_closed'
    } else if (!activeAssigned) {
      status = 'active'
      activeAssigned = true
    }

    const canOpen = adminOverrideLocks || status === 'active'
    summaries.push({
      ...ch,
      masteredCount,
      seenCount,
      dueReviewCount,
      pct,
      isMasteredClosed,
      status,
      canOpen,
      lessonStats
    })
  }

  return summaries
}

export function getOverallLatinMastery(progressRaw) {
  const progress = normalizeLatinProgressState(progressRaw)
  let mastered = 0
  for (const item of ALL_LATIN_ITEMS) {
    if (progress.items[item.id]?.mastered) mastered += 1
  }
  return {
    mastered,
    total: TOTAL_LATIN_ITEMS,
    percent: TOTAL_LATIN_ITEMS > 0 ? Math.round((mastered / TOTAL_LATIN_ITEMS) * 100) : 0
  }
}

export function getDueLatinReviewItems(progressRaw, { excludeChapterId = null, now = Date.now() } = {}) {
  const progress = normalizeLatinProgressState(progressRaw)
  const due = []
  for (const item of ALL_LATIN_ITEMS) {
    if (excludeChapterId && item.chapterId === excludeChapterId) continue
    const rec = progress.items[item.id]
    if (!rec?.mastered) continue
    if (rec.nextReviewAt && rec.nextReviewAt <= now) {
      due.push({ item, rec, overdueMs: now - rec.nextReviewAt })
    }
  }
  due.sort((a, b) => b.overdueMs - a.overdueMs)
  return due.map(d => d.item)
}

function shuffleArray(list) {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function buildMixedLatinRound(chapter, progressRaw, { now = Date.now() } = {}) {
  if (!chapter?.items?.length) return []
  const progress = normalizeLatinProgressState(progressRaw)
  const items = chapter.items

  const unseen = []
  const needsRecall = []
  const weak = []
  const dueInChapter = []
  const masteredRest = []

  for (const item of items) {
    const rec = progress.items[item.id]
    if (!rec || rec.seenCount === 0) {
      unseen.push(item)
    } else if (!rec.mastered && rec.wrongCount > 0) {
      weak.push(item)
    } else if (!rec.mastered) {
      needsRecall.push(item)
    } else if (rec.nextReviewAt && rec.nextReviewAt <= now) {
      dueInChapter.push(item)
    } else {
      masteredRest.push(item)
    }
  }

  const usedIds = new Set()
  const takeFrom = (pools, count) => {
    const picked = []
    for (const pool of pools) {
      for (const item of pool) {
        if (picked.length >= count) break
        if (usedIds.has(item.id)) continue
        usedIds.add(item.id)
        picked.push(item)
      }
      if (picked.length >= count) break
    }
    return picked
  }

  // Phase 1: 3 Typing (Copy & Learn)
  const typingItems = takeFrom(
    [unseen, shuffleArray(weak), shuffleArray(needsRecall), shuffleArray(masteredRest)],
    3
  )

  // Phase 2: 3 Translation (English -> Latin)
  const crossChapterDue = getDueLatinReviewItems(progress, { excludeChapterId: chapter.id, now })
  const transPicked = []
  if (crossChapterDue.length > 0) {
    const rev = crossChapterDue[0]
    usedIds.add(rev.id)
    transPicked.push({ item: rev, isSpacedReview: true })
  }
  const transNeed = 3 - transPicked.length
  const transMore = takeFrom(
    [shuffleArray(weak), shuffleArray(needsRecall), shuffleArray(dueInChapter), unseen, shuffleArray(masteredRest)],
    transNeed
  )
  transMore.forEach(item => transPicked.push({ item, isSpacedReview: false }))

  // Phase 3: 3 Dictation (Listen in Restored Classical Latin -> Type)
  const dictPicked = []
  if (crossChapterDue.length > 1) {
    const rev = crossChapterDue[1]
    if (!usedIds.has(rev.id)) {
      usedIds.add(rev.id)
      dictPicked.push({ item: rev, isSpacedReview: true })
    }
  }
  const dictNeed = 3 - dictPicked.length
  const dictMore = takeFrom(
    [shuffleArray(needsRecall), shuffleArray(weak), shuffleArray(dueInChapter), unseen, shuffleArray(masteredRest)],
    dictNeed
  )
  dictMore.forEach(item => dictPicked.push({ item, isSpacedReview: false }))

  // Top up if chapter is small
  const fallbackPool = shuffleArray(items)
  while (typingItems.length < 3 && fallbackPool.length) typingItems.push(fallbackPool[typingItems.length % fallbackPool.length])
  while (transPicked.length < 3 && fallbackPool.length) transPicked.push({ item: fallbackPool[(transPicked.length + 3) % fallbackPool.length], isSpacedReview: false })
  while (dictPicked.length < 3 && fallbackPool.length) dictPicked.push({ item: fallbackPool[(dictPicked.length + 6) % fallbackPool.length], isSpacedReview: false })

  return [
    ...typingItems.map(item => ({ item, mode: 'typing', isSpacedReview: false })),
    ...transPicked.map(entry => ({ item: entry.item, mode: 'translation', isSpacedReview: entry.isSpacedReview })),
    ...dictPicked.map(entry => ({ item: entry.item, mode: 'dictation', isSpacedReview: entry.isSpacedReview }))
  ]
}

export function buildSpacedLatinReviewRound(progressRaw, { now = Date.now(), size = LATIN_ROUND_SIZE } = {}) {
  const progress = normalizeLatinProgressState(progressRaw)
  const due = getDueLatinReviewItems(progress, { now })
  const masteredAny = ALL_LATIN_ITEMS.filter(item => progress.items[item.id]?.mastered)
  const pool = due.length >= size
    ? due.slice(0, size)
    : [...due, ...shuffleArray(masteredAny.filter(i => !due.some(d => d.id === i.id)))].slice(0, size)

  return pool.map((item, idx) => ({
    item,
    mode: idx % 2 === 0 ? 'translation' : 'dictation',
    isSpacedReview: true
  }))
}
