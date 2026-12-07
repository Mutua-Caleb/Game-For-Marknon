/**
 * Staging Prototype Lesson Bank for the Admin-Only English Memory Lab.
 *
 * Includes:
 * 1. Featured Demo Lesson built around "impermeable" + 4 vivid GCSE vocabulary words
 *    and 2 concise, essay-grade paragraphs designed for neural-voice recall.
 * 2. Automatic adapters for all 5 existing UK Year 9–10 passages in ENGLISH_PASSAGES
 *    (grouped into 2-paragraph pairs so admins can test real curriculum content immediately).
 */

import { ENGLISH_PASSAGES } from './englishPassages.js'

export const FEATURED_MEMORY_DEMO = {
  id: 'demo_impermeable_coast',
  title: 'The Impermeable Cliff & The Storm',
  subtitle: 'Featured Staging Demo · Includes "impermeable" + 2 essay-grade paragraphs',
  badge: 'Featured Demo',
  level: 'GCSE Foundation → Essay Bridge',
  essayPrompt: {
    title: 'Imitation Mini-Essay: Describe a Moment of Quiet Resilience',
    instruction:
      'Borrow the rhythm of the two paragraphs you just memorized (open with a vivid setting, build pressure, finish with calm strength). Write 3–4 sentences describing a tough match, exam, or storm — using at least 3 of today’s vocabulary words.',
    structureTips: [
      'Sentence 1: Set the scene with a strong sensory detail (weather, sound, or atmosphere).',
      'Sentence 2: Introduce relentless pressure or a real obstacle.',
      'Sentence 3–4: Show how steady preparation or resilience holds firm.'
    ]
  },
  paragraphs: [
    {
      id: 'demo_p1',
      heading: 'Paragraph 1 · Standing Against the Tide',
      text: 'All night, the Atlantic storm drove relentless waves against the black basalt headland. Beneath the foam, the impermeable rock refused to yield, blocking every drop of salt water from seeping into the harbour wall. While wooden jetties splintered along the bay, the dark cliff stood resilient, absorbing each thunderous impact without cracking.'
    },
    {
      id: 'demo_p2',
      heading: 'Paragraph 2 · The Lesson in the Stone',
      text: 'At dawn, a young engineer walked the soaked quay with a meticulous notebook, measuring tiny lines of erosion along the older bricks. She knew that strength is rarely built in a single dramatic hour; instead, it grows quietly through patient, daily repair long before the next tempest arrives.'
    }
  ],
  vocab: [
    {
      id: 'demo_impermeable',
      word: 'impermeable',
      matchForms: ['impermeable'],
      pos: 'adjective',
      phonetic: 'im-PER-mee-uh-buhl',
      simpleDefinition: 'Not allowing liquid or gas to pass through.',
      plainClues: ['waterproof', 'sealed', 'impenetrable', 'watertight'],
      conceptGroups: [
        ['not', 'cannot', 'cant', 'never', 'no', 'blocks', 'stops', 'prevents', 'refuses', 'impossible'],
        ['liquid', 'water', 'fluid', 'gas', 'air', 'moisture', 'rain'],
        ['pass', 'go', 'get', 'enter', 'seep', 'soak', 'through', 'inside']
      ],
      everydaySentence: 'The hikers packed impermeable jackets so the mountain downpour could not soak their shirts.'
    },
    {
      id: 'demo_relentless',
      word: 'relentless',
      matchForms: ['relentless', 'relentlessly'],
      pos: 'adjective',
      phonetic: 'ri-LENT-luhs',
      simpleDefinition: 'Continuing steadily without stopping, weakening, or giving up.',
      plainClues: ['unstoppable', 'nonstop', 'constant', 'persistent'],
      conceptGroups: [
        ['continuing', 'continues', 'constant', 'nonstop', 'keeps', 'steady', 'steadily', 'unstoppable'],
        ['without', 'never', 'not', 'no'],
        ['stopping', 'stop', 'weakening', 'giving', 'quitting', 'pausing', 'easing']
      ],
      everydaySentence: 'Her relentless practice at the keyboard turned awkward sentences into smooth, confident paragraphs.'
    },
    {
      id: 'demo_resilient',
      word: 'resilient',
      matchForms: ['resilient', 'resilience'],
      pos: 'adjective',
      phonetic: 'ri-ZIL-yuhnt',
      simpleDefinition: 'Able to recover quickly or stay strong after hardship and pressure.',
      plainClues: ['tough', 'strong', 'adaptable', 'durable'],
      conceptGroups: [
        ['recover', 'bounce', 'stay', 'stand', 'strong', 'tough', 'withstand', 'endure'],
        ['quickly', 'firm', 'back', 'hardship', 'pressure', 'difficulty', 'setbacks', 'damage', 'problems']
      ],
      everydaySentence: 'Resilient learners treat every mistake as a clue rather than a reason to quit.'
    },
    {
      id: 'demo_meticulous',
      word: 'meticulous',
      matchForms: ['meticulous', 'meticulously'],
      pos: 'adjective',
      phonetic: 'muh-TIK-yoo-luhs',
      simpleDefinition: 'Showing great care and paying very close attention to every small detail.',
      plainClues: ['careful', 'thorough', 'precise', 'exact'],
      conceptGroups: [
        ['care', 'careful', 'thorough', 'precise', 'exact', 'attention', 'paying'],
        ['detail', 'details', 'small', 'little', 'every', 'accurate']
      ],
      everydaySentence: 'His meticulous planning helped him structure a clear three-paragraph essay under exam time.'
    },
    {
      id: 'demo_erosion',
      word: 'erosion',
      matchForms: ['erosion', 'erode', 'eroded'],
      pos: 'noun',
      phonetic: 'ih-ROH-zhuhn',
      simpleDefinition: 'The gradual wearing away of rock, soil, or strength over time.',
      plainClues: ['wearing away', 'decay', 'weathering', 'breakdown'],
      conceptGroups: [
        ['gradual', 'slow', 'slowly', 'over', 'time'],
        ['wearing', 'wear', 'worn', 'eating', 'breaking', 'washing', 'decay', 'away', 'down'],
        ['rock', 'soil', 'land', 'stone', 'surface', 'cliff', 'strength']
      ],
      everydaySentence: 'Centuries of wind and sea erosion carved dramatic arches into the coastal cliffs.'
    }
  ]
}

