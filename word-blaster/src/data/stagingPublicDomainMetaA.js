/**
 * Metadata, illuminated Year 7–8 vocabulary cards, and written comprehension questions
 * for Public Domain Passages 1–5 (texts loaded verbatim from publicDomainTexts.json).
 */

export const PUBLIC_DOMAIN_META_A = [
  // 1. JEROME K. JEROME — THREE MEN IN A BOAT (1889)
  {
    id: 'pd_uncle_podger',
    title: 'Uncle Podger Hangs a Picture',
    author: 'Jerome K. Jerome',
    sourceBook: 'Three Men in a Boat (Chapter III, 1889)',
    subtitle: 'One simple picture frame, seven exhausted helpers, a smashed thumb, and a midnight disaster',
    genre: 'Classic British Comedy',
    ukLevel: 'UK Year 7–8 · Age 12–13',
    copyrightNotice: 'Public Domain (Project Gutenberg #308)',
    readingTimeMin: 5,
    accent: '#0e84e0',
    accentSoft: '#e0f2fe',
    contextBrief:
      'From Jerome K. Jerome’s beloved 1889 British comic masterpiece Three Men in a Boat (public domain), this famous episode captures how one boastful uncle turns hanging a single picture into household chaos.',
    bigPictureSummary:
      'Insisting “Oh, you leave that to me,” Uncle Podger recruits the entire family to hang one picture—dropping the glass, sitting on his own coat, crashing onto the piano, smashing his thumb, and proudly admiring a crooked mess at midnight.',
    vocab: [
      {
        id: 'up_commotion',
        word: 'commotion',
        matchForms: ['commotion'],
        paragraphIndex: 0,
        side: 'left',
        pos: 'noun',
        phonetic: 'kuh-MOH-shuhn',
        simpleDefinition: 'A noisy, chaotic fuss full of bustling movement and confusion.',
        plainClues: ['uproar', 'fuss', 'racket'],
        everydaySentence: 'A squirrel dashing through the classroom caused an instant commotion.'
      },
      {
        id: 'up_undertook',
        word: 'undertook',
        matchForms: ['undertook'],
        paragraphIndex: 0,
        side: 'right',
        pos: 'verb',
        phonetic: 'un-duh-TOOK',
        simpleDefinition: 'Agreed to take charge of and carry out a particular job or challenge.',
        plainClues: ['took on', 'tackled', 'started'],
        everydaySentence: 'Sam undertook the tricky job of repairing the wobbly bicycle chain.'
      },
      {
        id: 'up_hinder',
        word: 'hinder',
        matchForms: ['hinder'],
        paragraphIndex: 1,
        side: 'left',
        pos: 'verb',
        phonetic: 'HIN-duh',
        simpleDefinition: 'To get in the way of others and make a task slower or harder.',
        plainClues: ['get in the way', 'obstruct', 'slow down'],
        everydaySentence: 'Our enthusiastic puppy tried to help with gardening but mostly managed to hinder us.'
      },
      {
        id: 'up_charwoman',
        word: 'charwoman',
        matchForms: ['charwoman'],
        paragraphIndex: 2,
        side: 'right',
        pos: 'noun',
        phonetic: 'CHAR-wum-uhn',
        simpleDefinition: 'An older British term for a woman hired to do household cleaning.',
        plainClues: ['cleaner', 'housekeeper', 'domestic helper'],
        everydaySentence: 'In Victorian London, a charwoman often arrived early to scrub the front steps.'
      },
      {
        id: 'up_grovel',
        word: 'grovel',
        matchForms: ['grovel'],
        paragraphIndex: 3,
        side: 'left',
        pos: 'verb',
        phonetic: 'GROV-uhl',
        simpleDefinition: 'To crawl low on your hands and knees, searching humbly along the floor.',
        plainClues: ['crawl about', 'scramble on knees', 'hunt low'],
        everydaySentence: 'We all had to grovel under the dining table to rescue the missing chess pawn.'
      },
      {
        id: 'up_gaping',
        word: 'gaping',
        matchForms: ['gaping'],
        paragraphIndex: 3,
        side: 'right',
        pos: 'verb',
        phonetic: 'GAY-ping',
        simpleDefinition: 'Staring blankly with your mouth wide open in stunned confusion.',
        plainClues: ['staring blankly', 'gawping', 'looking stunned'],
        everydaySentence: 'Half the street stood gaping as the runaway wheelbarrow rolled downhill.'
      },
      {
        id: 'up_sneer',
        word: 'sneer',
        matchForms: ['sneer'],
        paragraphIndex: 5,
        side: 'left',
        pos: 'verb',
        phonetic: 'SNEER',
        simpleDefinition: 'To smile or speak in a smug, mocking way that looks down on someone else.',
        plainClues: ['mock', 'scoff', 'jeer smugly'],
        everydaySentence: 'It is unkind to sneer at a teammate when they miss a tricky penalty.'
      },
      {
        id: 'up_critical',
        word: 'critical',
        matchForms: ['critical'],
        paragraphIndex: 5,
        side: 'right',
        pos: 'adjective',
        phonetic: 'KRIT-ih-kuhl',
        simpleDefinition: 'The exact, decisive, make-or-break moment when everything hangs in the balance.',
        plainClues: ['crucial', 'decisive', 'make-or-break'],
        everydaySentence: 'At the critical moment of the relay race, she passed the baton cleanly.'
      },
      {
        id: 'up_precipitated',
        word: 'precipitated',
        matchForms: ['precipitated'],
        paragraphIndex: 6,
        side: 'left',
        pos: 'verb',
        phonetic: 'prih-SIP-ih-tay-tid',
        simpleDefinition: 'Thrown or hurled suddenly and violently forward without control.',
        plainClues: ['hurled forward', 'flung suddenly', 'pitched headlong'],
        everydaySentence: 'Hitting a pothole precipitated the parcel straight out of the bicycle basket.'
      },
      {
        id: 'up_surveying',
        word: 'surveying',
        matchForms: ['surveying'],
        paragraphIndex: 7,
        side: 'right',
        pos: 'verb',
        phonetic: 'suh-VAY-ing',
        simpleDefinition: 'Looking carefully over a whole scene or finished piece of work from top to bottom.',
        plainClues: ['inspecting', 'examining proudly', 'looking over'],
        everydaySentence: 'Standing back from his mud-covered bike, Max began surveying the damage.'
      }
    ],
    comprehension: [
      {
        id: 'up_q1',
        skill: 'Irony & Character',
        paragraphRef: 'Paragraphs 1–2',
        maxMarks: 2,
        question: 'Why is Uncle Podger’s promise “Oh, you leave that to me… I’ll do all that” immediately funny?',
        markScheme: [
          'He claims he will do the whole job himself without worrying anyone.',
          'Immediately he orders the entire household (girl, Will, Tom, Jim, Maria, and even the neighbour Mr. Goggles) to run errands for him.'
        ],
        modelAnswer: 'Although Uncle Podger tells everyone not to worry because he will do it all himself, he immediately starts shouting orders and sends the entire household—plus a neighbour—running for nails, tools, and ladders.'
      },
      {
        id: 'up_q2',
        skill: 'Retrieval & Humour',
        paragraphRef: 'Paragraph 2',
        maxMarks: 2,
        question: 'Why can nobody find Uncle Podger’s coat, and how does he react when he finally discovers where it is?',
        markScheme: [
          'He has been sitting on his own coat the whole time.',
          'Instead of apologising, he blames everyone else smugly (“Might just as well ask the cat to find anything”).'
        ],
        modelAnswer: 'Nobody can find the coat because Uncle Podger is sitting on it himself! Instead of feeling embarrassed, he acts superior and complains that he might as well have asked the cat to look.'
      },
      {
        id: 'up_q3',
        skill: 'Language & Slapstick',
        paragraphRef: 'Paragraph 6',
        maxMarks: 2,
        question: 'How does Jerome K. Jerome make Uncle Podger’s fall onto the piano sound comical rather than painful?',
        markScheme: [
          'Uses polite, deadpan understatement: calls it “a really fine musical effect”.',
          'Describes his head and body striking “all the notes at the same time” like an absurd musical performance.'
        ],
        modelAnswer: 'Jerome uses deadpan understatement, joking that Uncle Podger’s head and body crashing across all the keys at once produced “a really fine musical effect”.'
      },
      {
        id: 'up_q4',
        skill: 'Character & Wit',
        paragraphRef: 'Paragraph 7',
        maxMarks: 2,
        question: 'What does Aunt Maria’s remark about going “to spend a week with her mother” tell us about her personality?',
        markScheme: [
          'She has dry, sharp sarcasm and knows from experience how disastrous and long Uncle Podger’s DIY jobs are.',
          'She stays calmly witty (“mildly observe”) instead of shouting back.'
        ],
        modelAnswer: 'Aunt Maria has wonderful dry wit: she calmly jokes that next time he hangs a nail she will need a whole week away at her mother’s house, showing she knows exactly how chaotic he always is.'
      },
      {
        id: 'up_q5',
        skill: 'Imagery',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'What picture does the simile “looking as if it had been smoothed down with a rake” create of the dining-room wall?',
        markScheme: [
          'Shows the plaster wall is horribly scratched, gouged, and ruined with deep marks for yards around.',
          'Highlights how destructive Uncle Podger’s “little job” has been.'
        ],
        modelAnswer: 'It paints a hilarious picture of the wall covered in jagged scrapes, holes, and crumbled plaster for yards around—completely wrecked rather than neatly finished.'
      },
      {
        id: 'up_q6',
        skill: 'Evaluation',
        paragraphRef: 'Paragraph 8',
        maxMarks: 3,
        question: 'How does Uncle Podger’s final action and closing line sum up his character perfectly?',
        markScheme: [
          'He steps heavily onto the charwoman’s corns (clumsy and oblivious to others’ suffering).',
          'He looks at the crooked, ruined wall with “evident pride” and boasts that some people would have hired a professional—proving he is completely blind to his own incompetence.'
        ],
        modelAnswer: 'Even as he treads on the charwoman’s toes at midnight, Uncle Podger surveys his crooked, wrecked wall with beaming pride and boasts about not hiring a tradesman—showing he is hilariously clumsy and completely blind to the chaos he causes.'
      },
      {
        id: 'up_q7',
        skill: 'Retrieval & Sequence',
        paragraphRef: 'Paragraph 3',
        maxMarks: 2,
        question: 'In Paragraph 3, how many people does it take just to get Uncle Podger onto the chair with a nail and a hammer, and what goes wrong immediately?',
        markScheme: [
          'Five helpers are needed: two to hold the chair, a third to help him up and hold him there, a fourth to hand him a nail, and a fifth to pass up the hammer.',
          'The very instant he takes hold of the nail, he drops it.'
        ],
        modelAnswer: 'It takes five people—two holding the chair, one hoisting and steadying him, one handing up a nail, and one passing the hammer—and the moment he takes the nail, he immediately drops it.'
      },
      {
        id: 'up_q8',
        skill: 'Character & Blame',
        paragraphRef: 'Paragraph 4',
        maxMarks: 2,
        question: 'How does Uncle Podger treat his family while they search for the dropped nail and the missing hammer in Paragraph 4?',
        markScheme: [
          'He speaks in an “injured tone” as if he is the victim, stands on the chair grunting impatiently, and complains about being kept waiting all evening.',
          'When he loses the hammer himself, he scolds all seven helpers for “gaping round” and not knowing where he put it.'
        ],
        modelAnswer: 'Even though he dropped the nail and mislaid the hammer himself, he grunts impatiently from the chair in an “injured tone” and snaps at all seven helpers for “gaping round” while they crawl on the floor.'
      },
      {
        id: 'up_q9',
        skill: 'Humour & Escalation',
        paragraphRef: 'Paragraphs 5–6',
        maxMarks: 2,
        question: 'Explain how the family’s attempt to calculate “half thirty-one and three-eighths inches” turns a simple measurement into a comedy.',
        markScheme: [
          'Uncle Podger tries to halve the awkward fraction in his head and “goes mad”.',
          'Everyone else tries mentally too, gets completely different answers, sneers at one another, and in the argument everyone forgets the original number so he has to measure all over again.'
        ],
        modelAnswer: 'Everyone tries to halve “thirty-one and three-eighths inches” in their heads, arrives at different numbers, and starts sneering at each other—until they argue so loudly that the original measurement is completely forgotten.'
      },
      {
        id: 'up_q10',
        skill: 'Physical Comedy & Detail',
        paragraphRef: 'Paragraph 7',
        maxMarks: 2,
        question: 'Compare what happens on Uncle Podger’s first hammer blow with what happens on his second blow in Paragraph 7.',
        markScheme: [
          'First blow: he smashes his own thumb and drops the hammer with a yell onto somebody’s toes.',
          'Second blow: the nail shoots straight through the plaster with half the hammer after it, hurling Uncle Podger face-first against the wall so hard it nearly flattens his nose.'
        ],
        modelAnswer: 'On the first blow he smashes his thumb and drops the hammer on someone’s toes; on the second blow he swings so hard that the nail and half the hammer vanish into the plaster, flinging him face-first into the wall.'
      }
    ]
  },

  // 2. SAKI (H. H. MUNRO) — THE LUMBER ROOM (1914)
  {
    id: 'pd_lumber_room',
    title: 'The Lumber Room',
    author: 'Saki (H. H. Munro)',
    sourceBook: 'Beasts and Super-Beasts (1914)',
    subtitle: 'A frog in a bowl of bread-and-milk, a clever decoy, and a strict aunt trapped in a rain-water tank',
    genre: 'Witty British Short Story',
    ukLevel: 'UK Year 7–8 · Age 12–13',
    copyrightNotice: 'Public Domain (Project Gutenberg #269)',
    readingTimeMin: 6,
    accent: '#7c3aed',
    accentSoft: '#ede9fe',
    contextBrief:
      'Written by master British satirist Saki (H. H. Munro, 1914, public domain), this razor-sharp story follows a quick-witted boy named Nicholas who runs circles around his pompous, rule-obsessed aunt.',
    bigPictureSummary:
      'Punished for putting a frog in his own breakfast bowl, Nicholas tricks his strict aunt into guarding the wrong garden while he unlocks the forbidden lumber-room—and then leaves her hilariously trapped in an empty rain-water tank.',
    vocab: [
      {
        id: 'lr_frivolous',
        word: 'frivolous',
        matchForms: ['frivolous'],
        paragraphIndex: 0,
        side: 'left',
        pos: 'adjective',
        phonetic: 'FRIV-uh-luhs',
        simpleDefinition: 'Silly, petty, and not serious enough to deserve real attention.',
        plainClues: ['silly', 'trivial', 'unserious'],
        everydaySentence: 'The teacher dismissed his claim that the dog ate his calculator as a frivolous excuse.'
      },
      {
        id: 'lr_alleged',
        word: 'alleged',
        matchForms: ['alleged'],
        paragraphIndex: 0,
        side: 'right',
        pos: 'adjective',
        phonetic: 'uh-LEJD',
        simpleDefinition: 'Claimed to be true, though other people doubt it or have not proved it yet.',
        plainClues: ['claimed', 'supposed', 'unproven'],
        everydaySentence: 'Nobody believed the alleged sighting of a Loch Ness monster in the school pond.'
      },
      {
        id: 'lr_assurance',
        word: 'assurance',
        matchForms: ['assurance'],
        paragraphIndex: 0,
        side: 'left',
        pos: 'noun',
        phonetic: 'uh-SHOOR-uhns',
        simpleDefinition: 'Bold certainty and complete confidence that you are right.',
        plainClues: ['certainty', 'confidence', 'sureness'],
        everydaySentence: 'He declared with complete assurance that we were heading north—right before we hit a dead end.'
      },
      {
        id: 'lr_forfeited',
        word: 'forfeited',
        matchForms: ['forfeited'],
        paragraphIndex: 1,
        side: 'right',
        pos: 'verb',
        phonetic: 'FOR-fit-id',
        simpleDefinition: 'Lost the right to have something as a penalty for breaking a rule.',
        plainClues: ['lost as punishment', 'given up', 'surrendered'],
        everydaySentence: 'Because he talked during the quiz, he forfeited his chance to win the bonus prize.'
      },
      {
        id: 'lr_elation',
        word: 'elation',
        matchForms: ['elation'],
        paragraphIndex: 2,
        side: 'left',
        pos: 'noun',
        phonetic: 'ih-LAY-shuhn',
        simpleDefinition: 'A joyful burst of excitement, happiness, and high spirits.',
        plainClues: ['great joy', 'excitement', 'thrill'],
        everydaySentence: 'A wave of elation swept through the crowd when the winning goal hit the net.'
      },
      {
        id: 'lr_asperity',
        word: 'asperity',
        matchForms: ['asperity'],
        paragraphIndex: 3,
        side: 'right',
        pos: 'noun',
        phonetic: 'uh-SPERR-ih-tee',
        simpleDefinition: 'Sharpness, harshness, or irritated snappiness in someone’s voice.',
        plainClues: ['sharpness', 'irritated tone', 'snappiness'],
        everydaySentence: '“I already told you twice,” replied the librarian with noticeable asperity.'
      },
      {
        id: 'lr_obstinacy',
        word: 'obstinacy',
        matchForms: ['obstinacy'],
        paragraphIndex: 3,
        side: 'left',
        pos: 'noun',
        phonetic: 'OB-stih-nuh-see',
        simpleDefinition: 'Stubborn refusal to give in or change your mind.',
        plainClues: ['stubbornness', 'pig-headedness', 'refusal to budge'],
        everydaySentence: 'With impressive obstinacy, the donkey refused to take a single step onto the bridge.'
      },
      {
        id: 'lr_sorties',
        word: 'sorties',
        matchForms: ['sorties'],
        paragraphIndex: 4,
        side: 'right',
        pos: 'noun',
        phonetic: 'SOR-teez',
        simpleDefinition: 'Quick tactical dashes or brief raids out from a base like a soldier.',
        plainClues: ['quick raids', 'dashes', 'tactical trips'],
        everydaySentence: 'The cat made brief sorties across the lawn to stalk fluttering autumn leaves.'
      },
      {
        id: 'lr_discernment',
        word: 'discernment',
        matchForms: ['discernment'],
        paragraphIndex: 6,
        side: 'left',
        pos: 'noun',
        phonetic: 'dih-SURN-muhnt',
        simpleDefinition: 'Sharp good judgment—knowing wisely how far to go and when to stop.',
        plainClues: ['good judgment', 'cleverness', 'sharp sense'],
        everydaySentence: 'She showed real discernment by walking away before the playground argument escalated.'
      },
      {
        id: 'lr_punitive',
        word: 'punitive',
        matchForms: ['punitive'],
        paragraphIndex: 7,
        side: 'right',
        pos: 'adjective',
        phonetic: 'PYOO-nih-tiv',
        simpleDefinition: 'Designed specifically to punish someone rather than to be kind.',
        plainClues: ['punishing', 'disciplinary', 'meant as punishment'],
        everydaySentence: 'Cancelling the picnic looked less like safety and more like a punitive rule.'
      }
    ],
    comprehension: [
      {
        id: 'lr_q1',
        skill: 'Irony & Humour',
        paragraphRef: 'Paragraph 1',
        maxMarks: 2,
        question: 'Why did Nicholas feel triumphant even though he got into disgrace for the frog in his bread-and-milk?',
        markScheme: [
          'The “older, wiser, and better” adults had insisted there could not possibly be a frog in his bowl.',
          'Because there really was a frog (he put it there himself!), he had proved the self-important adults completely wrong.'
        ],
        modelAnswer: 'Even though he was punished, Nicholas felt triumphant because he had caught the “older, wiser, and better” adults being completely wrong about something they had declared with absolute certainty.'
      },
      {
        id: 'lr_q2',
        skill: 'Character Analysis',
        paragraphRef: 'Paragraph 2',
        maxMarks: 2,
        question: 'What does the aunt’s habit of inventing sudden treats—like a “circus of unrivalled merit and uncounted elephants”—show about her?',
        markScheme: [
          'She does not plan treats out of genuine kindness, but invents them purely to make naughty children feel jealous and punished.',
          'Shows she is petty, controlling, and manipulative.'
        ],
        modelAnswer: 'It shows the aunt is petty and manipulative: she invents imaginary treats purely to torture children who are in disgrace rather than out of any real affection.'
      },
      {
        id: 'lr_q3',
        skill: 'Inference & Strategy',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'Why did Nicholas deliberately sneak around the front garden towards the gooseberry garden doors if he never wanted to go in?',
        markScheme: [
          'It was a clever decoy to trick his aunt into wasting her afternoon guarding the gooseberry garden.',
          'That left the house empty so he could safely take the library key and explore the forbidden lumber-room.'
        ],
        modelAnswer: 'Nicholas staged fake attempts to enter the gooseberry garden as a decoy so his aunt would waste her afternoon on guard duty, leaving him free to steal the key to the lumber-room.'
      },
      {
        id: 'lr_q4',
        skill: 'Wit & Dialogue',
        paragraphRef: 'Paragraphs 6–7',
        maxMarks: 3,
        question: 'How does Nicholas cleverly trap his aunt with the “strawberry jam” question when she begs for a ladder?',
        markScheme: [
          'He pretends the voice in the tank must be “the Evil One” tempting him to disobey her earlier rule not to enter the garden.',
          'When he asks about strawberry jam for tea, she lies and promises there will be some—even though yesterday she told him there was none.',
          'Since Nicholas knows there are 4 jars in the cupboard, he gleefully exposes her hypocrisy and uses her own lie as “proof” she is the Devil.'
        ],
        modelAnswer: 'Pretending the voice must be “the Evil One”, Nicholas asks if there will be strawberry jam for tea. When the aunt eagerly promises yes—contradicting her lie yesterday that there was none—Nicholas gleefully declares she has exposed herself and walks away.'
      },
      {
        id: 'lr_q5',
        skill: 'Retrieval & Irony',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'Explain two reasons why the other children’s “special treat” to Jagborough Cove turned out to be miserable.',
        markScheme: [
          'The tide was at its highest so there were no sands to play on at all (the aunt forgot to check the tides).',
          'Bobby’s tight boots ruined his temper all afternoon (and his sister had scraped her knee climbing into the carriage).'
        ],
        modelAnswer: 'First, the aunt forgot to check the tide, so the beach was completely underwater with no sand to play on. Second, Bobby’s painfully tight boots ruined his temper all afternoon.'
      },
      {
        id: 'lr_q6',
        skill: 'Language Analysis',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'Look at the phrase “undignified and unmerited detention in a rain-water tank for thirty-five minutes”. How does Saki’s formal wording create comedy?',
        markScheme: [
          'Using grand, serious legal/school words (“undignified”, “unmerited detention”) for something utterly ridiculous (sitting stuck in an empty water tank) creates sharp mock-serious irony.',
          'Mirrors the aunt’s own pompous self-importance.'
        ],
        modelAnswer: 'Saki uses grand, formal language like “unmerited detention” to describe the absurdly silly sight of a strict aunt stuck in an empty water tank for thirty-five minutes—creating razor-sharp comic irony.'
      },
      {
        id: 'lr_q7',
        skill: 'Inference & Character',
        paragraphRef: 'Paragraphs 3–4',
        maxMarks: 2,
        question: 'What does the exchange about Bobby’s tight boots in Paragraph 4 reveal about the aunt’s weaknesses as a guardian?',
        markScheme: [
          'Bobby told her twice that his boots were hurting him, yet she was not listening.',
          'When Nicholas points this out, she gets snappy (“with some asperity”) and abruptly changes the subject instead of admitting she made a mistake.'
        ],
        modelAnswer: 'It shows the aunt is inattentive and stubborn: she ignored Bobby’s repeated complaints about his painful boots, and the moment Nicholas calls her out she snaps and immediately changes the subject.'
      },
      {
        id: 'lr_q8',
        skill: 'Preparation & Craftiness',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'How do we know Nicholas’s entry into the forbidden lumber-room was carefully planned rather than pure luck?',
        markScheme: [
          'The plan had “long germinated in his brain” and he already knew the key was kept on a high shelf in the library reachable by standing on a chair.',
          'Because he “did not believe in trusting too much to luck and accident”, he had practised turning stiff keys in the schoolroom door for days beforehand.'
        ],
        modelAnswer: 'Nicholas had been planning it for a long time: he knew exactly where the library key was hidden and had even practised turning stiff keys in the schoolroom lock for days so he wouldn’t rely on luck.'
      },
      {
        id: 'lr_q9',
        skill: 'Detail & Cunning',
        paragraphRef: 'Paragraph 6',
        maxMarks: 2,
        question: 'When Nicholas hears his aunt shriek, what three clever steps does he take before leaving the lumber-room so she will never suspect he was inside?',
        markScheme: [
          'He shuts the book, puts it carefully back in its corner, and shakes dust from nearby newspapers over it so it looks untouched.',
          'He creeps out, locks the lumber-room door again, and puts the key back in its exact spot on the library shelf.'
        ],
        modelAnswer: 'Nicholas closes the book, restores it to its corner, and dusts it with nearby newspapers to hide his tracks—then locks the door and replaces the key in its exact place before strolling casually outside.'
      },
      {
        id: 'lr_q10',
        skill: 'Ending & Imagination',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'Why is Nicholas just as silent at tea as his furious aunt, and what is the difference between their two silences?',
        markScheme: [
          'The aunt sits in “frozen muteness” out of furious humiliation over being trapped in the water tank for thirty-five minutes.',
          'Nicholas is happily silent because his imagination is absorbed in wondering about the tapestry/picture he saw in the lumber-room (whether the huntsman and his hounds could escape the wolves).'
        ],
        modelAnswer: 'While his aunt is frozen in humiliated rage after thirty-five minutes in the rain-water tank, Nicholas is peacefully absorbed in imagining the adventure of the huntsman, hounds, and wolves he discovered in the lumber-room.'
      }
    ]
  },

  // 3. OSCAR WILDE — THE CANTERVILLE GHOST (1887)
  {
    id: 'pd_canterville_ghost',
    title: 'Oiling the Ghost’s Chains & The Turnip Spook',
    author: 'Oscar Wilde',
    sourceBook: 'The Canterville Ghost (Chapters II–III, 1887)',
    subtitle: 'A proud 300-year-old English ghost meets practical Americans, chain oil, flying pillows, and a fake spectre',
    genre: 'Gothic Comedy Classic',
    ukLevel: 'UK Year 7–8 · Age 12–13',
    copyrightNotice: 'Public Domain (Project Gutenberg #14522)',
    readingTimeMin: 6,
    accent: '#be123c',
    accentSoft: '#ffe4e6',
    contextBrief:
      'In Oscar Wilde’s classic 1887 comedic ghost story (public domain), the ancient, terrifying Ghost of Canterville Chase tries to horrify the new American family—only to be completely humiliated by their practicality and pranks.',
    bigPictureSummary:
      'Instead of screaming in terror, Mr. Otis calmly hands the clanking ghost a bottle of Rising Sun Lubricator oil, the twins hurl a pillow at him, and later the ghost himself flees in panic from a fake spook built out of a hollow turnip and a bed-curtain.',
    vocab: [
      {
        id: 'cg_manacles',
        word: 'manacles',
        matchForms: ['manacles'],
        paragraphIndex: 0,
        side: 'left',
        pos: 'noun',
        phonetic: 'MAN-uh-kuhlz',
        simpleDefinition: 'Heavy metal handcuffs or iron shackles fastened around a prisoner’s wrists.',
        plainClues: ['handcuffs', 'iron shackles', 'chains'],
        everydaySentence: 'The museum displayed rusty iron manacles from an eighteenth-century prison ship.'
      },
      {
        id: 'cg_efficacious',
        word: 'efficacious',
        matchForms: ['efficacious'],
        paragraphIndex: 1,
        side: 'right',
        pos: 'adjective',
        phonetic: 'ef-ih-KAY-shuhs',
        simpleDefinition: 'Completely effective and successful at producing the exact result promised.',
        plainClues: ['effective', 'works brilliantly', 'reliable'],
        everydaySentence: 'Hot honey and lemon proved a wonderfully efficacious remedy for her sore throat.'
      },
      {
        id: 'cg_indignation',
        word: 'indignation',
        matchForms: ['indignation'],
        paragraphIndex: 2,
        side: 'left',
        pos: 'noun',
        phonetic: 'in-dig-NAY-shuhn',
        simpleDefinition: 'Furious anger and outrage at being treated unfairly or disrespectfully.',
        plainClues: ['outrage', 'offended anger', 'fury'],
        everydaySentence: 'The cat stared in royal indignation when we accidentally sat in her favourite armchair.'
      },
      {
        id: 'cg_ghastly',
        word: 'ghastly',
        matchForms: ['ghastly'],
        paragraphIndex: 2,
        side: 'right',
        pos: 'adjective',
        phonetic: 'GAST-lee',
        simpleDefinition: 'Spooky, pale, and horrifying like a phantom or nightmare.',
        plainClues: ['eerie', 'horrifying', 'ghostly'],
        everydaySentence: 'The flickering torch cast a ghastly green glow across the cellar steps.'
      },
      {
        id: 'cg_grotesque',
        word: 'grotesque',
        matchForms: ['grotesque'],
        paragraphIndex: 3,
        side: 'left',
        pos: 'adjective',
        phonetic: 'groh-TESK',
        simpleDefinition: 'Bizarrely twisted, ugly, or cartoonishly creepy in appearance.',
        plainClues: ['bizarre', 'twisted', 'freaky'],
        everydaySentence: 'Stone gargoyles with grotesque grins peered down from the cathedral roof.'
      },
      {
        id: 'cg_blanched',
        word: 'blanched',
        matchForms: ['blanched'],
        paragraphIndex: 3,
        side: 'right',
        pos: 'adjective',
        phonetic: 'BLANCHT',
        simpleDefinition: 'Turned chalk-white and drained of all colour from sudden fear or shock.',
        plainClues: ['pale white', 'drained of colour', 'ashen'],
        everydaySentence: 'His blanched face showed how startled he was by the loud bang outside.'
      },
      {
        id: 'cg_grisly',
        word: 'grisly',
        matchForms: ['grisly'],
        paragraphIndex: 4,
        side: 'left',
        pos: 'adjective',
        phonetic: 'GRIZ-lee',
        simpleDefinition: 'Frightening, gruesome, and spine-chilling.',
        plainClues: ['gruesome', 'scary', 'creepy'],
        everydaySentence: 'The tour guide told a grisly tale about smugglers hiding in the cliff caves.'
      },
      {
        id: 'cg_recumbent',
        word: 'recumbent',
        matchForms: ['recumbent'],
        paragraphIndex: 5,
        side: 'right',
        pos: 'adjective',
        phonetic: 'rih-KUM-buhnt',
        simpleDefinition: 'Lying flat down or collapsed horizontally on the ground.',
        plainClues: ['lying flat', 'sprawled out', 'stretched flat'],
        everydaySentence: 'After the five-mile hike, the dog collapsed into a recumbent heap on the rug.'
      },
      {
        id: 'cg_foiled',
        word: 'foiled',
        matchForms: ['foiled'],
        paragraphIndex: 6,
        side: 'left',
        pos: 'verb',
        phonetic: 'FOYLD',
        simpleDefinition: 'Stopped from succeeding and had your clever plan completely ruined.',
        plainClues: ['thwarted', 'defeated', 'stopped in your tracks'],
        everydaySentence: 'The goalkeeper’s fingertip save foiled the striker’s last-minute shot.'
      },
      {
        id: 'cg_baffled',
        word: 'baffled',
        matchForms: ['baffled'],
        paragraphIndex: 7,
        side: 'right',
        pos: 'adjective',
        phonetic: 'BAF-uhld',
        simpleDefinition: 'Completely puzzled, frustrated, and defeated by something going wrong.',
        plainClues: ['stumped', 'thwarted', 'puzzled'],
        everydaySentence: 'The detective looked baffled when the locked room turned out to be completely empty.'
      }
    ],
    comprehension: [
      {
        id: 'cg_q1',
        skill: 'Contrast & Humour',
        paragraphRef: 'Paragraphs 1–2',
        maxMarks: 3,
        question: 'How does Oscar Wilde create comedy by contrasting the Ghost’s terrifying appearance with Mr. Otis’s reaction?',
        markScheme: [
          'The ghost looks genuinely terrifying (eyes like red burning coals, matted grey hair, ragged antique clothes, rusty manacles).',
          'Mr. Otis is totally calm—he checks his own pulse and politely hands the ghost a bottle of Tammany Rising Sun Lubricator oil as if he were a noisy neighbour.'
        ],
        modelAnswer: 'Wilde builds up a classic horror description—burning red eyes, matted hair, and rusty chains—and immediately punctures it when Mr. Otis calmly checks his pulse and hands the ghost chain-oil so he can get some sleep.'
      },
      {
        id: 'cg_q2',
        skill: 'Retrieval',
        paragraphRef: 'Paragraph 3',
        maxMarks: 2,
        question: 'What two insults force the Canterville Ghost to vanish through the wainscoting in Paragraph 3?',
        markScheme: [
          'Mr. Otis offering him chain lubricator (which he smashes in indignation).',
          'The twins flinging open a door and hurling a large pillow right past his head.'
        ],
        modelAnswer: 'First, Mr. Otis insults his dignity by offering him oil for his chains; then, as he flees groaning down the corridor, the twins fling open their door and launch a large pillow straight past his head.'
      },
      {
        id: 'cg_q3',
        skill: 'Irony',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'Why is the line “Never having seen a ghost before, he naturally was terribly frightened” so hilariously ironic?',
        markScheme: [
          'He IS a 300-year-old ghost whose entire job is terrifying other people.',
          'Yet the instant he thinks he sees another spectre, he panics, trips over his own shroud, and hides under his bedclothes like a scared child.'
        ],
        modelAnswer: 'It is hilarious irony that a 300-year-old ghost who lives to terrify humans has never seen a ghost himself—and instantly trips over his own shroud and hides under the blankets in terror.'
      },
      {
        id: 'cg_q4',
        skill: 'Retrieval & Detail',
        paragraphRef: 'Paragraph 6',
        maxMarks: 2,
        question: 'When the ghost returns at dawn to make friends with the “other ghost”, what four everyday objects does he discover it is really made of?',
        markScheme: [
          'A white dimity bed-curtain, a sweeping-brush, a kitchen cleaver, and a hollow turnip.'
        ],
        modelAnswer: 'When he grabs the phantom, its head rolls off and he realises it was only a white bed-curtain, a sweeping-brush, a kitchen cleaver, and a hollow turnip.'
      },
      {
        id: 'cg_q5',
        skill: 'Inference & Humour',
        paragraphRef: 'Paragraph 7',
        maxMarks: 2,
        question: 'Why did the twins write the placard in fake old-fashioned spelling (“YE OTIS GHOSTE — Beware of Ye Imitationes”)?',
        markScheme: [
          'They are mocking the ghost’s grand, old-fashioned sixteenth-century style and advertising themselves like a rival brand.',
          'Calling him a “counterfeite” wounds his pride even more.'
        ],
        modelAnswer: 'The twins imitate antique spelling to tease the ghost’s old-fashioned theatrical pride—joking like a rival shop sign that theirs is the only “true” ghost and he is just a fake.'
      },
      {
        id: 'cg_q6',
        skill: 'Comic Anticlimax',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'How does the rooster (Chanticleer) ruin the ghost’s dramatic blood-oath at the end of the passage?',
        markScheme: [
          'The ghost solemnly swears vengeance will strike when the rooster crows twice.',
          'The rooster crows once and then stubbornly refuses to crow a second time all morning, until the housemaids arrive and the frustrated ghost has to stomp back to his coffin.'
        ],
        modelAnswer: 'After the ghost swears a dramatic ancient oath tied to the rooster crowing twice, the rooster crows once and refuses to crow again—leaving the furious ghost waiting for hours until the housemaids force him back to bed.'
      },
      {
        id: 'cg_q7',
        skill: 'Humour & Detail',
        paragraphRef: 'Paragraph 2',
        maxMarks: 2,
        question: 'How does Mr. Otis’s polite sales pitch for the Tammany Rising Sun Lubricator sound absurdly out of place in a haunted English castle?',
        markScheme: [
          'He talks like a calm modern advert—mentioning “one application”, “testimonials on the wrapper from eminent native divines”, and leaving it neatly by the bedroom candles.',
          'Treating a terrifying 300-year-old phantom like a polite household customer completely destroys the spooky Gothic atmosphere.'
        ],
        modelAnswer: 'Mr. Otis speaks like a polite modern salesman—quoting testimonials on the bottle wrapper and offering refills—turning a terrifying midnight haunting into an absurdly ordinary household chat.'
      },
      {
        id: 'cg_q8',
        skill: 'Gothic Imagery',
        paragraphRef: 'Paragraph 4',
        maxMarks: 2,
        question: 'Pick two spooky details from Paragraph 4 that explain why the Canterville Ghost genuinely believes the twins’ dummy is a monstrous real spectre.',
        markScheme: [
          'Any two of: rays of scarlet light streaming from its eyes; a mouth like a “wide well of fire”; a bald, burnished white head twisted in an eternal grin; a snow-white shroud; a gleaming steel blade held aloft; a mysterious antique placard on its chest.'
        ],
        modelAnswer: 'In the dark corridor, scarlet light streams from its hollow eyes and its mouth glows like a “wide well of fire”, while it stands towering in a white shroud holding up a gleaming steel blade.'
      },
      {
        id: 'cg_q9',
        skill: 'Inference & Motivation',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'Why does the Ghost gather his courage at dawn to go back and talk to the “other ghost”?',
        markScheme: [
          'His “brave old Canterville spirit” returns in the safety of daylight.',
          'He figures “two ghosts were better than one” and hopes the new ghost will team up with him to defeat the mischievous twins!'
        ],
        modelAnswer: 'Once daylight arrives, he regains his Canterville pride and decides “two ghosts were better than one”—hoping to recruit the scary newcomer as an ally against the mischievous twins.'
      },
      {
        id: 'cg_q10',
        skill: 'Character & Research',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'What is funny about the Ghost consulting “books of ancient chivalry” before climbing into his “comfortable lead coffin” in Paragraph 8?',
        markScheme: [
          'He treats haunting like a strict historical textbook rule and gets annoyed that the real rooster didn’t obey the old chivalry books.',
          'Describing a grim lead coffin as “comfortable” makes the terrifying ancient phantom sound like a grumpy old man crawling back into a cosy bed.'
        ],
        modelAnswer: 'Checking old chivalry books to double-check why the rooster broke the rules—and then retreating into a “comfortable lead coffin”—makes the supposedly terrifying ghost seem like a fussy, grumpy old gentleman.'
      }
    ]
  },

  // 4. KENNETH GRAHAME — THE WIND IN THE WILLOWS (1908)
  {
    id: 'pd_toad_motorcar',
    title: 'Mr. Toad Discovers the Motor-Car (“Poop-Poop!”)',
    author: 'Kenneth Grahame',
    sourceBook: 'The Wind in the Willows (Chapter II, 1908)',
    subtitle: 'A speeding motor-car smashes Toad’s beloved caravan into a ditch—and triggers his wildest obsession yet',
    genre: 'Classic British Animal Comedy',
    ukLevel: 'UK Year 7–8 · Age 12–13',
    copyrightNotice: 'Public Domain (Project Gutenberg #289)',
    readingTimeMin: 5,
    accent: '#15803d',
    accentSoft: '#dcfce7',
    contextBrief:
      'In Kenneth Grahame’s beloved 1908 English classic The Wind in the Willows (public domain), boastful Mr. Toad drags Rat and Mole on a canary-yellow caravan holiday—until a roaring motor-car changes Toad’s life forever.',
    bigPictureSummary:
      'When a glittering motor-car blasts past and sends their prized caravan crashing into a ditch, Rat is furious—but Toad sits blissfully in the dust murmuring “Poop-poop!”, instantly abandoning caravans to chase his dazzling new craze.',
    vocab: [
      {
        id: 'tm_enveloping',
        word: 'enveloping',
        matchForms: ['enveloping'],
        paragraphIndex: 0,
        side: 'left',
        pos: 'adjective',
        phonetic: 'in-VEL-uh-ping',
        simpleDefinition: 'Wrapping completely around and swallowing something up on every side.',
        plainClues: ['wrapping around', 'swallowing up', 'blanketing'],
        everydaySentence: 'An enveloping fog drifted off the harbour until we could barely see the lamp-posts.'
      },
      {
        id: 'tm_dwindled',
        word: 'dwindled',
        matchForms: ['dwindled'],
        paragraphIndex: 0,
        side: 'right',
        pos: 'verb',
        phonetic: 'DWIN-duhld',
        simpleDefinition: 'Shrank smaller and smaller until it almost disappeared from view.',
        plainClues: ['shrank away', 'faded smaller', 'diminished'],
        everydaySentence: 'As the train raced away, the waving figures on the platform dwindled to tiny dots.'
      },
      {
        id: 'tm_irredeemable',
        word: 'irredeemable',
        matchForms: ['irredeemable'],
        paragraphIndex: 1,
        side: 'left',
        pos: 'adjective',
        phonetic: 'irr-ih-DEE-muh-buhl',
        simpleDefinition: 'So completely ruined or broken that it can never be saved or fixed.',
        plainClues: ['beyond repair', 'hopelessly ruined', 'unfixable'],
        everydaySentence: 'After the dog chewed the cardboard castle, the school project was an irredeemable wreck.'
      },
      {
        id: 'tm_placid',
        word: 'placid',
        matchForms: ['placid'],
        paragraphIndex: 2,
        side: 'right',
        pos: 'adjective',
        phonetic: 'PLAS-id',
        simpleDefinition: 'Peacefully calm, dreamy, and completely unbothered.',
        plainClues: ['calm', 'peaceful', 'serene'],
        everydaySentence: 'The elderly Labrador gave a placid sigh and went straight back to sleep.'
      },
      {
        id: 'tm_monotone',
        word: 'monotone',
        matchForms: ['monotone'],
        paragraphIndex: 3,
        side: 'left',
        pos: 'noun',
        phonetic: 'MON-uh-tohn',
        simpleDefinition: 'A flat, unchanging level tone of voice without rising or falling.',
        plainClues: ['flat voice', 'droning tone', 'single pitch'],
        everydaySentence: 'Half asleep, he recited his seven-times table in a sleepy monotone.'
      },
      {
        id: 'tm_reckless',
        word: 'reckless',
        matchForms: ['reckless'],
        paragraphIndex: 3,
        side: 'right',
        pos: 'adjective',
        phonetic: 'REK-luhs',
        simpleDefinition: 'Wildly careless about danger or the consequences of your actions.',
        plainClues: ['careless', 'wild', 'rash'],
        everydaySentence: 'Sprinting down the wet tiled corridor was a reckless shortcut.'
      },
      {
        id: 'tm_hysterical',
        word: 'hysterical',
        matchForms: ['hysterical'],
        paragraphIndex: 4,
        side: 'left',
        pos: 'adjective',
        phonetic: 'his-TERR-ih-kuhl',
        simpleDefinition: 'Wildly panicking and overcome with uncontrollable emotion or distress.',
        plainClues: ['panicking wildly', 'frantic', 'out of control'],
        everydaySentence: 'The budgie became briefly hysterical when the cat peered through the window.'
      },
      {
        id: 'tm_distracted',
        word: 'distracted',
        matchForms: ['distracted'],
        paragraphIndex: 5,
        side: 'right',
        pos: 'adjective',
        phonetic: 'dih-STRAK-tid',
        simpleDefinition: 'Having your mind totally carried away so you cannot pay attention to safety or reality.',
        plainClues: ['absent-minded', 'preoccupied', 'dazed'],
        everydaySentence: 'So distracted was she by her new comic book that she nearly missed her bus stop.'
      },
      {
        id: 'tm_entrancing',
        word: 'entrancing',
        matchForms: ['entrancing'],
        paragraphIndex: 7,
        side: 'left',
        pos: 'adjective',
        phonetic: 'in-TRAHN-sing',
        simpleDefinition: 'So magical and captivating that it puts you completely under its spell.',
        plainClues: ['mesmerising', 'enchanting', 'spellbinding'],
        everydaySentence: 'The street violinist played an entrancing melody that made shoppers stop and listen.'
      },
      {
        id: 'tm_bewitching',
        word: 'bewitching',
        matchForms: ['bewitching'],
        paragraphIndex: 7,
        side: 'right',
        pos: 'adjective',
        phonetic: 'bih-WICH-ing',
        simpleDefinition: 'Irresistibly charming and fascinating, as if cast by a magic spell.',
        plainClues: ['enchanting', 'captivating', 'irresistible'],
        everydaySentence: 'A bewitching aroma of freshly baked gingerbread drifted down the lane.'
      }
    ],
    comprehension: [
      {
        id: 'tm_q1',
        skill: 'Language & Imagery',
        paragraphRef: 'Paragraph 1',
        maxMarks: 2,
        question: 'How does Kenneth Grahame make the approaching motor-car feel almost like a living creature in Paragraph 1?',
        markScheme: [
          'Compares its hum to “the drone of a distant bee” and its horn to “an uneasy animal in pain”.',
          'Calls it “magnificent… breath-snatching, passionate” and says it “possessed all earth and air”.'
        ],
        modelAnswer: 'Grahame compares the engine to a “distant bee” and its “Poop-poop!” horn to “an uneasy animal in pain”, then calls the car “passionate” so it feels like a thrilling, unstoppable beast.'
      },
      {
        id: 'tm_q2',
        skill: 'Character Contrast',
        paragraphRef: 'Paragraphs 2–3',
        maxMarks: 3,
        question: 'Contrast how the Water Rat reacts to the wrecked caravan with how Mr. Toad reacts immediately afterwards.',
        markScheme: [
          'The Rat is furious—dances up and down shaking both fists, calls the drivers “villains”, “scoundrels”, and “roadhogs”, and threatens to take them to court.',
          'Toad sits peacefully in the middle of the dusty road with a happy, placid smile in a trance, faintly murmuring “Poop-poop!”.'
        ],
        modelAnswer: 'While the Water Rat dances furiously in the road shaking his fists and shouting “You villains! You roadhogs!”, Toad simply plops down in the dust with a blissful smile, completely entranced and murmuring “Poop-poop!”.'
      },
      {
        id: 'tm_q3',
        skill: 'Irony & Character',
        paragraphRef: 'Paragraph 4',
        maxMarks: 2,
        question: 'Why is Toad’s dream of flinging “Horrid little carts—common carts—canary-coloured carts!” into ditches so hilariously ironic?',
        markScheme: [
          'Only minutes earlier, Toad was bragging that his own canary-coloured cart was the finest way to live in the whole world.',
          'Now he already despises the exact same cart and wants to crash other people’s carts into ditches too!'
        ],
        modelAnswer: 'Just minutes earlier Toad adored his canary-coloured caravan as the greatest invention ever, yet the instant he sees a motor-car he instantly insults his own cart and dreams of blasting other carts into ditches.'
      },
      {
        id: 'tm_q4',
        skill: 'Inference',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'What does the Rat mean when he tells Mole, “I know him from of old. He is now possessed”?',
        markScheme: [
          'Toad has a long history of falling wildly in love with a new craze/fad (like boating, punting, caravans) and dropping everything else.',
          'In the first stage of a craze, Toad becomes totally useless for practical tasks and walks round in a dream.'
        ],
        modelAnswer: 'Rat knows Toad’s habit of suddenly obsessing over a brand-new craze—whenever a new obsession hits, Toad walks around in a daydream and is completely useless for practical help.'
      },
      {
        id: 'tm_q5',
        skill: 'Retrieval & Character',
        paragraphRef: 'Paragraph 6',
        maxMarks: 2,
        question: 'How does Paragraph 6 show Mole’s kind-hearted nature compared to Rat’s exasperation?',
        markScheme: [
          'Mole worries anxiously about leaving Toad alone in the road in case another car comes along (“It’s not safe”).',
          'Rat is fed up and snaps savagely, “O, bother Toad; I’ve done with him!”'
        ],
        modelAnswer: 'Mole gently worries that leaving dazed Toad in the middle of the road isn’t safe if another car appears, while exasperated Rat snaps, “O, bother Toad; I’ve done with him!”'
      },
      {
        id: 'tm_q6',
        skill: 'Language Analysis',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'Look at Toad’s trio of metaphors for the motor-car: “that swan, that sunbeam, that thunderbolt!” Why is this combination funny and effective?',
        markScheme: [
          'Combines graceful elegance (“swan”), dazzling brightness (“sunbeam”), and terrifying speed/power (“thunderbolt”).',
          'Exaggerating a noisy, dusty car that just wrecked his cart as a “heavenly vision” hilariously captures Toad’s over-the-top dramatic nature.'
        ],
        modelAnswer: 'Linking a graceful “swan”, a bright “sunbeam”, and a powerful “thunderbolt” hilariously exaggerates a dusty road-hogging car into a miracle—perfectly capturing Toad’s wildly dramatic imagination.'
      },
      {
        id: 'tm_q7',
        skill: 'Retrieval & Humour',
        paragraphRef: 'Paragraph 1',
        maxMarks: 2,
        question: 'In Paragraph 1, how does Kenneth Grahame show that Rat is not really listening to Toad before the motor-car arrives?',
        markScheme: [
          'Toad is doing all the talking while Rat merely drops in polite autopilot replies like “Yes, precisely; and what did you say to him?”',
          'Grahame reveals Rat is “thinking all the time of something very different”.'
        ],
        modelAnswer: 'While Toad chatters nonstop, Rat simply repeats polite filler lines like “Yes, precisely; and what did you say to him?” while actually thinking about something else entirely.'
      },
      {
        id: 'tm_q8',
        skill: 'Retrieval & Detail',
        paragraphRef: 'Paragraphs 2–3',
        maxMarks: 2,
        question: 'Give three details from Paragraphs 2 and 3 that show how badly the canary-coloured caravan was damaged in the ditch.',
        markScheme: [
          'Any three of: panels and windows smashed; axles hopelessly bent; one wheel knocked off (shattered into pieces); sardine-tins scattered everywhere; the bird in the bird-cage sobbing pitifully to be let out.'
        ],
        modelAnswer: 'The caravan’s panels and windows were smashed, its axles were hopelessly bent, one wheel had come right off, and sardine-tins lay scattered all around while the caged bird sobbed to be let out.'
      },
      {
        id: 'tm_q9',
        skill: 'Character & Contrast',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'How does the Water Rat show practical leadership in Paragraph 5 while Toad remains completely useless?',
        markScheme: [
          'Rat calmly inspects the cart and realises it cannot travel anymore.',
          'He takes charge by knotting the horse’s reins over his back, leading the horse by the head, carrying the frightened bird-cage in his other hand, and setting off on the five- or six-mile walk to the nearest town.'
        ],
        modelAnswer: 'Rat sensibly inspects the wreck, leads the grey horse with the reins knotted over his back, carries the distressed bird-cage in his other hand, and organises the five- or six-mile walk to town.'
      },
      {
        id: 'tm_q10',
        skill: 'Comic Irony',
        paragraphRef: 'Paragraphs 7–8',
        maxMarks: 2,
        question: 'Why does Toad’s grateful speech thanking Rat (“I owe it all to you, my best of friends!”) in Paragraph 8 clash comically with Rat’s plan in Paragraph 7?',
        markScheme: [
          'Rat had just ordered Toad sternly to report the motor-car to the police and pay a wheelwright to mend the cart.',
          'Toad ignores every sensible word—instead of complaining to the police, he worships the car that smashed his cart and cheerfully declares he is “done with carts for ever”!'
        ],
        modelAnswer: 'Rat had sternly told Toad to report the car to the police and repair the cart, yet Toad dreamily refuses to complain about his “heavenly vision” and joyfully thanks Rat for bringing him on the trip so he could discover motor-cars!'
      }
    ]
  },

  // 5. E. NESBIT — FIVE CHILDREN AND IT (1902)
  {
    id: 'pd_sand_fairy',
    title: 'Digging Up the Grumpy Sand-Fairy',
    author: 'E. Nesbit',
    sourceBook: 'Five Children and It (Chapter I, 1902)',
    subtitle: 'While digging a hole to Australia in a gravel-pit, five siblings unearth a sarcastic prehistoric Psammead',
    genre: 'Classic British Fantasy Comedy',
    ukLevel: 'UK Year 7–8 · Age 12–13',
    copyrightNotice: 'Public Domain (Project Gutenberg #17314)',
    readingTimeMin: 5,
    accent: '#d97706',
    accentSoft: '#fef3c7',
    contextBrief:
      'From E. Nesbit’s witty 1902 British fantasy classic Five Children and It (public domain), four siblings digging in a Kent gravel-pit uncover a furry, monkey-handed, bat-eared Sand-fairy with a very short temper.',
    bigPictureSummary:
      'After hearing a husky voice order them “Let me alone,” the children uncover an ancient, easily offended Psammead with eyes on stalks who scolds Jane’s hat and fondly remembers when children wished for grilled Pterodactyl for breakfast.',
    vocab: [
      {
        id: 'sf_telescopes',
        word: 'telescopes',
        matchForms: ['telescopes'],
        paragraphIndex: 1,
        side: 'left',
        pos: 'noun',
        phonetic: 'TEL-ih-skohps',
        simpleDefinition: 'Optical tubes that slide in and out to view distant things closely.',
        plainClues: ['extending lenses', 'spyglasses', 'sliding tubes'],
        everydaySentence: 'The snail extended its eyes like miniature telescopes to inspect the lettuce leaf.'
      },
      {
        id: 'sf_scornfully',
        word: 'scornfully',
        matchForms: ['scornfully'],
        paragraphIndex: 2,
        side: 'right',
        pos: 'adverb',
        phonetic: 'SKORN-fuh-lee',
        simpleDefinition: 'In a mocking, disgusted way that treats someone as silly or beneath you.',
        plainClues: ['contemptuously', 'mockingly', 'dismissively'],
        everydaySentence: 'The tabby cat glanced scornfully at the cheap supermarket biscuits and walked away.'
      },
      {
        id: 'sf_grieved',
        word: 'grieved',
        matchForms: ['grieved'],
        paragraphIndex: 3,
        side: 'left',
        pos: 'adjective',
        phonetic: 'GREEVD',
        simpleDefinition: 'Deeply upset, sorrowful, or having your feelings genuinely hurt.',
        plainClues: ['hurt', 'saddened', 'upset'],
        everydaySentence: 'Grandad looked genuinely grieved when nobody recognised his favourite old song.'
      },
      {
        id: 'sf_hastened',
        word: 'hastened',
        matchForms: ['hastened'],
        paragraphIndex: 3,
        side: 'right',
        pos: 'verb',
        phonetic: 'HAY-suhnd',
        simpleDefinition: 'Hurried quickly to say or do something before things got worse.',
        plainClues: ['hurried', 'rushed quickly', 'was quick to'],
        everydaySentence: 'Seeing his friend’s frown, Oliver hastened to explain that he was only joking.'
      },
      {
        id: 'sf_crossly',
        word: 'crossly',
        matchForms: ['crossly'],
        paragraphIndex: 3,
        side: 'left',
        pos: 'adverb',
        phonetic: 'KROS-lee',
        simpleDefinition: 'In a grumpy, snappy, irritated tone of voice.',
        plainClues: ['grumpily', 'snappily', 'angrily'],
        everydaySentence: '“Stop poking my elbow!” muttered Maya crossly during the crowded bus ride.'
      },
      {
        id: 'sf_disagreeable',
        word: 'disagreeable',
        matchForms: ['disagreeable'],
        paragraphIndex: 3,
        side: 'right',
        pos: 'adjective',
        phonetic: 'dis-uh-GREE-uh-buhl',
        simpleDefinition: 'Unpleasant, bad-tempered, and awkward to get along with.',
        plainClues: ['grumpy', 'unpleasant', 'cranky'],
        everydaySentence: 'Even a disagreeable umpire can smile when somebody makes a spectacular catch.'
      },
      {
        id: 'sf_reasonably',
        word: 'reasonably',
        matchForms: ['reasonably'],
        paragraphIndex: 4,
        side: 'left',
        pos: 'adverb',
        phonetic: 'REE-zuhn-uh-blee',
        simpleDefinition: 'Fairly, sensibly, and to an acceptable degree.',
        plainClues: ['fairly', 'sensibly', 'moderately'],
        everydaySentence: 'The climb looked steep at first, yet the mountain path was reasonably easy to follow.'
      },
      {
        id: 'sf_agitation',
        word: 'agitation',
        matchForms: ['agitation'],
        paragraphIndex: 5,
        side: 'right',
        pos: 'noun',
        phonetic: 'aj-ih-TAY-shuhn',
        simpleDefinition: 'A flustered state of nervous excitement, panic, or anxious restlessness.',
        plainClues: ['fluster', 'nervous excitement', 'anxiety'],
        everydaySentence: 'In his agitation before the curtain rose, he forgot where he had put his hat.'
      },
      {
        id: 'sf_plentiful',
        word: 'plentiful',
        matchForms: ['plentiful'],
        paragraphIndex: 5,
        side: 'left',
        pos: 'adjective',
        phonetic: 'PLEN-tih-fuhl',
        simpleDefinition: 'Available in generous, abundant supply—plenty to go around.',
        plainClues: ['abundant', 'lots of', 'in rich supply'],
        everydaySentence: 'Blackberries were so plentiful along the hedgerow that we filled three baskets.'
      },
      {
        id: 'sf_delicacy',
        word: 'delicacy',
        matchForms: ['delicacy'],
        paragraphIndex: 6,
        side: 'right',
        pos: 'noun',
        phonetic: 'DEL-ih-kuh-see',
        simpleDefinition: 'A rare, special, and highly prized food considered a luxury treat.',
        plainClues: ['rare treat', 'special dish', 'luxury food'],
        everydaySentence: 'In some parts of the world, roasted chestnuts are a cherished winter delicacy.'
      }
    ],
    comprehension: [
      {
        id: 'sf_q1',
        skill: 'Retrieval & Description',
        paragraphRef: 'Paragraph 2',
        maxMarks: 3,
        question: 'Describe three unusual physical features of the creature the children dig up in Paragraph 2.',
        markScheme: [
          'Any three of: eyes on long horns like a snail’s that move in and out like telescopes; ears like a bat’s; tubby body shaped like a spider’s covered in thick soft fur; furry arms and legs with hands and feet like a monkey’s.'
        ],
        modelAnswer: 'The creature has snail-like eyes on long stalks that slide like telescopes, bat-like ears, a tubby spider-shaped furry body, and hands and feet like a monkey’s.'
      },
      {
        id: 'sf_q2',
        skill: 'Character & Humour',
        paragraphRef: 'Paragraph 3',
        maxMarks: 2,
        question: 'How does the Sand-fairy immediately show that it is touchy, sarcastic, and proud?',
        markScheme: [
          'Insults Jane’s hat sarcastically (“is it only the rubbish on her head that makes her silly?”).',
          'Bristles like an angry fighting cat when Anthea tells it not to be frightened (“Why, you talk as if I were nobody in particular!”).'
        ],
        modelAnswer: 'It sarcastically insults Jane’s hat as “rubbish on her head” and puffs up its fur like a fighting cat when Anthea tells it not to be frightened, outraged at being treated like “nobody in particular”.'
      },
      {
        id: 'sf_q3',
        skill: 'Wordplay & Wit',
        paragraphRef: 'Paragraph 4',
        maxMarks: 2,
        question: 'Explain the clever joke when Anthea says “A Sammyadd? That’s Greek to me,” and the creature snaps “So it is to everyone.”',
        markScheme: [
          '“It’s Greek to me” is an idiom meaning “I don’t understand it at all.”',
          'The Psammead turns it literally around because the word Psammead actually comes from the Greek language (psammos = sand)!'
        ],
        modelAnswer: 'Anthea uses the idiom “That’s Greek to me” to mean she doesn’t understand the word—and the snappy Psammead makes a clever literal joke because “Psammead” really is a Greek word!'
      },
      {
        id: 'sf_q4',
        skill: 'Character Handling',
        paragraphRef: 'Paragraphs 4–5',
        maxMarks: 2,
        question: 'How do Robert and Jane cleverly persuade the grumpy Sand-fairy to stay and talk to them?',
        markScheme: [
          'They flatter it sincerely—Robert calls it “the wonderfullest thing I’d ever seen” and Jane says “you are so nice”.',
          'This melts its grumpiness so it smooths its whiskers and smiles.'
        ],
        modelAnswer: 'They win it over with flattery: Robert calls it “the wonderfullest thing I’d ever seen” and Jane tells it how nice it is, making the vain creature smooth its whiskers and smile.'
      },
      {
        id: 'sf_q5',
        skill: 'Retrieval & Humour',
        paragraphRef: 'Paragraph 7',
        maxMarks: 2,
        question: 'According to the Psammead, what prehistoric creatures did families wish for at breakfast and dinner-parties?',
        markScheme: [
          'Grilled Pterodactyl for breakfast; Megatherium (big as an elephant) for meat; Ichthyosaurus for fish/soup; Plesiosaurus for poultry.'
        ],
        modelAnswer: 'In the Psammead’s day, families ate grilled Pterodactyl for breakfast, wished for elephant-sized Megatheriums for dinner parties, Ichthyosaurus for fish and tail soup, and Plesiosaurus as poultry.'
      },
      {
        id: 'sf_q6',
        skill: 'Inference & Imagination',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'How does E. Nesbit invent a witty, magical explanation for real prehistoric fossils in Paragraph 8?',
        markScheme: [
          'The Psammead claims that whatever Megatherium meat was left over at sunset turned into stone.',
          'That playfully explains why people still dig up stone prehistoric bones (fossils) today!'
        ],
        modelAnswer: 'The Psammead explains that any uneaten Megatherium leftovers turned to stone at sunset—playfully inventing a magical reason why scientists still find fossilised dinosaur bones in the ground today.'
      },
      {
        id: 'sf_q7',
        skill: 'Foreshadowing & Magic Rules',
        paragraphRef: 'Paragraphs 1–2',
        maxMarks: 2,
        question: 'Look closely at Anthea’s words “I wish you’d come out” and the voice’s reply “Oh, well—if that’s your wish.” What early clue does this give about the creature’s magical power?',
        markScheme: [
          'The creature immediately responds to the exact word “wish” and rolls out of the sand.',
          'It hints right away that the Sand-fairy is bound to grant whatever wishes children make.'
        ],
        modelAnswer: 'The creature only comes out when Anthea uses the exact word “wish” (“if that’s your wish”), dropping an early clue that the Sand-fairy has the magical duty of granting wishes.'
      },
      {
        id: 'sf_q8',
        skill: 'Character & Diplomacy',
        paragraphRef: 'Paragraphs 3–4',
        maxMarks: 2,
        question: 'How does Anthea’s behaviour in Paragraphs 3 and 4 show that she is polite, calm, and thoughtful?',
        markScheme: [
          'She gently defends Jane (“She doesn’t mean to be silly”) and reassures the creature they don’t want to hurt it.',
          'When it still bristles, she stays patient and asks kindly who it is so they can avoid offending it again (“Everything we’ve said so far seems to have done so”).'
        ],
        modelAnswer: 'Anthea speaks gently, politely defends her sister, and stays remarkably calm when the Psammead gets grumpy—kindly asking its name so they can avoid saying anything else that upsets it.'
      },
      {
        id: 'sf_q9',
        skill: 'Humour & Time Contrast',
        paragraphRef: 'Paragraph 6',
        maxMarks: 2,
        question: 'Why are the children completely bewildered by the Sand-fairy’s questions in Paragraph 6, and what does this show about how long it has been asleep?',
        markScheme: [
          'The Psammead casually asks where they get their Megatheriums and whether Pterodactyls are plentiful—expecting prehistoric beasts at breakfast while the children eat eggs, bacon, and porridge.',
          'It shows the Sand-fairy is thousands of years old and has been buried so long that it has no idea prehistoric creatures went extinct ages ago.'
        ],
        modelAnswer: 'The children have never heard of eating Megatheriums or Pterodactyls because they eat ordinary eggs and porridge—comically proving the Psammead has slept for thousands of years and doesn’t realise prehistoric animals are extinct.'
      },
      {
        id: 'sf_q10',
        skill: 'Narrator’s Voice & Humour',
        paragraphRef: 'Paragraphs 6 & 8',
        maxMarks: 2,
        question: 'How does E. Nesbit’s narrator make the story feel friendly and witty when talking directly to the reader in Paragraph 6?',
        markScheme: [
          'The narrator chats directly to “you” (“no more idea than you had”) and jokes playfully about manners (“It is very difficult always to remember that ‘what’ is not polite, especially in moments of surprise or agitation”).',
          'This warm, teasing narrator’s voice makes the magical encounter feel real, relatable, and funny.'
        ],
        modelAnswer: 'Nesbit speaks directly to “you” like a witty friend, teasing about how hard it is to remember polite manners when a furry prehistoric creature asks where you buy your Megatheriums!'
      }
    ]
  }
]
