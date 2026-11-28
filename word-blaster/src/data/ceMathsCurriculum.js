/**
 * Galore Park Common Entrance 13+ / KS3 Mathematics Curriculum (David E. Hanson, 2022)
 * Full 240-question exam-practice curriculum organized cleanly by Galore Park chapters & sections,
 * with strict unique-question mastery tracking (zero illusion of progress) and smart answer checking.
 */

import { CE_MATHS_BANK_A } from './ceMathsBankA.js'
import { CE_MATHS_BANK_B } from './ceMathsBankB.js'

export const MATHS_CHAPTERS = [
  {
    id: 'ch1-mental',
    number: '1',
    shortTitle: 'Basic Skills & Mental',
    title: 'Chapter 1: Basic Skills & Mental Strategies',
    subtitle: 'Sec 1.1 Rapid Recall & Sec 1.2 ISEB Mental Arithmetic Word Problems (No Calculator)',
    accent: '#1c88f5',
    subtopics: ['Place Value & ×/÷ 10–1000', 'HCF, LCM & Primes', 'BIDMAS & Directed Numbers', 'ISEB Mental Word Problems']
  },
  {
    id: 'ch2-number',
    number: '2A',
    shortTitle: 'Number & Fraction Ops',
    title: 'Chapter 2.1–2.2: Number Properties & Non-Calculator',
    subtitle: 'Prime Factorisation with Indices, Long Arithmetic, Four Fraction Operations & Powers',
    accent: '#0ea5a4',
    subtopics: ['Prime Indices & HCF/LCM', 'Decimal & Long Arithmetic', 'Fraction ×, ÷, +, − & Mixed Numbers', 'Directed Numbers & Powers']
  },
  {
    id: 'ch2-fdp',
    number: '2B',
    shortTitle: 'Fractions, Decimals & %',
    title: 'Chapter 2.3: Fractions, Decimals & Percentages',
    subtitle: 'Conversions, Simplifying, Multi-Step Word Problems, VAT, Profit/Loss & Reverse %',
    accent: '#12a16b',
    subtopics: ['Simplifying & Mixed/Improper', 'FDP Conversions & Ordering', 'Fraction Word Problems (Spot, Pizza)', 'VAT, Compound & Reverse %']
  },
  {
    id: 'ch2-ratio-est',
    number: '2C',
    shortTitle: 'Ratio, Rounding & Std Form',
    title: 'Chapter 2.3–2.5: Ratio, Proportion, Rounding & Standard Form',
    subtitle: 'Ratio Sharing & Changing Ratios, Direct Proportion, s.f./d.p. Estimation & Standard Form',
    accent: '#f59e0b',
    subtopics: ['Sharing & Changing Ratios', 'Direct Proportion & Map Scales', 'Rounding (d.p., s.f.) & Estimation', 'Standard Form & Precision']
  },
  {
    id: 'ch3-algebra',
    number: '3A',
    shortTitle: 'Algebra & Equations',
    title: 'Chapter 3.1–3.3: Expressions, Modelling & Equations',
    subtitle: 'Collecting Powers, Expanding, Factorising, Negative Substitution & Multi-Step Equations',
    accent: '#6366f1',
    subtopics: ['Factorising & Collecting Powers', 'Negative Substitution', 'Word Problem Modelling', 'Brackets & Fraction Equations']
  },
  {
    id: 'ch3-seq-sim',
    number: '3B',
    shortTitle: 'Sequences & Simultaneous',
    title: 'Chapter 3.5–3.8: Sequences, Functions & Simultaneous Equations',
    subtitle: 'Arithmetic/Quadratic Sequences, nth Term, Function Machines & Simultaneous Word Problems',
    accent: '#8b5cf6',
    subtopics: ['Arithmetic & Geometric Sequences', 'nth Term & Quadratics', 'Function Machines & Lines', 'Simultaneous Equations']
  },
  {
    id: 'ch4-measurement',
    number: '4',
    shortTitle: 'Measurement, Area & Vol',
    title: 'Chapter 4: Measurement, Speed, Perimeter, Area & Volume',
    subtitle: 'Metric Units, Temperature, Speed/Distance/Time, Circles, Rings, Cuboids & Cylinders',
    accent: '#0284c7',
    subtopics: ['Units, Temperature & Time', 'Speed, Distance & Average Speed', 'Triangles, Trapezia & Circles', 'Cuboids, Prisms & Cylinders']
  },
  {
    id: 'ch5-geometry',
    number: '5',
    shortTitle: 'Geometry & Angles',
    title: 'Chapter 5: Geometry, Polygons, Bearings & Transformations',
    subtitle: 'Regular Polygons (18-gon, Nonagon, Octagon), Parallel Lines, Bearings, Grid Transforms & Pythagoras',
    accent: '#e11d48',
    subtopics: ['Regular Polygons & Angle Sums', 'Parallel Lines & Triangles', 'Compass & Three-Figure Bearings', 'Transformations & Pythagoras']
  },
  {
    id: 'ch6-7-stats-puzzles',
    number: '6–7',
    shortTitle: 'Stats, Prob & Puzzles',
    title: 'Chapters 6 & 7: Probability, Statistics & CE 13+ Puzzles',
    subtitle: 'Reverse/Combined Mean, Pie Charts, Sample Spaces & Common Entrance Non-Routine Puzzles',
    accent: '#d97706',
    subtopics: ['Mean, Median & Pie Charts', 'Probability & Sample Spaces', 'Logic & Number Reasoning', 'Multi-Step CE 13+ Problems']
  }
]

