/**
 * Guided Restored Classical Latin Curriculum Engine
 * Galore Park — Latin for Common Entrance One (Chapters 1–6)
 *
 * Organized into TWO clear studio sections:
 *   Section 1 · Vocabulary Words Trainer (All textbook words + custom imported list)
 *   Section 2 · Sentences & Conjugations Studio (1st–4th conj., sum, imperfect & Ch. 1–6 sentences)
 *
 * Powers:
 * 1. Sequential 80% Chapter Mastery tracking & lock-out (with personal free-access toggle).
 * 2. Mixed 3-Phase 9-Question Rounds:
 *      - Phase 1: Typing (Copy & Pronounce with Restored Classical audio)
 *      - Phase 2: Translation (English prompt -> recall & type Latin from memory)
 *      - Phase 3: Dictation (Listen in Restored Classical Latin -> type what you hear)
 * 3. SM-2 Spaced Repetition (1d -> 3d -> 7d -> 14d -> 30d).
 * 4. Smart Macron Grading (optional macrons by default with coaching; strict mode toggle).
 */

import CURRICULUM_DATA from '../data/latinCurriculum.json'
import {
  LATIN_MASTER_VOCAB_ITEMS,
  LATIN_VOCAB_CHAPTERS,
  LATIN_VOCAB_GROUPS
} from '../data/latinMasterVocab'
import { stripLatinMacrons } from './latinPhonetics'

export { LATIN_VOCAB_CHAPTERS, LATIN_VOCAB_GROUPS }
export const LATIN_META = CURRICULUM_DATA.meta || {}
export const LATIN_AUDITION_SAMPLES = CURRICULUM_DATA.voiceAuditionSamples || []
export const LATIN_GRAMMAR_GUIDES = CURRICULUM_DATA.grammarGuides || []

export const LATIN_MACRON_LOWER = ['ā', 'ē', 'ī', 'ō', 'ū']
export const LATIN_MACRON_UPPER = ['Ā', 'Ē', 'Ī', 'Ō', 'Ū']
export const LATIN_MACRON_CHARS = [...LATIN_MACRON_LOWER, ...LATIN_MACRON_UPPER]

export const LATIN_DEFAULT_MASTERY_PCT = 80
export const LATIN_ROUND_SIZE = 9

const DAY_MS = 24 * 60 * 60 * 1000
const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30]
const CUSTOM_WORDS_STORAGE_KEY = 'wb-latin-custom-words-v1'

// Dedicated Conjugation Drills covering all 5 verb families from Galore Park Ch. 1–6
export const LATIN_CONJUGATION_FAMILIES = [
  { id: 'conj1', label: '1st Conj. (amō)', chapter: 1, accent: '#b45309' },
  { id: 'sum', label: 'sum (to be)', chapter: 2, accent: '#0ea5a4' },
  { id: 'conj2', label: '2nd Conj. (moneō)', chapter: 4, accent: '#7c3aed' },
  { id: 'conj3', label: '3rd Conj. (regō)', chapter: 6, accent: '#dc2626' },
  { id: 'conj4', label: '4th Conj. (audiō)', chapter: 6, accent: '#1c88f5' }
]

