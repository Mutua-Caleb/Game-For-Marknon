/**
 * Guided French Curriculum Engine (Chapters 2–6 · 326 Items)
 *
 * Powers:
 * 1. Sequential Chapter Lock-Out (80% mastery auto-locks completed chapter & unlocks next; no skipping).
 * 2. Mixed 3-Phase Rounds so learners never stay stuck typing:
 *      - Phase 1: Typing (Copy & Learn with native audio + French text visible)
 *      - Phase 2: Translation (English prompt -> type French from memory)
 *      - Phase 3: Dictation (Listen in French only -> type the French word/sentence)
 * 3. Spaced Repetition (SM-2 style intervals: 1d -> 3d -> 7d -> 14d -> 30d) so mastered
 *    questions automatically reappear over time inside future rounds & dedicated review sessions.
 */

import CURRICULUM_DATA from '../data/frenchCurriculum.json'

export const FRENCH_META = CURRICULUM_DATA.meta || {}
export const FRENCH_GRAMMAR_GUIDES = CURRICULUM_DATA.grammarGuides || []

export const FRENCH_ACCENT_CHARS = [
  'é', 'è', 'ê', 'ë', 'à', 'â', 'ç', 'ù', 'û', 'ô', 'î', 'ï', 'œ', "'"
]

export const FRENCH_DEFAULT_MASTERY_PCT = 80
export const ROUND_SIZE = 9 // 3 Typing + 3 Translation + 3 Dictation

const DAY_MS = 24 * 60 * 60 * 1000
const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30]