/**
 * Builds selectable lessons combining the Featured Demo + existing passages
 * sliced cleanly into 2-paragraph chunks for manageable memory sessions.
 */
export function buildStagingMemoryLessons() {
  const lessons = [FEATURED_MEMORY_DEMO]

  for (const passage of ENGLISH_PASSAGES) {
    // Take Paragraphs 1–2 as a compact 2-paragraph memory drill + its first 5 vocab words
    const firstTwo = passage.paragraphs.slice(0, 2)
    const relevantVocab = passage.vocab.filter(v => v.paragraphIndex <= 1)
    const vocabSlice = relevantVocab.length >= 4
      ? relevantVocab.slice(0, 5)
      : passage.vocab.slice(0, 5)

    lessons.push({
      id: `staging_${passage.id}`,
      title: passage.title,
      subtitle: `${passage.genre} · Paragraphs 1–2 (${passage.ukLevel})`,
      badge: 'Existing Passage',
      level: passage.ukLevel,
      allParagraphs: passage.paragraphs,
      paragraphs: firstTwo,
      vocab: vocabSlice,
      essayPrompt: {
        title: `Imitation Mini-Essay: Inspired by "${passage.title}"`,
        instruction:
          'Write a short 3–4 sentence paragraph inspired by the atmosphere and writing style you just reconstructed, naturally weaving in at least 3 of the vocabulary words below.',
        structureTips: [
          'Open with a vivid detail that grounds the reader in time and place.',
          'Use at least one complex sentence (starting with "While...", "Before...", or "Although...").',
          'Close with a memorable image or clear takeaway.'
        ]
      }
    })
  }

  return lessons
}
