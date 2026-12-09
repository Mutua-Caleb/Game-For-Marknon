/**
 * Staging English Studio v2 — Complete 10-Passage UK 13+ Copyright-Free Dataset
 *
 * - 10 passages total (strictly 8 paragraphs each — 80 paragraphs total)
 * - 10 illuminated margin vocabulary words per passage (100 words total)
 * - 6 exam-grade written comprehension questions per passage (60 questions total)
 *   with detailed mark schemes & model answers for batched Gemini AI marking.
 * - ZERO MCQs: Stage 1 (Illuminated Read & Margin Vocab) -> Stage 2 (Listen & Recall
 *   Word Meanings from Memory) -> Stage 3 (Typed Comprehension + Gemini AI Marking).
 */

import { ENGLISH_PASSAGES_BANK_A } from './englishPassagesBankA.js'
import { ENGLISH_PASSAGES_BANK_B } from './englishPassagesBankB.js'
import { STAGING_ENGLISH_BANK_C } from './stagingEnglishBankC.js'
import { STAGING_ENGLISH_BANK_D } from './stagingEnglishBankD.js'

// Clean 8th paragraphs for Bank B passages (which originally had 7 paragraphs)
const EXTRA_EIGHTH_PARAGRAPHS = {
  eng_cairngorm_plateau: {
    id: 'cg_p8',
    heading: '8. Morning Over the Glen',
    text: 'At first light we unlatched the stout wooden door to find the gale blown out and the plateau gleaming under a pale Highland sunrise. Far below, the winding ribbon of the glen looked deceptively gentle now that the whiteout had cleared, yet every footstep crunching homeward felt lighter and wiser. Before leaving the shelter, we swept the stone hearth, stacked fresh kindling beside the grate for the next traveller, and wrote a brief, grateful entry in the weathered bothy book.'
  },
  eng_myth_of_attention: {
    id: 'ma_p8',
    heading: '8. Reclaiming Tomorrow’s Thinkers',
    text: 'Ultimately, the habits we practise in our teenage years quietly sculpt the minds we carry into adulthood. A generation that learns to close the extra tabs, read patiently from start to finish, and wrestle with difficult ideas without reaching for an instant distraction will not merely perform better in examinations—it will think more deeply, write more persuasively, and live with greater calm. Attention is the rarest currency of the twenty-first century, and spending it deliberately is a skill anyone can start training tonight.'
  }
}

