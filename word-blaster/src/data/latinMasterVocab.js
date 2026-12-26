/**
 * Complete Galore Park English–Latin Master Vocabulary (Pages 130–132)
 * + Everyday Classical Latin Essentials: Days of the Week, Months of the Year,
 *   Numbers 1–100, Ordinals 1st–10th, and Seasons & Time.
 *
 * Organized into 15 focused thematic/POS chapters for mobile-first
 * "See & Type → Vanish → Type from Memory" mastery.
 */

const UNITS = [
  null,
  { la: 'ūnus', roman: 'I' },
  { la: 'duo', roman: 'II', alt: ['duō'] },
  { la: 'trēs', roman: 'III' },
  { la: 'quattuor', roman: 'IV' },
  { la: 'quīnque', roman: 'V' },
  { la: 'sex', roman: 'VI' },
  { la: 'septem', roman: 'VII' },
  { la: 'octō', roman: 'VIII' },
  { la: 'novem', roman: 'IX' }
]

const TENS = {
  10: { la: 'decem', roman: 'X' },
  20: { la: 'vīgintī', roman: 'XX' },
  30: { la: 'trīgintā', roman: 'XXX' },
  40: { la: 'quadrāgintā', roman: 'XL' },
  50: { la: 'quīnquāgintā', roman: 'L' },
  60: { la: 'sexāgintā', roman: 'LX' },
  70: { la: 'septuāgintā', roman: 'LXX' },
  80: { la: 'octōgintā', roman: 'LXXX' },
  90: { la: 'nōnāgintā', roman: 'XC' },
  100: { la: 'centum', roman: 'C' }
}

const TEENS = {
  11: { la: 'ūndecim', roman: 'XI', hint: 'ūnus + decem → ūndecim (11).' },
  12: { la: 'duodecim', roman: 'XII', hint: 'duo + decem → duodecim (12).' },
  13: { la: 'tredecim', roman: 'XIII', hint: 'trēs + decem → tredecim (13).' },
  14: { la: 'quattuordecim', roman: 'XIV', hint: 'quattuor + decem → quattuordecim (14).' },
  15: { la: 'quīndecim', roman: 'XV', hint: 'quīnque + decem → quīndecim (15).' },
  16: { la: 'sēdecim', roman: 'XVI', hint: 'sex + decem → sēdecim (16).' },
  17: { la: 'septendecim', roman: 'XVII', hint: 'septem + decem → septendecim (17).' },
  18: {
    la: 'duodēvīgintī',
    roman: 'XVIII',
    accepts: ['duodēvīgintī', 'octōdecim'],
    hint: 'Classical Latin counts down from 20: duo-dē-vīgintī ("two from twenty"). octōdecim also accepted.'
  },
  19: {
    la: 'ūndēvīgintī',
    roman: 'XIX',
    accepts: ['ūndēvīgintī', 'novendecim'],
    hint: 'Classical Latin counts down from 20: ūn-dē-vīgintī ("one from twenty"). novendecim also accepted.'
  }
}

const ENGLISH_UNITS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
const ENGLISH_TEENS = {
  11: 'Eleven',
  12: 'Twelve',
  13: 'Thirteen',
  14: 'Fourteen',
  15: 'Fifteen',
  16: 'Sixteen',
  17: 'Seventeen',
  18: 'Eighteen',
  19: 'Nineteen'
}
const ENGLISH_TENS = {
  10: 'Ten',
  20: 'Twenty',
  30: 'Thirty',
  40: 'Forty',
  50: 'Fifty',
  60: 'Sixty',
  70: 'Seventy',
  80: 'Eighty',
  90: 'Ninety',
  100: 'One hundred'
}

function buildNumberItem(n, chapterMeta) {
  let en
  let la
  let roman
  let accepts
  let hint

  if (n <= 9) {
    en = `${ENGLISH_UNITS[n]} (${n})`
    la = UNITS[n].la
    roman = UNITS[n].roman
    accepts = UNITS[n].alt ? [la, ...UNITS[n].alt] : undefined
    hint = `Cardinal number ${n} (${roman}).`
  } else if (TENS[n]) {
    en = `${ENGLISH_TENS[n]} (${n})`
    la = TENS[n].la
    roman = TENS[n].roman
    hint = `Key ten: ${n} (${roman}) — memorize this to build compound numbers!`
  } else if (TEENS[n]) {
    en = `${ENGLISH_TEENS[n]} (${n})`
    la = TEENS[n].la
    roman = TEENS[n].roman
    accepts = TEENS[n].accepts
    hint = TEENS[n].hint
  } else {
    const ten = Math.floor(n / 10) * 10
    const unit = n % 10
    const nextTen = ten + 10
    en = `${ENGLISH_TENS[ten]}-${ENGLISH_UNITS[unit].toLowerCase()} (${n})`
    roman = `${TENS[ten].roman}${UNITS[unit].roman}`
    const additive = `${TENS[ten].la} ${UNITS[unit].la}`
    const reversed = `${UNITS[unit].la} et ${TENS[ten].la}`

    if (unit === 8) {
      la = `duodē${TENS[nextTen].la}`
      accepts = [la, additive, reversed]
      hint = `Classical Latin subtracts 2 from ${nextTen}: duo-dē-${TENS[nextTen].la}. ("${additive}" also accepted.)`
    } else if (unit === 9) {
      la = `ūndē${TENS[nextTen].la}`
      accepts = [la, additive, reversed]
      hint = `Classical Latin subtracts 1 from ${nextTen}: ūn-dē-${TENS[nextTen].la}. ("${additive}" also accepted.)`
    } else {
      la = additive
      accepts = [additive, reversed]
      hint = `${TENS[ten].la} (${ten}) + ${UNITS[unit].la} (${unit}) = ${n} (${roman}).`
    }
  }

  return {
    id: `mv_num_${n}`,
    la,
    en,
    dictForm: `${la} (${roman})`,
    accepts,
    type: 'word',
    tag: `Number · ${roman}`,
    hint,
    posCategory: 'numbers',
    sectionKind: 'vocab',
    vocabGroup: 'numbers',
    ...chapterMeta
  }
}

function buildNumberRange(start, end, chapterMeta) {
  const out = []
  for (let n = start; n <= end; n += 1) {
    out.push(buildNumberItem(n, chapterMeta))
  }
  return out
}