// Flatten chapters & lessons with parent references
export const FRENCH_CHAPTERS = (CURRICULUM_DATA.chapters || []).map((chapter, idx) => {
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

export const ALL_FRENCH_ITEMS = FRENCH_CHAPTERS.flatMap(ch => ch.items)
export const TOTAL_FRENCH_ITEMS = ALL_FRENCH_ITEMS.length
export const FRENCH_ITEM_BY_ID = Object.fromEntries(ALL_FRENCH_ITEMS.map(item => [item.id, item]))

const DIACRITIC_MAP = {
  é: 'e', è: 'e', ê: 'e', ë: 'e',
  à: 'a', â: 'a', ä: 'a',
  ç: 'c',
  ù: 'u', û: 'u', ü: 'u',
  î: 'i', ï: 'i',
  ô: 'o', ö: 'o',
  œ: 'oe',
  æ: 'ae'
}

function stripDiacritics(str) {
  return String(str || '').replace(/[éèêëàâäçùûüîïôöœæ]/gi, (ch) => {
    const lower = ch.toLowerCase()
    const mapped = DIACRITIC_MAP[lower] || ch
    return ch === lower ? mapped : mapped.toUpperCase()
  })
}

/**
 * Normalizes French text for fair comparison (curly apostrophes, spaces, punctuation).
 */
export function normalizeFrenchText(raw = '', { ignoreAccents = false } = {}) {
  let s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/\s*'\s*/g, "'")
    .replace(/[«»""]/g, '')
    .replace(/\s+/g, ' ')
    // Ignore optional trailing punctuation so "la table" matches "la table."
    .replace(/[.!?…]+$/g, '')
    // Normalize space before French punctuation (?, !, :, ;)
    .replace(/\s+([?!:;])/g, '$1')
    .replace(/[,;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (ignoreAccents) {
    s = stripDiacritics(s)
  }
  return s
}

/**
 * Grades a learner's French response.
 * - exact match -> correct, accentPerfect = true
 * - smart accent mode (default): base-letter match -> correct, accentCoaching = true
 * - strict accent mode: missing accent -> wrong with specific accent feedback
 */
export function gradeFrenchAnswer(given, expected, { strictAccents = false } = {}) {
  const cleanGivenExact = normalizeFrenchText(given, { ignoreAccents: false })
  const cleanExpectedExact = normalizeFrenchText(expected, { ignoreAccents: false })

  if (!cleanGivenExact) {
    return {
      isCorrect: false,
      accentPerfect: false,
      accentCoaching: false,
      feedback: 'Type your French answer before checking.'
    }
  }

  if (cleanGivenExact === cleanExpectedExact) {
    return {
      isCorrect: true,
      accentPerfect: true,
      accentCoaching: false,
      feedback: 'Parfait ! Exact French spelling and accents.'
    }
  }

  const cleanGivenPlain = normalizeFrenchText(given, { ignoreAccents: true })
  const cleanExpectedPlain = normalizeFrenchText(expected, { ignoreAccents: true })

  if (cleanGivenPlain === cleanExpectedPlain) {
    if (strictAccents) {
      return {
        isCorrect: false,
        accentPerfect: false,
        accentCoaching: true,
        feedback: `Almost! Check the French accent(s): "${expected}"`
      }
    }
    return {
      isCorrect: true,
      accentPerfect: false,
      accentCoaching: true,
      feedback: `Bien joué ! Watch the French accent(s): "${expected}"`
    }
  }

  return {
    isCorrect: false,
    accentPerfect: false,
    accentCoaching: false,
    feedback: `Expected: "${expected}"`
  }
}

export function normalizeFrenchProgressState(raw) {
  const base = raw && typeof raw === 'object' ? raw : {}
  return {
    items: base.items && typeof base.items === 'object' ? base.items : {},
    roundsCompleted: Number(base.roundsCompleted) || 0,
    totalCorrect: Number(base.totalCorrect) || 0,
    totalAttempted: Number(base.totalAttempted) || 0,
    lastPracticedAt: Number(base.lastPracticedAt) || 0
  }
}

export function mergeFrenchProgressStates(localRaw, serverRaw) {
  const local = normalizeFrenchProgressState(localRaw)
  const server = normalizeFrenchProgressState(serverRaw)
  const mergedItems = { ...local.items }

  for (const [itemId, sRec] of Object.entries(server.items)) {
    const lRec = mergedItems[itemId]
    if (!lRec) {
      mergedItems[itemId] = sRec
      continue
    }
    const lUpdated = Number(lRec.lastReviewedAt) || 0
    const sUpdated = Number(sRec.lastReviewedAt) || 0
    const primary = sUpdated >= lUpdated ? sRec : lRec
    const secondary = sUpdated >= lUpdated ? lRec : sRec
    const modesPassed = Array.from(new Set([
      ...(secondary.modesPassed || []),
      ...(primary.modesPassed || [])
    ]))
    mergedItems[itemId] = {
      ...secondary,
      ...primary,
      seenCount: Math.max(Number(lRec.seenCount) || 0, Number(sRec.seenCount) || 0),
      correctCount: Math.max(Number(lRec.correctCount) || 0, Number(sRec.correctCount) || 0),
      wrongCount: Math.max(Number(lRec.wrongCount) || 0, Number(sRec.wrongCount) || 0),
      modesPassed,
      mastered: Boolean(primary.mastered)
    }
  }

  return {
    items: mergedItems,
    roundsCompleted: Math.max(local.roundsCompleted, server.roundsCompleted),
    totalCorrect: Math.max(local.totalCorrect, server.totalCorrect),
    totalAttempted: Math.max(local.totalAttempted, server.totalAttempted),
    lastPracticedAt: Math.max(local.lastPracticedAt, server.lastPracticedAt)
  }
}

/**
 * Applies a single question result to the learner's spaced-repetition state.
 * - Mastery requires succeeding on Translation or Dictation (never typing-only!).
 * - Spaced repetition interval grows 1d -> 3d -> 7d -> 14d -> 30d on recall success,
 *   and resets to 0d (immediate repeat in next round) on a mistake.
 */
export function applyFrenchItemResult(prevStateRaw, itemId, mode, isCorrect, now = Date.now()) {
  const prevState = normalizeFrenchProgressState(prevStateRaw)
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
    // Copy-typing introduces the item and builds familiarity; it does NOT master it or advance recall streak.
    if (!isCorrect) {
      nextStreak = 0
      nextIntervalDays = 0
    } else if (!prev.nextReviewAt) {
      nextIntervalDays = 0
    }
  } else {
    // Translation or Dictation — true active recall!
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

  const nextReviewAt = nextIntervalDays > 0
    ? now + nextIntervalDays * DAY_MS
    : now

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

/**
 * Computes sequential chapter status & lock-out (mirrors Maths 80% Mastery Ladder):
 * - Chapters with mastery >= threshold -> 'mastered_closed' (locked from replay; spaced review still revisits them!)
 * - First chapter below threshold -> 'active' (the learner's current unlocked chapter)
 * - Later chapters -> 'upcoming' (strictly locked — cannot skip around!)
 */
export function computeFrenchChapterSummaries(
  progressRaw,
  { masteryThreshold = FRENCH_DEFAULT_MASTERY_PCT, adminOverrideLocks = false, now = Date.now() } = {}
) {
  const progress = normalizeFrenchProgressState(progressRaw)
  const summaries = []
  let activeAssigned = false

  for (let i = 0; i < FRENCH_CHAPTERS.length; i += 1) {
    const ch = FRENCH_CHAPTERS[i]
    let masteredCount = 0
    let seenCount = 0
    let dueReviewCount = 0
    let fullThreeSkillCount = 0

    const lessonStats = ch.lessons.map((lesson) => {
      let lMastered = 0
      let lSeen = 0
      for (const item of lesson.items) {
        const rec = progress.items[item.id]
        if (rec?.seenCount > 0) lSeen += 1
        if (rec?.mastered) lMastered += 1
      }
      const lPct = lesson.items.length > 0 ? Math.round((lMastered / lesson.items.length) * 100) : 0
      return {
        ...lesson,
        masteredCount: lMastered,
        seenCount: lSeen,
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
      const passed = new Set(rec.modesPassed || [])
      if (passed.has('typing') && passed.has('translation') && passed.has('dictation')) {
        fullThreeSkillCount += 1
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
    } else {
      status = 'upcoming'
    }

    const canOpen = adminOverrideLocks || status === 'active'

    summaries.push({
      ...ch,
      lessonStats,
      masteredCount,
      seenCount,
      dueReviewCount,
      fullThreeSkillCount,
      pct,
      status, // 'mastered_closed' | 'active' | 'upcoming'
      isMasteredClosed,
      canOpen
    })
  }

  return summaries
}

/**
 * Returns mastered items from earlier (or all) chapters that are due for spaced-repetition review.
 */
export function getDueReviewItems(progressRaw, { excludeChapterId = null, maxChapterNumber = Infinity, now = Date.now() } = {}) {
  const progress = normalizeFrenchProgressState(progressRaw)
  const due = []

  for (const item of ALL_FRENCH_ITEMS) {
    if (excludeChapterId && item.chapterId === excludeChapterId) continue
    if (item.chapterNumber > maxChapterNumber) continue
    const rec = progress.items[item.id]
    if (!rec || rec.seenCount <= 0) continue
    const isDue = !rec.mastered || (rec.nextReviewAt && rec.nextReviewAt <= now)
    if (isDue) {
      due.push({
        item,
        rec,
        overdueMs: now - (rec.nextReviewAt || 0)
      })
    }
  }

  due.sort((a, b) => {
    // Prioritize missed items first, then most overdue
    if (Boolean(a.rec.mastered) !== Boolean(b.rec.mastered)) {
      return a.rec.mastered ? 1 : -1
    }
    return b.overdueMs - a.overdueMs
  })

  return due.map(entry => entry.item)
}

function shuffle(arr) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * Builds a structured 9-question Mixed Round for the active chapter:
 *   Q1–Q3: Typing      (Copy & Learn — new or weak items from the active lesson)
 *   Q4–Q6: Translation (English -> French from memory; includes up to 1 due spaced review from earlier chapters)
 *   Q7–Q9: Dictation   (French audio only -> type French; includes up to 1 due spaced review from earlier chapters)
 *
 * Guarantees the learner progresses smoothly through all 3 skills in every round and
 * regularly revisits earlier mastered chapters via spaced repetition!
 */
export function buildMixedFrenchRound(chapterSummary, progressRaw, { now = Date.now(), masteryThreshold = FRENCH_DEFAULT_MASTERY_PCT } = {}) {
  const progress = normalizeFrenchProgressState(progressRaw)
  const chapterItems = chapterSummary.items || []
  if (chapterItems.length === 0) return []

  // Pick focus lesson inside active chapter: earliest lesson not yet at masteryThreshold
  const focusLesson =
    chapterSummary.lessonStats?.find(l => !l.isComplete) ||
    chapterSummary.lessonStats?.[0] ||
    null

  const focusLessonItems = focusLesson ? focusLesson.items : chapterItems

  // Sort chapter items: prioritize (1) missed items in chapter, (2) unseen items in focus lesson, (3) unmastered items in focus lesson, (4) remaining unmastered chapter items, (5) due mastered items
  const missedInChapter = chapterItems.filter(it => {
    const rec = progress.items[it.id]
    return rec && rec.seenCount > 0 && !rec.mastered
  })
  const unseenInLesson = focusLessonItems.filter(it => !(progress.items[it.id]?.seenCount > 0))
  const unmasteredInLesson = focusLessonItems.filter(it => !progress.items[it.id]?.mastered)
  const unmasteredInChapter = chapterItems.filter(it => !progress.items[it.id]?.mastered)
  const seenInChapter = chapterItems.filter(it => (progress.items[it.id]?.seenCount || 0) > 0)

  const pickDistinct = (pools, count, excludeIds = new Set()) => {
    const chosen = []
    const used = new Set(excludeIds)
    for (const pool of pools) {
      for (const item of pool) {
        if (chosen.length >= count) break
        if (!used.has(item.id)) {
          used.add(item.id)
          chosen.push(item)
        }
      }
      if (chosen.length >= count) break
    }
    return chosen
  }

  // Due spaced-repetition items from EARLIER mastered chapters
  const dueFromEarlier = getDueReviewItems(progress, {
    excludeChapterId: chapterSummary.id,
    maxChapterNumber: chapterSummary.number - 1,
    now
  })

  // Phase 1: 3 Typing questions (introduce new items from focus lesson, or reinforce weak ones)
  const typingItems = pickDistinct(
    [unseenInLesson, missedInChapter, unmasteredInLesson, unmasteredInChapter, shuffle(chapterItems)],
    3
  )
  const typingIds = new Set(typingItems.map(i => i.id))

  // Phase 2: 3 Translation questions (English -> French from memory)
  // Include up to 1 due spaced-repetition review card from earlier chapters + 2 active-chapter recall items
  const translationCards = []
  const usedInTranslation = new Set()

  if (dueFromEarlier.length > 0) {
    const revItem = dueFromEarlier[0]
    translationCards.push({ item: revItem, mode: 'translation', isSpacedReview: true })
    usedInTranslation.add(revItem.id)
  }

  const translationChapterPicks = pickDistinct(
    [
      missedInChapter,
      // Immediately test items the learner JUST typed in Phase 1 (active recall reinforcement!)
      typingItems,
      unmasteredInLesson,
      seenInChapter,
      unmasteredInChapter,
      shuffle(chapterItems)
    ],
    3 - translationCards.length,
    usedInTranslation
  )
  for (const item of translationChapterPicks) {
    translationCards.push({ item, mode: 'translation', isSpacedReview: false })
    usedInTranslation.add(item.id)
  }

  // Phase 3: 3 Dictation questions (Listen in French -> Type in French)
  const dictationCards = []
  const usedInDictation = new Set()

  if (dueFromEarlier.length > 1) {
    const revItem = dueFromEarlier[1]
    dictationCards.push({ item: revItem, mode: 'dictation', isSpacedReview: true })
    usedInDictation.add(revItem.id)
  }

  // Prefer items not just translated in Phase 2 so there's rich variety, while still cycling through focus lesson & Phase 1 items
  const notInTranslation = (list) => list.filter(i => !usedInTranslation.has(i.id))
  const dictationChapterPicks = pickDistinct(
    [
      notInTranslation(missedInChapter),
      notInTranslation(typingItems),
      notInTranslation(unmasteredInLesson),
      notInTranslation(unmasteredInChapter),
      typingItems,
      unmasteredInChapter,
      shuffle(chapterItems)
    ],
    3 - dictationCards.length,
    usedInDictation
  )
  for (const item of dictationChapterPicks) {
    dictationCards.push({ item, mode: 'dictation', isSpacedReview: false })
    usedInDictation.add(item.id)
  }

  // Prevent accidentally unused variable warning
  void typingIds
  void masteryThreshold

  const questions = [
    ...typingItems.map(item => ({ item, mode: 'typing', isSpacedReview: false })),
    ...translationCards,
    ...dictationCards
  ]

  return questions.map((q, index) => ({
    ...q,
    questionIndex: index,
    roundKey: `${q.mode}:${q.item.id}:${index}`
  }))
}

/**
 * Builds a dedicated 9-question Spaced-Repetition Memory Review round across all learned chapters
 * (3 Translation + 3 Dictation + 3 Mixed Recall — or Typing if few items exist).
 */
export function buildSpacedReviewRound(progressRaw, { now = Date.now() } = {}) {
  const progress = normalizeFrenchProgressState(progressRaw)
  const due = getDueReviewItems(progress, { now })
  const seen = ALL_FRENCH_ITEMS.filter(it => (progress.items[it.id]?.seenCount || 0) > 0)
  const pool = due.length >= 6 ? due : [...due, ...shuffle(seen.filter(s => !due.some(d => d.id === s.id)))]
  const selected = pool.slice(0, Math.min(9, pool.length))

  return selected.map((item, idx) => {
    const mode = idx < 2 ? 'typing' : idx < 6 ? 'translation' : 'dictation'
    return {
      item,
      mode,
      isSpacedReview: true,
      questionIndex: idx,
      roundKey: `review:${mode}:${item.id}:${idx}`
    }
  })
}

export function getOverallFrenchMastery(progressRaw) {
  const progress = normalizeFrenchProgressState(progressRaw)
  let mastered = 0
  for (const item of ALL_FRENCH_ITEMS) {
    if (progress.items[item.id]?.mastered) mastered += 1
  }
  return {
    mastered,
    total: TOTAL_FRENCH_ITEMS,
    percent: TOTAL_FRENCH_ITEMS > 0 ? Math.round((mastered / TOTAL_FRENCH_ITEMS) * 100) : 0
  }
}
