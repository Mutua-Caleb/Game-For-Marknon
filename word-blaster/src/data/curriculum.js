/**
 * Central curriculum configuration, companion app endpoints, and feature flags.
 * Focus areas (3 compulsory daily subjects):
 *   - Maths: Full 240-question Galore Park CE 13+ Curriculum (Chapters 1–7)
 *   - English: Classic Literature & Stylus Pen Comprehension + Audio Vocab Studio
 *   - French: Guided Mixed Typing / Translation / Audio Dictation Curriculum (Ch. 2–6)
 */

export const FEATURE_FLAGS = {
  showLegacySubjects: false,
  showCat4: false,
  showChemistry: false,
  showLatin: false,
  showDrawingWriting: false,
  showSequenceAndDiagramModes: false,
  showSoroMathWarmup: true
}

export const EXTERNAL_COMPANION_APPS = {
  english: {
    id: 'english',
    subject: 'English',
    appName: 'LexiType Quest',
    subtitle: 'Touch Typing · Tier-2 Vocabulary · Reading Comprehension',
    url: 'https://mutua-caleb.github.io/Comprehension-Learning/',
    repo: 'Mutua-Caleb/Comprehension-Learning',
    route: '/reading',
    accent: '#1b9cfc',
    badge: 'Live English App'
  },
  french: {
    id: 'french',
    subject: 'French',
    appName: 'Clavier Français',
    subtitle: 'Type to Learn French · Native Audio · Verbs & Grammar',
    url: 'https://mutua-caleb.github.io/French-learning-Game/',
    repo: 'Mutua-Caleb/French-learning-Game',
    route: '/french',
    accent: '#0ea5a4',
    badge: 'Live French App'
  }
}

export const ACTIVE_REALMS = [
  {
    id: 'maths',
    subject: 'Maths',
    compulsory: true,
    title: 'CE 13+ & Year 7 Maths',
    shortTitle: 'Maths',
    kicker: 'Galore Park 9-Level Curriculum · 240 Exam Questions',
    description: 'Show every step of your working with your stylus pen on squared paper, then enter your final answer. Hit 80% mastery to automatically unlock the next chapter!',
    accent: '#1c88f5',
    accentSoft: '#e3f1ff',
    accentGlow: 'rgba(28, 136, 245, 0.18)',
    secondary: '#0ea5a4',
    directRoute: '/maths-forge',
    topics: [
      'Basic Skills & Mental',
      'Number & Fraction Ops',
      'Fractions, Decimals & %',
      'Ratio, Rounding & Std Form',
      'Algebra & Equations',
      'Sequences & Simultaneous',
      'Measurement, Area & Vol',
      'Geometry & Angles',
      'Stats, Prob & Puzzles'
    ],
    dailyGoalLabel: 'Complete 25 worked Maths questions (working + answer)'
  },
  {
    id: 'english',
    subject: 'English',
    compulsory: true,
    title: 'English · Classic Literature & Pen Studio',
    shortTitle: 'English',
    kicker: '10 Public Domain Classics (UK Year 7–8) · Stylus Pen',
    description: 'Read 8-paragraph witty classics with illuminated margin definitions, handwrite all 10 comprehension answers first, and then finish all 10 audio vocabulary words for parent review.',
    accent: '#12a16b',
    accentSoft: '#e3f9ef',
    accentGlow: 'rgba(18, 161, 107, 0.18)',
    secondary: '#1b9cfc',
    directRoute: '/reading',
    topics: [
      '8-Paragraph Classics',
      '10 Comprehension Qs',
      'Audio Vocab (Pen)',
      'Margin Vocab Cards'
    ],
    dailyGoalLabel: 'Complete 1 full passage (Read → 10 Comprehension → 10 Vocab)'
  },
  {
    id: 'french',
    subject: 'French',
    compulsory: true,
    title: 'French · Guided Curriculum (Ch. 2–6)',
    shortTitle: 'French',
    kicker: 'Typing · Translation · Audio Dictation · Spaced Review',
    description: 'Mixed 9-question rounds guide you through Typing, English → French Translation, and French Audio Dictation. Reach 80% mastery to lock a chapter and unlock the next, with automatic spaced review!',
    accent: '#0ea5a4',
    accentSoft: '#dff7f6',
    accentGlow: 'rgba(14, 165, 164, 0.18)',
    secondary: '#1c88f5',
    directRoute: '/french',
    topics: [
      'Typing & Audio',
      'EN → FR Translation',
      'French Dictation',
      '80% Auto-Advance'
    ],
    dailyGoalLabel: 'Complete 10-min focus session in Guided French'
  }
]