export const CE_MATHS_QUESTIONS = [
  ...CE_MATHS_BANK_A,
  ...CE_MATHS_BANK_B
]

const CHAPTER_MAP = MATHS_CHAPTERS.reduce((acc, ch) => {
  acc[ch.id] = ch
  return acc
}, {})

export function getMathsChapterById(chapterId) {
  return CHAPTER_MAP[chapterId] || null
}

/**
 * Convert all 240 Galore Park CE 13+ Maths questions into Word Blaster's standard
 * question schema so `/play`, `TopicSelectPage`, and the Admin Question Bank share
 * the exact same rigorous curriculum.
 */
export function buildMathsWordBlasterQuestions() {
  return CE_MATHS_QUESTIONS.map(q => {
    const ch = CHAPTER_MAP[q.chapterId]
    const topic = ch ? ch.shortTitle : 'Maths'
    const fullQuestion = q.equation
      ? `${q.prompt}\n[ ${q.equation} ]`
      : q.prompt

    return {
      id: `ce_${q.id}`,
      subject: 'Maths',
      topic,
      section: q.section,
      chapterId: q.chapterId,
      difficulty: q.difficulty || 'Core',
      marks: q.marks || 2,
      question: fullQuestion,
      answer: q.answer,
      acceptedAnswers: q.acceptedAnswers || [q.answer],
      type: 'text',
      options: null,
      hint: q.hint || '',
      workedSteps: q.workedSteps || [],
      unit: q.unit || '',
      image: null,
      source: 'galore-park-ce13'
    }
  })
}

const CHAPTER_PROGRESS_KEY = 'observatory-maths-chapters-v2'