export const EXTRA_CONJUGATION_ITEMS = [
  // 2nd Conjugation (moneō) — Present & Imperfect
  { id: 'cj_mones', en: 'you (sing.) warn', la: 'monēs', type: 'form', conjFamily: 'conj2', chapterId: 'ch4', chapterNumber: 4, chapterTitle: '2nd Conjugation & 2nd Declension Nouns', lessonId: 'ch4-conj', lessonNumber: '4.C', lessonTitle: '2nd Conjugation Forms', tag: '2nd conj. (2nd sg.)', hint: '2nd conjugation present keeps -ē-: moneō, monēs, monet.' },
  { id: 'cj_monet', en: 'he / she warns', la: 'monet', type: 'form', conjFamily: 'conj2', chapterId: 'ch4', chapterNumber: 4, chapterTitle: '2nd Conjugation & 2nd Declension Nouns', lessonId: 'ch4-conj', lessonNumber: '4.C', lessonTitle: '2nd Conjugation Forms', tag: '2nd conj. (3rd sg.)', hint: '3rd person singular ending -et.' },
  { id: 'cj_monemus', en: 'we warn', la: 'monēmus', type: 'form', conjFamily: 'conj2', chapterId: 'ch4', chapterNumber: 4, chapterTitle: '2nd Conjugation & 2nd Declension Nouns', lessonId: 'ch4-conj', lessonNumber: '4.C', lessonTitle: '2nd Conjugation Forms', tag: '2nd conj. (1st pl.)', hint: '1st person plural: monēmus (stress on -nē-).' },
  { id: 'cj_monetis', en: 'you (pl.) warn', la: 'monētis', type: 'form', conjFamily: 'conj2', chapterId: 'ch4', chapterNumber: 4, chapterTitle: '2nd Conjugation & 2nd Declension Nouns', lessonId: 'ch4-conj', lessonNumber: '4.C', lessonTitle: '2nd Conjugation Forms', tag: '2nd conj. (2nd pl.)', hint: '2nd person plural: monētis.' },
  { id: 'cj_monent', en: 'they warn', la: 'monent', type: 'form', conjFamily: 'conj2', chapterId: 'ch4', chapterNumber: 4, chapterTitle: '2nd Conjugation & 2nd Declension Nouns', lessonId: 'ch4-conj', lessonNumber: '4.C', lessonTitle: '2nd Conjugation Forms', tag: '2nd conj. (3rd pl.)', hint: '2nd conjugation 3rd plural ends in -ent.' },
  { id: 'cj_monebam', en: 'I was warning', la: 'monēbam', type: 'form', conjFamily: 'conj2', chapterId: 'ch4', chapterNumber: 4, chapterTitle: '2nd Conjugation & 2nd Declension Nouns', lessonId: 'ch4-conj', lessonNumber: '4.C', lessonTitle: '2nd Conjugation Forms', tag: '2nd conj. imperfect', hint: '2nd conjugation imperfect: stem monē- + -bam.' },
  { id: 'cj_videbant', en: 'they were seeing', la: 'vidēbant', type: 'form', conjFamily: 'conj2', chapterId: 'ch4', chapterNumber: 4, chapterTitle: '2nd Conjugation & 2nd Declension Nouns', lessonId: 'ch4-conj', lessonNumber: '4.C', lessonTitle: '2nd Conjugation Forms', tag: '2nd conj. imperfect', hint: 'Classical v = w: wi-DĒ-bant.' },
  { id: 'cj_habemus', en: 'we have', la: 'habēmus', type: 'form', conjFamily: 'conj2', chapterId: 'ch4', chapterNumber: 4, chapterTitle: '2nd Conjugation & 2nd Declension Nouns', lessonId: 'ch4-conj', lessonNumber: '4.C', lessonTitle: '2nd Conjugation Forms', tag: '2nd conj. (1st pl.)', hint: 'habeō, habēre → habēmus.' },

  // 3rd Conjugation (regō) — Present & Imperfect
  { id: 'cj_regis', en: 'you (sing.) rule', la: 'regis', type: 'form', conjFamily: 'conj3', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '3rd conj. (2nd sg.)', hint: 'Hard g (/reɡis/)! 3rd conj. stem vowel weakens to -i-.' },
  { id: 'cj_regit', en: 'he / she rules', la: 'regit', type: 'form', conjFamily: 'conj3', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '3rd conj. (3rd sg.)', hint: 'Hard g (/reɡit/). 3rd person singular ends in -it.' },
  { id: 'cj_regimus', en: 'we rule', la: 'regimus', type: 'form', conjFamily: 'conj3', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '3rd conj. (1st pl.)', hint: 'Short i → antepenultimate stress: RE-gi-mus.' },
  { id: 'cj_regitis', en: 'you (pl.) rule', la: 'regitis', type: 'form', conjFamily: 'conj3', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '3rd conj. (2nd pl.)', hint: 'Short i → RE-gi-tis.' },
  { id: 'cj_regebat', en: 'he / she was ruling', la: 'regēbat', type: 'form', conjFamily: 'conj3', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '3rd conj. imperfect', hint: '3rd conjugation imperfect uses -ēba-: regēbat.' },
  { id: 'cj_mittunt', en: 'they send', la: 'mittunt', type: 'form', conjFamily: 'conj3', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '3rd conj. (3rd pl.)', hint: '3rd conjugation 3rd plural ends in -unt (no i!).' },
  { id: 'cj_ducebant', en: 'they were leading', la: 'dūcēbant', type: 'form', conjFamily: 'conj3', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '3rd conj. imperfect', hint: 'Hard c (/duːkeːbant/).' },

  // 4th Conjugation (audiō) — Present & Imperfect
  { id: 'cj_audis', en: 'you (sing.) hear', la: 'audīs', type: 'form', conjFamily: 'conj4', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '4th conj. (2nd sg.)', hint: '4th conjugation keeps long ī: audīs.' },
  { id: 'cj_audit', en: 'he / she hears', la: 'audit', type: 'form', conjFamily: 'conj4', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '4th conj. (3rd sg.)', hint: 'audiō, audīre → audit.' },
  { id: 'cj_audimus', en: 'we hear', la: 'audīmus', type: 'form', conjFamily: 'conj4', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '4th conj. (1st pl.)', hint: 'Long ī puts stress on -dī-: au-DĪ-mus.' },
  { id: 'cj_auditis', en: 'you (pl.) hear', la: 'audītis', type: 'form', conjFamily: 'conj4', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '4th conj. (2nd pl.)', hint: 'Long ī: au-DĪ-tis.' },
  { id: 'cj_veniebant', en: 'they were coming', la: 'veniēbant', type: 'form', conjFamily: 'conj4', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '4th conj. imperfect', hint: '4th conjugation imperfect keeps i → -iēbant (we-ni-Ē-bant).' },
  { id: 'cj_dormiunt', en: 'they sleep', la: 'dormiunt', type: 'form', conjFamily: 'conj4', chapterId: 'ch6', chapterNumber: 6, chapterTitle: '3rd & 4th Conjugations; Questions & Adverbs', lessonId: 'ch6-conj', lessonNumber: '6.C', lessonTitle: '3rd & 4th Conjugation Forms', tag: '4th conj. (3rd pl.)', hint: '4th conjugation 3rd plural keeps i → -iunt.' },

  // sum Imperfect forms
  { id: 'cj_eras', en: 'you (sing.) were', la: 'erās', type: 'form', conjFamily: 'sum', chapterId: 'ch3', chapterNumber: 3, chapterTitle: 'Imperfect Tense; All Six Cases & Prepositions', lessonId: 'ch3-conj', lessonNumber: '3.C', lessonTitle: 'Imperfect of sum', tag: 'Imperfect of sum', hint: 'eram, erās, erat, erāmus, erātis, erant.' },
  { id: 'cj_erat', en: 'he / she / it was', la: 'erat', type: 'form', conjFamily: 'sum', chapterId: 'ch3', chapterNumber: 3, chapterTitle: 'Imperfect Tense; All Six Cases & Prepositions', lessonId: 'ch3-conj', lessonNumber: '3.C', lessonTitle: 'Imperfect of sum', tag: 'Imperfect of sum', hint: '3rd person singular imperfect of sum.' },
  { id: 'cj_eratis', en: 'you (pl.) were', la: 'erātis', type: 'form', conjFamily: 'sum', chapterId: 'ch3', chapterNumber: 3, chapterTitle: 'Imperfect Tense; All Six Cases & Prepositions', lessonId: 'ch3-conj', lessonNumber: '3.C', lessonTitle: 'Imperfect of sum', tag: 'Imperfect of sum', hint: 'Stress on long ā: e-RĀ-tis.' },
  { id: 'cj_erant', en: 'they were', la: 'erant', type: 'form', conjFamily: 'sum', chapterId: 'ch3', chapterNumber: 3, chapterTitle: 'Imperfect Tense; All Six Cases & Prepositions', lessonId: 'ch3-conj', lessonNumber: '3.C', lessonTitle: 'Imperfect of sum', tag: 'Imperfect of sum', hint: '3rd person plural imperfect of sum.' }
]