const ORDINALS_1_TO_10 = [
  { id: 'mv_ord_1', la: 'prīmus', en: 'First (1st)', dictForm: 'prīmus, -a, -um', tag: 'Ordinal adj.', hint: '1st — agrees like bonus, -a, -um.' },
  { id: 'mv_ord_2', la: 'secundus', en: 'Second (2nd)', dictForm: 'secundus, -a, -um', tag: 'Ordinal adj.', hint: '2nd — agrees like bonus, -a, -um.' },
  { id: 'mv_ord_3', la: 'tertius', en: 'Third (3rd)', dictForm: 'tertius, -a, -um', tag: 'Ordinal adj.', hint: '3rd — agrees like bonus, -a, -um.' },
  { id: 'mv_ord_4', la: 'quārtus', en: 'Fourth (4th)', dictForm: 'quārtus, -a, -um', tag: 'Ordinal adj.', hint: '4th — long ā: QUĀR-tus.' },
  { id: 'mv_ord_5', la: 'quīntus', en: 'Fifth (5th)', dictForm: 'quīntus, -a, -um', tag: 'Ordinal adj.', hint: '5th — long ī: QUĪN-tus.' },
  { id: 'mv_ord_6', la: 'sextus', en: 'Sixth (6th)', dictForm: 'sextus, -a, -um', tag: 'Ordinal adj.', hint: '6th — from sex.' },
  { id: 'mv_ord_7', la: 'septimus', en: 'Seventh (7th)', dictForm: 'septimus, -a, -um', tag: 'Ordinal adj.', hint: '7th — from septem.' },
  { id: 'mv_ord_8', la: 'octāvus', en: 'Eighth (8th)', dictForm: 'octāvus, -a, -um', tag: 'Ordinal adj.', hint: '8th — Classical v = w: oc-TĀ-wus.' },
  { id: 'mv_ord_9', la: 'nōnus', en: 'Ninth (9th)', dictForm: 'nōnus, -a, -um', tag: 'Ordinal adj.', hint: '9th — long ō: NŌ-nus.' },
  { id: 'mv_ord_10', la: 'decimus', en: 'Tenth (10th)', dictForm: 'decimus, -a, -um', tag: 'Ordinal adj.', hint: '10th — hard c (/dekimus/).' }
]