export function readMathsChapterProgress() {
  try {
    const raw = localStorage.getItem(CHAPTER_PROGRESS_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

/**
 * Strict mastery tracking — tracks UNIQUE question IDs mastered in each chapter
 * so completing 2 questions out of 34 shows 6%, never an illusion of 100% progress.
 */
export function saveMathsChapterResult(chapterId, { correct, total, masteredIds = [] }) {
  const current = readMathsChapterProgress()
  const chapterTotal = CE_MATHS_QUESTIONS.filter(q => q.chapterId === chapterId).length || total
  const prev = current[chapterId] || {
    bestCorrect: 0,
    total: chapterTotal,
    attempts: 0,
    masteredIds: []
  }

  const mergedMastered = Array.from(new Set([
    ...(Array.isArray(prev.masteredIds) ? prev.masteredIds : []),
    ...(Array.isArray(masteredIds) ? masteredIds : [])
  ]))

  current[chapterId] = {
    bestCorrect: Math.max(prev.bestCorrect || 0, correct),
    masteredIds: mergedMastered,
    masteredCount: mergedMastered.length,
    total: chapterTotal,
    attempts: (prev.attempts || 0) + 1,
    lastPlayedAt: Date.now()
  }

  try {
    localStorage.setItem(CHAPTER_PROGRESS_KEY, JSON.stringify(current))
  } catch {
    // ignore storage errors
  }
  return current
}

const TRAILING_UNIT_RE = /\s*(cm²|cm2|cm³|cm3|m²|m2|m³|m3|mm²|mm2|mm³|mm3|km\/h|m\/s|mph|km|cm|mm|ml|kg|min|minutes|seconds|days|tins|sweets|sides|cubes|attempts|games|cows|adults|heads|years|blue|g|m|p|s|°c|°|%)$/i

/**
 * Normalizes a student's maths answer while preserving single spaces inside mixed
 * numbers (e.g. "1 3/4" stays "1 3/4" and NEVER collapses into "13/4").
 */
export function normalizeMathsInput(value) {
  let s = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/−|–|—/g, '-')
    .replace(/×/g, 'x')
    .replace(/\*/g, 'x')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/£/g, '')
    .replace(/°/g, '')
    .replace(/\s+/g, ' ')

  // Remove thousands commas only when between digits (e.g., 1,188 -> 1188),
  // preserving coordinate commas like (-4, -3)
  if (!s.includes('(')) {
    s = s.replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
  }

  // Strip spaces around operators/punctuation, EXCEPT space between whole number and fraction
  s = s
    .replace(/\s*([=:+/(),])\s*/g, '$1')
    .replace(/\s*-\s*/g, '-')
    .replace(/([a-z0-9)])\s*x\s*([0-9])/g, '$1x$2')
    .trim()

  return s
}

function parseNumericOrFraction(str) {
  const cleaned = str.replace(TRAILING_UNIT_RE, '').trim()
  if (!cleaned) return null

  // Mixed number: e.g. "1 3/4" or "-2 1/2"
  const mixed = cleaned.match(/^(-?\d+)\s+(\d+)\/(\d+)$/)
  if (mixed) {
    const whole = Number(mixed[1])
    const num = Number(mixed[2])
    const den = Number(mixed[3])
    if (den === 0) return null
    const sign = whole < 0 ? -1 : 1
    return whole + sign * (num / den)
  }

  // Simple fraction: e.g. "-3/8"
  const frac = cleaned.match(/^(-?\d+)\/(\d+)$/)
  if (frac) {
    const den = Number(frac[2])
    if (den === 0) return null
    return Number(frac[1]) / den
  }

  // Plain decimal / integer
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return Number(cleaned)
  }

  return null
}

export function isMathsAnswerCorrect(given, question) {
  const normGiven = normalizeMathsInput(given)
  if (!normGiven) return false

  const candidates = Array.isArray(question?.acceptedAnswers) && question.acceptedAnswers.length > 0
    ? question.acceptedAnswers
    : [question?.answer]

  // 1. Direct normalized string match (with or without trailing units / variable prefix)
  const strippedGiven = normGiven.replace(TRAILING_UNIT_RE, '').trim()
  for (const ans of candidates) {
    const normAns = normalizeMathsInput(ans)
    const strippedAns = normAns.replace(TRAILING_UNIT_RE, '').trim()
    if (normGiven === normAns || (strippedGiven && strippedGiven === strippedAns)) {
      return true
    }
  }

  // 2. Numeric equivalence for decimal / integer / percentage answers (e.g. "7.5" == "7.50"),
  //    but do NOT accept unsimplified fractions when the prompt asks for "simplest form" / "lowest terms"
  const requiresSimplestFraction = /simplest form|lowest terms|improper fraction|mixed number/i.test(
    String(question?.prompt || question?.question || '')
  )
  if (!requiresSimplestFraction) {
    const givenNum = parseNumericOrFraction(normGiven)
    if (givenNum !== null) {
      for (const ans of candidates) {
        const ansNum = parseNumericOrFraction(normalizeMathsInput(ans))
        if (ansNum !== null && Math.abs(givenNum - ansNum) < 1e-6) {
          return true
        }
      }
    }
  }

  return false
}