function inferConjugationFamily(item) {
  if (item.conjFamily) return item.conjFamily
  const tag = String(item.tag || '').toLowerCase()
  const id = String(item.id || '').toLowerCase()
  if (tag.includes('sum')) return 'sum'
  if (tag.includes('1st conj') || tag.includes('present (') || id.startsWith('l1_ama') || id.startsWith('l3_amabam') || id.startsWith('l3_clam') || id.startsWith('l3_labor')) return 'conj1'
  if (tag.includes('2nd conj')) return 'conj2'
  if (tag.includes('3rd conj')) return 'conj3'
  if (tag.includes('4th conj')) return 'conj4'
  return null
}

function classifyWordPos(item) {
  const tag = String(item.tag || '').toLowerCase()
  if (tag.includes('verb') || tag.includes('conj.') || tag.includes('inf.')) return 'verbs'
  if (tag.includes('decl.') || tag.includes('noun')) return 'nouns'
  if (tag.includes('adj')) return 'adjectives'
  return 'other'
}

function isConjugatedOrInflectedForm(item, lessonFocus) {
  if (item.type === 'form') return true
  const tag = String(item.tag || '').toLowerCase()
  if (
    tag.includes('present (') ||
    tag.includes('imperfect') ||
    tag.includes('sum (') ||
    tag.includes('accusative') ||
    tag.includes('nominative') ||
    tag.includes('(3rd pl.)') ||
    tag.includes('(2nd sg.)') ||
    tag.includes('(1st pl.)') ||
    tag.includes('(2nd pl.)') ||
    tag.includes('(3rd sg.)') ||
    tag.includes('conj. inf')
  ) {
    return true
  }
  return lessonFocus === 'Forms' && (tag.includes('sum') || tag.includes('conj'))
}