// Archived realms kept non-destructively so they can be re-enabled via FEATURE_FLAGS
export const ARCHIVED_REALMS = [
  {
    id: 'cat4',
    subject: 'CAT4',
    title: 'CAT4 Reasoning Vault',
    shortTitle: 'CAT4',
    kicker: 'Cognitive Abilities Test Prep',
    description: 'Verbal analogies, number series, SVG 3×3 figure matrices, and spatial paper-folding symmetry puzzles.',
    accent: '#6366f1',
    accentSoft: '#eef2ff',
    accentGlow: 'rgba(99, 102, 241, 0.18)',
    secondary: '#1c88f5',
    directRoute: '/topics?realm=cat4',
    topics: [
      'Verbal Reasoning',
      'Quantitative Reasoning',
      'Non-Verbal Reasoning',
      'Spatial Ability'
    ],
    dailyGoalLabel: 'Complete 10-min focus session in CAT4 Reasoning'
  }
]

export const LEGACY_SUBJECTS = [
  'CAT4',
  'Christian Religious Education',
  'Creative Arts',
  'Agriculture',
  'Social Studies'
]

export const LEGACY_TOPICS = {
  CAT4: ['Verbal Reasoning', 'Quantitative Reasoning', 'Non-Verbal Reasoning', 'Spatial Ability'],
  'Christian Religious Education': ['Old Testament', 'New Testament', 'Christian Living', 'The Church'],
  'Creative Arts': ['Drawing & Painting', 'Music', 'Drama', 'Crafts'],
  Agriculture: ['Crop Farming', 'Animal Husbandry', 'Soil Science', 'Farm Tools'],
  'Social Studies': ['Geography', 'History', 'Civics', 'Culture']
}

export const ACTIVE_SUBJECTS = ACTIVE_REALMS.map(r => r.subject)

export const ACTIVE_TOPICS = ACTIVE_REALMS.reduce((acc, realm) => {
  acc[realm.subject] = realm.topics
  return acc
}, {})

export const ALL_ADMIN_SUBJECTS = [
  ...ACTIVE_SUBJECTS,
  ...LEGACY_SUBJECTS
]

export const ALL_ADMIN_TOPICS = {
  ...ACTIVE_TOPICS,
  English: ['Vocabulary', 'Reading', 'Inference & Analysis', 'Grammar', 'Spelling'],
  ...LEGACY_TOPICS
}

export const PACE_MODES = [
  {
    id: 'standard',
    label: '1-Min Exam Pace',
    seconds: 60,
    description: 'Full-screen 60s per question — builds true exam composure'
  },
  {
    id: 'deep',
    label: 'Extended Working (90s)',
    seconds: 90,
    description: 'Extra thinking & working time for multi-step CE 13+ problems'
  },
  {
    id: 'exam',
    label: 'Rapid Recall (30s)',
    seconds: 30,
    description: 'High-tempo mental arithmetic and instant recall speed'
  }
]

export function getRealmById(id) {
  if (!id) return null
  return ACTIVE_REALMS.find(r => r.id === String(id).toLowerCase()) || null
}

export function getRealmBySubject(subject) {
  if (!subject) return null
  const normalized = String(subject).toLowerCase()
  return ACTIVE_REALMS.find(
    r => r.subject.toLowerCase() === normalized || r.id === normalized
  ) || null
}

export function getMasteryTier(percentage = 0) {
  const pct = Math.max(0, Math.min(100, Math.round(percentage)))
  if (pct >= 90) return { id: 'crown', label: 'Mastered', color: '#d97706' }
  if (pct >= 75) return { id: 'gold', label: 'Strong', color: '#12a16b' }
  if (pct >= 45) return { id: 'silver', label: 'Building', color: '#1c88f5' }
  if (pct > 0) return { id: 'bronze', label: 'Started', color: '#64748b' }
  return { id: 'unstarted', label: 'Not Started', color: '#94a3b8' }
}

export function getScholarRank(avgMastery = 0, sessionsCount = 0) {
  const score = avgMastery + Math.min(25, sessionsCount * 2)
  if (score >= 95) return { title: 'Grand Scholar', tier: 5 }
  if (score >= 75) return { title: 'Senior Fellow', tier: 4 }
  if (score >= 50) return { title: 'Honours Scholar', tier: 3 }
  if (score >= 25) return { title: 'Rising Scholar', tier: 2 }
  return { title: 'Apprentice Scholar', tier: 1 }
}

export function getDailyQuestStorageKey(learnerId) {
  const now = new Date()
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return `observatory-daily-quests-v1:${learnerId || 'guest'}:${dateStr}`
}

export function readDailyQuestProgress(learnerId) {
  try {
    const raw = localStorage.getItem(getDailyQuestStorageKey(learnerId))
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function recordDailyQuestAnswer(learnerId, subject, count = 1) {
  const realm = getRealmBySubject(subject)
  if (!realm) return
  try {
    const key = getDailyQuestStorageKey(learnerId)
    const current = readDailyQuestProgress(learnerId)
    current[realm.id] = (Number(current[realm.id]) || 0) + count
    localStorage.setItem(key, JSON.stringify(current))
  } catch {
    // Ignore storage errors in restricted environments
  }
}
