/**
 * Metadata, illuminated Year 7–8 vocabulary cards, and written comprehension questions
 * for Public Domain Passages 6–10 (texts loaded verbatim from publicDomainTexts.json).
 */

export const PUBLIC_DOMAIN_META_B = [
  // 6. LEWIS CARROLL — ALICE'S ADVENTURES IN WONDERLAND (1865)
  {
    id: 'pd_alice_rabbit_house',
    title: 'Alice Gets Stuck in the White Rabbit’s House',
    author: 'Lewis Carroll',
    sourceBook: 'Alice’s Adventures in Wonderland (Chapter IV, 1865)',
    subtitle: 'One swig from an unlabelled bottle wedges giant Alice inside a tiny cottage—and launches Bill the Lizard skyward',
    genre: 'Classic Absurdist Comedy',
    ukLevel: 'UK Year 7–8 · Age 12–13',
    copyrightNotice: 'Public Domain (Project Gutenberg #11)',
    readingTimeMin: 5,
    accent: '#0284c7',
    accentSoft: '#e0f2fe',
    contextBrief:
      'From Lewis Carroll’s iconic 1865 British fantasy classic (public domain), Alice sneaks into the White Rabbit’s house to fetch his gloves, drinks from an unlabelled bottle, and rapidly outgrows the entire building.',
    bigPictureSummary:
      'Wedged tight inside the Rabbit’s bedroom with one arm out the window and one foot up the chimney, Alice swats the panicking Rabbit into a cucumber-frame and delivers one sharp kick that rockets poor Bill the Lizard out of the chimney.',
    vocab: [
      {
        id: 'al_uncorked',
        word: 'uncorked',
        matchForms: ['uncorked'],
        paragraphIndex: 0,
        side: 'left',
        pos: 'verb',
        phonetic: 'un-KORKT',
        simpleDefinition: 'Pulled the stopper or cork out of a bottle so you can drink or pour from it.',
        plainClues: ['opened', 'unplugged', 'popped open'],
        everydaySentence: 'She uncorked the flask and poured steaming cocoa into two tin mugs.'
      },
      {
        id: 'al_nevertheless',
        word: 'nevertheless',
        matchForms: ['nevertheless'],
        paragraphIndex: 0,
        side: 'right',
        pos: 'adverb',
        phonetic: 'nev-uh-thuh-LES',
        simpleDefinition: 'In spite of that; even though there was a good reason not to.',
        plainClues: ['even so', 'all the same', 'in spite of that'],
        everydaySentence: 'The hill looked impossibly steep; nevertheless, the cyclists pedalled straight up it.'
      },
      {
        id: 'al_resource',
        word: 'resource',
        matchForms: ['resource'],
        paragraphIndex: 1,
        side: 'left',
        pos: 'noun',
        phonetic: 'rih-ZORS',
        simpleDefinition: 'A last remaining option, plan, or trick you turn to when stuck.',
        plainClues: ['last resort', 'option', 'way out'],
        everydaySentence: 'When his shoelace snapped before the match, using garden twine was his last resource.'
      },
      {
        id: 'al_fancied',
        word: 'fancied',
        matchForms: ['fancied'],
        paragraphIndex: 2,
        side: 'right',
        pos: 'verb',
        phonetic: 'FAN-seed',
        simpleDefinition: 'Imagined, supposed, or thought something was true.',
        plainClues: ['imagined', 'believed', 'supposed'],
        everydaySentence: 'He fancied he heard footsteps on the stairs, though it was only the floorboards creaking.'
      },
      {
        id: 'al_sorrowful',
        word: 'sorrowful',
        matchForms: ['sorrowful'],
        paragraphIndex: 2,
        side: 'left',
        pos: 'adjective',
        phonetic: 'SORR-oh-fuhl',
        simpleDefinition: 'Full of sadness, gloom, and regret.',
        plainClues: ['sad', 'mournful', 'gloomy'],
        everydaySentence: 'The dog gave a sorrowful whine when we packed away his tennis ball.'
      },
      {
        id: 'al_inwards',
        word: 'inwards',
        matchForms: ['inwards'],
        paragraphIndex: 3,
        side: 'right',
        pos: 'adverb',
        phonetic: 'IN-wuhdz',
        simpleDefinition: 'Towards the inside of a room or space rather than outwards.',
        plainClues: ['toward the inside', 'into the room', 'inward'],
        everydaySentence: 'Because the shed door opened inwards, the fallen bicycle wedged it completely shut.'
      },
      {
        id: 'al_concluded',
        word: 'concluded',
        matchForms: ['concluded'],
        paragraphIndex: 4,
        side: 'left',
        pos: 'verb',
        phonetic: 'kuhn-KLOO-did',
        simpleDefinition: 'Worked out a logical decision or judgment based on the clues available.',
        plainClues: ['worked out', 'decided', 'deduced'],
        everydaySentence: 'Seeing muddy footprints leading to the fridge, Mum concluded the dog had raided the ham.'
      },
      {
        id: 'al_rumbling',
        word: 'rumbling',
        matchForms: ['rumbling'],
        paragraphIndex: 6,
        side: 'right',
        pos: 'noun',
        phonetic: 'RUM-bling',
        simpleDefinition: 'A low, deep, continuous rolling sound like distant thunder or heavy wheels.',
        plainClues: ['low roar', 'rattling', 'rolling noise'],
        everydaySentence: 'A faint rumbling warned us that the freight train was approaching the bridge.'
      },
      {
        id: 'al_scrambling',
        word: 'scrambling',
        matchForms: ['scrambling'],
        paragraphIndex: 7,
        side: 'left',
        pos: 'verb',
        phonetic: 'SKRAM-bling',
        simpleDefinition: 'Clambering awkwardly and hurriedly using hands and feet.',
        plainClues: ['clambering', 'clawing', 'climbing awkwardly'],
        everydaySentence: 'We heard a squirrel scrambling across the wooden shed roof at dawn.'
      },
      {
        id: 'al_flustered',
        word: 'flustered',
        matchForms: ['flustered'],
        paragraphIndex: 7,
        side: 'right',
        pos: 'adjective',
        phonetic: 'FLUS-tuhd',
        simpleDefinition: 'Rattled, breathless, and too shaken up to think or speak clearly.',
        plainClues: ['rattled', 'shaken up', 'muddled'],
        everydaySentence: 'She was too flustered after the surprise applause to remember the first line of her speech.'
      }
    ],
    comprehension: [
      {
        id: 'al_q1',
        skill: 'Character & Inference',
        paragraphRef: 'Paragraph 1',
        maxMarks: 2,
        question: 'Why does Alice drink from the unlabelled bottle even though she has no idea what is inside?',
        markScheme: [
          'She is tired of being tiny and hopes it will make her grow large again.',
          'She is curious and assumes “something interesting is sure to happen” whenever she eats or drinks in Wonderland.'
        ],
        modelAnswer: 'Alice is fed up with being tiny and hopes the drink will make her grow back to normal, trusting her curiosity that “something interesting is sure to happen” whenever she tastes anything in Wonderland.'
      },
      {
        id: 'al_q2',
        skill: 'Humour & Wordplay',
        paragraphRef: 'Paragraphs 3–4',
        maxMarks: 2,
        question: 'What joke does Alice make about being “grown up” and about learning her lessons while stuck in the room?',
        markScheme: [
          'She jokes that she is already “grown up” because there is literally no room to grow any bigger!',
          'She comforts herself that staying young forever wouldn’t mean endless lessons because there is no room inside the cottage for any lesson-books.'
        ],
        modelAnswer: 'Alice plays on the phrase “grown up”—pointing out she literally has no space left to grow—and cheers herself up by noting there isn’t even room for schoolbooks inside the tiny cottage.'
      },
      {
        id: 'al_q3',
        skill: 'Comic Irony',
        paragraphRef: 'Paragraph 4',
        maxMarks: 2,
        question: 'Why is it funny that Alice “trembled till she shook the house” when she hears the White Rabbit coming up the stairs?',
        markScheme: [
          'She is so used to being polite and timid that she forgets she is now a thousand times bigger than the tiny Rabbit.',
          'Her nervous trembling literally shakes the whole building!'
        ],
        modelAnswer: 'Alice automatically panics out of habit even though she is now a thousand times larger than the tiny Rabbit—and she is so huge that her frightened trembling shakes the entire house.'
      },
      {
        id: 'al_q4',
        skill: 'Dialogue & Comedy',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'What makes the conversation between the White Rabbit and Pat the gardener so comical?',
        markScheme: [
          'Pat replies cheekily that he is “digging for apples” (when apples grow on trees, not underground!).',
          'Pat insists deadpan that the giant limb filling the whole window is “an arm for all that”, and calls it an “arrum”, winding up the furious Rabbit.'
        ],
        modelAnswer: 'Pat jokes that he is “digging for apples” and stubbornly insists the giant limb filling the whole window is “an arm for all that”, driving the flustered White Rabbit mad.'
      },
      {
        id: 'al_q5',
        skill: 'Retrieval & Inference',
        paragraphRef: 'Paragraph 7',
        maxMarks: 2,
        question: 'How does the crowd outside treat poor Bill the Lizard in Paragraph 7, and how does Alice feel about him?',
        markScheme: [
          'Everyone dumps every awkward or dangerous job onto Bill—fetching the ladder, holding the rope, getting blamed for the loose slate, and being ordered down the chimney.',
          'Alice feels sympathetic (“they seem to put everything upon Bill! I wouldn’t be in Bill’s place”), yet still decides to kick him!'
        ],
        modelAnswer: 'Everyone bullies Bill into doing every dangerous chore—carrying ladders, taking the blame for falling slates, and climbing down the chimney. Alice actually feels sorry for him, though she still kicks him up the flue!'
      },
      {
        id: 'al_q6',
        skill: 'Language Analysis',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'Explain why Bill’s two similes—“like a Jack-in-the-box, and up I goes like a sky-rocket!”—give such a vivid picture of Alice’s kick.',
        markScheme: [
          '“Jack-in-the-box” captures the sudden, shocking spring-loaded surprise popping up from below in the dark chimney.',
          '“Sky-rocket” conveys the sheer explosive speed and height with which Bill is blasted straight out into the air.'
        ],
        modelAnswer: '“Jack-in-the-box” captures the sudden, startling pop from below, while “sky-rocket” hilariously conveys the explosive speed and height with which Alice’s kick launches Bill out of the chimney.'
      },
      {
        id: 'al_q7',
        skill: 'Retrieval & Escalation',
        paragraphRef: 'Paragraphs 1–2',
        maxMarks: 2,
        question: 'Trace three physical stages showing how rapidly Alice runs out of space inside the White Rabbit’s tiny bedroom.',
        markScheme: [
          'First, before drinking half the bottle, her head presses against the ceiling and she has to stoop to avoid breaking her neck.',
          'Second, she has to kneel on the floor and then lie down with one elbow jammed against the door and one arm curled around her head.',
          'Third, as a last resource, she sticks one arm out of the window and one foot up the chimney.'
        ],
        modelAnswer: 'First she has to stoop as her head hits the ceiling, then she kneels and lies wedged with one elbow against the door, and finally as a last resource she pushes one arm out of the window and one foot up the chimney.'
      },
      {
        id: 'al_q8',
        skill: 'Character & Reflection',
        paragraphRef: 'Paragraph 3',
        maxMarks: 2,
        question: 'In Paragraph 3, how does Alice show mixed feelings about her adventure down the rabbit-hole?',
        markScheme: [
          'She misses home where she was not constantly shrinking, growing, and being bossed about by mice and rabbits (“I almost wish I hadn’t gone down that rabbit-hole”).',
          'At the same time, she admits it is “rather curious” and feels thrilled to be living inside a real fairy-tale worthy of its own book.'
        ],
        modelAnswer: 'Alice longs for the comfort of home where rabbits don’t order her around, yet she immediately adds “and yet—it’s rather curious” and excitedly realises she is living inside a real fairy-tale that deserves a book.'
      },
      {
        id: 'al_q9',
        skill: 'Inference & Cause-Effect',
        paragraphRef: 'Paragraphs 4–5',
        maxMarks: 2,
        question: 'Why does the White Rabbit fail to get in through the bedroom door, and how does Alice defeat his second plan too?',
        markScheme: [
          'The door opens inwards, and giant Alice’s elbow is jammed solidly against it.',
          'When the Rabbit tries to climb in through the window instead, Alice waits and makes a sudden snatch in the air, sending him shrieking and crashing into a glass cucumber-frame.'
        ],
        modelAnswer: 'The Rabbit cannot open the door because it opens inwards against Alice’s giant elbow. When he goes round to the window instead, Alice waits and snatches at him, startling him straight into a glass cucumber-frame.'
      },
      {
        id: 'al_q10',
        skill: 'Humour & Irony',
        paragraphRef: 'Paragraph 6',
        maxMarks: 2,
        question: 'Why does Alice privately laugh at the idea of Pat and the Rabbit “pulling me out of the window” in Paragraph 6?',
        markScheme: [
          'The Rabbit orders Pat to “take it away” as if Alice’s giant arm is an unwanted object they can easily drag off.',
          'Alice actually wishes they COULD pull her out, because she is desperately stuck and wants nothing more than to escape the tiny room!'
        ],
        modelAnswer: 'While the Rabbit treats Alice’s arm like a pest to be removed, Alice wryly wishes they really could pull her out of the window, since she is hopelessly wedged inside and desperate to escape!'
      }
    ]
  },

  // 7. CHARLES DICKENS — THE PICKWICK PAPERS (1837)
  {
    id: 'pd_winkle_skating',
    title: 'Mr. Winkle Takes to the Ice',
    author: 'Charles Dickens',
    sourceBook: 'The Pickwick Papers (Chapter XXX, 1837)',
    subtitle: 'Boastful Mr. Winkle puts his ice skates on backwards, bribes Sam Weller, and rockets straight into a collision',
    genre: 'Victorian Slapstick Comedy',
    ukLevel: 'UK Year 7–8 · Age 12–13',
    copyrightNotice: 'Public Domain (Project Gutenberg #580)',
    readingTimeMin: 5,
    accent: '#0f766e',
    accentSoft: '#ccfbf1',
    contextBrief:
      'From Charles Dickens’s hilarious first novel The Pickwick Papers (1837, public domain), Mr. Winkle—who has boasted to his friends about being a great sportsman—is trapped into proving he can ice-skate in front of everyone.',
    bigPictureSummary:
      'Too proud to admit he has never skated, Mr. Winkle buckles his skates on backwards, desperately bribes Sam Weller not to let go, then shoots uncontrollably into Bob Sawyer—earning Mr. Pickwick’s stern verdict: “You’re a humbug, sir.”',
    vocab: [
      {
        id: 'wk_overruled',
        word: 'overruled',
        matchForms: ['overruled'],
        paragraphIndex: 0,
        side: 'left',
        pos: 'verb',
        phonetic: 'oh-vuh-ROOLD',
        simpleDefinition: 'Rejected or set aside someone’s objection using higher authority.',
        plainClues: ['rejected', 'dismissed', 'vetoed'],
        everydaySentence: 'His excuse about forgetting his trainers was swiftly overruled when the coach found a spare pair.'
      },
      {
        id: 'wk_exquisite',
        word: 'exquisite',
        matchForms: ['exquisite'],
        paragraphIndex: 0,
        side: 'right',
        pos: 'adjective',
        phonetic: 'ik-SKWIZ-it',
        simpleDefinition: 'Intensely sharp, extreme, or finely felt—either wonderful or painful.',
        plainClues: ['intense', 'extreme', 'keen'],
        everydaySentence: 'She looked forward with exquisite delight to the last bell before summer holidays.'
      },
      {
        id: 'wk_dexterity',
        word: 'dexterity',
        matchForms: ['dexterity'],
        paragraphIndex: 1,
        side: 'left',
        pos: 'noun',
        phonetic: 'dek-STER-ih-tee',
        simpleDefinition: 'Neat, nimble skill and effortless control over your movements.',
        plainClues: ['skill', 'nimbleness', 'agility'],
        everydaySentence: 'The juggler tossed five flaming skittles with astonishing dexterity.'
      },
      {
        id: 'wk_entangled',
        word: 'entangled',
        matchForms: ['entangled'],
        paragraphIndex: 2,
        side: 'right',
        pos: 'adjective',
        phonetic: 'in-TANG-guhld',
        simpleDefinition: 'Twisted and knotted up in a hopeless mess.',
        plainClues: ['tangled up', 'knotted', 'snarled'],
        everydaySentence: 'The kite string ended up hopelessly entangled around the branches of the oak tree.'
      },
      {
        id: 'wk_ghastly',
        word: 'ghastly',
        matchForms: ['ghastly'],
        paragraphIndex: 3,
        side: 'left',
        pos: 'adjective',
        phonetic: 'GAST-lee',
        simpleDefinition: 'Forced, terrified, and painfully unnatural-looking.',
        plainClues: ['horrified', 'forced', 'pale and terrified'],
        everydaySentence: 'He gave a ghastly smile as the dentist switched on the bright overhead lamp.'
      },
      {
        id: 'wk_disengage',
        word: 'disengage',
        matchForms: ['disengage'],
        paragraphIndex: 3,
        side: 'right',
        pos: 'verb',
        phonetic: 'dis-in-GAYJ',
        simpleDefinition: 'To untangle, separate, or free yourself from someone’s grip.',
        plainClues: ['pull free', 'break loose', 'untangle'],
        everydaySentence: 'It took two minutes to disengage the puppy’s teeth from my woolly sock.'
      },
      {
        id: 'wk_agonised',
        word: 'agonised',
        matchForms: ['agonised'],
        paragraphIndex: 5,
        side: 'left',
        pos: 'adjective',
        phonetic: 'AG-uh-nyzd',
        simpleDefinition: 'Filled with desperate distress, panic, or suffering.',
        plainClues: ['desperate', 'frantic', 'tormented'],
        everydaySentence: 'He let out an agonised groan when his dropped ice-cream landed scoop-down.'
      },
      {
        id: 'wk_anguish',
        word: 'anguish',
        matchForms: ['anguish'],
        paragraphIndex: 5,
        side: 'right',
        pos: 'noun',
        phonetic: 'ANG-gwish',
        simpleDefinition: 'Severe pain, misery, or intense distress shown on someone’s face.',
        plainClues: ['agony', 'misery', 'distress'],
        everydaySentence: 'Pure anguish crossed the goalkeeper’s face as the ball trickled over the line.'
      },
      {
        id: 'wk_remonstrated',
        word: 'remonstrated',
        matchForms: ['remonstrated'],
        paragraphIndex: 6,
        side: 'left',
        pos: 'verb',
        phonetic: 'rih-MON-stray-tid',
        simpleDefinition: 'Protested or argued back indignantly against an order.',
        plainClues: ['protested', 'objected', 'argued back'],
        everydaySentence: '“I wasn’t even offside!” remonstrated the striker, waving both arms at the referee.'
      },
      {
        id: 'wk_impostor',
        word: 'impostor',
        matchForms: ['impostor'],
        paragraphIndex: 7,
        side: 'right',
        pos: 'noun',
        phonetic: 'im-POS-tuh',
        simpleDefinition: 'A fake or fraud who pretends to be skilled or someone they are really not.',
        plainClues: ['fraud', 'faker', 'pretender'],
        everydaySentence: 'The moment he couldn’t play a single chord, everyone realised the “rockstar” was an impostor.'
      }
    ],
    comprehension: [
      {
        id: 'wk_q1',
        skill: 'Irony & Character',
        paragraphRef: 'Paragraph 1',
        maxMarks: 2,
        question: 'Look at the line “whereat Mr. Winkle expressed exquisite delight, and looked exquisitely uncomfortable”. What does this contrast reveal?',
        markScheme: [
          'He pretends politely to be thrilled that spare skates were found, because he lied earlier about being able to skate.',
          'Inside, he is terrified because his last excuse (“I have no skates”) has just been destroyed.'
        ],
        modelAnswer: 'Mr. Winkle forces himself to sound thrilled to protect his boast, yet his face betrays sheer panic now that his excuse of having no skates has been ruined.'
      },
      {
        id: 'wk_q2',
        skill: 'Retrieval & Slapstick',
        paragraphRef: 'Paragraph 3',
        maxMarks: 2,
        question: 'Give two details from Paragraph 3 that prove immediately that Mr. Winkle has no idea how to skate.',
        markScheme: [
          'He puts his skates on backwards (“with the points behind”) and tangles up the straps.',
          'Once raised to his feet, he trembles violently, clutches Sam like a drowning man, and exclaims “How slippery it is, Sam!”'
        ],
        modelAnswer: 'First, he puts his skates on backwards with the points behind and knots up the straps. Second, the moment he stands up he clutches Sam like a drowning man and marvels at how slippery ice is.'
      },
      {
        id: 'wk_q3',
        skill: 'Wit & Dialogue',
        paragraphRef: 'Paragraphs 3–4',
        maxMarks: 2,
        question: 'Explain why Sam Weller’s reply—“I’m afeerd there’s a orkard gen’l’m’n in ’em, Sir”—is so witty.',
        markScheme: [
          'Mr. Winkle tries to blame the skates by calling them “very awkward skates”.',
          'Sam cheekily flips the blame right back onto Winkle, saying it’s an awkward gentleman inside the skates—while still sounding politely respectful (“Sir”).'
        ],
        modelAnswer: 'When Mr. Winkle blames the equipment (“very awkward skates”), Sam cheekily flips it round—politely suggesting the awkwardness belongs to the gentleman wearing them!'
      },
      {
        id: 'wk_q4',
        skill: 'Inference',
        paragraphRef: 'Paragraphs 4–5',
        maxMarks: 2,
        question: 'Why does Mr. Winkle suddenly promise Sam Weller two old coats and five shillings for a Christmas box?',
        markScheme: [
          'He is desperately trying to bribe Sam to keep holding onto him and not let go.',
          'He even begs Sam not to lift a hand to touch his hat in thanks!'
        ],
        modelAnswer: 'Mr. Winkle is desperately bribing Sam with coats and five shillings to keep holding him upright on the ice—even begging Sam not to let go to tip his hat.'
      },
      {
        id: 'wk_q5',
        skill: 'Comic Contrast',
        paragraphRef: 'Paragraphs 1, 5 & 6',
        maxMarks: 3,
        question: 'How does Dickens use the ladies’ word “swan-like” to build comedy across Paragraphs 1, 5, and 6?',
        markScheme: [
          'In Paragraph 1, a young lady praises skating as graceful and “swan-like”.',
          'In Paragraph 5, Dickens mocks this directly by showing Winkle doubled over in an “un-swan-like manner”.',
          'In Paragraph 6, Winkle rockets straight into Bob Sawyer mid-flourish and ends up sitting flat on the ice trying painfully to smile.'
        ],
        modelAnswer: 'After a young lady calls skating “swan-like”, Dickens gleefully shows Winkle hunched double in a “very singular and un-swan-like manner” before crashing straight into Bob Sawyer and ending up flat on the ice.'
      },
      {
        id: 'wk_q6',
        skill: 'Character Reaction',
        paragraphRef: 'Paragraphs 7–8',
        maxMarks: 2,
        question: 'Why is Mr. Pickwick so angry with his friend Mr. Winkle at the end of the scene?',
        markScheme: [
          'Not just because Winkle fell over, but because Winkle boasted and lied about being a skater—embarrassing himself and nearly injuring Bob Sawyer.',
          'Mr. Pickwick hates dishonesty, so he bluntly calls Winkle “a humbug” and “an impostor”.'
        ],
        modelAnswer: 'Mr. Pickwick is furious because Winkle lied and pretended to have a skill he didn’t possess, risking injury and making a fool of himself—so he sternly labels him “a humbug” and “an impostor”.'
      },
      {
        id: 'wk_q7',
        skill: 'Contrast & Foil',
        paragraphRef: 'Paragraph 2',
        maxMarks: 2,
        question: 'Why does Dickens describe Bob Sawyer’s skating in such dazzling detail in Paragraph 2 right before Mr. Winkle steps onto the ice?',
        markScheme: [
          'Bob Sawyer glides effortlessly, cutting figures of eight and circles without stopping for breath while everyone cheers.',
          'Putting this brilliant skill right before Winkle’s hopeless, backwards-skates disaster creates sharp comic contrast and raises the pressure on Winkle.'
        ],
        modelAnswer: 'Showing Bob Sawyer effortlessly cutting circles and figures of eight to loud applause builds up the contrast—making Mr. Winkle’s clumsy, terrified disaster moments later even funnier.'
      },
      {
        id: 'wk_q8',
        skill: 'Humour & Dialogue',
        paragraphRef: 'Paragraph 3',
        maxMarks: 2,
        question: 'How does Sam Weller’s deadpan reply, “Not an uncommon thing upon ice, Sir”, make fun of Mr. Winkle?',
        markScheme: [
          'Mr. Winkle panics and exclaims “How slippery it is, Sam!” as if slippery ice is a surprising flaw.',
          'Sam’s dry, polite understatement mocks Winkle for acting shocked by the most obvious fact about ice, exposing that he has never skated before.'
        ],
        modelAnswer: 'When Winkle gasps in shock that the ice is slippery, Sam’s dry, deadpan reply (“Not an uncommon thing upon ice, Sir”) politely teases him for not even knowing the first thing about skating.'
      },
      {
        id: 'wk_q9',
        skill: 'Cause & Slapstick',
        paragraphRef: 'Paragraphs 5–6',
        maxMarks: 2,
        question: 'What accidentally triggers Mr. Winkle’s high-speed crash into Bob Sawyer in Paragraphs 5 and 6?',
        markScheme: [
          'Mr. Pickwick innocently calls Sam Weller across from the opposite bank.',
          'To pull free from Winkle’s terrified death-grip, Sam has to use a violent effort that unintentionally gives Winkle a huge shove straight into the middle of the skaters.'
        ],
        modelAnswer: 'Mr. Pickwick innocently calls Sam away; when Sam pulls free with a violent tug, he accidentally launches Mr. Winkle like a missile straight into Bob Sawyer in the centre of the reel.'
      },
      {
        id: 'wk_q10',
        skill: 'Comic Detail & Period Humour',
        paragraphRef: 'Paragraph 7',
        maxMarks: 2,
        question: 'What is funny about Mr. Benjamin Allen’s “helpful” medical offer after Winkle’s fall in Paragraph 7?',
        markScheme: [
          'Mr. Winkle says he is “not much” hurt (just rubbing his bruised back), yet Benjamin Allen—an over-enthusiastic medical student—eagerly begs twice to “bleed” him (an old Victorian medical treatment)!',
          'Winkle has to decline hurriedly twice to escape Allen’s terrifying eagerness to practise medicine on him.'
        ],
        modelAnswer: 'Although Winkle only has a bruised back, eager medical student Benjamin Allen keeps begging to “bleed” him—forcing Winkle to refuse twice in a hurry to escape his alarming “help”.'
      }
    ]
  },

  // 8. MARK TWAIN — THE ADVENTURES OF TOM SAWYER (1876)
  {
    id: 'pd_tom_whitewash',
    title: 'The Glorious Whitewasher',
    author: 'Mark Twain',
    sourceBook: 'The Adventures of Tom Sawyer (Chapter II, 1876)',
    subtitle: 'Punished with painting a 30-yard fence on Saturday, Tom tricks the whole village into paying him for the privilege',
    genre: 'Classic Comedic Adventure',
    ukLevel: 'UK Year 7–8 · Age 12–13',
    copyrightNotice: 'Public Domain (Project Gutenberg #74)',
    readingTimeMin: 6,
    accent: '#0369a1',
    accentSoft: '#e0f2fe',
    contextBrief:
      'From Mark Twain’s timeless 1876 classic The Adventures of Tom Sawyer (public domain), this legendary scene shows how pure reverse psychology turns Saturday-morning drudgery into a fortune in marbles, kites, and apples.',
    bigPictureSummary:
      'Facing thirty yards of unpainted fence on a bright Saturday, Tom pretends whitewashing is a rare, delicate art—convincing mocking Ben Rogers to trade his whole apple for the brush, until half the village pays to finish three coats for him.',
    vocab: [
      {
        id: 'ts_delectable',
        word: 'delectable',
        matchForms: ['delectable'],
        paragraphIndex: 0,
        side: 'left',
        pos: 'adjective',
        phonetic: 'dih-LEK-tuh-buhl',
        simpleDefinition: 'Delightful, tempting, and wonderfully appealing to the senses.',
        plainClues: ['delightful', 'tempting', 'heavenly'],
        everydaySentence: 'The warm bakery window displayed trays of delectable apple tarts.'
      },
      {
        id: 'ts_insignificant',
        word: 'insignificant',
        matchForms: ['insignificant'],
        paragraphIndex: 0,
        side: 'right',
        pos: 'adjective',
        phonetic: 'in-sig-NIF-ih-kuhnt',
        simpleDefinition: 'Too tiny or unimportant to make any noticeable difference.',
        plainClues: ['tiny', 'trivial', 'unimportant'],
        everydaySentence: 'A single bucket of water seemed insignificant against the giant sandy castle moat.'
      },
      {
        id: 'ts_inspiration',
        word: 'inspiration',
        matchForms: ['inspiration'],
        paragraphIndex: 1,
        side: 'left',
        pos: 'noun',
        phonetic: 'in-spuh-RAY-shuhn',
        simpleDefinition: 'A sudden, brilliant flash of a clever idea or creative plan.',
        plainClues: ['brainwave', 'bright idea', 'spark'],
        everydaySentence: 'A flash of inspiration struck Maya when she spotted an empty cardboard tube.'
      },
      {
        id: 'ts_tranquilly',
        word: 'tranquilly',
        matchForms: ['tranquilly'],
        paragraphIndex: 2,
        side: 'right',
        pos: 'adverb',
        phonetic: 'TRANG-kwih-lee',
        simpleDefinition: 'Calmly, peacefully, and without the slightest sign of stress.',
        plainClues: ['calmly', 'peacefully', 'serenely'],
        everydaySentence: 'Two ducks floated tranquilly across the mirror-smooth canal.'
      },
      {
        id: 'ts_laborious',
        word: 'laborious',
        matchForms: ['laborious'],
        paragraphIndex: 2,
        side: 'left',
        pos: 'adjective',
        phonetic: 'luh-BOR-ee-uhs',
        simpleDefinition: 'Requiring heavy, slow, serious effort and concentration.',
        plainClues: ['hard work', 'painstaking', 'heavy'],
        everydaySentence: 'Climbing the snowy hill in heavy boots was slow, laborious work.'
      },
      {
        id: 'ts_contemplated',
        word: 'contemplated',
        matchForms: ['contemplated'],
        paragraphIndex: 4,
        side: 'right',
        pos: 'verb',
        phonetic: 'KON-tuhm-play-tid',
        simpleDefinition: 'Studied or thought over someone or something deeply and thoughtfully.',
        plainClues: ['studied thoughtfully', 'pondered', 'considered'],
        everydaySentence: 'The chess player contemplated the board for three minutes before moving her knight.'
      },
      {
        id: 'ts_daintily',
        word: 'daintily',
        matchForms: ['daintily'],
        paragraphIndex: 5,
        side: 'left',
        pos: 'adverb',
        phonetic: 'DAYN-tih-lee',
        simpleDefinition: 'With delicate, neat, careful grace like a master painter.',
        plainClues: ['delicately', 'neatly', 'gracefully'],
        everydaySentence: 'The heron stepped daintily along the mossy stones at the river’s edge.'
      },
      {
        id: 'ts_alacrity',
        word: 'alacrity',
        matchForms: ['alacrity'],
        paragraphIndex: 6,
        side: 'right',
        pos: 'noun',
        phonetic: 'uh-LAK-rih-tee',
        simpleDefinition: 'Brisk, cheerful eagerness and quick willingness.',
        plainClues: ['eagerness', 'keenness', 'cheerful speed'],
        everydaySentence: 'He accepted the offer of a second slice of chocolate cake with obvious alacrity.'
      },
      {
        id: 'ts_dilapidated',
        word: 'dilapidated',
        matchForms: ['dilapidated'],
        paragraphIndex: 6,
        side: 'left',
        pos: 'adjective',
        phonetic: 'dih-LAP-ih-day-tid',
        simpleDefinition: 'Old, battered, broken-down, and falling apart from neglect.',
        plainClues: ['ramshackle', 'battered', 'falling apart'],
        everydaySentence: 'Owls nested inside the rafters of the dilapidated wooden barn.'
      },
      {
        id: 'ts_comprehended',
        word: 'comprehended',
        matchForms: ['comprehended'],
        paragraphIndex: 7,
        side: 'right',
        pos: 'verb',
        phonetic: 'kom-prih-HEN-did',
        simpleDefinition: 'Fully understood and grasped the deeper meaning of an idea.',
        plainClues: ['understood', 'grasped', 'realised'],
        everydaySentence: 'Once he saw the diagram, he immediately comprehended how the pulley worked.'
      }
    ],
    comprehension: [
      {
        id: 'ts_q1',
        skill: 'Language & Hyperbole',
        paragraphRef: 'Paragraph 1',
        maxMarks: 2,
        question: 'Why does Mark Twain compare the unpainted fence to a “far-reaching continent” next to Tom’s “insignificant whitewashed streak”?',
        markScheme: [
          'Exaggeration (hyperbole) shows how overwhelming, endless, and soul-crushing the thirty-yard chore feels to Tom.',
          'Contrasts his tiny bit of progress against the massive work still left.'
        ],
        modelAnswer: 'Calling the fence a “far-reaching continent” exaggerates its size to match Tom’s despair, making his tiny streak of paint look pathetically small against the endless Saturday chore.'
      },
      {
        id: 'ts_q2',
        skill: 'Character & Humour',
        paragraphRef: 'Paragraphs 3–4',
        maxMarks: 2,
        question: 'What is Ben Rogers doing as he approaches Tom, and how does this make him look funny?',
        markScheme: [
          'He is acting out being a river steamboat (“the Big Missouri”)—playing boat, captain, and engine bells all at once, swinging his arms as paddle-wheels and shouting nautical orders.',
          'His serious “pomp and circumstance” while hopping down the street eating an apple is playfully absurd.'
        ],
        modelAnswer: 'Ben is solemnly acting as the steamboat Big Missouri—swinging his arms like paddle-wheels, ringing imaginary bells, and barking orders to himself—making him look hilariously dramatic and carefree.'
      },
      {
        id: 'ts_q3',
        skill: 'Inference & Persuasion',
        paragraphRef: 'Paragraphs 5–6',
        maxMarks: 3,
        question: 'Explain three clever psychological tricks Tom uses to make Ben desperate to paint the fence.',
        markScheme: [
          'Pretends not to notice Ben at first and treats painting like an absorbing work of art (stepping back to admire and criticise touches).',
          'Reframes it as a rare privilege (“Does a boy get a chance to whitewash a fence every day?”).',
          'Refuses Ben’s first requests, claiming Aunt Polly is very particular and only one boy in two thousand can do it well—making Ben bid his entire apple.'
        ],
        modelAnswer: 'First, Tom acts absorbed like a master artist stepping back to admire his brushstrokes. Second, he frames whitewashing as a rare treat. Third, he plays hard to get—claiming only one boy in two thousand can satisfy Aunt Polly—until Ben offers his whole apple.'
      },
      {
        id: 'ts_q4',
        skill: 'Language Analysis',
        paragraphRef: 'Paragraph 7',
        maxMarks: 2,
        question: 'Explain the clever contrast in the sentence: “Tom gave up the brush with reluctance in his face, but alacrity in his heart.”',
        markScheme: [
          'Outside (on his face), Tom acts hesitant and reluctant so Ben thinks he won a huge favour.',
          'Inside (in his heart), Tom is thrilled and eager to hand over the boring chore and sit in the shade eating Ben’s apple.'
        ],
        modelAnswer: 'It contrasts Tom’s outward acting with his inner glee: he puts on a reluctant expression to keep Ben fooled, while secretly bursting with cheerful eagerness to sit in the shade and eat his apple.'
      },
      {
        id: 'ts_q5',
        skill: 'Retrieval & Humour',
        paragraphRef: 'Paragraph 7',
        maxMarks: 2,
        question: 'Name four funny items from the “wealth” Tom collects from the village boys by the middle of the afternoon.',
        markScheme: [
          'Any four of: an apple, a kite, a dead rat on a string, twelve marbles, part of a jews-harp, blue bottle-glass, spool cannon, key that unlocks nothing, chalk, glass stopper, tin soldier, two tadpoles, six fire-crackers, one-eyed kitten, brass door-knob, dog-collar with no dog, knife handle, orange-peel, dilapidated window sash.'
        ],
        modelAnswer: 'Among his hilarious boyish treasures are a dead rat on a string to swing, a key that won’t unlock anything, a dog-collar with no dog, and a couple of tadpoles.'
      },
      {
        id: 'ts_q6',
        skill: 'Theme & Evaluation',
        paragraphRef: 'Paragraph 8',
        maxMarks: 3,
        question: 'According to Mark Twain’s “great law of human action” in Paragraph 8, what is the real difference between Work and Play? Give the English example Twain uses.',
        markScheme: [
          'Work is whatever you are obliged/forced to do; Play is whatever you are not obliged to do (and making something scarce/hard to get makes people desire it).',
          'Example: wealthy English gentlemen pay lots of money to drive four-horse passenger coaches for fun, yet would resign immediately if offered wages for it.'
        ],
        modelAnswer: 'Twain argues that Work is simply whatever you are forced to do, while Play is what you choose freely. He proves this with wealthy English gentlemen who gladly pay to drive four-horse coaches for fun, but would quit on the spot if anyone paid them wages to do it.'
      },
      {
        id: 'ts_q7',
        skill: 'Contrast & Mood',
        paragraphRef: 'Paragraph 1',
        maxMarks: 2,
        question: 'How does Mark Twain contrast the mood of Saturday morning in Paragraph 1 with Tom’s feelings when he sees the fence?',
        markScheme: [
          'The summer world is bright, fresh, full of blossoms, songs, and cheerful energy (Cardiff Hill looks like a “Delectable Land”).',
          'The instant Tom surveys the thirty-yard fence, all gladness leaves him, a “deep melancholy” settles on him, and life feels hollow and burdensome.'
        ],
        modelAnswer: 'Twain fills the village with sunshine, blossoms, and cheerful energy—making Tom’s sudden plunge into “deep melancholy” the moment he stares at the thirty-yard fence feel even heavier.'
      },
      {
        id: 'ts_q8',
        skill: 'Retrieval & Problem-Solving',
        paragraphRef: 'Paragraph 2',
        maxMarks: 2,
        question: 'Why does Tom abandon his first idea of bribing the other boys to paint the fence in Paragraph 2?',
        markScheme: [
          'He empties his pockets and checks his “worldly wealth” (bits of toys, marbles, and trash).',
          'He realises it is not even enough to buy half an hour of pure freedom, forcing him to think of a much smarter plan instead.'
        ],
        modelAnswer: 'When Tom inspects his pockets, he sees that his little collection of marbles and bits of toys isn’t nearly enough to buy even half an hour of freedom—forcing him to invent a cleverer psychological plan.'
      },
      {
        id: 'ts_q9',
        skill: 'Inference & Character',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'How does Tom show impressive self-control when Ben Rogers walks up nibbling an apple in Paragraph 5?',
        markScheme: [
          'Tom’s mouth is literally watering for Ben’s apple, and Ben tries to tease him about going swimming.',
          'Yet Tom refuses to look jealous—he pretends not to notice Ben at first and calmly acts as if whitewashing suits him better than swimming.'
        ],
        modelAnswer: 'Even though Tom’s mouth is watering for Ben’s apple and Ben taunts him about going swimming, Tom ignores the bait and smoothly pretends he wouldn’t trade whitewashing for anything.'
      },
      {
        id: 'ts_q10',
        skill: 'Hyperbole & Humour',
        paragraphRef: 'Paragraphs 7–8',
        maxMarks: 2,
        question: 'What proves how wildly successful Tom’s trick turned out to be by the middle of the afternoon?',
        markScheme: [
          'The fence ended up with three full coats of whitewash while Tom sat idly in the shade enjoying company and snacks.',
          'Twain jokes that if Tom hadn’t run out of whitewash, he would have “bankrupted every boy in the village”.'
        ],
        modelAnswer: 'Not only did Tom lounge in the shade while the fence got three whole coats of whitewash, he collected a mountain of boyish treasures—and would have “bankrupted every boy in the village” if the paint hadn’t run out.'
      }
    ]
  },

  // 9. SIR ARTHUR CONAN DOYLE — A SCANDAL IN BOHEMIA (1891)
  {
    id: 'pd_holmes_witness',
    title: 'Sherlock Holmes: Accidental Best Man',
    author: 'Sir Arthur Conan Doyle',
    sourceBook: 'The Adventures of Sherlock Holmes (“A Scandal in Bohemia”, 1891)',
    subtitle: 'Spying in disguise as a shabby horse-groom, the world’s greatest detective gets dragged straight up to a wedding altar',
    genre: 'Classic Detective Comedy',
    ukLevel: 'UK Year 7–8 · Age 12–13',
    copyrightNotice: 'Public Domain (Project Gutenberg #1661)',
    readingTimeMin: 5,
    accent: '#4f46e5',
    accentSoft: '#eef2ff',
    contextBrief:
      'From Sir Arthur Conan Doyle’s first Sherlock Holmes short story (1891, public domain), Watson is stunned when a disreputable horse-groom bursts into Baker Street—only to reveal Holmes laughing so hard he can barely speak.',
    bigPictureSummary:
      'While secretly trailing Irene Adler and lawyer Godfrey Norton in a scruffy disguise, Sherlock Holmes races their cabs to St. Monica’s church—only to be grabbed by the bridegroom as an emergency wedding witness and handed a gold sovereign by the bride!',
    vocab: [
      {
        id: 'sh_disreputable',
        word: 'disreputable',
        matchForms: ['disreputable'],
        paragraphIndex: 0,
        side: 'left',
        pos: 'adjective',
        phonetic: 'dis-REP-yoo-tuh-buhl',
        simpleDefinition: 'Shabby, scruffy, and untrustworthy-looking, as if up to no good.',
        plainClues: ['scruffy', 'shady-looking', 'unrespectable'],
        everydaySentence: 'The stray tomcat had a notched ear and a wonderfully disreputable swagger.'
      },
      {
        id: 'sh_emerged',
        word: 'emerged',
        matchForms: ['emerged'],
        paragraphIndex: 0,
        side: 'right',
        pos: 'verb',
        phonetic: 'ih-MURJD',
        simpleDefinition: 'Stepped out into view from inside a hidden or enclosed place.',
        plainClues: ['came out', 'appeared', 'stepped forth'],
        everydaySentence: 'Five minutes after diving into the wardrobe, she emerged dressed as a Victorian pirate.'
      },
      {
        id: 'sh_aquiline',
        word: 'aquiline',
        matchForms: ['aquiline'],
        paragraphIndex: 1,
        side: 'left',
        pos: 'adjective',
        phonetic: 'AK-wih-lyn',
        simpleDefinition: 'Sharply curved and proud like an eagle’s beak (often describing a nose or face).',
        plainClues: ['eagle-like', 'sharply curved', 'hawk-like'],
        everydaySentence: 'The Roman statue had a stern brow and a crisp aquiline nose.'
      },
      {
        id: 'sh_flurried',
        word: 'flurried',
        matchForms: ['flurried'],
        paragraphIndex: 2,
        side: 'right',
        pos: 'adjective',
        phonetic: 'FLUR-eed',
        simpleDefinition: 'Rushed, agitated, and breathless with nervous haste.',
        plainClues: ['rushed', 'flustered', 'agitated'],
        everydaySentence: 'Looking flurried after oversleeping, he grabbed his rucksack and dashed for the bus.'
      },
      {
        id: 'sh_landau',
        word: 'landau',
        matchForms: ['landau'],
        paragraphIndex: 3,
        side: 'left',
        pos: 'noun',
        phonetic: 'LAN-daw',
        simpleDefinition: 'An elegant four-wheeled Victorian horse-drawn carriage with a folding roof.',
        plainClues: ['horse carriage', 'smart coach', 'Victorian carriage'],
        everydaySentence: 'The royal guests arrived at the palace gates in an open black landau.'
      },
      {
        id: 'sh_sovereign',
        word: 'sovereign',
        matchForms: ['sovereign'],
        paragraphIndex: 4,
        side: 'right',
        pos: 'noun',
        phonetic: 'SOV-rin',
        simpleDefinition: 'A valuable British gold coin worth one pound in Victorian times.',
        plainClues: ['gold coin', 'pound coin', 'Victorian gold piece'],
        everydaySentence: 'Tipping the cab driver half a sovereign guaranteed the fastest ride across London.'
      },
      {
        id: 'sh_expostulating',
        word: 'expostulating',
        matchForms: ['expostulating'],
        paragraphIndex: 5,
        side: 'left',
        pos: 'verb',
        phonetic: 'ik-SPOS-choo-lay-ting',
        simpleDefinition: 'Arguing earnestly or protesting strongly to talk someone out of something.',
        plainClues: ['protesting', 'arguing earnestly', 'objecting'],
        everydaySentence: 'The umpire stood expostulating with both captains over the rain delay.'
      },
      {
        id: 'sh_lounged',
        word: 'lounged',
        matchForms: ['lounged'],
        paragraphIndex: 5,
        side: 'right',
        pos: 'verb',
        phonetic: 'LOWNJD',
        simpleDefinition: 'Strolled or leaned lazily and casually as if you had nowhere to be.',
        plainClues: ['strolled lazily', 'sauntered', 'slouched casually'],
        everydaySentence: 'Trying to act invisible, the undercover spy lounged beside the museum fountain.'
      },
      {
        id: 'sh_vouching',
        word: 'vouching',
        matchForms: ['vouching'],
        paragraphIndex: 7,
        side: 'left',
        pos: 'verb',
        phonetic: 'VOW-ching',
        simpleDefinition: 'Formally confirming or guaranteeing that something is true and legal.',
        plainClues: ['guaranteeing', 'confirming', 'swearing to'],
        everydaySentence: 'Our form tutor smiled, vouching for the fact that we had genuinely stayed late to help.'
      },
      {
        id: 'sh_preposterous',
        word: 'preposterous',
        matchForms: ['preposterous'],
        paragraphIndex: 7,
        side: 'right',
        pos: 'adjective',
        phonetic: 'prih-POS-tuh-ruhs',
        simpleDefinition: 'Utterly absurd, ridiculous, and completely contrary to common sense.',
        plainClues: ['ridiculous', 'absurd', 'laughable'],
        everydaySentence: 'The idea of a penguin winning the marathon sounded completely preposterous.'
      }
    ],
    comprehension: [
      {
        id: 'sh_q1',
        skill: 'Character & Detail',
        paragraphRef: 'Paragraph 1',
        maxMarks: 2,
        question: 'How do we know Sherlock Holmes’s disguise as a horse-groom was extraordinarily convincing?',
        markScheme: [
          'Even Dr. Watson—who knew Holmes’s disguises well—had to look three times before recognising him.',
          'Within five minutes Holmes transforms right back into his neat tweed-suited self.'
        ],
        modelAnswer: 'Even Holmes’s closest friend Watson, who was used to his disguises, had to stare three times at the scruffy, side-whiskered groom before realising it was Sherlock Holmes.'
      },
      {
        id: 'sh_q2',
        skill: 'Inference',
        paragraphRef: 'Paragraphs 3–4',
        maxMarks: 2,
        question: 'Give two clues from Paragraphs 3 and 4 that show both Godfrey Norton and Irene Adler were in a desperate hurry.',
        markScheme: [
          'Any two of: Norton checks his gold watch and shouts “Drive like the devil” offering half a guinea to arrive in 20 minutes; Irene’s coachman has his coat half-buttoned, tie under his ear, and harness tags sticking out; Irene shoots out the door and also bribes her driver half a sovereign for 20 minutes.'
        ],
        modelAnswer: 'Norton offers half a guinea to reach St. Monica’s in twenty minutes, while Irene’s coachman is so rushed that his coat is half-buttoned, his tie is under his ear, and his harness tags are sticking out.'
      },
      {
        id: 'sh_q3',
        skill: 'Retrieval',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'Why did the cab driver “look twice” at Sherlock Holmes before accepting his fare, and how did Holmes persuade him?',
        markScheme: [
          'Holmes was disguised as a shabby, scruffy out-of-work horse-groom who did not look like he could afford a cab.',
          'Holmes jumped straight in before the driver could object and offered half a sovereign to get there in twenty minutes.'
        ],
        modelAnswer: 'Because Holmes looked like a shabby, broke horse-groom, the cabby hesitated—until Holmes jumped inside immediately and promised half a sovereign for a twenty-minute dash.'
      },
      {
        id: 'sh_q4',
        skill: 'Irony & Humour',
        paragraphRef: 'Paragraphs 6–8',
        maxMarks: 3,
        question: 'Why does Sherlock Holmes call the church episode “the most preposterous position in which I ever found myself”?',
        markScheme: [
          'He went there purely as a secret spy investigating Irene Adler.',
          'Because the clergyman refused to marry them without a witness and only 3 minutes remained, the bridegroom literally grabbed Holmes—still dressed as a scruffy stranger—and dragged him up to the altar to act as their wedding witness / best man!'
        ],
        modelAnswer: 'Holmes sneaked into the church merely to spy on Irene Adler, yet because they lacked a witness with three minutes to spare, the bridegroom grabbed the shabby disguised detective and dragged him up to the altar to legally witness their wedding!'
      },
      {
        id: 'sh_q5',
        skill: 'Inference',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'Why does Sherlock Holmes plan to wear the bride’s gold sovereign on his watch chain?',
        markScheme: [
          'As a humorous keepsake / trophy reminding him of the absurd day he accidentally served as best man at his target’s wedding.',
          'Shows Holmes has a playful sense of humour and enjoys a good laugh at himself.'
        ],
        modelAnswer: 'He wants to keep it as a funny souvenir of the absurd morning he accidentally acted as best man while undercover—revealing Holmes’s playful sense of humour.'
      },
      {
        id: 'sh_q6',
        skill: 'Writer’s Craft',
        paragraphRef: 'Paragraphs 1–2',
        maxMarks: 2,
        question: 'Why is starting the scene with Holmes choking helplessly with laughter before telling the story a clever way to hook the reader?',
        markScheme: [
          'Sherlock Holmes is normally cool, serious, and composed—seeing him collapse in helpless laughter instantly creates curiosity.',
          'Makes the reader eager to hear what could possibly amuse the great detective that much.'
        ],
        modelAnswer: 'Because Holmes is normally calm and serious, watching him fall helplessly back into his armchair choking with laughter immediately makes the reader desperate to find out what happened.'
      },
      {
        id: 'sh_q7',
        skill: 'Inference & Observation',
        paragraphRef: 'Paragraph 2',
        maxMarks: 2,
        question: 'What clue in Paragraph 2 immediately shows Holmes that the handsome visitor (Godfrey Norton) already knows Irene Adler very well?',
        markScheme: [
          'He jumps out of his hansom cab and “brushed past the maid who opened the door with the air of a man who was thoroughly at home”.',
          'A stranger would have waited politely to be announced rather than striding straight inside.'
        ],
        modelAnswer: 'Instead of waiting to be announced, Norton brushes straight past the maid “with the air of a man who was thoroughly at home”, proving he is a close, familiar visitor.'
      },
      {
        id: 'sh_q8',
        skill: 'Retrieval & Deduction',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'Why does Holmes say “It was twenty-five minutes to twelve, and of course it was clear enough what was in the wind” in Paragraph 5?',
        markScheme: [
          'Both Norton and Irene Adler are racing frantically to the Church of St. Monica with a 20-minute deadline before twelve o’clock noon (in Victorian England, legal church weddings had to take place before noon!).',
          'Holmes immediately deduces they are rushing to get married before the midday deadline.'
        ],
        modelAnswer: 'Seeing both of them bribing drivers to reach St. Monica’s church within twenty minutes before noon, Holmes immediately deduces they are racing the clock to get married before the legal deadline.'
      },
      {
        id: 'sh_q9',
        skill: 'Character & Tactics',
        paragraphRef: 'Paragraph 6',
        maxMarks: 2,
        question: 'How does Holmes try to blend in when he enters St. Monica’s church in Paragraph 6, and why does his plan backfire?',
        markScheme: [
          'He strolls casually up the side aisle (“lounged up the side aisle like any other idler who has dropped into a church”) to eavesdrop without drawing suspicion.',
          'Because there isn’t another soul in the empty church, all three at the altar immediately spin round and Godfrey Norton sprints straight over to recruit him!'
        ],
        modelAnswer: 'Holmes tries to look like a casual idler strolling up the side aisle—but because the church is completely empty, he is the only person available, so Norton instantly sprints over to grab him as a witness.'
      },
      {
        id: 'sh_q10',
        skill: 'Humour & Irony',
        paragraphRef: 'Paragraph 8',
        maxMarks: 2,
        question: 'What details in Paragraph 8 make Holmes’s role at the altar sound hilariously rushed and absurd?',
        markScheme: [
          'He is “half-dragged up to the altar”, finds himself “mumbling responses which were whispered in my ear”, and “vouching for things of which I knew nothing”.',
          'Afterwards both the gentleman and the lady thank him warmly while the clergyman beams—all at a ragged, disguised spy who came there to investigate them!'
        ],
        modelAnswer: 'Holmes is half-dragged to the altar, mumbles whispered responses, and legally vouches for people he doesn’t even know—ending up warmly thanked by the newlyweds and the beaming clergyman while still in his scruffy spy disguise!'
      }
    ]
  },

  // 10. O. HENRY — THE RANSOM OF RED CHIEF (1910)
  {
    id: 'pd_red_chief',
    title: 'The Ransom of Red Chief',
    author: 'O. Henry',
    sourceBook: 'Whirligigs (1910)',
    subtitle: 'Two hapless kidnappers snatch a wildly energetic boy—and end up paying his father $250 just to take him back',
    genre: 'Classic Twist-Ending Comedy',
    ukLevel: 'UK Year 7–8 · Age 12–13',
    copyrightNotice: 'Public Domain (Project Gutenberg #1595)',
    readingTimeMin: 6,
    accent: '#b45309',
    accentSoft: '#fef3c7',
    contextBrief:
      'One of the funniest twist-ending stories ever written (O. Henry, 1910, public domain): Sam and Bill kidnap ten-year-old Johnny Dorset expecting an easy $2,000 ransom, only for the boy to terrorise them relentlessly.',
    bigPictureSummary:
      'Forced onto his hands and knees to be ridden “ninety miles” and fed sand for oats, exhausted kidnapper Bill tries to send Johnny home—only for the boy to follow him right back, forcing the desperate duo to pay Johnny’s father $250 to take his son off their hands!',
    vocab: [
      {
        id: 'rc_apparition',
        word: 'apparition',
        matchForms: ['apparition'],
        paragraphIndex: 0,
        side: 'left',
        pos: 'noun',
        phonetic: 'ap-uh-RISH-uhn',
        simpleDefinition: 'A ghostly vision or phantom (here Bill comically mixes it up with “aberration”, meaning temporary madness!).',
        plainClues: ['ghostly vision', 'funny mix-up for madness', 'delusion'],
        everydaySentence: 'Bill hilariously used the word apparition when he meant a moment of temporary madness.'
      },
      {
        id: 'rc_prominent',
        word: 'prominent',
        matchForms: ['prominent'],
        paragraphIndex: 0,
        side: 'right',
        pos: 'adjective',
        phonetic: 'PROM-ih-nuhnt',
        simpleDefinition: 'Well-known, important, and standing out noticeably in a community.',
        plainClues: ['important', 'well-known', 'leading'],
        everydaySentence: 'A prominent local scientist came to open the school’s new chemistry laboratory.'
      },
      {
        id: 'rc_renegade',
        word: 'renegade',
        matchForms: ['renegade'],
        paragraphIndex: 2,
        side: 'left',
        pos: 'noun',
        phonetic: 'REN-ih-gayd',
        simpleDefinition: 'A traitor or deserter who abandons their partner, team, or agreed plan.',
        plainClues: ['deserter', 'quitter', 'traitor'],
        everydaySentence: 'The pirate captain glared at the renegade who tried to row off with the map.'
      },
      {
        id: 'rc_depredation',
        word: 'depredation',
        matchForms: ['depredation'],
        paragraphIndex: 2,
        side: 'right',
        pos: 'noun',
        phonetic: 'dep-rih-DAY-shuhn',
        simpleDefinition: 'Plundering, raiding, or crooked mischief (Bill uses grand words for their silly crime!).',
        plainClues: ['plundering', 'raiding', 'mischief'],
        everydaySentence: 'The squirrels carried out daily depredation on the bird-feeder until we moved it.'
      },
      {
        id: 'rc_subjugated',
        word: 'subjugated',
        matchForms: ['subjugated'],
        paragraphIndex: 2,
        side: 'left',
        pos: 'verb',
        phonetic: 'SUB-joo-gay-tid',
        simpleDefinition: 'Conquered, overpowered, and forced under someone else’s total control.',
        plainClues: ['overpowered', 'conquered', 'forced to obey'],
        everydaySentence: 'The tiny terrier soon subjugated the much larger sheepdog into sharing his cushion.'
      },
      {
        id: 'rc_palatable',
        word: 'palatable',
        matchForms: ['palatable'],
        paragraphIndex: 3,
        side: 'right',
        pos: 'adjective',
        phonetic: 'PAL-uh-tuh-buhl',
        simpleDefinition: 'Pleasant, tasty, or at least bearable enough to eat.',
        plainClues: ['tasty', 'edible', 'pleasant to eat'],
        everydaySentence: 'A generous spoonful of honey made the sour lemon medicine much more palatable.'
      },
      {
        id: 'rc_chronic',
        word: 'chronic',
        matchForms: ['chronic'],
        paragraphIndex: 4,
        side: 'left',
        pos: 'adjective',
        phonetic: 'KRON-ik',
        simpleDefinition: 'Long-lasting, persistent, or constantly coming back again and again.',
        plainClues: ['ongoing', 'constant', 'long-term'],
        everydaySentence: 'Our wooden garden gate had a chronic squeak that oiled hinges only fixed for a week.'
      },
      {
        id: 'rc_impudent',
        word: 'impudent',
        matchForms: ['impudent'],
        paragraphIndex: 5,
        side: 'right',
        pos: 'adjective',
        phonetic: 'IM-pyoo-duhnt',
        simpleDefinition: 'Boldly cheeky, disrespectful, and shamelessly impertinent.',
        plainClues: ['cheeky', 'brazen', 'boldly rude'],
        everydaySentence: 'The impudent magpie swooped down and stole a shiny silver teaspoon off the patio table.'
      },
      {
        id: 'rc_spendthrift',
        word: 'spendthrift',
        matchForms: ['spendthrift'],
        paragraphIndex: 5,
        side: 'left',
        pos: 'noun',
        phonetic: 'SPEND-thrift',
        simpleDefinition: 'Someone who spends or gives away money recklessly and extravagantly.',
        plainClues: ['big spender', 'generous to a fault', 'wasteful spender'],
        everydaySentence: 'Calling a miser a spendthrift was Bill’s hilarious way of saying $250 felt like a bargain!'
      },
      {
        id: 'rc_trippingly',
        word: 'trippingly',
        matchForms: ['trippingly'],
        paragraphIndex: 7,
        side: 'right',
        pos: 'adverb',
        phonetic: 'TRIP-ing-lee',
        simpleDefinition: 'Quickly, lightly, and briskly—moving at top nimble speed.',
        plainClues: ['briskly', 'lightly and fast', 'at a sprint'],
        everydaySentence: 'At the sound of the lunch bell, Year 8 moved trippingly down the staircase.'
      }
    ],
    comprehension: [
      {
        id: 'rc_q1',
        skill: 'Irony & Setup',
        paragraphRef: 'Paragraphs 1–2',
        maxMarks: 2,
        question: 'How does O. Henry flip the normal roles of “kidnapper” and “captive” right away in Paragraph 2?',
        markScheme: [
          'Instead of the boy being scared and obeying the kidnappers, Red Chief bosses Bill around and forces grown-man Bill onto his hands and knees to be his horse.',
          'Bill looks like “a rabbit when you catch it in a trap” while the boy digs his heels into his ribs.'
        ],
        modelAnswer: 'Normally a captive obeys the kidnappers, yet here ten-year-old Red Chief forces grown-up Bill onto all fours to play his horse—making Bill look “like a rabbit when you catch it in a trap”.'
      },
      {
        id: 'rc_q2',
        skill: 'Retrieval & Humour',
        paragraphRef: 'Paragraph 4',
        maxMarks: 3,
        question: 'List three ridiculous torments Bill describes suffering before he finally snapped and tried to send the boy home.',
        markScheme: [
          'Being ridden “ninety miles to the stockade”.',
          'Being fed sand as a substitute for oats.',
          'Having to answer impossible questions for an hour (why there is nothing in holes, how a road runs both ways, what makes grass green)—plus being kicked black-and-blue and bitten on the hand.'
        ],
        modelAnswer: 'Bill was ridden “ninety miles”, fed sand instead of oats, quizzed for an hour on impossible riddles like why there is nothing in holes, and kicked black-and-blue down the mountain.'
      },
      {
        id: 'rc_q3',
        skill: 'Comic Timing',
        paragraphRef: 'Paragraph 5',
        maxMarks: 2,
        question: 'Why does Sam carefully ask Bill if there is any heart disease in his family before telling him to turn around?',
        markScheme: [
          'Sam can see the grinning boy standing quietly eight feet right behind Bill!',
          'Bill thinks he is finally free and peaceful, so Sam knows the shock of seeing Johnny back again might almost give Bill a heart attack.'
        ],
        modelAnswer: 'Because Bill is beaming with relief believing Johnny is gone, while Sam sees the boy grinning right behind him—and knows the sudden shock might nearly stop Bill’s heart.'
      },
      {
        id: 'rc_q4',
        skill: 'Twist & Irony',
        paragraphRef: 'Paragraphs 5–6',
        maxMarks: 3,
        question: 'What is Ebenezer Dorset’s hilarious “counter-proposition”, and why does he warn them to bring Johnny back at night?',
        markScheme: [
          'Instead of paying $1,500 ransom, the father demands that the kidnappers pay HIM $250 in cash to take Johnny off their hands!',
          'He warns them to come at night because the neighbours think Johnny is gone and might attack anyone they catch bringing the noisy troublemaker back!'
        ],
        modelAnswer: 'Ebenezer Dorset demands that the kidnappers pay him $250 to take Johnny back, and warns them to return at night because the relieved neighbours might turn on anyone caught bringing the boy home!'
      },
      {
        id: 'rc_q5',
        skill: 'Character & Humour',
        paragraphRef: 'Paragraph 6',
        maxMarks: 2,
        question: 'Why does Bill call Mr. Dorset “a thorough gentleman” and “a spendthrift” for charging them $250?',
        markScheme: [
          'Bill is so utterly terrified of spending another night with Johnny that paying $250 feels like an amazingly generous bargain.',
          'He thinks Mr. Dorset could easily have charged them far more!'
        ],
        modelAnswer: 'Bill is so desperate to escape one more night with Johnny that paying $250 seems like an unbelievably generous bargain—joking that Mr. Dorset is practically giving money away by not demanding more.'
      },
      {
        id: 'rc_q6',
        skill: 'Ending & Imagery',
        paragraphRef: 'Paragraphs 7–8',
        maxMarks: 2,
        question: 'How does the final image of Johnny clinging to Bill’s leg and Bill sprinting away end the story on a brilliant punchline?',
        markScheme: [
          'Johnny howls like a calliope and clings “tight as a leech” because he doesn’t want to leave his fun kidnappers.',
          'His father can only hold him for ten minutes—and even though Bill is fat and it is pitch dark, sheer terror makes him sprint a mile and a half ahead toward Canada!'
        ],
        modelAnswer: 'In a final reversal, the boy clings to Bill like a leech howling to stay with his kidnappers—and the instant his father peels him off for ten minutes, terrified Bill outruns Sam by a mile and a half heading straight for Canada.'
      },
      {
        id: 'rc_q7',
        skill: 'Character & Foreshadowing',
        paragraphRef: 'Paragraph 1',
        maxMarks: 2,
        question: 'Look at the opening line “It looked like a good thing: but wait till I tell you” and the description of Ebenezer Dorset. What clues hint early on that the kidnapping scheme will go badly wrong?',
        markScheme: [
          'The narrator repeats “but wait till I tell you” twice, warning the reader that their confident plan is about to backfire.',
          'Bill already calls the plan “a moment of temporary mental apparition” (madness), and the father is described as “tight” and stern—hardly someone likely to hand over $2,000 easily.'
        ],
        modelAnswer: 'Sam warns twice “but wait till I tell you” and quotes Bill calling it temporary madness, while describing Ebenezer Dorset as “tight” and stern—strongly hinting the kidnappers are in for a nasty surprise.'
      },
      {
        id: 'rc_q8',
        skill: 'Language & Humour',
        paragraphRef: 'Paragraph 3',
        maxMarks: 2,
        question: 'How does Bill’s exaggerated, grand vocabulary in Paragraph 3 (“martyrs”, “supernatural tortures”, “articles of depredation”) make his surrender even funnier?',
        markScheme: [
          'Bill compares himself to ancient martyrs enduring “supernatural tortures” and talks about kidnapping like a noble contract (“articles of depredation”).',
          'Using such dramatic, high-flown language for being bossed around by one lively ten-year-old boy creates hilarious mock-heroic comedy.'
        ],
        modelAnswer: 'Comparing himself to ancient martyrs suffering “supernatural tortures” because he couldn’t handle one energetic ten-year-old boy uses dramatic exaggeration to make Bill’s total defeat hilariously funny.'
      },
      {
        id: 'rc_q9',
        skill: 'Retrieval & Cleverness',
        paragraphRef: 'Paragraph 7',
        maxMarks: 2,
        question: 'How do Sam and Bill manage to persuade Johnny to walk back to his father’s house at midnight without suspecting anything?',
        markScheme: [
          'They trick him by claiming his father has bought him a silver-mounted rifle and a pair of moccasins.',
          'They also promise they are all going to hunt bears together the very next day.'
        ],
        modelAnswer: 'They lure Johnny home by promising his father has bought him a silver-mounted rifle and moccasins, and claiming they will all go bear-hunting together the next day.'
      },
      {
        id: 'rc_q10',
        skill: 'Comparison & Simile',
        paragraphRef: 'Paragraph 7',
        maxMarks: 2,
        question: 'Look at the two similes in Paragraph 7: Johnny “fastened himself as tight as a leech to Bill’s leg” and his father “peeled him away gradually, like a porous plaster.” What effect do these comparisons create?',
        markScheme: [
          '“Tight as a leech” shows Johnny clinging desperately and stubbornly to terrified Bill, refusing to let go.',
          '“Peeled him away… like a porous plaster” creates a vivid, comical physical picture of the father slowly unsticking his shrieking son bit by bit from Bill’s leg.'
        ],
        modelAnswer: '“Tight as a leech” shows Johnny clamping onto Bill like a stubborn little parasite, while “peeled him away… like a porous plaster” paints a hilarious picture of his father slowly prising him off Bill’s leg bit by bit.'
      }
    ]
  }
]