export const LATIN_CHAPTERS = (CURRICULUM_DATA.chapters || []).map((chapter, idx) => {
  const lessons = (chapter.lessons || []).map((lesson, lIdx) => {
    const items = (lesson.items || []).map(item => {
      const formFlag = isConjugatedOrInflectedForm(item, lesson.focus)
      const sectionKind = item.type === 'sentence' || item.type === 'phrase'
        ? 'sentence'
        : formFlag
          ? 'conjugation'
          : 'vocab'
      return {
        ...item,
        chapterId: chapter.id,
        chapterNumber: chapter.number,
        chapterTitle: chapter.title,
        lessonId: lesson.id,
        lessonNumber: lesson.number,
        lessonTitle: lesson.title,
        lessonFocus: lesson.focus,
        posCategory: classifyWordPos(item),
        conjFamily: inferConjugationFamily(item),
        sectionKind
      }
    })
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

export const EXTRA_CONJUGATION_ENRICHED = EXTRA_CONJUGATION_ITEMS.map(item => ({
  ...item,
  posCategory: 'verbs',
  sectionKind: 'conjugation'
}))

export const ALL_LATIN_ITEMS = [
  ...LATIN_CHAPTERS.flatMap(ch => ch.items),
  ...EXTRA_CONJUGATION_ENRICHED,
  ...LATIN_MASTER_VOCAB_ITEMS
]
export const TOTAL_LATIN_ITEMS = ALL_LATIN_ITEMS.length
export const LATIN_ITEM_BY_ID = Object.fromEntries(ALL_LATIN_ITEMS.map(item => [item.id, item]))

// Section 1: Complete 15-Chapter Master Vocabulary Words Bank
// (All uploaded Galore Park pp. 130-132 exam words + Days, Months, Numbers 1-100 & Seasons/Time)
export const LATIN_VOCAB_WORDS = LATIN_MASTER_VOCAB_ITEMS

// Section 2: Sentences, Phrases & Verb Conjugations/Forms Bank
export const LATIN_CONJUGATION_FORMS = ALL_LATIN_ITEMS.filter(item => item.sectionKind === 'conjugation')
export const LATIN_SENTENCES = ALL_LATIN_ITEMS.filter(item => item.sectionKind === 'sentence')
export const LATIN_SENTENCES_AND_CONJUGATIONS = [
  ...LATIN_CONJUGATION_FORMS,
  ...LATIN_SENTENCES
]

// Custom Word List helpers (for user's ~200-word list before/after image upload)
export function readCustomLatinWords() {
  try {
    const raw = localStorage.getItem(CUSTOM_WORDS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveCustomLatinWords(words) {
  const safe = Array.isArray(words) ? words : []
  try {
    localStorage.setItem(CUSTOM_WORDS_STORAGE_KEY, JSON.stringify(safe))
  } catch {
    // Ignore storage quota errors
  }
  return safe
}

export function parseCustomLatinWordLines(rawText = '') {
  const lines = String(rawText || '').split(/\r?\n/)
  const parsed = []
  const seen = new Set()

  lines.forEach((line, idx) => {
    const clean = line.trim()
    if (!clean || clean.startsWith('#')) return
    // Accept "latin = english", "latin - english", "latin — english", "latin : english", or tab-separated
    const m = clean.match(/^(.+?)(?:\s*[=—–:]\s*|\s+-\s+|\t+)(.+)$/)
    if (!m) return
    const la = m[1].trim()
    const en = m[2].trim()
    if (!la || !en) return
    const slug = stripLatinMacrons(la).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
    const id = `custom_${slug || idx}`
    if (seen.has(id)) return
    seen.add(id)
    parsed.push({
      id,
      la,
      en,
      type: 'word',
      tag: 'My Word List',
      hint: 'Imported into your personal Latin Vocabulary list.',
      chapterId: 'custom',
      chapterNumber: 0,
      chapterTitle: 'My Custom Word List',
      lessonId: 'custom-l1',
      lessonNumber: 'Custom',
      lessonTitle: 'My Custom Word List',
      posCategory: 'other',
      sectionKind: 'vocab',
      isCustom: true
    })
  })
  return parsed
}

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

export function gradeLatinAnswer(given, expected, { strictMacrons = false, accepts = null } = {}) {
  const cleanGivenExact = normalizeLatinText(given, { ignoreMacrons: false })

  if (!cleanGivenExact) {
    return {
      isCorrect: false,
      macronPerfect: false,
      macronCoaching: false,
      feedback: 'Type your Latin answer before checking.'
    }
  }

  const candidates = Array.isArray(accepts) && accepts.length > 0
    ? Array.from(new Set([expected, ...accepts].filter(Boolean)))
    : [expected]

  for (const cand of candidates) {
    if (cleanGivenExact === normalizeLatinText(cand, { ignoreMacrons: false })) {
      return {
        isCorrect: true,
        macronPerfect: true,
        macronCoaching: false,
        feedback: 'Optime! Exact Classical Latin spelling and macrons.'
      }
    }
  }

  const cleanGivenPlain = normalizeLatinText(given, { ignoreMacrons: true })
  for (const cand of candidates) {
    if (cleanGivenPlain === normalizeLatinText(cand, { ignoreMacrons: true })) {
      if (strictMacrons) {
        return {
          isCorrect: false,
          macronPerfect: false,
          macronCoaching: true,
          feedback: `Almost! Check the long vowel macron(s): "${cand}"`
        }
      }
      return {
        isCorrect: true,
        macronPerfect: false,
        macronCoaching: true,
        feedback: `Bene! Notice the long vowel macron(s): "${cand}"`
      }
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

export function computePoolMastery(items = [], progressRaw) {
  const progress = normalizeLatinProgressState(progressRaw)
  let mastered = 0
  for (const item of items) {
    if (progress.items[item.id]?.mastered) mastered += 1
  }
  const total = items.length
  return {
    mastered,
    total,
    percent: total > 0 ? Math.round((mastered / total) * 100) : 0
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
    const extraForCh = EXTRA_CONJUGATION_ENRICHED.filter(it => it.chapterId === ch.id)
    const chSentencesAndForms = [
      ...ch.items.filter(it => it.sectionKind !== 'vocab'),
      ...extraForCh
    ]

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

    const sentenceMastery = computePoolMastery(chSentencesAndForms, progress)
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
      lessonStats,
      sentencesAndForms: chSentencesAndForms,
      sentenceMastery
    })
  }

  return summaries
}

export function getOverallLatinMastery(progressRaw, extraCustomWords = []) {
  const all = extraCustomWords.length ? [...ALL_LATIN_ITEMS, ...extraCustomWords] : ALL_LATIN_ITEMS
  return computePoolMastery(all, progressRaw)
}

export function getDueLatinReviewItems(progressRaw, { pool = ALL_LATIN_ITEMS, excludeChapterId = null, now = Date.now() } = {}) {
  const progress = normalizeLatinProgressState(progressRaw)
  const due = []
  for (const item of pool) {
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

/**
 * Generic prioritized round builder for any pool of Latin items
 * (supports 3-phase 'mixed', pure 'recall' EN->LA, or pure 'dictation').
 */
export function buildLatinPoolRound(
  items = [],
  progressRaw,
  { size = LATIN_ROUND_SIZE, drillMode = 'mixed', now = Date.now() } = {}
) {
  if (!items.length) return []
  const progress = normalizeLatinProgressState(progressRaw)

  const unseen = []
  const weak = []
  const needsRecall = []
  const dueNow = []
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
      dueNow.push(item)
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

  if (drillMode === 'copy_then_memory') {
    const batchSize = items.length <= 7 ? items.length : Math.min(size || 6, items.length)
    const batch = takeFrom(
      [unseen, shuffleArray(weak), shuffleArray(needsRecall), shuffleArray(dueNow), shuffleArray(masteredRest)],
      batchSize
    )
    const copyPhase = batch.map((item, idx) => ({
      item,
      mode: 'typing',
      vanishFlow: 'copy',
      phaseNum: 1,
      batchIndex: idx + 1,
      batchTotal: batch.length,
      isSpacedReview: false
    }))
    const memoryPhase = shuffleArray(batch).map((item, idx) => ({
      item,
      mode: 'translation',
      vanishFlow: 'memory',
      phaseNum: 2,
      batchIndex: idx + 1,
      batchTotal: batch.length,
      isSpacedReview: Boolean(progress.items[item.id]?.mastered)
    }))
    return [...copyPhase, ...memoryPhase]
  }

  if (drillMode === 'recall' || drillMode === 'dictation') {
    const mode = drillMode === 'dictation' ? 'dictation' : 'translation'
    const picked = takeFrom(
      [shuffleArray(weak), shuffleArray(dueNow), shuffleArray(needsRecall), unseen, shuffleArray(masteredRest)],
      Math.min(size, items.length)
    )
    return picked.map(item => ({
      item,
      mode,
      isSpacedReview: Boolean(progress.items[item.id]?.mastered)
    }))
  }

  // Default: 3-phase mixed round (3 Typing + 3 Translation + 3 Dictation)
  const targetPerPhase = Math.max(1, Math.floor(size / 3))
  const typingItems = takeFrom(
    [unseen, shuffleArray(weak), shuffleArray(needsRecall), shuffleArray(masteredRest)],
    targetPerPhase
  )
  const transItems = takeFrom(
    [shuffleArray(weak), shuffleArray(dueNow), shuffleArray(needsRecall), unseen, shuffleArray(masteredRest)],
    targetPerPhase
  )
  const dictItems = takeFrom(
    [shuffleArray(needsRecall), shuffleArray(weak), shuffleArray(dueNow), unseen, shuffleArray(masteredRest)],
    targetPerPhase
  )

  const fallbackPool = shuffleArray(items)
  while (typingItems.length < targetPerPhase && fallbackPool.length) {
    typingItems.push(fallbackPool[typingItems.length % fallbackPool.length])
  }
  while (transItems.length < targetPerPhase && fallbackPool.length) {
    transItems.push(fallbackPool[(transItems.length + targetPerPhase) % fallbackPool.length])
  }
  while (dictItems.length < targetPerPhase && fallbackPool.length) {
    dictItems.push(fallbackPool[(dictItems.length + targetPerPhase * 2) % fallbackPool.length])
  }

  return [
    ...typingItems.map(item => ({ item, mode: 'typing', isSpacedReview: false })),
    ...transItems.map(item => ({ item, mode: 'translation', isSpacedReview: Boolean(progress.items[item.id]?.mastered) })),
    ...dictItems.map(item => ({ item, mode: 'dictation', isSpacedReview: Boolean(progress.items[item.id]?.mastered) }))
  ]
}

export function buildMixedLatinRound(chapter, progressRaw, { now = Date.now(), itemsOverride = null } = {}) {
  const pool = Array.isArray(itemsOverride) && itemsOverride.length > 0
    ? itemsOverride
    : (chapter?.items || [])
  return buildLatinPoolRound(pool, progressRaw, { size: LATIN_ROUND_SIZE, drillMode: 'mixed', now })
}

export function buildSpacedLatinReviewRound(progressRaw, { pool = ALL_LATIN_ITEMS, now = Date.now(), size = LATIN_ROUND_SIZE } = {}) {
  const progress = normalizeLatinProgressState(progressRaw)
  const due = getDueLatinReviewItems(progress, { pool, now })
  const masteredAny = pool.filter(item => progress.items[item.id]?.mastered)
  const selected = due.length >= size
    ? due.slice(0, size)
    : [...due, ...shuffleArray(masteredAny.filter(i => !due.some(d => d.id === i.id)))].slice(0, size)

  return selected.map((item, idx) => ({
    item,
    mode: idx % 2 === 0 ? 'translation' : 'dictation',
    isSpacedReview: true
  }))
}