const RAW_VOCAB_CHAPTERS = [
  // =========================================================================
  // CORE EXAM VOCABULARY (All 227 entries from uploaded Galore Park pp. 130–132)
  // =========================================================================
  {
    id: 'vch_nouns_people',
    number: 1,
    icon: '👥',
    title: 'Nouns: People & Gods',
    subtitle: '20 core nouns for family, roles, gods & Romans',
    group: 'exam',
    posCategory: 'nouns',
    accent: '#1c88f5',
    items: [
      { id: 'mv_agricola', la: 'agricola', en: 'Farmer', dictForm: 'agricola, -ae, m.', tag: '1st decl. masc.', hint: '1st declension noun that is masculine (pain-in-the-neck rule: agricola, nauta, poēta, incola).' },
      { id: 'mv_amicus', la: 'amīcus', en: 'Friend', dictForm: 'amīcus, amīcī, m.', tag: '2nd decl. masc.', hint: 'Hard c (/amiːkus/); related to amō.' },
      { id: 'mv_ancilla', la: 'ancilla', en: 'Slave-girl', dictForm: 'ancilla, -ae, f.', tag: '1st decl. fem.', hint: 'Hard c (/ankilla/) and double ll.' },
      { id: 'mv_dea', la: 'dea', en: 'Goddess', dictForm: 'dea, -ae, f.', tag: '1st decl. fem.', hint: 'Feminine partner of deus.' },
      { id: 'mv_deus', la: 'deus', en: 'God', dictForm: 'deus, deī, m.', tag: '2nd decl. masc.', hint: '2nd declension masculine.' },
      { id: 'mv_dominus', la: 'dominus', en: 'Master, lord', dictForm: 'dominus, dominī, m.', tag: '2nd decl. masc.', hint: 'Master of a household or lord (compare magister = teacher).' },
      { id: 'mv_femina', la: 'fēmina', en: 'Woman', dictForm: 'fēmina, -ae, f.', tag: '1st decl. fem.', hint: 'Long ē in first syllable: FĒ-mi-na.' },
      { id: 'mv_filia', la: 'fīlia', en: 'Daughter', dictForm: 'fīlia, -ae, f.', tag: '1st decl. fem.', hint: 'Long ī in first syllable: FĪ-li-a.' },
      { id: 'mv_filius', la: 'fīlius', en: 'Son', dictForm: 'fīlius, fīliī, m.', tag: '2nd decl. masc.', hint: 'Long ī: FĪ-li-us.' },
      { id: 'mv_incola', la: 'incola', en: 'Inhabitant', dictForm: 'incola, -ae, c.', tag: '1st decl. common', hint: 'Common gender (m. or f.) in the 1st declension.' },
      { id: 'mv_magister', la: 'magister', en: 'Master, teacher', dictForm: 'magister, magistrī, m.', tag: '2nd decl. (-er)', hint: 'Drops the -e- in the stem: magistr-.' },
      { id: 'mv_nauta', la: 'nauta', en: 'Sailor', dictForm: 'nauta, -ae, m.', tag: '1st decl. masc.', hint: 'Diphthong au = "ow" (NOW-ta); masculine 1st declension.' },
      { id: 'mv_nuntius', la: 'nūntius', en: 'Messenger', dictForm: 'nūntius, nūntiī, m.', tag: '2nd decl. masc.', hint: 'Long ū: NŪN-ti-us.' },
      { id: 'mv_poeta', la: 'poēta', en: 'Poet', dictForm: 'poēta, -ae, m.', tag: '1st decl. masc.', hint: 'Three syllables: po-Ē-ta; masculine 1st declension.' },
      { id: 'mv_puella', la: 'puella', en: 'Girl', dictForm: 'puella, -ae, f.', tag: '1st decl. fem.', hint: 'Double ll: pu-EL-la.' },
      { id: 'mv_puer', la: 'puer', en: 'Boy', dictForm: 'puer, puerī, m.', tag: '2nd decl. (-er)', hint: 'Keeps the -e- in the stem: puer-.' },
      { id: 'mv_regina', la: 'rēgīna', en: 'Queen', dictForm: 'rēgīna, -ae, f.', tag: '1st decl. fem.', hint: 'Hard g (/reːɡiːna/); stress on -gī-.' },
      { id: 'mv_servus', la: 'servus', en: 'Slave', dictForm: 'servus, servī, m.', tag: '2nd decl. masc.', hint: 'Classical v = w: SER-wus.' },
      { id: 'mv_socius', la: 'socius', en: 'Companion', dictForm: 'socius, -iī, m.', tag: '2nd decl. masc.', hint: 'Hard c (/sokius/).' },
      { id: 'mv_vir', la: 'vir', en: 'Man', dictForm: 'vir, virī, m.', tag: '2nd decl. masc.', hint: 'Classical v = w: wir.' }
    ]
  },
  {
    id: 'vch_nouns_world',
    number: 2,
    icon: '⚔️',
    title: 'Nouns: War, Places & Nature',
    subtitle: '29 nouns for battles, towns, weapons, land & sea',
    group: 'exam',
    posCategory: 'nouns',
    accent: '#0ea5a4',
    items: [
      { id: 'mv_ager', la: 'ager', en: 'Field', dictForm: 'ager, agrī, m.', tag: '2nd decl. (-er)', hint: 'Drops -e- in stem: agr- (English: agriculture).' },
      { id: 'mv_aqua', la: 'aqua', en: 'Water', dictForm: 'aqua, -ae, f.', tag: '1st decl. fem.', hint: 'qu = kw: A-kwa.' },
      { id: 'mv_aurum', la: 'aurum', en: 'Gold', dictForm: 'aurum, -ī, n.', tag: '2nd decl. neut.', hint: 'Diphthong au = "ow": OW-rum (chemical symbol Au).' },
      { id: 'mv_auxilium', la: 'auxilium', en: 'Help', dictForm: 'auxilium, -iī, n.', tag: '2nd decl. neut.', hint: '2nd declension neuter; plural auxilia = reinforcements.' },
      { id: 'mv_bellum', la: 'bellum', en: 'War', dictForm: 'bellum, bellī, n.', tag: '2nd decl. neut.', hint: '2nd declension neuter (plural bella).' },
      { id: 'mv_caelum', la: 'caelum', en: 'Sky', dictForm: 'caelum, -ī, n.', tag: '2nd decl. neut.', hint: 'Classical ae = "eye", hard c: KYE-lum.' },
      { id: 'mv_cibus', la: 'cibus', en: 'Food', dictForm: 'cibus, cibī, m.', tag: '2nd decl. masc.', hint: 'Hard c (/kibus/): KI-bus.' },
      { id: 'mv_equus', la: 'equus', en: 'Horse', dictForm: 'equus, equī, m.', tag: '2nd decl. masc.', hint: 'Double u: E-kwus.' },
      { id: 'mv_gladius', la: 'gladius', en: 'Sword', dictForm: 'gladius, gladiī, m.', tag: '2nd decl. masc.', hint: '2nd declension masculine (English: gladiator).' },
      { id: 'mv_hasta', la: 'hasta', en: 'Spear', dictForm: 'hasta, -ae, f.', tag: '1st decl. fem.', hint: '1st declension feminine.' },
      { id: 'mv_insula', la: 'īnsula', en: 'Island', dictForm: 'īnsula, -ae, f.', tag: '1st decl. fem.', hint: 'Long ī: ĪN-su-la (English: insular).' },
      { id: 'mv_ira', la: 'īra', en: 'Anger', dictForm: 'īra, -ae, f.', tag: '1st decl. fem.', hint: 'Long ī: Ī-ra (English: irate).' },
      { id: 'mv_liber', la: 'liber', en: 'Book', dictForm: 'liber, librī, m.', tag: '2nd decl. (-er)', hint: 'Drops -e- in stem: libr- (English: library).' },
      { id: 'mv_locus', la: 'locus', en: 'Place', dictForm: 'locus, -ī, m.', tag: '2nd decl. masc.', hint: 'Noun = place (compare pōnō = I place).' },
      { id: 'mv_murus', la: 'mūrus', en: 'Wall', dictForm: 'mūrus, mūrī, m.', tag: '2nd decl. masc.', hint: 'Long ū: MŪ-rus (English: mural).' },
      { id: 'mv_oppidum', la: 'oppidum', en: 'Town', dictForm: 'oppidum, oppidī, n.', tag: '2nd decl. neut.', hint: '2nd declension neuter; double pp.' },
      { id: 'mv_patria', la: 'patria', en: 'Country, fatherland', dictForm: 'patria, -ae, f.', tag: '1st decl. fem.', hint: '1st declension feminine (English: patriot).' },
      { id: 'mv_periculum', la: 'perīculum', en: 'Danger', dictForm: 'perīculum, perīculī, n.', tag: '2nd decl. neut.', hint: 'Long ī, hard c: pe-RĪ-ku-lum.' },
      { id: 'mv_proelium', la: 'proelium', en: 'Battle', dictForm: 'proelium, -iī, n.', tag: '2nd decl. neut.', hint: 'Diphthong oe = "oy": PROY-li-um.' },
      { id: 'mv_sagitta', la: 'sagitta', en: 'Arrow', dictForm: 'sagitta, -ae, f.', tag: '1st decl. fem.', hint: 'Hard g, double tt: sa-GIT-ta.' },
      { id: 'mv_scutum', la: 'scūtum', en: 'Shield', dictForm: 'scūtum, scūtī, n.', tag: '2nd decl. neut.', hint: 'Long ū: SKŪ-tum.' },
      { id: 'mv_templum', la: 'templum', en: 'Temple', dictForm: 'templum, templī, n.', tag: '2nd decl. neut.', hint: '2nd declension neuter.' },
      { id: 'mv_terra', la: 'terra', en: 'Land, ground', dictForm: 'terra, -ae, f.', tag: '1st decl. fem.', hint: 'Rolled double rr: TER-ra.' },
      { id: 'mv_turba', la: 'turba', en: 'Crowd', dictForm: 'turba, -ae, f.', tag: '1st decl. fem.', hint: '1st declension feminine (English: turbulent).' },
      { id: 'mv_unda', la: 'unda', en: 'Wave', dictForm: 'unda, -ae, f.', tag: '1st decl. fem.', hint: '1st declension feminine (English: undulate).' },
      { id: 'mv_ventus', la: 'ventus', en: 'Wind', dictForm: 'ventus, -ī, m.', tag: '2nd decl. masc.', hint: 'Classical v = w: WEN-tus.' },
      { id: 'mv_verbum', la: 'verbum', en: 'Word', dictForm: 'verbum, verbī, n.', tag: '2nd decl. neut.', hint: 'Classical v = w: WER-bum.' },
      { id: 'mv_via', la: 'via', en: 'Road, street', dictForm: 'via, -ae, f.', tag: '1st decl. fem.', hint: 'Classical v = w: WI-a.' },
      { id: 'mv_vinum', la: 'vīnum', en: 'Wine', dictForm: 'vīnum, -ī, n.', tag: '2nd decl. neut.', hint: 'Classical v = w, long ī: WĪ-num.' }
    ]
  },
  {
    id: 'vch_verbs_1',
    number: 3,
    icon: '🔥',
    title: 'Verbs: 1st Conjugation (-āre)',
    subtitle: '21 regular 1st conjugation action verbs like amō',
    group: 'exam',
    posCategory: 'verbs',
    accent: '#b45309',
    items: [
      { id: 'mv_aedifico', la: 'aedificō', en: 'I build', dictForm: 'aedificō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'ae = "eye", hard c: eye-DI-fi-kō.' },
      { id: 'mv_amo', la: 'amō', en: 'I love, like', dictForm: 'amō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'Model 1st conjugation verb.' },
      { id: 'mv_canto', la: 'cantō', en: 'I sing', dictForm: 'cantō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'Hard c: KAN-tō.' },
      { id: 'mv_clamo', la: 'clāmō', en: 'I shout', dictForm: 'clāmō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'Long ā: KLĀ-mō.' },
      { id: 'mv_do', la: 'dō', en: 'I give', dictForm: 'dō, dăre, dedī, dătum', tag: '1st conj. verb', hint: 'Short a in dare and datum!' },
      { id: 'mv_festino', la: 'festīnō', en: 'I hurry', dictForm: 'festīnō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'Long ī: fes-TĪ-nō.' },
      { id: 'mv_habito', la: 'habitō', en: 'I live (in)', dictForm: 'habitō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: '1st conjugation: HA-bi-tō.' },
      { id: 'mv_intro', la: 'intrō', en: 'I enter', dictForm: 'intrō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: '1st conjugation: IN-trō.' },
      { id: 'mv_laboro', la: 'labōrō', en: 'I work', dictForm: 'labōrō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'Long ō: la-BŌ-rō.' },
      { id: 'mv_laudo', la: 'laudō', en: 'I praise', dictForm: 'laudō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'au = "ow": LOW-dō.' },
      { id: 'mv_navigo', la: 'nāvigō', en: 'I sail', dictForm: 'nāvigō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'Classical v = w, hard g: NĀ-wi-gō.' },
      { id: 'mv_neco', la: 'necō', en: 'I kill', dictForm: 'necō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'Hard c: NE-kō.' },
      { id: 'mv_oppugno', la: 'oppugnō', en: 'I attack', dictForm: 'oppugnō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'ob + pugnō → oppugnō.' },
      { id: 'mv_paro', la: 'parō', en: 'I prepare', dictForm: 'parō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: '1st conjugation: PA-rō.' },
      { id: 'mv_porto', la: 'portō', en: 'I carry', dictForm: 'portō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: '1st conjugation (English: portable).' },
      { id: 'mv_pugno', la: 'pugnō', en: 'I fight', dictForm: 'pugnō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: '1st conjugation (English: pugnacious).' },
      { id: 'mv_rogo', la: 'rogō', en: 'I ask', dictForm: 'rogō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'Hard g: RO-gō.' },
      { id: 'mv_specto', la: 'spectō', en: 'I watch', dictForm: 'spectō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: '1st conjugation (English: spectator).' },
      { id: 'mv_sto', la: 'stō', en: 'I stand', dictForm: 'stō, -āre, stetī, stātum', tag: '1st conj. verb', hint: 'Irregular perfect stem: stetī.' },
      { id: 'mv_supero', la: 'superō', en: 'I overcome', dictForm: 'superō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: '1st conjugation: SU-pe-rō.' },
      { id: 'mv_voco', la: 'vocō', en: 'I call', dictForm: 'vocō, -āre, -āvī, -ātum', tag: '1st conj. verb', hint: 'Classical v = w, hard c: WO-kō.' }
    ]
  },
  {
    id: 'vch_verbs_2',
    number: 4,
    icon: '👁️',
    title: 'Verbs: 2nd Conjugation (-ēre)',
    subtitle: '12 essential -eō / -ēre verbs like moneō & videō',
    group: 'exam',
    posCategory: 'verbs',
    accent: '#7c3aed',
    items: [
      { id: 'mv_deleo', la: 'dēleō', en: 'I destroy', dictForm: 'dēleō, -ēre, dēlēvī, dēlētum', tag: '2nd conj. verb', hint: 'Long ē: DĒ-le-ō (English: delete).' },
      { id: 'mv_habeo', la: 'habeō', en: 'I have', dictForm: 'habeō, -ēre, habuī, habitum', tag: '2nd conj. verb', hint: '2nd conjugation: HA-be-ō.' },
      { id: 'mv_iubeo', la: 'iubeō', en: 'I order', dictForm: 'iubeō, -ēre, iussī, iussum', tag: '2nd conj. verb', hint: 'Initial i before vowel = "y": YU-be-ō.' },
      { id: 'mv_maneo', la: 'maneō', en: 'I remain', dictForm: 'maneō, -ēre, mānsī, mānsum', tag: '2nd conj. verb', hint: '2nd conjugation (English: remain).' },
      { id: 'mv_moneo', la: 'moneō', en: 'I warn, advise', dictForm: 'moneō, -ēre, monuī, monitum', tag: '2nd conj. verb', hint: 'Model 2nd conjugation verb.' },
      { id: 'mv_moveo', la: 'moveō', en: 'I move', dictForm: 'moveō, -ēre, mōvī, mōtum', tag: '2nd conj. verb', hint: 'Classical v = w: MO-we-ō.' },
      { id: 'mv_respondeo', la: 'respondeō', en: 'I answer', dictForm: 'respondeō, -ēre, respondī, respōnsum', tag: '2nd conj. verb', hint: '2nd conjugation: res-PON-de-ō.' },
      { id: 'mv_rideo', la: 'rīdeō', en: 'I laugh', dictForm: 'rīdeō, -ēre, rīsī, rīsum', tag: '2nd conj. verb', hint: 'Long ī: RĪ-de-ō (English: deride).' },
      { id: 'mv_teneo', la: 'teneō', en: 'I hold', dictForm: 'teneō, -ēre, tenuī, tentum', tag: '2nd conj. verb', hint: '2nd conjugation (English: tenacious).' },
      { id: 'mv_terreo', la: 'terreō', en: 'I frighten, terrify', dictForm: 'terreō, -ēre, terruī, territum', tag: '2nd conj. verb', hint: 'Double rr: TER-re-ō.' },
      { id: 'mv_timeo', la: 'timeō', en: 'I fear', dictForm: 'timeō, -ēre, timuī', tag: '2nd conj. verb', hint: '2nd conjugation (English: timid).' },
      { id: 'mv_video', la: 'videō', en: 'I see', dictForm: 'videō, -ēre, vīdī, vīsum', tag: '2nd conj. verb', hint: 'Classical v = w: WI-de-ō.' }
    ]
  },
  {
    id: 'vch_verbs_34',
    number: 5,
    icon: '⚡',
    title: 'Verbs: 3rd, 4th & Irregular (sum)',
    subtitle: '24 high-frequency 3rd, mixed, 4th conj. & sum verbs',
    group: 'exam',
    posCategory: 'verbs',
    accent: '#dc2626',
    items: [
      { id: 'mv_sum', la: 'sum', en: 'I am', dictForm: 'sum, esse, fuī', tag: 'Irregular verb', hint: 'Most important verb in Latin: sum, es, est, sumus, estis, sunt.' },
      { id: 'mv_absum', la: 'absum', en: 'I am absent', dictForm: 'absum, abesse, āfuī', tag: 'Irregular (sum)', hint: 'ab (away) + sum (I am).' },
      { id: 'mv_adsum', la: 'adsum', en: 'I am present', dictForm: 'adsum, adesse, adfuī', tag: 'Irregular (sum)', hint: 'ad (at/here) + sum (I am).' },
      { id: 'mv_bibo', la: 'bibō', en: 'I drink', dictForm: 'bibō, bibere, bibī', tag: '3rd conj. verb', hint: '3rd conjugation: BI-bō.' },
      { id: 'mv_constituo', la: 'cōnstituō', en: 'I decide', dictForm: 'cōnstituō, -ere, cōnstituī, cōnstitūtum', tag: '3rd conj. verb', hint: 'Long ō: kōn-STI-tu-ō.' },
      { id: 'mv_consumo', la: 'cōnsūmō', en: 'I eat', dictForm: 'cōnsūmō, -ere, cōnsūmpsī, cōnsūmptum', tag: '3rd conj. verb', hint: 'Long ō & ū: kōn-SŪ-mō (English: consume).' },
      { id: 'mv_curro', la: 'currō', en: 'I run', dictForm: 'currō, currere, cucurrī, cursum', tag: '3rd conj. verb', hint: 'Double rr: KUR-rō.' },
      { id: 'mv_dico', la: 'dīcō', en: 'I say', dictForm: 'dīcō, dīcere, dīxī, dictum', tag: '3rd conj. verb', hint: 'Long ī, hard c: DĪ-kō.' },
      { id: 'mv_discedo', la: 'discēdō', en: 'I depart', dictForm: 'discēdō, -ere, discessī, discessum', tag: '3rd conj. verb', hint: 'Hard c, long ē: dis-KĒ-dō.' },
      { id: 'mv_duco', la: 'dūcō', en: 'I lead', dictForm: 'dūcō, dūcere, dūxī, ductum', tag: '3rd conj. verb', hint: 'Long ū, hard c: DŪ-kō.' },
      { id: 'mv_lego', la: 'legō', en: 'I read, choose', dictForm: 'legō, legere, lēgī, lectum', tag: '3rd conj. verb', hint: 'Hard g: LE-gō.' },
      { id: 'mv_ludo', la: 'lūdō', en: 'I play', dictForm: 'lūdō, -ere, lūsī, lūsum', tag: '3rd conj. verb', hint: 'Long ū: LŪ-dō.' },
      { id: 'mv_mitto', la: 'mittō', en: 'I send', dictForm: 'mittō, mittere, mīsī, missum', tag: '3rd conj. verb', hint: 'Double tt: MIT-tō.' },
      { id: 'mv_ostendo', la: 'ostendō', en: 'I show', dictForm: 'ostendō, -ere, ostendī, ostentum', tag: '3rd conj. verb', hint: '3rd conjugation: os-TEN-dō.' },
      { id: 'mv_pono', la: 'pōnō', en: 'I place', dictForm: 'pōnō, -ere, posuī, positum', tag: '3rd conj. verb', hint: 'Long ō: PŌ-nō (verb = I place; compare locus = place).' },
      { id: 'mv_rego', la: 'regō', en: 'I rule', dictForm: 'regō, regere, rēxī, rēctum', tag: '3rd conj. verb', hint: 'Model 3rd conjugation verb; hard g (/reɡoː/).' },
      { id: 'mv_scribo', la: 'scrībō', en: 'I write', dictForm: 'scrībō, -ere, scrīpsī, scrīptum', tag: '3rd conj. verb', hint: 'Long ī: SKRĪ-bō.' },
      { id: 'mv_capio', la: 'capiō', en: 'I take, capture', dictForm: 'capiō, -ere, cēpī, captum', tag: '3rd/4th mixed', hint: 'Mixed conjugation (-iō, -ere); hard c.' },
      { id: 'mv_cupio', la: 'cupiō', en: 'I want', dictForm: 'cupiō, -ere, cupīvī, cupītum', tag: '3rd/4th mixed', hint: 'Mixed conjugation (-iō, -ere); hard c.' },
      { id: 'mv_facio', la: 'faciō', en: 'I do, make', dictForm: 'faciō, -ere, fēcī, factum', tag: '3rd/4th mixed', hint: 'Mixed conjugation; hard c (/fakioː/).' },
      { id: 'mv_iacio', la: 'iaciō', en: 'I throw', dictForm: 'iaciō, -ere, iēcī, iactum', tag: '3rd/4th mixed', hint: 'Initial i = "y", hard c: YA-ki-ō.' },
      { id: 'mv_audio', la: 'audiō', en: 'I hear, listen (to)', dictForm: 'audiō, audīre, audīvī, audītum', tag: '4th conj. verb', hint: 'Model 4th conjugation verb; au = "ow".' },
      { id: 'mv_dormio', la: 'dormiō', en: 'I sleep', dictForm: 'dormiō, -īre, -īvī, -ītum', tag: '4th conj. verb', hint: '4th conjugation (English: dormitory).' },
      { id: 'mv_venio', la: 'veniō', en: 'I come', dictForm: 'veniō, venīre, vēnī, ventum', tag: '4th conj. verb', hint: 'Classical v = w: WE-ni-ō.' }
    ]
  },
  {
    id: 'vch_adjectives',
    number: 6,
    icon: '✨',
    title: 'Adjectives & Possessives',
    subtitle: '24 describing words & possessives (my/your/our/their)',
    group: 'exam',
    posCategory: 'adjectives',
    accent: '#0891b2',
    items: [
      { id: 'mv_altus', la: 'altus', en: 'High, deep', dictForm: 'altus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Means both high AND deep depending on context.' },
      { id: 'mv_bonus', la: 'bonus', en: 'Good', dictForm: 'bonus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Model 1st/2nd declension adjective.' },
      { id: 'mv_clarus', la: 'clārus', en: 'Bright, clear, famous', dictForm: 'clārus, -a, -um', accepts: ['clārus', 'nōtus'], tag: '1st/2nd decl. adj.', hint: 'Long ā: KLĀ-rus (means bright, clear, or famous).' },
      { id: 'mv_fessus', la: 'fessus', en: 'Tired', dictForm: 'fessus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Double ss: FES-sus.' },
      { id: 'mv_iratus', la: 'īrātus', en: 'Angry', dictForm: 'īrātus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Long ī & ā: ī-RĀ-tus (from īra = anger).' },
      { id: 'mv_laetus', la: 'laetus', en: 'Happy', dictForm: 'laetus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Diphthong ae = "eye": LYE-tus.' },
      { id: 'mv_magnus', la: 'magnus', en: 'Big, great', dictForm: 'magnus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Hard g (English: magnify).' },
      { id: 'mv_malus', la: 'malus', en: 'Bad', dictForm: 'malus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Opposite of bonus.' },
      { id: 'mv_miser', la: 'miser', en: 'Miserable, unhappy, wretched', dictForm: 'miser, misera, miserum', tag: '1st/2nd (-er) adj.', hint: 'Keeps -e- in all forms: miser, misera, miserum.' },
      { id: 'mv_multus', la: 'multus', en: 'Much, many', dictForm: 'multus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Singular = much; plural multī = many.' },
      { id: 'mv_noster', la: 'noster', en: 'Our', dictForm: 'noster, nostra, nostrum', tag: 'Possessive adj.', hint: 'Drops -e- in feminine & neuter: nostra, nostrum.' },
      { id: 'mv_notus', la: 'nōtus', en: 'Well-known, famous', dictForm: 'nōtus, -a, -um', accepts: ['nōtus', 'clārus'], tag: '1st/2nd decl. adj.', hint: 'Long ō: NŌ-tus (English: notable).' },
      { id: 'mv_novus', la: 'novus', en: 'New', dictForm: 'novus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Classical v = w: NO-wus.' },
      { id: 'mv_parvus', la: 'parvus', en: 'Small, little', dictForm: 'parvus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Classical v = w: PAR-wus.' },
      { id: 'mv_perterritus', la: 'perterritus', en: 'Frightened, terrified', dictForm: 'perterritus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'per- (thoroughly) + territus (from terreō).' },
      { id: 'mv_pulcher', la: 'pulcher', en: 'Beautiful', dictForm: 'pulcher, pulchra, pulchrum', tag: '1st/2nd (-er) adj.', hint: 'Drops -e- in stem: pulchr-; ch = aspirated k.' },
      { id: 'mv_romanus', la: 'Rōmānus', en: 'Roman', dictForm: 'Rōmānus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Long ō and ā: rō-MĀ-nus.' },
      { id: 'mv_sacer', la: 'sacer', en: 'Sacred', dictForm: 'sacer, sacra, sacrum', tag: '1st/2nd (-er) adj.', hint: 'Drops -e- in stem: sacr-.' },
      { id: 'mv_saevus', la: 'saevus', en: 'Savage', dictForm: 'saevus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'ae = "eye", v = w: SYE-wus.' },
      { id: 'mv_suus', la: 'suus', en: 'His, her, its, their (own)', dictForm: 'suus, -a, -um', tag: 'Possessive adj.', hint: 'Reflexive possessive — refers back to the subject.' },
      { id: 'mv_tutus', la: 'tūtus', en: 'Safe', dictForm: 'tūtus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Long ū: TŪ-tus.' },
      { id: 'mv_tuus', la: 'tuus', en: 'Your (of you, sing.)', dictForm: 'tuus, -a, -um', tag: 'Possessive adj.', hint: 'Possessive of tū (one person).' },
      { id: 'mv_validus', la: 'validus', en: 'Strong', dictForm: 'validus, -a, -um', tag: '1st/2nd decl. adj.', hint: 'Classical v = w: WA-li-dus.' },
      { id: 'mv_vester', la: 'vester', en: 'Your (of you, pl.)', dictForm: 'vester, vestra, vestrum', tag: 'Possessive adj.', hint: 'Possessive of vōs (plural); drops -e- in vestra.' }
    ]
  },
  {
    id: 'vch_prep_pron',
    number: 7,
    icon: '🧭',
    title: 'Prepositions, Pronouns & Questions',
    subtitle: '19 essential case triggers, pronouns & question words',
    group: 'exam',
    posCategory: 'other',
    accent: '#059669',
    items: [
      { id: 'mv_a_ab', la: 'ā', en: 'From (away from)', dictForm: 'ā / ab + abl.', accepts: ['ā', 'ab', 'ā/ab', 'a/ab'], tag: 'Prep. + abl.', hint: 'Use ā before consonants, ab before vowels/h. Both ā and ab accepted.' },
      { id: 'mv_ad', la: 'ad', en: 'To, towards', dictForm: 'ad + acc.', tag: 'Prep. + acc.', hint: 'Takes the accusative case.' },
      { id: 'mv_contra', la: 'contrā', en: 'Against', dictForm: 'contrā + acc.', tag: 'Prep. + acc.', hint: 'Long ā: KON-trā + accusative.' },
      { id: 'mv_cum', la: 'cum', en: 'With (together with)', dictForm: 'cum + abl.', tag: 'Prep. + abl.', hint: 'Takes the ablative case.' },
      { id: 'mv_de', la: 'dē', en: 'About, concerning, down from', dictForm: 'dē + abl.', tag: 'Prep. + abl.', hint: 'Long ē + ablative case.' },
      { id: 'mv_e_ex', la: 'ē', en: 'Out of', dictForm: 'ē / ex + abl.', accepts: ['ē', 'ex', 'ē/ex', 'e/ex'], tag: 'Prep. + abl.', hint: 'Use ē before consonants, ex before vowels/h. Both ē and ex accepted.' },
      { id: 'mv_in_abl', la: 'in', en: 'In, on (+ abl.)', dictForm: 'in + abl.', tag: 'Prep. + abl.', hint: 'in + ablative = position (in / on).' },
      { id: 'mv_in_acc', la: 'in', en: 'Into, onto (+ acc.)', dictForm: 'in + acc.', tag: 'Prep. + acc.', hint: 'in + accusative = motion (into / onto).' },
      { id: 'mv_per', la: 'per', en: 'Through, along', dictForm: 'per + acc.', tag: 'Prep. + acc.', hint: 'Takes the accusative case.' },
      { id: 'mv_prope', la: 'prope', en: 'Near', dictForm: 'prope + acc.', tag: 'Prep. + acc.', hint: 'Takes the accusative case.' },
      { id: 'mv_trans', la: 'trāns', en: 'Across', dictForm: 'trāns + acc.', tag: 'Prep. + acc.', hint: 'Long ā: TRĀNS + accusative.' },
      { id: 'mv_ego', la: 'ego', en: 'I', dictForm: 'ego (egō)', accepts: ['ego', 'egō'], tag: 'Pronoun', hint: '1st person singular pronoun.' },
      { id: 'mv_tu', la: 'tū', en: 'You (sing.)', dictForm: 'tū', tag: 'Pronoun', hint: '2nd person singular pronoun.' },
      { id: 'mv_nos', la: 'nōs', en: 'We', dictForm: 'nōs', tag: 'Pronoun', hint: '1st person plural pronoun.' },
      { id: 'mv_vos', la: 'vōs', en: 'You (pl.)', dictForm: 'vōs', tag: 'Pronoun', hint: 'Classical v = w: WŌS.' },
      { id: 'mv_quis', la: 'quis?', en: 'Who?', dictForm: 'quis?', accepts: ['quis?', 'quis'], tag: 'Question word', hint: 'Interrogative pronoun: who?' },
      { id: 'mv_quid', la: 'quid?', en: 'What?', dictForm: 'quid?', accepts: ['quid?', 'quid'], tag: 'Question word', hint: 'Interrogative pronoun: what?' },
      { id: 'mv_ubi_q', la: 'ubi?', en: 'Where?', dictForm: 'ubi?', accepts: ['ubi?', 'ubi'], tag: 'Question word', hint: 'As a question: Where? (As a conjunction: when.)' },
      { id: 'mv_cur', la: 'cūr?', en: 'Why?', dictForm: 'cūr?', accepts: ['cūr?', 'cūr'], tag: 'Question word', hint: 'Long ū, hard c: KŪR?' }
    ]
  },
  {
    id: 'vch_adverbs',
    number: 8,
    icon: '🔗',
    title: 'Adverbs & Conjunctions',
    subtitle: '27 connectors & adverbs that glue Latin sentences together',
    group: 'exam',
    posCategory: 'other',
    accent: '#d97706',
    items: [
      { id: 'mv_bene', la: 'bene', en: 'Well', dictForm: 'bene', tag: 'Adverb', hint: 'Adverb from bonus (good).' },
      { id: 'mv_deinde', la: 'deinde', en: 'Then', dictForm: 'deinde', tag: 'Adverb', hint: 'Next / then in a sequence.' },
      { id: 'mv_diu', la: 'diū', en: 'For a long time', dictForm: 'diū', tag: 'Adverb', hint: 'Long ū: di-Ū.' },
      { id: 'mv_et', la: 'et', en: 'And', dictForm: 'et', tag: 'Conjunction', hint: 'Most common Latin conjunction.' },
      { id: 'mv_etiam', la: 'etiam', en: 'Also, even', dictForm: 'etiam', tag: 'Adverb', hint: 'Three syllables: E-ti-am.' },
      { id: 'mv_fortiter', la: 'fortiter', en: 'Bravely', dictForm: 'fortiter', tag: 'Adverb', hint: 'Adverb from fortis (brave).' },
      { id: 'mv_hic', la: 'hīc', en: 'Here', dictForm: 'hīc', tag: 'Adverb', hint: 'Long ī = here.' },
      { id: 'mv_iam', la: 'iam', en: 'Now, already', dictForm: 'iam', tag: 'Adverb', hint: 'Initial i = "y": YAM.' },
      { id: 'mv_ibi', la: 'ibi', en: 'There', dictForm: 'ibi', tag: 'Adverb', hint: 'Short vowels: I-bi.' },
      { id: 'mv_igitur', la: 'igitur', en: 'Therefore (1)', dictForm: 'igitur (also itaque)', accepts: ['igitur', 'itaque'], tag: 'Conjunction', hint: 'Usually placed 2nd word in a Latin sentence. itaque also accepted.' },
      { id: 'mv_itaque', la: 'itaque', en: 'Therefore (2)', dictForm: 'itaque (also igitur)', accepts: ['itaque', 'igitur'], tag: 'Conjunction', hint: 'Usually placed 1st word in a Latin sentence. igitur also accepted.' },
      { id: 'mv_iterum', la: 'iterum', en: 'Again', dictForm: 'iterum', tag: 'Adverb', hint: 'English: reiterate.' },
      { id: 'mv_magnopere', la: 'magnopere', en: 'Greatly', dictForm: 'magnopere', tag: 'Adverb', hint: 'From magnō opere ("with great work").' },
      { id: 'mv_mox', la: 'mox', en: 'Soon', dictForm: 'mox', tag: 'Adverb', hint: 'Short, punchy adverb: mox.' },
      { id: 'mv_non', la: 'nōn', en: 'Not', dictForm: 'nōn', tag: 'Adverb', hint: 'Long ō: NŌN.' },
      { id: 'mv_numquam', la: 'numquam', en: 'Never', dictForm: 'numquam', tag: 'Adverb', hint: 'Opposite of semper (always).' },
      { id: 'mv_olim', la: 'ōlim', en: 'Once upon a time', dictForm: 'ōlim', tag: 'Adverb', hint: 'Long ō: Ō-lim.' },
      { id: 'mv_quod', la: 'quod', en: 'Because', dictForm: 'quod', tag: 'Conjunction', hint: 'qu = kw: KWOD.' },
      { id: 'mv_saepe', la: 'saepe', en: 'Often', dictForm: 'saepe', tag: 'Adverb', hint: 'ae = "eye": SYE-pe.' },
      { id: 'mv_sed', la: 'sed', en: 'But', dictForm: 'sed', tag: 'Conjunction', hint: 'Short conjunction: sed.' },
      { id: 'mv_semper', la: 'semper', en: 'Always', dictForm: 'semper', tag: 'Adverb', hint: 'Famous motto: Semper fidēlis!' },
      { id: 'mv_sic', la: 'sīc', en: 'So, thus', dictForm: 'sīc', tag: 'Adverb', hint: 'Long ī: SĪK.' },
      { id: 'mv_statim', la: 'statim', en: 'Immediately', dictForm: 'statim', tag: 'Adverb', hint: 'At once / immediately.' },
      { id: 'mv_subito', la: 'subitō', en: 'Suddenly', dictForm: 'subitō', tag: 'Adverb', hint: 'Long ō at end: SU-bi-tō.' },
      { id: 'mv_tamen', la: 'tamen', en: 'However', dictForm: 'tamen', tag: 'Adverb', hint: 'Usually placed 2nd word in a clause.' },
      { id: 'mv_tandem', la: 'tandem', en: 'At last', dictForm: 'tandem', tag: 'Adverb', hint: 'Finally / at last.' },
      { id: 'mv_ubi_conj', la: 'ubi', en: 'When', dictForm: 'ubi', tag: 'Conjunction', hint: 'As a conjunction: when (as a question: where?).' }
    ]
  },

  // =========================================================================
  // EVERYDAY ESSENTIALS: DAYS, MONTHS, NUMBERS 1–100 & TIME
  // =========================================================================
  {
    id: 'vch_days',
    number: 9,
    icon: '☀️',
    title: 'Days of the Week',
    subtitle: 'All 7 classical Roman planetary days (diēs Sōlis → Sāturnī)',
    group: 'calendar',
    posCategory: 'calendar',
    accent: '#ea580c',
    items: [
      { id: 'mv_day_sun', la: 'diēs Sōlis', en: 'Sunday', dictForm: 'diēs Sōlis ("Day of the Sun")', tag: 'Day of week', hint: 'Sun → Sunday. Long ō in Sōlis.' },
      { id: 'mv_day_mon', la: 'diēs Lūnae', en: 'Monday', dictForm: 'diēs Lūnae ("Day of the Moon")', tag: 'Day of week', hint: 'Moon → Monday (French: lundi).' },
      { id: 'mv_day_tue', la: 'diēs Mārtis', en: 'Tuesday', dictForm: 'diēs Mārtis ("Day of Mars")', tag: 'Day of week', hint: 'Mars → French mardi.' },
      { id: 'mv_day_wed', la: 'diēs Mercuriī', en: 'Wednesday', dictForm: 'diēs Mercuriī ("Day of Mercury")', tag: 'Day of week', hint: 'Mercury → French mercredi; double i at end (-iī).' },
      { id: 'mv_day_thu', la: 'diēs Iovis', en: 'Thursday', dictForm: 'diēs Iovis ("Day of Jupiter/Jove")', tag: 'Day of week', hint: 'Initial i = "y", v = w: YO-wis (French: jeudi).' },
      { id: 'mv_day_fri', la: 'diēs Veneris', en: 'Friday', dictForm: 'diēs Veneris ("Day of Venus")', tag: 'Day of week', hint: 'Classical v = w: WE-ne-ris (French: vendredi).' },
      { id: 'mv_day_sat', la: 'diēs Sāturnī', en: 'Saturday', dictForm: 'diēs Sāturnī ("Day of Saturn")', tag: 'Day of week', hint: 'Saturn → Saturday.' }
    ]
  },
  {
    id: 'vch_months',
    number: 10,
    icon: '📅',
    title: 'Months of the Year',
    subtitle: 'All 12 Roman months (Iānuārius → December)',
    group: 'calendar',
    posCategory: 'calendar',
    accent: '#9333ea',
    items: [
      { id: 'mv_mon_1', la: 'Iānuārius', en: 'January', dictForm: 'Iānuārius (mēnsis)', tag: 'Month (1)', hint: 'Named after Janus (god of doorways); initial i = "y".' },
      { id: 'mv_mon_2', la: 'Februārius', en: 'February', dictForm: 'Februārius (mēnsis)', tag: 'Month (2)', hint: 'Named after the Februa purification festival.' },
      { id: 'mv_mon_3', la: 'Mārtius', en: 'March', dictForm: 'Mārtius (mēnsis)', tag: 'Month (3)', hint: 'Named after Mars — originally the 1st month of the Roman year!' },
      { id: 'mv_mon_4', la: 'Aprīlis', en: 'April', dictForm: 'Aprīlis (mēnsis)', tag: 'Month (4)', hint: 'Long ī: a-PRĪ-lis.' },
      { id: 'mv_mon_5', la: 'Māius', en: 'May', dictForm: 'Māius (mēnsis)', tag: 'Month (5)', hint: 'Named after the goddess Maia.' },
      { id: 'mv_mon_6', la: 'Iūnius', en: 'June', dictForm: 'Iūnius (mēnsis)', tag: 'Month (6)', hint: 'Named after Juno; initial i = "y": YŪ-ni-us.' },
      { id: 'mv_mon_7', la: 'Iūlius', en: 'July', dictForm: 'Iūlius (mēnsis)', tag: 'Month (7)', hint: 'Named after Julius Caesar: YŪ-li-us.' },
      { id: 'mv_mon_8', la: 'Augustus', en: 'August', dictForm: 'Augustus (mēnsis)', tag: 'Month (8)', hint: 'Named after Emperor Augustus; au = "ow".' },
      { id: 'mv_mon_9', la: 'September', en: 'September', dictForm: 'September (mēnsis)', tag: 'Month (9)', hint: 'From septem (7th month of the old Roman calendar!).' },
      { id: 'mv_mon_10', la: 'Octōber', en: 'October', dictForm: 'Octōber (mēnsis)', tag: 'Month (10)', hint: 'From octō (8th month of the old Roman calendar!).' },
      { id: 'mv_mon_11', la: 'November', en: 'November', dictForm: 'November (mēnsis)', tag: 'Month (11)', hint: 'From novem (9th month); Classical v = w.' },
      { id: 'mv_mon_12', la: 'December', en: 'December', dictForm: 'December (mēnsis)', tag: 'Month (12)', hint: 'From decem (10th month); hard c (/dekember/).' }
    ]
  },
  {
    id: 'vch_nums_1_20',
    number: 11,
    icon: '🔢',
    title: 'Numbers 1–20 & Ordinals (1st–10th)',
    subtitle: 'All cardinals 1–20 + exam ordinals prīmus through decimus',
    group: 'numbers',
    posCategory: 'numbers',
    accent: '#2563eb',
    dynamicBuilder: (meta) => [
      ...buildNumberRange(1, 20, meta),
      ...ORDINALS_1_TO_10.map(o => ({
        ...o,
        type: 'word',
        posCategory: 'numbers',
        sectionKind: 'vocab',
        vocabGroup: 'numbers',
        ...meta
      }))
    ]
  },
  {
    id: 'vch_nums_tens',
    number: 12,
    icon: '🔟',
    title: 'Key Tens (10–100)',
    subtitle: 'Master the 10 anchor tens (decem → centum) first',
    group: 'numbers',
    posCategory: 'numbers',
    accent: '#4f46e5',
    dynamicBuilder: (meta) => [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(n => ({
      ...buildNumberItem(n, meta),
      id: `mv_ten_${n}`
    }))
  },
  {
    id: 'vch_nums_21_60',
    number: 13,
    icon: '🧮',
    title: 'Numbers 21–60',
    subtitle: 'Every cardinal number from 21 (vīgintī ūnus) to 60 (sexāgintā)',
    group: 'numbers',
    posCategory: 'numbers',
    accent: '#0284c7',
    dynamicBuilder: (meta) => buildNumberRange(21, 60, meta)
  },
  {
    id: 'vch_nums_61_100',
    number: 14,
    icon: '💯',
    title: 'Numbers 61–100',
    subtitle: 'Every cardinal number from 61 (sexāgintā ūnus) to 100 (centum)',
    group: 'numbers',
    posCategory: 'numbers',
    accent: '#0d9488',
    dynamicBuilder: (meta) => buildNumberRange(61, 100, meta)
  },
  {
    id: 'vch_time',
    number: 15,
    icon: '⏳',
    title: 'Seasons & Everyday Time',
    subtitle: '14 essential time words: seasons, today, tomorrow, night & year',
    group: 'calendar',
    posCategory: 'calendar',
    accent: '#16a34a',
    items: [
      { id: 'mv_ver', la: 'vēr', en: 'Spring', dictForm: 'vēr, vēris, n.', tag: 'Season', hint: 'Classical v = w, long ē: WĒR.' },
      { id: 'mv_aestas', la: 'aestās', en: 'Summer', dictForm: 'aestās, aestātis, f.', tag: 'Season', hint: 'ae = "eye": eye-STĀS.' },
      { id: 'mv_autumnus', la: 'autumnus', en: 'Autumn', dictForm: 'autumnus, -ī, m.', tag: 'Season', hint: 'au = "ow": ow-TUM-nus.' },
      { id: 'mv_hiems', la: 'hiems', en: 'Winter', dictForm: 'hiems, hiemis, f.', tag: 'Season', hint: 'Two syllables: HI-ems.' },
      { id: 'mv_hodie', la: 'hodiē', en: 'Today', dictForm: 'hodiē', tag: 'Time adverb', hint: 'From hōc diē ("on this day").' },
      { id: 'mv_heri', la: 'herī', en: 'Yesterday', dictForm: 'herī', tag: 'Time adverb', hint: 'Long ī at end: HE-rī.' },
      { id: 'mv_cras', la: 'crās', en: 'Tomorrow', dictForm: 'crās', tag: 'Time adverb', hint: 'Long ā, hard c: KRĀS (English: procrastinate).' },
      { id: 'mv_mane', la: 'māne', en: 'In the morning', dictForm: 'māne', tag: 'Time adverb', hint: 'Long ā: MĀ-ne.' },
      { id: 'mv_meridies', la: 'merīdiēs', en: 'Midday, noon', dictForm: 'merīdiēs, -ēī, m.', tag: 'Time noun', hint: 'a.m. = ante merīdiem, p.m. = post merīdiem!' },
      { id: 'mv_vesper', la: 'vesper', en: 'Evening', dictForm: 'vesper, vesperī, m.', tag: 'Time noun', hint: 'Classical v = w: WES-per.' },
      { id: 'mv_nox', la: 'nox', en: 'Night', dictForm: 'nox, noctis, f.', tag: 'Time noun', hint: '3rd declension feminine (English: nocturnal).' },
      { id: 'mv_dies', la: 'diēs', en: 'Day', dictForm: 'diēs, diēī, m./f.', tag: 'Time noun', hint: '5th declension (Carpe diem!).' },
      { id: 'mv_mensis', la: 'mēnsis', en: 'Month', dictForm: 'mēnsis, mēnsis, m.', tag: 'Time noun', hint: 'Long ē: MĒN-sis.' },
      { id: 'mv_annus', la: 'annus', en: 'Year', dictForm: 'annus, annī, m.', tag: 'Time noun', hint: 'Double nn: AN-nus (English: annual).' }
    ]
  }
]

export const LATIN_VOCAB_CHAPTERS = RAW_VOCAB_CHAPTERS.map((ch) => {
  const chapterMeta = {
    vocabChapterId: ch.id,
    vocabChapterNumber: ch.number,
    vocabChapterTitle: ch.title,
    chapterId: ch.id,
    chapterNumber: ch.number,
    chapterTitle: ch.title,
    lessonId: `${ch.id}-l1`,
    lessonNumber: `V${ch.number}`,
    lessonTitle: ch.title
  }

  const rawItems = typeof ch.dynamicBuilder === 'function'
    ? ch.dynamicBuilder(chapterMeta)
    : (ch.items || []).map(item => ({
      ...item,
      type: 'word',
      posCategory: ch.posCategory,
      sectionKind: 'vocab',
      vocabGroup: ch.group,
      ...chapterMeta
    }))

  return {
    id: ch.id,
    number: ch.number,
    icon: ch.icon,
    title: ch.title,
    subtitle: ch.subtitle,
    group: ch.group,
    posCategory: ch.posCategory,
    accent: ch.accent,
    items: rawItems,
    totalItems: rawItems.length
  }
})

export const LATIN_MASTER_VOCAB_ITEMS = LATIN_VOCAB_CHAPTERS.flatMap(ch => ch.items)

export const LATIN_VOCAB_GROUPS = [
  { id: 'all', label: 'All Chapters (15)' },
  { id: 'exam', label: 'Exam Word List (Ch. 1–8)' },
  { id: 'calendar', label: 'Days, Months & Time' },
  { id: 'numbers', label: 'Numbers 1–100' }
]