// Written comprehension questions + mark schemes for the 5 passages from Banks A & B
const COMPREHENSION_BY_PASSAGE = {
  eng_yorkshire_crossing: [
    {
      id: 'yk_q1',
      skill: 'Retrieval',
      paragraphRef: 'Paragraph 1',
      maxMarks: 2,
      question: 'Why was Callum walking down the coastal lane to St Jude’s Crossing in the middle of a storm?',
      markScheme: [
        'He was carrying a replacement brass lamp / spare lantern in a canvas satchel for St Jude’s signal box.'
      ],
      modelAnswer: 'Callum braved the storm to deliver a replacement brass storm lamp in his canvas satchel to Mr Hargreaves at St Jude’s signal box.'
    },
    {
      id: 'yk_q2',
      skill: 'Character & Inference',
      paragraphRef: 'Paragraph 3',
      maxMarks: 2,
      question: 'Give two details from Paragraph 3 that suggest Mr Hargreaves is a careful, experienced railwayman.',
      markScheme: [
        'Described as a “meticulous retired railwayman” with a neat open logbook.',
        'The tall steel levers are “polished bright by decades of gloved palms”, showing long, dedicated service.'
      ],
      modelAnswer: 'His neat, open logbook shows he is meticulous and disciplined, while the steel levers “polished bright by decades of gloved palms” reveal years of steady, reliable service.'
    },
    {
      id: 'yk_q3',
      skill: 'Retrieval & Sequence',
      paragraphRef: 'Paragraphs 4–5',
      maxMarks: 3,
      question: 'What early warning signs alerted Mr Hargreaves to danger, and what did he and Callum discover outside on the embankment?',
      markScheme: [
        'Warning signs: a dull, uneven rumble through the floorboards, a metallic ping from the telegraph bell, and an ominous rattle along the iron signal wires.',
        'Discovery: a swollen culvert had burst, flooding the sleeper beds and causing the ground beneath the outer rail to slump precariously towards the cliff drop.'
      ],
      modelAnswer: 'A dull rumble shook the floorboards, followed by a telegraph ping and an ominous rattle in the signal wires. Outside, they saw a burst culvert pouring brown water over the sleepers and washing away the ground beneath the outer rail.'
    },
    {
      id: 'yk_q4',
      skill: 'Retrieval & Detail',
      paragraphRef: 'Paragraph 6',
      maxMarks: 2,
      question: 'Why could Mr Hargreaves not simply telephone the next station to warn them about the broken line?',
      markScheme: [
        'The storm had snapped the overhead telephone line.',
        'He only had manual semaphore levers and emergency detonators left.'
      ],
      modelAnswer: 'The gale had snapped the overhead telephone wire, leaving Hargreaves completely cut off from the next station with only manual semaphore levers and emergency detonators.'
    },
    {
      id: 'yk_q5',
      skill: 'Language Analysis',
      paragraphRef: 'Paragraph 7',
      maxMarks: 3,
      question: 'How does the writer create urgency and physical struggle in Paragraph 7? Support your answer with two short quotations.',
      markScheme: [
        'Physical resistance: “rust-stiff pulleys groaned” and “refusing at first to budge” personify the mechanism fighting back.',
        'Urgent teamwork verbs: Hargreaves “threw his full weight” and Callum “lunged forward” until it locked with a “resonant clang”.',
        'Visual climax: the lens shifts from emerald to a “fierce crimson glow”.'
      ],
      modelAnswer: 'The writer personifies the machinery as “rust-stiff pulleys groaned” and resisted, while urgent action verbs like “threw his full weight” and “lunged forward” show the desperate teamwork needed before the lever locks with a “resonant clang” and turns the signal to a “fierce crimson glow”.'
    },
    {
      id: 'yk_q6',
      skill: 'Inference & Tone',
      paragraphRef: 'Paragraph 8',
      maxMarks: 2,
      question: 'Why do Callum and Mr Hargreaves stand in silence at the end of Paragraph 8 instead of cheering?',
      markScheme: [
        'They are stunned/overwhelmed by how close the express came to disaster (halting just 30 metres short).',
        'The quiet reflects deep relief, exhaustion, and solemn gratitude.'
      ],
      modelAnswer: 'Stopping the express barely thirty metres from the washed-out ledge leaves them shaken and deeply relieved; their silence captures quiet awe and gratitude that disaster was averted.'
    }
  ],

  eng_lost_rivers_london: [
    {
      id: 'lr_q1',
      skill: 'Retrieval',
      paragraphRef: 'Paragraph 2',
      maxMarks: 2,
      question: 'How were the Walbrook and the Fleet useful to Roman and historic Londoners, and how can we still spot their memory today?',
      markScheme: [
        'Walbrook powered grain mills and supplied fresh water; the Fleet was a navigable creek for barges unloading timber, coal, and stone.',
        'Their names survive in London street and area names (Fleet Street, Holborn, Bayswater, Tyburn).'
      ],
      modelAnswer: 'The Walbrook powered grain mills and provided clean water while the Fleet carried barges laden with timber, coal, and stone. Today their memory lives on in familiar street names like Fleet Street, Holborn, and Bayswater.'
    },
    {
      id: 'lr_q2',
      skill: 'Cause & Effect',
      paragraphRef: 'Paragraph 3',
      maxMarks: 2,
      question: 'Why did nineteenth-century Londoners plead with Parliament to bury the city’s open streams?',
      markScheme: [
        'Rapid population growth, tanneries, slaughterhouses, and tenements dumped waste into them.',
        'They turned into stagnant, foul-smelling ditches whose summer stench became unbearable.'
      ],
      modelAnswer: 'As London expanded rapidly, tanneries, slaughterhouses, and crowded tenements dumped waste into the streams until they became stagnant ditches with an unbearable summer stench.'
    },
    {
      id: 'lr_q3',
      skill: 'Retrieval',
      paragraphRef: 'Paragraph 5',
      maxMarks: 2,
      question: 'Where can modern commuters actually see one of London’s buried rivers, and what does it look like?',
      markScheme: [
        'At Sloane Square Underground station (District line platforms).',
        'The River Westbourne flows overhead inside a massive dark green riveted iron pipe.'
      ],
      modelAnswer: 'At Sloane Square Underground station, passengers can look up above the District line platforms to see the River Westbourne flowing inside a huge dark green riveted iron pipe.'
    },
    {
      id: 'lr_q4',
      skill: 'Language Analysis',
      paragraphRef: 'Paragraph 6',
      maxMarks: 3,
      question: 'How does the writer make the underground brick tunnels feel both grand and unsettling in Paragraph 6?',
      markScheme: [
        'Grandeur: metaphor “echoing cathedrals of red masonry” with pale lime stalactites.',
        'Unsettling mood: words like “eerie and cavernous” and the reflection on “how thin the crust of a modern city really is”.'
      ],
      modelAnswer: 'Calling the vaults “echoing cathedrals of red masonry” gives them solemn grandeur, while adjectives like “eerie and cavernous” and the unsettling reminder of “how thin the crust of a modern city really is” create an atmospheric chill.'
    },
    {
      id: 'lr_q5',
      skill: 'Explanation',
      paragraphRef: 'Paragraph 7',
      maxMarks: 2,
      question: 'Why do Victorian brick culverts now create a modern flash-flood dilemma?',
      markScheme: [
        'Heavy cloudbursts run rapidly off impermeable concrete pavements instead of soaking into soil.',
        'This sudden surge overwhelms ancient brick pipes that were engineered for a much smaller city.'
      ],
      modelAnswer: 'Impermeable concrete pavements prevent heavy rain from soaking into the earth, sending sudden torrents into ancient brick pipes designed for a smaller Victorian city and triggering flash floods.'
    },
    {
      id: 'lr_q6',
      skill: 'Vocabulary & Synthesis',
      paragraphRef: 'Paragraph 8',
      maxMarks: 3,
      question: 'What is “daylighting”, and what positive changes happen when councils practise it?',
      markScheme: [
        'Daylighting means breaking open underground concrete culverts so buried streams can flow in the open air through parks again.',
        'Positive changes: willows and reed beds return, wildlife such as dragonflies, kingfishers, and moorhens quickly appear, and urban life coexists with nature.'
      ],
      modelAnswer: '“Daylighting” is breaking open buried concrete culverts so hidden streams flow under open skies in parks again. Once restored, willows and reeds grow back and attract wildlife such as dragonflies, kingfishers, and moorhens.'
    }
  ],

  eng_greenwich_astrolabe: [
    {
      id: 'ga_q1',
      skill: 'Retrieval',
      paragraphRef: 'Paragraphs 2–3',
      maxMarks: 2,
      question: 'What made the 1874 Aurora logbook stand out from the other ledgers, and what pattern did Tariq spot?',
      markScheme: [
        'Tiny cryptic numbers written in faint sepia ink in the September margins that were not compass bearings.',
        'Tariq noticed each trio of numbers appeared beneath dates of a lunar eclipse or brass chronometer adjustment.'
      ],
      modelAnswer: 'Unlike ordinary cargo columns, the Aurora’s ledger had tiny cryptic sepia numbers in the margins. Tariq noticed every trio of digits sat beneath dates when the crew sighted a lunar eclipse or adjusted their chronometer.'
    },
    {
      id: 'ga_q2',
      skill: 'Inference',
      paragraphRef: 'Paragraph 5',
      maxMarks: 2,
      question: 'How does Hannah’s sudden hypothesis in Paragraph 5 solve the mystery of the margin numbers?',
      markScheme: [
        'She realises the numbers are not ocean coordinates, but degree settings for the three rotating rings/pointers on the brass astrolabe.',
        'Aligning them to 42, 118, and 7 triggers a hidden mechanical notch.'
      ],
      modelAnswer: 'Hannah deduces that the numbers are not sea coordinates at all, but combination settings for the three dials on the brass astrolabe—which unlocks a hidden spring when Tariq aligns them.'
    },
    {
      id: 'ga_q3',
      skill: 'Retrieval & Detail',
      paragraphRef: 'Paragraphs 6–7',
      maxMarks: 3,
      question: 'What was concealed inside the astrolabe, why had it survived so well, and what story did it tell?',
      markScheme: [
        'A tightly folded square of oiled silk drawn with a detailed chart of an unmapped island bay.',
        'Survived cleanly because the oiled silk and sealed compartment protected it from dampness for over 150 years.',
        'It showed an unmapped cove with fresh water and anchorage that had sheltered 24 stranded sailors during an Atlantic squall.'
      ],
      modelAnswer: 'Inside lay a folded oiled-silk chart preserved from dampness for over 150 years. It mapped a secret cove with freshwater springs and anchorage depths where twenty-four stranded sailors had sheltered during an Atlantic squall.'
    },
    {
      id: 'ga_q4',
      skill: 'Language Analysis',
      paragraphRef: 'Paragraph 4',
      maxMarks: 2,
      question: 'What contrast does the writer highlight when describing the brass astrolabe in Paragraph 4?',
      markScheme: [
        'Outside it looks old, “darkened and tarnished by a century of sea air”.',
        'Yet mechanically it still works beautifully, turning “with a silky whisper”—showing enduring craftsmanship.'
      ],
      modelAnswer: 'Although its outer brass is “darkened and tarnished by a century of sea air”, its inner ring still turns “with a silky whisper”, contrasting its weathered age with exquisite, lasting craftsmanship.'
    },
    {
      id: 'ga_q5',
      skill: 'Character & Theme',
      paragraphRef: 'Paragraph 8',
      maxMarks: 3,
      question: 'What does the archivist mean by saying “People imagine archives are full of dead dust, yet patience always rewards the curious”?',
      markScheme: [
        'Many people think historical records are boring, lifeless, or irrelevant.',
        'In reality, careful, curious investigation brings forgotten human stories and ingenuity back to life—just as Tariq and Hannah did.'
      ],
      modelAnswer: 'The archivist is pushing back against the stereotype that history archives are dull and lifeless. As Tariq and Hannah proved, patient curiosity uncovers real human courage and ingenuity hidden inside ordinary-looking records.'
    },
    {
      id: 'ga_q6',
      skill: 'Vocabulary in Context',
      paragraphRef: 'Paragraph 6',
      maxMarks: 2,
      question: 'Why is “almost imperceptible shudder” an effective phrase for the moment the lock opens?',
      markScheme: [
        '“Imperceptible” stresses how subtle, tiny, and finely engineered the secret mechanism was—easy to miss if not handled gently.',
        '“Shudder” builds quiet suspense just before the compartment pops open.'
      ],
      modelAnswer: 'The phrase captures both the delicate precision of the Victorian spring-lock—so subtle it is barely felt—and the quiet thrill of suspense as the hidden compartment finally gives way.'
    }
  ],

  eng_cairngorm_plateau: [
    {
      id: 'cg_q1',
      skill: 'Inference',
      paragraphRef: 'Paragraphs 1–2',
      maxMarks: 3,
      question: 'Why is a mountain whiteout described as so dangerous even on a gentle slope? Give two reasons from the passage.',
      markScheme: [
        'Ground and sky merge completely so senses become unreliable without rock or shadow to anchor vision.',
        'A steep cornice / drop can hide just three paces ahead.',
        'Instinct tempts hikers to rush downhill blindly, which leads swiftly to catastrophe.'
      ],
      modelAnswer: 'In a whiteout, ground and sky merge so completely that you lose all depth perception; a deadly cornice can sit three paces ahead unseen, while panic tempts hikers to hurry blindly downhill towards disaster.'
    },
    {
      id: 'cg_q2',
      skill: 'Retrieval & Process',
      paragraphRef: 'Paragraphs 3–4',
      maxMarks: 3,
      question: 'Explain the disciplined navigation method the three hikers used to cross the plateau safely.',
      markScheme: [
        'Took a precise compass bearing from the laminated map.',
        'Counted exact double-paces to track distance accurately.',
        'Worked as a coordinated team (e.g. leapfrogging / checking bearings regularly rather than guessing).'
      ],
      modelAnswer: 'Instead of guessing by eye, they took an exact compass bearing from their map, counted paces methodically to measure distance, and paused regularly to re-verify their direction as a team.'
    },
    {
      id: 'cg_q3',
      skill: 'Retrieval & Detail',
      paragraphRef: 'Paragraph 5',
      maxMarks: 2,
      question: 'How did the hikers stop cold and exhaustion from making them careless during the forty-minute trek?',
      markScheme: [
        'Paused for thirty seconds whenever exhaustion crept in.',
        'Shared warm blackcurrant squash from a flask and rechecked their compass bearing.'
      ],
      modelAnswer: 'Whenever fatigue tempted them to lose focus, they stopped for thirty seconds, drank warm blackcurrant squash from a flask, and double-checked their compass bearing.'
    },
    {
      id: 'cg_q4',
      skill: 'Language Analysis',
      paragraphRef: 'Paragraph 6',
      maxMarks: 2,
      question: 'How does the writer convey the sudden relief of spotting the bothy in Paragraph 6?',
      markScheme: [
        'Timing: mist thins “for half a heartbeat” right at their final fifty paces, making the sighting dramatic.',
        'Contrast between the “howling roar” / “colourless slope” outside and the “stout wooden door”, “shelter and quiet stillness” inside.'
      ],
      modelAnswer: 'Having the mist part “for half a heartbeat” makes the dark silhouette feel almost miraculous, and contrasting the “howling roar” outside with the “shelter and quiet stillness” inside powerfully conveys their relief.'
    },
    {
      id: 'cg_q5',
      skill: 'Theme & Evaluation',
      paragraphRef: 'Paragraph 7',
      maxMarks: 3,
      question: 'What does the narrator mean by saying “real courage in the mountains is rarely loud or reckless, but quiet, methodical, and deeply respectful”?',
      markScheme: [
        'True bravery is not showing off or charging blindly into danger.',
        'It means staying calm under pressure, following careful navigation steps, and respecting the power of nature.'
      ],
      modelAnswer: 'The narrator contrasts foolish bravado with true courage: surviving a hostile ridge requires calm discipline, methodical navigation, and humble respect for nature rather than loud recklessness.'
    },
    {
      id: 'cg_q6',
      skill: 'Character & Detail',
      paragraphRef: 'Paragraph 8',
      maxMarks: 2,
      question: 'What do the hikers’ final actions before leaving the bothy in Paragraph 8 show about their attitude towards other mountaineers?',
      markScheme: [
        'Sweeping the hearth, stacking fresh kindling, and signing the bothy book show kindness, gratitude, and responsibility.',
        'They care about keeping the refuge ready for the next traveller who may need shelter.'
      ],
      modelAnswer: 'Sweeping the hearth and stacking fresh kindling before leaving shows gratitude and quiet solidarity—they want to make sure the next weary traveller finds the same warmth and safety.'
    }
  ],

  eng_myth_of_attention: [
    {
      id: 'ma_q1',
      skill: 'Language Analysis',
      paragraphRef: 'Paragraph 1',
      maxMarks: 2,
      question: 'Why does the writer describe people checking phones in a bus queue as “the exact same choreography”?',
      markScheme: [
        '“Choreography” makes the habit sound synchronised, rehearsed, and robotic—as if everyone is obeying the same invisible script.',
        'Highlights how automatic and widespread the five-second reflex has become.'
      ],
      modelAnswer: 'Calling it “choreography” makes the crowd look synchronised and almost robotic, highlighting how automatically everyone reaches for a glowing screen the moment a few quiet seconds appear.'
    },
    {
      id: 'ma_q2',
      skill: 'Retrieval & Fairness',
      paragraphRef: 'Paragraph 2',
      maxMarks: 2,
      question: 'Why does the writer argue it is unfair to blame teenagers alone for shorter concentration spans?',
      markScheme: [
        'Teams of behavioural designers deliberately engineer infinite feeds to keep users hooked.',
        'Features like auto-play clips, red notification badges, and unpredictable rewards make closing apps feel uncomfortable.'
      ],
      modelAnswer: 'The writer points out that professional behavioural designers deliberately build auto-playing clips, red badges, and unpredictable rewards to fracture attention and make closing an app feel uncomfortable.'
    },
    {
      id: 'ma_q3',
      skill: 'Explanation',
      paragraphRef: 'Paragraph 3',
      maxMarks: 2,
      question: 'According to cognitive scientists in Paragraph 3, what is really happening when we think we are “multitasking” during revision?',
      markScheme: [
        'The brain is not focusing deeply on two demanding tasks at once.',
        'Instead it switches rapidly back and forth, paying a steep “cognitive tax” every time it jumps.'
      ],
      modelAnswer: 'Rather than doing two demanding tasks simultaneously, the brain rapidly flips back and forth between them, losing efficiency and paying a heavy “cognitive tax” with every switch.'
    },
    {
      id: 'ma_q4',
      skill: 'Inference & Argument',
      paragraphRef: 'Paragraph 5',
      maxMarks: 3,
      question: 'Why does the writer defend boredom as valuable rather than something to cure immediately?',
      markScheme: [
        'When there is nothing immediate to click, the brain’s daydreaming network switches on.',
        'It connects distant memories, ideas, and original questions—historians link many novels and inventions to unhurried, unscheduled moments.'
      ],
      modelAnswer: 'Boredom activates the brain’s daydreaming network, allowing it to link distant memories and spark original questions. As historians observe, many great novels and inventions grew out of quiet, unscheduled moments.'
    },
    {
      id: 'ma_q5',
      skill: 'Retrieval & Balance',
      paragraphRef: 'Paragraph 6',
      maxMarks: 3,
      question: 'How does the writer avoid sounding anti-technology in Paragraph 6, and what practical habits do they recommend?',
      markScheme: [
        'Clarifies we don’t need to smash phones or live like monks—digital tools are great when we stay “pilots rather than passengers”.',
        'Practical habits (any two): leaving the phone in another room during homework, silencing trivial alerts, protecting 20 minutes daily for reading.'
      ],
      modelAnswer: 'The writer praises digital tools when we remain “pilots rather than passengers” rather than banning phones completely, suggesting simple habits like leaving the phone in another room during homework, muting trivial alerts, and reading for twenty minutes daily.'
    },
    {
      id: 'ma_q6',
      skill: 'Persuasive Language',
      paragraphRef: 'Paragraphs 7–8',
      maxMarks: 3,
      question: 'Examine the final metaphors “the author of your own mind” and “attention is the rarest currency”. How do they persuade a 13+ reader?',
      markScheme: [
        '“Author of your own mind” appeals to independence, agency, and pride—teenagers want control over their own thinking.',
        '“Rarest currency” frames focus as precious wealth that companies are trying to take, motivating readers to guard and spend it deliberately.'
      ],
      modelAnswer: 'Calling focus “the rarest currency” makes attention feel like valuable treasure worth guarding, while promising readers they can remain “the author of your own mind” appeals directly to a teenager’s desire for independence and self-control.'
    }
  ]
}

function upgradeExistingPassage(passage) {
  const extraPara = EXTRA_EIGHTH_PARAGRAPHS[passage.id]
  const paragraphs = extraPara && passage.paragraphs.length === 7
    ? [...passage.paragraphs, extraPara]
    : passage.paragraphs

  return {
    ...passage,
    ukLevel: 'UK 13+ · Year 9',
    paragraphs,
    comprehension: COMPREHENSION_BY_PASSAGE[passage.id] || []
  }
}

export const STAGING_ENGLISH_PASSAGES = [
  ...ENGLISH_PASSAGES_BANK_A.map(upgradeExistingPassage),
  ...ENGLISH_PASSAGES_BANK_B.map(upgradeExistingPassage),
  ...STAGING_ENGLISH_BANK_C,
  ...STAGING_ENGLISH_BANK_D
]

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
    // Ignore quota errors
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
