import { ACTIVE_SUBJECTS, ACTIVE_TOPICS } from './curriculum'
import { buildMathsWordBlasterQuestions } from './ceMathsCurriculum'

/**
 * Built-in question bank for Word Blaster's timed focus stage & Admin Question Bank:
 * - Maths: Full 240-question Galore Park Common Entrance 13+ curriculum (Chapters 1–7)
 * - CAT4: Verbal, Quantitative, Non-Verbal, and Spatial Reasoning drills
 *
 * Note: English and French load directly into their dedicated Typing.com companion apps:
 *   - English -> https://mutua-caleb.github.io/Comprehension-Learning/ (LexiType Quest)
 *   - French  -> https://mutua-caleb.github.io/French-learning-Game/   (Clavier Français)
 */

const CAT4_STARTER_QUESTIONS = [
  // CAT4 — Verbal Reasoning
  {
    id: 'cat4_vr_001',
    subject: 'CAT4',
    topic: 'Verbal Reasoning',
    question: 'Architect is to Blueprint as Composer is to ___:',
    answer: 'score',
    type: 'multiple',
    options: ['Orchestra', 'Score', 'Violin', 'Concert'],
    hint: 'An architect creates a blueprint; a composer writes a musical ___.',
    image: null
  },
  {
    id: 'cat4_vr_002',
    subject: 'CAT4',
    topic: 'Verbal Reasoning',
    question: 'Which word belongs in the same group as: Oak, Birch, Willow?',
    answer: 'sycamore',
    type: 'multiple',
    options: ['Fern', 'Sycamore', 'Moss', 'Ivy'],
    hint: 'All three are deciduous trees.',
    image: null
  },
  {
    id: 'cat4_vr_003',
    subject: 'CAT4',
    topic: 'Verbal Reasoning',
    question: 'Telescope is to Distant as Microscope is to ___:',
    answer: 'minute',
    type: 'multiple',
    options: ['Laboratory', 'Minute', 'Glass', 'Bright'],
    hint: 'Minute (my-NYOOT) means extremely tiny.',
    image: null
  },
  {
    id: 'cat4_vr_004',
    subject: 'CAT4',
    topic: 'Verbal Reasoning',
    question: 'Which word is the odd one out: Compass, Protractor, Ruler, Essay?',
    answer: 'essay',
    type: 'multiple',
    options: ['Compass', 'Protractor', 'Ruler', 'Essay'],
    hint: 'Three are geometric measuring instruments.',
    image: null
  },
  {
    id: 'cat4_vr_005',
    subject: 'CAT4',
    topic: 'Verbal Reasoning',
    question: 'Drought is to Rain as Famine is to ___:',
    answer: 'food',
    type: 'text',
    options: null,
    hint: 'A drought is an extreme lack of rain.',
    image: null
  },

  // CAT4 — Quantitative Reasoning
  {
    id: 'cat4_qr_001',
    subject: 'CAT4',
    topic: 'Quantitative Reasoning',
    question: 'Find the next number in the series: 3, 7, 15, 31, ___',
    answer: '63',
    type: 'text',
    options: null,
    hint: 'Look at how each term doubles and adds 1 (or check the differences: +4, +8, +16).',
    image: null
  },
  {
    id: 'cat4_qr_002',
    subject: 'CAT4',
    topic: 'Quantitative Reasoning',
    question: 'Number Analogy: [4 → 12], [7 → 21], [9 → ?]',
    answer: '27',
    type: 'text',
    options: null,
    hint: 'Find the single rule linking the first number to the second.',
    image: null
  },
  {
    id: 'cat4_qr_003',
    subject: 'CAT4',
    topic: 'Quantitative Reasoning',
    question: 'Find the next number in the series: 2, 6, 12, 20, 30, ___',
    answer: '42',
    type: 'multiple',
    options: ['38', '40', '42', '44'],
    hint: 'Differences increase by 2 each step: +4, +6, +8, +10…',
    image: null
  },
  {
    id: 'cat4_qr_004',
    subject: 'CAT4',
    topic: 'Quantitative Reasoning',
    question: 'Number Analogy: [5 → 26], [3 → 10], [6 → ?]',
    answer: '37',
    type: 'multiple',
    options: ['35', '36', '37', '42'],
    hint: 'Square the number, then add 1.',
    image: null
  },

  // CAT4 — Non-Verbal & Spatial Logic
  {
    id: 'cat4_nvr_001',
    subject: 'CAT4',
    topic: 'Non-Verbal Reasoning',
    question: 'A sequence of polygons goes: Triangle (3), Square (4), Pentagon (5), Hexagon (6). How many sides does the 6th shape have?',
    answer: '8',
    type: 'text',
    options: null,
    hint: '5th is heptagon (7), 6th is octagon.',
    image: null
  },
  {
    id: 'cat4_nvr_002',
    subject: 'CAT4',
    topic: 'Non-Verbal Reasoning',
    question: 'A clock hand points North and rotates 90° clockwise each step. Where does it point after 3 steps?',
    answer: 'west',
    type: 'multiple',
    options: ['North', 'East', 'South', 'West'],
    hint: 'N → E → S → W.',
    image: null
  },
  {
    id: 'cat4_sp_001',
    subject: 'CAT4',
    topic: 'Spatial Ability',
    question: 'A square sheet of paper is folded in half vertically, then folded in half horizontally, and 1 hole is punched in the centre. How many holes appear when unfolded?',
    answer: '4',
    type: 'multiple',
    options: ['1', '2', '4', '8'],
    hint: 'Two folds create 2 × 2 = 4 layers of paper.',
    image: null
  },
  {
    id: 'cat4_sp_002',
    subject: 'CAT4',
    topic: 'Spatial Ability',
    question: 'If you view a 3D cylinder directly from above (plan view), what 2D shape do you see?',
    answer: 'circle',
    type: 'multiple',
    options: ['Rectangle', 'Circle', 'Triangle', 'Oval'],
    hint: 'Imagine looking straight down at a tin can.',
    image: null
  }
]

export const defaultQuestions = [
  ...buildMathsWordBlasterQuestions(),
  ...CAT4_STARTER_QUESTIONS
]

export const subjects = ACTIVE_SUBJECTS
export const topics = ACTIVE_TOPICS
