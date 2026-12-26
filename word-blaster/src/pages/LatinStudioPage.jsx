import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSound } from '../context/SoundContext'
import { latinAudio } from '../utils/latinAudio'
import { latinToItalianPhonetic } from '../utils/latinPhonetics'
import {
  LATIN_AUDITION_SAMPLES,
  LATIN_CHAPTERS,
  LATIN_CONJUGATION_FAMILIES,
  LATIN_CONJUGATION_FORMS,
  LATIN_DEFAULT_MASTERY_PCT,
  LATIN_GRAMMAR_GUIDES,
  LATIN_MACRON_LOWER,
  LATIN_MACRON_UPPER,
  LATIN_SENTENCES,
  LATIN_SENTENCES_AND_CONJUGATIONS,
  LATIN_VOCAB_WORDS,
  applyLatinItemResult,
  buildLatinPoolRound,
  buildSpacedLatinReviewRound,
  computeLatinChapterSummaries,
  computePoolMastery,
  getDueLatinReviewItems,
  gradeLatinAnswer,
  normalizeLatinProgressState,
  parseCustomLatinWordLines,
  readCustomLatinWords,
  saveCustomLatinWords
} from '../utils/latinEngine'
import { ObservatoryIcon } from '../components/RealmIcons'
import './LatinStudioPage.css'

const STORAGE_KEY = 'wb-latin-personal-studio-v1'

function readLocalLatinProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return normalizeLatinProgressState(raw ? JSON.parse(raw) : null)
  } catch {
    return normalizeLatinProgressState(null)
  }
}

function saveLocalLatinProgress(state) {
  const normalized = normalizeLatinProgressState(state)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
  } catch {
    // Ignore storage quota errors
  }
  return normalized
}

function modeMeta(mode) {
  if (mode === 'translation') {
    return {
      key: 'translation',
      stepNum: 2,
      shortLabel: 'Translation',
      badge: 'English → Latin Recall',
      instruction: 'Translate the English prompt into Classical Latin from memory.'
    }
  }
  if (mode === 'dictation') {
    return {
      key: 'dictation',
      stepNum: 3,
      shortLabel: 'Dictation',
      badge: 'Classical Audio Dictation',
      instruction: 'Listen carefully to the Restored Classical audio and type what you hear.'
    }
  }
  return {
    key: 'typing',
    stepNum: 1,
    shortLabel: 'Typing',
    badge: 'Copy & Pronounce',
    instruction: 'Listen to the Restored Classical pronunciation and type the Latin cleanly.'
  }
}

function renderTypingGhostText(target, typed) {
  const chars = Array.from(target || '')
  const inputChars = Array.from(typed || '')
  return chars.map((ch, idx) => {
    let cls = 'la-ghost-pending'
    if (idx < inputChars.length) {
      const a = inputChars[idx].toLowerCase()
      const b = ch.toLowerCase()
      cls = a === b ? 'la-ghost-correct' : 'la-ghost-wrong'
    } else if (idx === inputChars.length) {
      cls = 'la-ghost-caret'
    }
    return (
      <span key={idx} className={cls}>
        {ch}
      </span>
    )
  })
}

function LatinStudioPage() {
  const navigate = useNavigate()
  const { playSound } = useSound()

  const [latinProgress, setLatinProgress] = useState(() => readLocalLatinProgress())
  const [customWords, setCustomWords] = useState(() => readCustomLatinWords())
  const [activeSection, setActiveSection] = useState('words') // 'words' | 'sentences'
  const [voice, setVoice] = useState('marcus')
  const [strictMacrons, setStrictMacrons] = useState(false)
  const [unlockAllChapters, setUnlockAllChapters] = useState(true)
  const [showAuditionLab, setShowAuditionLab] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth >= 900 : false
  ))
  const [openGrammarChapter, setOpenGrammarChapter] = useState(null)
  const [audioState, setAudioState] = useState({ isPlaying: false, tag: null, source: null })
  const [isPlayingAllSamples, setIsPlayingAllSamples] = useState(false)

  // Section 1 (Words Trainer) filters & custom import drawer
  const [wordPosFilter, setWordPosFilter] = useState('all') // 'all' | 'verbs' | 'nouns' | 'adjectives' | 'other' | 'custom'
  const [wordChapterFilter, setWordChapterFilter] = useState('all') // 'all' | 1..6
  const [wordDrillMode, setWordDrillMode] = useState('mixed') // 'mixed' | 'recall' | 'dictation'
  const [wordSearch, setWordSearch] = useState('')
  const [showWordBrowser, setShowWordBrowser] = useState(false)
  const [showCustomImport, setShowCustomImport] = useState(false)
  const [customImportText, setCustomImportText] = useState('')
  const [customImportNote, setCustomImportNote] = useState('')

  // Section 2 (Sentences & Conjugations) filters
  const [sentenceTypeFilter, setSentenceTypeFilter] = useState('all') // 'all' | 'conjugations' | 'sentences'
  const [conjFamilyFilter, setConjFamilyFilter] = useState('all') // 'all' | 'conj1' | 'sum' | 'conj2' | 'conj3' | 'conj4'

  // Active round state (null = Studio Home View)
  const [activeSession, setActiveSession] = useState(null)
  const [qIndex, setQIndex] = useState(0)
  const [typedInput, setTypedInput] = useState('')
  const [macronUpper, setMacronUpper] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [showDictationMeaning, setShowDictationMeaning] = useState(false)
  const [currentFeedback, setCurrentFeedback] = useState(null)
  const [roundResults, setRoundResults] = useState([])
  const [roundFinished, setRoundFinished] = useState(false)
  const [justUnlockedChapter, setJustUnlockedChapter] = useState(null)

  const inputRef = useRef(null)
  const cancelSequenceRef = useRef(false)
  const [nowTs] = useState(() => Date.now())

  useEffect(() => {
    const unsub = latinAudio.subscribe(setAudioState)
    latinAudio.preloadSamples(voice)
    return () => {
      cancelSequenceRef.current = true
      unsub()
      latinAudio.stop()
    }
  }, [voice])

  // Combined vocabulary bank (Galore Park Ch. 1–6 headwords + any custom words added)
  const allVocabWords = useMemo(
    () => [...LATIN_VOCAB_WORDS, ...customWords],
    [customWords]
  )

  const filteredVocabWords = useMemo(() => {
    const q = wordSearch.trim().toLowerCase()
    return allVocabWords.filter((item) => {
      if (wordPosFilter === 'custom' && !item.isCustom) return false
      if (wordPosFilter !== 'all' && wordPosFilter !== 'custom' && item.posCategory !== wordPosFilter) return false
      if (wordChapterFilter !== 'all' && item.chapterNumber !== Number(wordChapterFilter)) return false
      if (q && !item.la.toLowerCase().includes(q) && !item.en.toLowerCase().includes(q)) return false
      return true
    })
  }, [allVocabWords, wordPosFilter, wordChapterFilter, wordSearch])

  // Section 2 filtered sentences & conjugations pool
  const filteredSentenceConjPool = useMemo(() => {
    let base = LATIN_SENTENCES_AND_CONJUGATIONS
    if (sentenceTypeFilter === 'conjugations') base = LATIN_CONJUGATION_FORMS
    else if (sentenceTypeFilter === 'sentences') base = LATIN_SENTENCES

    if (conjFamilyFilter !== 'all') {
      const fam = LATIN_CONJUGATION_FAMILIES.find(f => f.id === conjFamilyFilter)
      base = base.filter(item =>
        item.conjFamily === conjFamilyFilter ||
        (item.sectionKind === 'sentence' && fam && item.chapterNumber === fam.chapter)
      )
    }
    return base
  }, [sentenceTypeFilter, conjFamilyFilter])

  const chapterSummaries = useMemo(
    () => computeLatinChapterSummaries(latinProgress, {
      masteryThreshold: LATIN_DEFAULT_MASTERY_PCT,
      adminOverrideLocks: unlockAllChapters,
      now: nowTs
    }),
    [latinProgress, unlockAllChapters, nowTs]
  )

  const wordsMastery = useMemo(
    () => computePoolMastery(allVocabWords, latinProgress),
    [allVocabWords, latinProgress]
  )
  const sentencesMastery = useMemo(
    () => computePoolMastery(LATIN_SENTENCES_AND_CONJUGATIONS, latinProgress),
    [latinProgress]
  )
  const dueWordReviews = useMemo(
    () => getDueLatinReviewItems(latinProgress, { pool: allVocabWords, now: nowTs }),
    [latinProgress, allVocabWords, nowTs]
  )
  const dueSentenceReviews = useMemo(
    () => getDueLatinReviewItems(latinProgress, { pool: LATIN_SENTENCES_AND_CONJUGATIONS, now: nowTs }),
    [latinProgress, nowTs]
  )

  const currentQuestion = activeSession?.questions?.[qIndex] || null

  // Auto-play audio on typing and dictation phases when question loads
  useEffect(() => {
    if (!currentQuestion || roundFinished || currentFeedback) return
    if (currentQuestion.mode === 'typing' || currentQuestion.mode === 'dictation') {
      const timer = setTimeout(() => {
        latinAudio.play(currentQuestion.item, { voice, slow: false, tag: `q:${qIndex}` })
      }, 220)
      return () => clearTimeout(timer)
    }
  }, [currentQuestion, qIndex, roundFinished, currentFeedback, voice])

  // Focus text input when moving to next question (skip auto-focus on narrow touch screens if unwanted? Keep focus smooth)
  useEffect(() => {
    if (activeSession && !roundFinished && !currentFeedback) {
      inputRef.current?.focus({ preventScroll: true })
    }
  }, [activeSession, qIndex, roundFinished, currentFeedback])

  const handlePlaySample = useCallback((sample, slow = false) => {
    cancelSequenceRef.current = true
    setIsPlayingAllSamples(false)
    latinAudio.play(sample, {
      voice,
      slow,
      tag: `${sample.id}:${slow ? 'slow' : 'normal'}`
    })
  }, [voice])

  const handlePlayAllSamples = useCallback(async () => {
    if (isPlayingAllSamples) {
      cancelSequenceRef.current = true
      setIsPlayingAllSamples(false)
      latinAudio.stop()
      return
    }
    cancelSequenceRef.current = false
    setIsPlayingAllSamples(true)

    for (const sample of LATIN_AUDITION_SAMPLES) {
      if (cancelSequenceRef.current) break
      await new Promise((resolve) => {
        let settled = false
        const finish = () => {
          if (settled) return
          settled = true
          unsub()
          resolve()
        }
        const unsub = latinAudio.subscribe((st) => {
          if (!st.isPlaying) {
            setTimeout(finish, 420)
          }
        })
        latinAudio.play(sample, { voice, slow: false, tag: `${sample.id}:normal` })
        setTimeout(finish, 7000)
      })
    }

    if (!cancelSequenceRef.current) {
      setIsPlayingAllSamples(false)
    }
  }, [isPlayingAllSamples, voice])

  const launchRound = useCallback(({ title, section, chapterId = null, chapterNumber = null, pool, drillMode = 'mixed', replayMeta = null }) => {
    const questions = buildLatinPoolRound(pool, latinProgress, { size: 9, drillMode })
    if (!questions.length) return
    cancelSequenceRef.current = true
    setIsPlayingAllSamples(false)
    latinAudio.stop()
    playSound?.('click')

    setActiveSession({
      section,
      chapterId,
      chapterNumber,
      title,
      questions,
      replayMeta: replayMeta || { title, section, chapterId, chapterNumber, pool, drillMode }
    })
    setQIndex(0)
    setTypedInput('')
    setShowHint(false)
    setShowDictationMeaning(false)
    setCurrentFeedback(null)
    setRoundResults([])
    setRoundFinished(false)
    setJustUnlockedChapter(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [latinProgress, playSound])

  const startWordBankRound = useCallback(() => {
    const pool = filteredVocabWords.length > 0 ? filteredVocabWords : allVocabWords
    const labelParts = []
    if (wordChapterFilter !== 'all') labelParts.push(`Ch. ${wordChapterFilter}`)
    if (wordPosFilter !== 'all') labelParts.push(wordPosFilter)
    const suffix = labelParts.length ? ` (${labelParts.join(' · ')})` : ' (All Words)'
    launchRound({
      title: `Vocabulary Trainer${suffix}`,
      section: 'words',
      pool,
      drillMode: wordDrillMode
    })
  }, [filteredVocabWords, allVocabWords, wordChapterFilter, wordPosFilter, wordDrillMode, launchRound])

  const startSentenceConjRound = useCallback(() => {
    const pool = filteredSentenceConjPool.length > 0 ? filteredSentenceConjPool : LATIN_SENTENCES_AND_CONJUGATIONS
    const famLabel = LATIN_CONJUGATION_FAMILIES.find(f => f.id === conjFamilyFilter)?.label
    const title = famLabel
      ? `${famLabel} — Sentences & Conjugations`
      : sentenceTypeFilter === 'conjugations'
        ? 'Verb Conjugations & Forms'
        : sentenceTypeFilter === 'sentences'
          ? 'Galore Park Sentences (Ch. 1–6)'
          : 'Sentences & Conjugations Mix'
    launchRound({
      title,
      section: 'sentences',
      pool,
      drillMode: 'mixed'
    })
  }, [filteredSentenceConjPool, conjFamilyFilter, sentenceTypeFilter, launchRound])

  const startChapterSentenceRound = useCallback((ch) => {
    if (!ch) return
    const pool = ch.sentencesAndForms?.length ? ch.sentencesAndForms : ch.items
    launchRound({
      title: `Chapter ${ch.number}: ${ch.title}`,
      section: 'sentences',
      chapterId: ch.id,
      chapterNumber: ch.number,
      pool,
      drillMode: 'mixed'
    })
  }, [launchRound])

  const startSpacedReview = useCallback((section) => {
    const pool = section === 'words' ? allVocabWords : LATIN_SENTENCES_AND_CONJUGATIONS
    const questions = buildSpacedLatinReviewRound(latinProgress, { pool })
    if (!questions.length) return
    cancelSequenceRef.current = true
    setIsPlayingAllSamples(false)
    latinAudio.stop()
    playSound?.('click')

    setActiveSession({
      section,
      chapterId: 'review',
      chapterNumber: null,
      title: section === 'words' ? 'Vocabulary Spaced Review' : 'Sentences & Conjugations Review',
      questions,
      replayMeta: { isReview: true, section }
    })
    setQIndex(0)
    setTypedInput('')
    setShowHint(false)
    setShowDictationMeaning(false)
    setCurrentFeedback(null)
    setRoundResults([])
    setRoundFinished(false)
    setJustUnlockedChapter(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [allVocabWords, latinProgress, playSound])

  const handleImportCustomWords = (e) => {
    e.preventDefault()
    const parsed = parseCustomLatinWordLines(customImportText)
    if (!parsed.length) {
      setCustomImportNote('Use one word per line like: amō = I love   or   puella - girl')
      return
    }
    const mergedMap = new Map(customWords.map(w => [w.id, w]))
    parsed.forEach(w => mergedMap.set(w.id, w))
    const next = saveCustomLatinWords(Array.from(mergedMap.values()))
    setCustomWords(next)
    setCustomImportText('')
    setCustomImportNote(`Added ${parsed.length} word${parsed.length === 1 ? '' : 's'}! Total custom words: ${next.length}.`)
  }

  const handleClearCustomWords = () => {
    if (!window.confirm('Remove all custom pasted words? (Galore Park Chapters 1–6 words stay intact.)')) return
    setCustomWords(saveCustomLatinWords([]))
    setCustomImportNote('')
    if (wordPosFilter === 'custom') setWordPosFilter('all')
  }

  const handleInsertMacron = useCallback((char) => {
    const el = inputRef.current
    if (!el) {
      setTypedInput(prev => prev + char)
      return
    }
    const start = el.selectionStart ?? typedInput.length
    const end = el.selectionEnd ?? typedInput.length
    const next = typedInput.slice(0, start) + char + typedInput.slice(end)
    setTypedInput(next)
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true })
      el.setSelectionRange(start + char.length, start + char.length)
    })
  }, [typedInput])

  const handleSubmitAnswer = useCallback((e) => {
    e?.preventDefault()
    if (!currentQuestion || currentFeedback) return

    const grade = gradeLatinAnswer(typedInput, currentQuestion.item.la, { strictMacrons })
    playSound?.(grade.isCorrect ? 'correct' : 'wrong')

    const updatedProgress = saveLocalLatinProgress(
      applyLatinItemResult(latinProgress, currentQuestion.item.id, currentQuestion.mode, grade.isCorrect)
    )
    setLatinProgress(updatedProgress)

    const resultRow = {
      item: currentQuestion.item,
      mode: currentQuestion.mode,
      isSpacedReview: currentQuestion.isSpacedReview,
      given: typedInput.trim(),
      ...grade
    }

    setCurrentFeedback(resultRow)
    setRoundResults(prev => [...prev, resultRow])
    latinAudio.play(currentQuestion.item, { voice, slow: false, tag: `feedback:${qIndex}` })
  }, [currentQuestion, currentFeedback, typedInput, strictMacrons, playSound, latinProgress, voice, qIndex])

  const handleNextQuestion = useCallback(() => {
    if (!activeSession || !currentFeedback) return
    latinAudio.stop()

    const isLast = qIndex + 1 >= activeSession.questions.length
    if (!isLast) {
      setQIndex(prev => prev + 1)
      setTypedInput('')
      setShowHint(false)
      setShowDictationMeaning(false)
      setCurrentFeedback(null)
      return
    }

    const prevSummaries = computeLatinChapterSummaries(latinProgress, {
      masteryThreshold: LATIN_DEFAULT_MASTERY_PCT
    })
    const finalProgress = saveLocalLatinProgress({
      ...latinProgress,
      roundsCompleted: (latinProgress.roundsCompleted || 0) + 1
    })
    setLatinProgress(finalProgress)
    setRoundFinished(true)

    if (activeSession.chapterId && activeSession.chapterId !== 'review') {
      const nextSummaries = computeLatinChapterSummaries(finalProgress, {
        masteryThreshold: LATIN_DEFAULT_MASTERY_PCT
      })
      const finishedCh = nextSummaries.find(c => c.id === activeSession.chapterId)
      const prevCh = prevSummaries.find(c => c.id === activeSession.chapterId)
      if (finishedCh?.isMasteredClosed && !prevCh?.isMasteredClosed) {
        const nextCh = nextSummaries.find(c => c.number === finishedCh.number + 1) || null
        setJustUnlockedChapter({ completedChapter: finishedCh, nextChapter: nextCh })
        playSound?.('focusBlockComplete')
      }
    }
  }, [activeSession, currentFeedback, qIndex, latinProgress, playSound])

  useEffect(() => {
    if (!currentFeedback || roundFinished) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        handleNextQuestion()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentFeedback, roundFinished, handleNextQuestion])

  const handleResetProgress = () => {
    if (!window.confirm('Reset your personal Latin Prep progress?')) return
    setLatinProgress(saveLocalLatinProgress(null))
  }

  const wordSamples = LATIN_AUDITION_SAMPLES.filter(s => s.kind === 'word')
  const sentenceSamples = LATIN_AUDITION_SAMPLES.filter(s => s.kind === 'sentence')
  const macronKeys = macronUpper ? LATIN_MACRON_UPPER : LATIN_MACRON_LOWER

  // =========================================================================
  // VIEW 1: STANDALONE 2-SECTION ADMIN LATIN STUDIO (MOBILE-FIRST)
  // =========================================================================
  if (!activeSession) {
    return (
      <div className="la-page">
        <header className="la-topbar">
          <div className="la-topbar-inner">
            <div className="la-topbar-left">
              <button
                type="button"
                className="la-back-btn"
                onClick={() => {
                  latinAudio.stop()
                  navigate('/admin-dashboard')
                }}
              >
                &larr; Admin
              </button>
              <div className="la-brand-block">
                <span className="la-brand-title">Latin Prep Studio</span>
                <span className="la-brand-sub">
                  Admin Staging · Galore Park Restored Classical
                </span>
              </div>
            </div>

            <div className="la-topbar-controls">
              <button
                type="button"
                className={`la-sample-toggle-btn ${showAuditionLab ? 'is-on' : ''}`}
                onClick={() => setShowAuditionLab(v => !v)}
              >
                🔊 Voice Sample
              </button>

              <select
                className="la-compact-select"
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                aria-label="Restored Classical Neural Voice"
              >
                <option value="marcus">Marcus (Male)</option>
                <option value="livia">Livia (Female)</option>
              </select>

              <label className="la-toggle-chip">
                <input
                  type="checkbox"
                  checked={strictMacrons}
                  onChange={(e) => setStrictMacrons(e.target.checked)}
                />
                <span>Macrons</span>
              </label>
            </div>
          </div>
        </header>

        <main className="la-shell">
          {/* 2-SECTION STUDIO SWITCHER (Big thumb-friendly mobile tabs) */}
          <nav className="la-section-switcher" aria-label="Latin study sections">
            <button
              type="button"
              className={`la-section-tab ${activeSection === 'words' ? 'is-active' : ''}`}
              onClick={() => {
                playSound?.('click')
                setActiveSection('words')
              }}
            >
              <span className="la-tab-icon" aria-hidden="true">📚</span>
              <span className="la-tab-copy">
                <strong>1. Vocabulary Words</strong>
                <small>{wordsMastery.mastered}/{wordsMastery.total} mastered</small>
              </span>
            </button>

            <button
              type="button"
              className={`la-section-tab ${activeSection === 'sentences' ? 'is-active' : ''}`}
              onClick={() => {
                playSound?.('click')
                setActiveSection('sentences')
              }}
            >
              <span className="la-tab-icon" aria-hidden="true">🏛️</span>
              <span className="la-tab-copy">
                <strong>2. Sentences &amp; Conjugations</strong>
                <small>{sentencesMastery.mastered}/{sentencesMastery.total} mastered</small>
              </span>
            </button>
          </nav>

          {/* COLLAPSIBLE RESTORED CLASSICAL VOICE AUDITION (5 WORDS + 2 SENTENCES) */}
          {showAuditionLab && (
            <section className="tp-card la-audition-card" aria-label="Restored Classical Latin Voice Audition">
              <div className="la-audition-head">
                <div>
                  <div className="la-badges">
                    <span className="tp-pill is-blue">Studio Neural MP3s</span>
                    <span className="tp-pill is-green">Restored Classical</span>
                  </div>
                  <h2>5-Word + 2-Sentence Voice Audition</h2>
                  <p className="la-muted">
                    Compare <strong>Marcus</strong> and <strong>Livia</strong> on hard <code>c/g</code>, <code>v=w</code>, <code>ae=/ai/</code>, double consonants, and sentence cadence.
                  </p>
                </div>

                <div className="la-audition-actions">
                  <button
                    type="button"
                    className="tp-btn-primary la-full-mobile-btn"
                    onClick={handlePlayAllSamples}
                  >
                    <span>{isPlayingAllSamples ? '⏹ Stop Audition' : '▶ Play All 7 Samples'}</span>
                  </button>
                  <div className="la-voice-pills">
                    <button
                      type="button"
                      className={`la-voice-pill ${voice === 'marcus' ? 'is-active' : ''}`}
                      onClick={() => setVoice('marcus')}
                    >
                      Marcus (Male)
                    </button>
                    <button
                      type="button"
                      className={`la-voice-pill ${voice === 'livia' ? 'is-active' : ''}`}
                      onClick={() => setVoice('livia')}
                    >
                      Livia (Female)
                    </button>
                  </div>
                </div>
              </div>

              <div className="la-audition-subhead">5 Benchmark Words</div>
              <div className="la-sample-words-grid">
                {wordSamples.map((sample) => {
                  const playingNorm = audioState.isPlaying && audioState.tag === `${sample.id}:normal`
                  const playingSlow = audioState.isPlaying && audioState.tag === `${sample.id}:slow`
                  return (
                    <div
                      key={sample.id}
                      className={`la-sample-tile ${playingNorm || playingSlow ? 'is-playing' : ''}`}
                    >
                      <div className="la-sample-top">
                        <div>
                          <div className="la-sample-latin">{sample.la}</div>
                          <div className="la-sample-en">{sample.en}</div>
                        </div>
                        <span className="la-sample-ch">Ch. {sample.chapter}</span>
                      </div>
                      <div className="la-sample-phonetics">
                        <span className="la-ipa mono-num">{sample.ipa}</span>
                        <span className="la-phonetic-hint">→ {sample.phonetic}</span>
                      </div>
                      <p className="la-sample-rule">{sample.ruleNote}</p>
                      <div className="la-sample-btns">
                        <button
                          type="button"
                          className={`la-play-btn ${playingNorm ? 'is-active' : ''}`}
                          onClick={() => handlePlaySample(sample, false)}
                        >
                          {playingNorm ? '🔊 Playing' : '▶ 1.0×'}
                        </button>
                        <button
                          type="button"
                          className={`la-play-btn is-slow ${playingSlow ? 'is-active' : ''}`}
                          onClick={() => handlePlaySample(sample, true)}
                        >
                          {playingSlow ? '🐢 Playing' : '🐢 0.75×'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="la-audition-subhead">2 Textbook Sentences</div>
              <div className="la-sample-sentences-grid">
                {sentenceSamples.map((sample) => {
                  const playingNorm = audioState.isPlaying && audioState.tag === `${sample.id}:normal`
                  const playingSlow = audioState.isPlaying && audioState.tag === `${sample.id}:slow`
                  return (
                    <div
                      key={sample.id}
                      className={`la-sample-tile is-sentence ${playingNorm || playingSlow ? 'is-playing' : ''}`}
                    >
                      <div className="la-sample-top">
                        <div>
                          <div className="la-sample-latin">{sample.la}</div>
                          <div className="la-sample-en">{sample.en}</div>
                        </div>
                      </div>
                      <div className="la-sample-phonetics">
                        <span className="la-ipa mono-num">{sample.ipa}</span>
                      </div>
                      <p className="la-sample-rule">{sample.ruleNote}</p>
                      <div className="la-sample-btns">
                        <button
                          type="button"
                          className={`la-play-btn ${playingNorm ? 'is-active' : ''}`}
                          onClick={() => handlePlaySample(sample, false)}
                        >
                          {playingNorm ? '🔊 Playing…' : '▶ Play 1.0×'}
                        </button>
                        <button
                          type="button"
                          className={`la-play-btn is-slow ${playingSlow ? 'is-active' : ''}`}
                          onClick={() => handlePlaySample(sample, true)}
                        >
                          {playingSlow ? '🐢 Playing…' : '🐢 0.75×'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* ============================================================= */}
          {/* SECTION 1: ALL VOCABULARY WORDS TRAINER (~200-WORD READY)     */}
          {/* ============================================================= */}
          {activeSection === 'words' && (
            <>
              <section className="tp-card la-hero-card">
                <div className="la-hero-copy">
                  <div className="la-badges">
                    <span className="tp-pill is-blue">Section 1 · Vocabulary Deck</span>
                    <span className="tp-pill is-green">{allVocabWords.length} Words Loaded</span>
                    {customWords.length > 0 && (
                      <span className="tp-pill is-amber">+{customWords.length} Custom</span>
                    )}
                  </div>
                  <h1>Master All Latin Vocabulary Words</h1>
                  <p className="la-hero-lead">
                    Drill every vocabulary word across Galore Park Chapters 1–6 (and your own ~200-word list when uploaded or pasted below). Words use SM-2 spaced repetition so tough words repeat until locked in memory.
                  </p>

                  {/* Filter Chips: Part of Speech */}
                  <div className="la-filter-block">
                    <span className="la-filter-label">Word Type:</span>
                    <div className="la-chip-row">
                      {[
                        { id: 'all', label: `All (${allVocabWords.length})` },
                        { id: 'verbs', label: 'Verbs' },
                        { id: 'nouns', label: 'Nouns' },
                        { id: 'adjectives', label: 'Adjectives' },
                        { id: 'other', label: 'Prep & Adv' },
                        ...(customWords.length > 0 ? [{ id: 'custom', label: `My List (${customWords.length})` }] : [])
                      ].map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`la-filter-chip ${wordPosFilter === opt.id ? 'is-active' : ''}`}
                          onClick={() => setWordPosFilter(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Filter Chips: Chapter */}
                  <div className="la-filter-block">
                    <span className="la-filter-label">Chapter:</span>
                    <div className="la-chip-row">
                      <button
                        type="button"
                        className={`la-filter-chip ${wordChapterFilter === 'all' ? 'is-active' : ''}`}
                        onClick={() => setWordChapterFilter('all')}
                      >
                        All Ch. 1–6
                      </button>
                      {LATIN_CHAPTERS.map(ch => (
                        <button
                          key={ch.id}
                          type="button"
                          className={`la-filter-chip ${wordChapterFilter === String(ch.number) ? 'is-active' : ''}`}
                          onClick={() => setWordChapterFilter(String(ch.number))}
                        >
                          Ch. {ch.number}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Drill Mode Chips */}
                  <div className="la-filter-block">
                    <span className="la-filter-label">Drill Style:</span>
                    <div className="la-chip-row">
                      {[
                        { id: 'mixed', label: '3-Phase Mix (Type → Recall → Audio)' },
                        { id: 'recall', label: 'EN → LA Recall Only' },
                        { id: 'dictation', label: 'Classical Audio Dictation' }
                      ].map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`la-filter-chip is-mode ${wordDrillMode === opt.id ? 'is-active' : ''}`}
                          onClick={() => setWordDrillMode(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="la-hero-actions">
                    <button
                      type="button"
                      className="tp-btn-primary la-full-mobile-btn"
                      disabled={filteredVocabWords.length === 0}
                      onClick={startWordBankRound}
                    >
                      <span>Start 9-Word Practice ({filteredVocabWords.length} in pool)</span>
                      <ObservatoryIcon name="arrow-right" size={16} />
                    </button>

                    {dueWordReviews.length > 0 && (
                      <button
                        type="button"
                        className="tp-btn-secondary la-full-mobile-btn"
                        onClick={() => startSpacedReview('words')}
                      >
                        🔁 Due Word Review ({dueWordReviews.length})
                      </button>
                    )}

                    <button
                      type="button"
                      className="la-grammar-btn la-full-mobile-btn"
                      onClick={() => setShowCustomImport(v => !v)}
                    >
                      {showCustomImport ? 'Close Custom Import' : '+ Paste / Add My Words'}
                    </button>
                  </div>
                </div>

                <aside className="la-stats-panel">
                  <div className="la-stats-row">
                    <span>Word Bank Mastery</span>
                    <strong className="mono-num">{wordsMastery.percent}%</strong>
                  </div>
                  <div className="tp-progress-track" style={{ height: '11px' }}>
                    <div
                      className="tp-progress-fill"
                      style={{ width: `${wordsMastery.percent}%`, background: '#b45309' }}
                    />
                  </div>
                  <div className="la-stats-meta">
                    <span>Mastered words: <strong>{wordsMastery.mastered} / {wordsMastery.total}</strong></span>
                    <span>Filtered pool: <strong>{filteredVocabWords.length} words</strong></span>
                    <span>Spaced reviews due: <strong>{dueWordReviews.length}</strong></span>
                    <span>Rounds completed: <strong>{latinProgress.roundsCompleted || 0}</strong></span>
                  </div>
                  {latinProgress.totalAttempted > 0 && (
                    <div className="la-stats-controls">
                      <button type="button" className="la-reset-link" onClick={handleResetProgress}>
                        Reset Progress
                      </button>
                    </div>
                  )}
                </aside>
              </section>

              {/* Optional Custom Word List Import Drawer (ready for user's ~200 words) */}
              {showCustomImport && (
                <section className="tp-card la-custom-import-card">
                  <div className="la-import-head">
                    <div>
                      <h3>Add Your Custom Latin Word List</h3>
                      <p className="la-muted">
                        Paste words one per line as <code>latin = english</code> (or send me your image/PDF in chat and I&apos;ll load all ~200 words directly into this Vocabulary Trainer with Restored Classical audio!).
                      </p>
                    </div>
                    {customWords.length > 0 && (
                      <button type="button" className="la-reset-link" onClick={handleClearCustomWords}>
                        Clear Custom ({customWords.length})
                      </button>
                    )}
                  </div>
                  <form onSubmit={handleImportCustomWords} className="la-import-form">
                    <textarea
                      rows={4}
                      className="la-import-textarea"
                      value={customImportText}
                      onChange={(e) => setCustomImportText(e.target.value)}
                      placeholder={'caelum = sky, heaven\ngladius = sword\nveniō = I come'}
                    />
                    <div className="la-import-actions">
                      <button type="submit" className="tp-btn-primary">
                        Save Words to Deck
                      </button>
                      {customImportNote && <span className="la-import-note">{customImportNote}</span>}
                    </div>
                  </form>
                </section>
              )}

              {/* Searchable Tap-to-Hear Word Bank Browser */}
              <section className="tp-card la-wordbank-card">
                <div className="la-wordbank-head">
                  <div>
                    <h2>Word Bank Explorer ({filteredVocabWords.length})</h2>
                    <p className="la-muted">Tap any word to hear Restored Classical pronunciation.</p>
                  </div>
                  <button
                    type="button"
                    className="la-grammar-btn"
                    onClick={() => setShowWordBrowser(v => !v)}
                  >
                    {showWordBrowser ? 'Hide Word List' : `Browse All ${filteredVocabWords.length} Words`}
                  </button>
                </div>

                {showWordBrowser && (
                  <>
                    <input
                      type="search"
                      className="la-search-input"
                      value={wordSearch}
                      onChange={(e) => setWordSearch(e.target.value)}
                      placeholder="Search Latin or English word…"
                    />
                    <div className="la-wordbank-grid">
                      {filteredVocabWords.map((item) => {
                        const mastered = Boolean(latinProgress.items[item.id]?.mastered)
                        const isPlaying = audioState.isPlaying && audioState.tag === `wb:${item.id}`
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`la-word-tile ${mastered ? 'is-mastered' : ''} ${isPlaying ? 'is-playing' : ''}`}
                            onClick={() => latinAudio.play(item, { voice, slow: false, tag: `wb:${item.id}` })}
                          >
                            <div className="la-word-tile-top">
                              <strong className="la-word-la">{item.la}</strong>
                              <span className="la-word-ch">
                                {mastered ? '✓ ' : ''}{item.isCustom ? 'My List' : `Ch.${item.chapterNumber}`}
                              </span>
                            </div>
                            <span className="la-word-en">{item.en}</span>
                            <span className="la-word-tag">{item.tag}</span>
                          </button>
                        )
                      })}
                    </div>
                  </>
                )}
              </section>
            </>
          )}

          {/* ============================================================= */}
          {/* SECTION 2: SENTENCES & CONJUGATIONS STUDIO                    */}
          {/* ============================================================= */}
          {activeSection === 'sentences' && (
            <>
              <section className="tp-card la-hero-card">
                <div className="la-hero-copy">
                  <div className="la-badges">
                    <span className="tp-pill is-blue">Section 2 · Grammar in Action</span>
                    <span className="tp-pill is-green">
                      {LATIN_CONJUGATION_FORMS.length} Conjugation Forms · {LATIN_SENTENCES.length} Sentences
                    </span>
                  </div>
                  <h1>Sentences &amp; Verb Conjugations</h1>
                  <p className="la-hero-lead">
                    Practice conjugating <strong>1st–4th conjugation verbs &amp; sum</strong> (Present and Imperfect tenses) and applying them inside authentic Galore Park Common Entrance sentences across Chapters 1–6.
                  </p>

                  {/* Conjugation Family Quick Filter */}
                  <div className="la-filter-block">
                    <span className="la-filter-label">Verb Conjugation Focus:</span>
                    <div className="la-chip-row">
                      <button
                        type="button"
                        className={`la-filter-chip ${conjFamilyFilter === 'all' ? 'is-active' : ''}`}
                        onClick={() => setConjFamilyFilter('all')}
                      >
                        All Conjugations
                      </button>
                      {LATIN_CONJUGATION_FAMILIES.map(fam => (
                        <button
                          key={fam.id}
                          type="button"
                          className={`la-filter-chip ${conjFamilyFilter === fam.id ? 'is-active' : ''}`}
                          onClick={() => setConjFamilyFilter(fam.id)}
                        >
                          {fam.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Content Type Filter */}
                  <div className="la-filter-block">
                    <span className="la-filter-label">Focus On:</span>
                    <div className="la-chip-row">
                      {[
                        { id: 'all', label: 'Mixed Conjugations + Sentences' },
                        { id: 'conjugations', label: 'Conjugations & Endings Only' },
                        { id: 'sentences', label: 'Full Sentences Only' }
                      ].map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`la-filter-chip is-mode ${sentenceTypeFilter === opt.id ? 'is-active' : ''}`}
                          onClick={() => setSentenceTypeFilter(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="la-hero-actions">
                    <button
                      type="button"
                      className="tp-btn-primary la-full-mobile-btn"
                      disabled={filteredSentenceConjPool.length === 0}
                      onClick={startSentenceConjRound}
                    >
                      <span>Start 9-Item Practice ({filteredSentenceConjPool.length} in pool)</span>
                      <ObservatoryIcon name="arrow-right" size={16} />
                    </button>

                    {dueSentenceReviews.length > 0 && (
                      <button
                        type="button"
                        className="tp-btn-secondary la-full-mobile-btn"
                        onClick={() => startSpacedReview('sentences')}
                      >
                        🔁 Due Review ({dueSentenceReviews.length})
                      </button>
                    )}
                  </div>
                </div>

                <aside className="la-stats-panel">
                  <div className="la-stats-row">
                    <span>Sentences &amp; Conj. Mastery</span>
                    <strong className="mono-num">{sentencesMastery.percent}%</strong>
                  </div>
                  <div className="tp-progress-track" style={{ height: '11px' }}>
                    <div
                      className="tp-progress-fill"
                      style={{ width: `${sentencesMastery.percent}%`, background: '#1c88f5' }}
                    />
                  </div>
                  <div className="la-stats-meta">
                    <span>Mastered: <strong>{sentencesMastery.mastered} / {sentencesMastery.total}</strong></span>
                    <span>Conjugation drills: <strong>{LATIN_CONJUGATION_FORMS.length} forms</strong></span>
                    <span>Textbook sentences: <strong>{LATIN_SENTENCES.length} sentences</strong></span>
                  </div>
                  <div className="la-stats-controls">
                    <label className="la-unlock-toggle">
                      <input
                        type="checkbox"
                        checked={unlockAllChapters}
                        onChange={(e) => setUnlockAllChapters(e.target.checked)}
                      />
                      <span>Free Chapter Access</span>
                    </label>
                  </div>
                </aside>
              </section>

              {/* Chapters 1–6 Conjugations & Sentences Roadmap */}
              <div className="la-ladder-head">
                <div>
                  <h2>Chapters 1–6 · Conjugations, Cases &amp; Sentences</h2>
                  <p className="la-muted">
                    Tap any chapter to drill its conjugations and sentences, or open its Grammar Reference table.
                  </p>
                </div>
              </div>

              <section className="la-chapter-grid" aria-label="Galore Park Latin Chapters 1 to 6 Sentences and Conjugations">
                {chapterSummaries.map((ch) => {
                  const isActive = ch.status === 'active'
                  const isClosed = ch.sentenceMastery.percent >= LATIN_DEFAULT_MASTERY_PCT
                  const isLocked = ch.status === 'upcoming' && !unlockAllChapters
                  const guide = LATIN_GRAMMAR_GUIDES.find(g => g.chapter === ch.number)
                  const isGuideOpen = openGrammarChapter === ch.number

                  return (
                    <article
                      key={ch.id}
                      className={[
                        'tp-card la-chapter-card',
                        isActive ? 'is-active' : '',
                        isClosed ? 'is-closed' : '',
                        isLocked ? 'is-locked' : ''
                      ].join(' ')}
                      style={{ '--la-accent': ch.accentColor || '#b45309' }}
                    >
                      <div className="la-card-top">
                        <span className="la-ch-pill">Chapter {ch.number} · {ch.pages}</span>
                        {isClosed ? (
                          <span className="la-status-badge is-closed">✓ Mastered</span>
                        ) : isLocked ? (
                          <span className="la-status-badge is-locked">🔒 Locked</span>
                        ) : (
                          <span className="la-status-badge is-active">▶ Ready</span>
                        )}
                      </div>

                      <h3 className="la-ch-title">{ch.title}</h3>
                      <p className="la-ch-subtitle">
                        <strong>{ch.englishTitle}</strong> — {ch.description}
                      </p>

                      <div className="la-ch-progress-box">
                        <div className="la-ch-progress-labels">
                          <span>
                            Sentences &amp; Conjugations ({ch.sentenceMastery.mastered}/{ch.sentenceMastery.total})
                          </span>
                          <strong className="mono-num">{ch.sentenceMastery.percent}% / {LATIN_DEFAULT_MASTERY_PCT}%</strong>
                        </div>
                        <div className="tp-progress-track" style={{ height: '8px' }}>
                          <div
                            className="tp-progress-fill"
                            style={{
                              width: `${Math.min(100, ch.sentenceMastery.percent)}%`,
                              background: isClosed ? '#16a34a' : ch.accentColor
                            }}
                          />
                        </div>
                      </div>

                      {guide && isGuideOpen && (
                        <div className="la-grammar-drawer">
                          <p className="la-grammar-summary">{guide.summary}</p>
                          <div className="la-grammar-table">
                            {guide.table.map((row, idx) => (
                              <div key={idx} className="la-grammar-row">
                                <strong className="la-grammar-form">{row.form}</strong>
                                <span>{row.meaning}</span>
                                <small>{row.note}</small>
                              </div>
                            ))}
                          </div>
                          <p className="la-grammar-tip"><strong>Tip:</strong> {guide.tip}</p>
                        </div>
                      )}

                      <div className="la-card-footer-btns">
                        <button
                          type="button"
                          className={ch.canOpen ? 'tp-btn-primary la-open-btn' : 'tp-btn-secondary la-open-btn'}
                          disabled={!ch.canOpen}
                          onClick={() => startChapterSentenceRound(ch)}
                        >
                          <span>
                            {isLocked
                              ? `🔒 Reach ${LATIN_DEFAULT_MASTERY_PCT}% in Ch. ${ch.number - 1}`
                              : `Drill Ch. ${ch.number} (${ch.sentencesAndForms.length})`}
                          </span>
                          {ch.canOpen && <ObservatoryIcon name="arrow-right" size={15} />}
                        </button>

                        {guide && (
                          <button
                            type="button"
                            className="la-grammar-btn"
                            onClick={() => setOpenGrammarChapter(isGuideOpen ? null : ch.number)}
                          >
                            {isGuideOpen ? 'Hide Table' : '📖 Conjugations'}
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </section>
            </>
          )}
        </main>
      </div>
    )
  }

  // =========================================================================
  // VIEW 2: ROUND COMPLETE SUMMARY
  // =========================================================================
  if (roundFinished) {
    const correctCount = roundResults.filter(r => r.isCorrect).length
    const totalCount = roundResults.length
    const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0

    const handleNextRound = () => {
      if (activeSession.replayMeta?.isReview) {
        startSpacedReview(activeSession.replayMeta.section)
      } else if (activeSession.replayMeta) {
        launchRound(activeSession.replayMeta)
      } else {
        setActiveSession(null)
      }
    }

    return (
      <div className="la-page">
        <header className="la-topbar">
          <div className="la-topbar-inner">
            <button
              type="button"
              className="la-back-btn"
              onClick={() => {
                latinAudio.stop()
                setActiveSession(null)
              }}
            >
              &larr; Studio
            </button>
            <span className="la-brand-title">Round Complete</span>
          </div>
        </header>

        <main className="la-shell la-summary-shell">
          <section className="tp-card la-summary-card">
            <span className="tp-pill is-green">{activeSession.title}</span>
            <h1>{accuracy >= 80 ? 'Optime! Strong Classical Recall' : 'Bene! Keep Building Mastery'}</h1>
            <p className="la-muted">
              You scored <strong>{correctCount} / {totalCount} ({accuracy}%)</strong>.
            </p>

            {justUnlockedChapter && (
              <div className="la-unlock-callout">
                🎉 <strong>Chapter {justUnlockedChapter.completedChapter.number} Mastered!</strong>{' '}
                {justUnlockedChapter.nextChapter
                  ? `Chapter ${justUnlockedChapter.nextChapter.number} is now unlocked!`
                  : 'All 6 chapters mastered!'}
              </div>
            )}

            <div className="la-summary-list">
              {roundResults.map((row, idx) => (
                <div key={`${row.item.id}-${idx}`} className={`la-summary-row ${row.isCorrect ? 'is-ok' : 'is-miss'}`}>
                  <span className="la-summary-badge">{modeMeta(row.mode).shortLabel}</span>
                  <div className="la-summary-main">
                    <strong>{row.item.la}</strong>
                    <span>{row.item.en}</span>
                    {!row.isCorrect && (
                      <small className="la-summary-given">Typed: {row.given || '(blank)'}</small>
                    )}
                  </div>
                  <button
                    type="button"
                    className="la-play-btn"
                    onClick={() => latinAudio.play(row.item, { voice, slow: false, tag: `sum:${idx}` })}
                    aria-label={`Hear ${row.item.la}`}
                  >
                    🔊
                  </button>
                  <span className={`la-summary-mark ${row.isCorrect ? 'is-ok' : 'is-miss'}`}>
                    {row.isCorrect ? '✓' : '✕'}
                  </span>
                </div>
              ))}
            </div>

            <div className="la-summary-actions">
              <button
                type="button"
                className="tp-btn-primary la-full-mobile-btn"
                onClick={handleNextRound}
              >
                <span>Start Next Round</span>
                <ObservatoryIcon name="arrow-right" size={16} />
              </button>
              <button
                type="button"
                className="tp-btn-secondary la-full-mobile-btn"
                onClick={() => setActiveSession(null)}
              >
                Back to Latin Studio
              </button>
            </div>
          </section>
        </main>
      </div>
    )
  }

  // =========================================================================
  // VIEW 3: ACTIVE MOBILE-FIRST ROUND PLAYER
  // =========================================================================
  const meta = modeMeta(currentQuestion.mode)
  const item = currentQuestion.item
  const phoneticPreview = latinToItalianPhonetic(item.la)
  const totalQs = activeSession.questions.length

  return (
    <div className="la-page">
      <header className="la-topbar">
        <div className="la-topbar-inner">
          <div className="la-topbar-left">
            <button
              type="button"
              className="la-back-btn"
              onClick={() => {
                latinAudio.stop()
                setActiveSession(null)
              }}
            >
              &larr; Exit
            </button>
            <div className="la-brand-block">
              <span className="la-brand-title">{activeSession.title}</span>
              <span className="la-brand-sub">Question {qIndex + 1} of {totalQs}</span>
            </div>
          </div>

          <div className="la-topbar-controls">
            <select
              className="la-compact-select"
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              aria-label="Voice"
            >
              <option value="marcus">Marcus</option>
              <option value="livia">Livia</option>
            </select>
            <label className="la-toggle-chip">
              <input
                type="checkbox"
                checked={strictMacrons}
                onChange={(e) => setStrictMacrons(e.target.checked)}
              />
              <span>Macrons</span>
            </label>
          </div>
        </div>
      </header>

      <main className="la-shell la-player-shell">
        <div className="la-progress-strip" style={{ gridTemplateColumns: `repeat(${totalQs}, 1fr)` }}>
          {activeSession.questions.map((q, idx) => {
            const done = roundResults[idx]
            const cls = idx === qIndex
              ? 'is-current'
              : done
                ? (done.isCorrect ? 'is-ok' : 'is-miss')
                : ''
            return <span key={idx} className={`la-progress-pip ${cls}`} />
          })}
        </div>

        <section className="tp-card la-stage-card">
          <div className="la-stage-head">
            <span className={`la-mode-pill is-${meta.key}`}>{meta.badge}</span>
            <div className="la-stage-tags">
              {currentQuestion.isSpacedReview && (
                <span className="tp-pill is-amber">🔁 Review</span>
              )}
              <span className="la-item-tag">{item.tag}</span>
            </div>
          </div>

          <p className="la-stage-instruction">{meta.instruction}</p>

          <div className="la-prompt-box">
            {currentQuestion.mode === 'typing' && (
              <>
                <div className="la-ghost-line" aria-live="polite">
                  {renderTypingGhostText(item.la, typedInput)}
                </div>
                <div className="la-prompt-sub">
                  <strong>Meaning:</strong> {item.en} &nbsp;&middot;&nbsp;
                  <span className="la-phonetic-cue"><code>{phoneticPreview}</code></span>
                </div>
              </>
            )}

            {currentQuestion.mode === 'translation' && (
              <>
                <div className="la-prompt-english">{item.en}</div>
                <div className="la-prompt-sub">
                  {item.chapterNumber > 0 ? `Ch. ${item.chapterNumber} · ${item.lessonTitle}` : item.lessonTitle}
                </div>
              </>
            )}

            {currentQuestion.mode === 'dictation' && (
              <>
                <div className="la-dictation-prompt">
                  <button
                    type="button"
                    className="la-big-audio-btn"
                    onClick={() => latinAudio.play(item, { voice, slow: false, tag: `dict:${qIndex}` })}
                  >
                    🔊 Listen in Latin
                  </button>
                  <button
                    type="button"
                    className="la-play-btn is-slow"
                    onClick={() => latinAudio.play(item, { voice, slow: true, tag: `dict-slow:${qIndex}` })}
                  >
                    🐢 0.75×
                  </button>
                </div>
                {showDictationMeaning ? (
                  <div className="la-prompt-sub"><strong>Meaning:</strong> {item.en}</div>
                ) : (
                  <button
                    type="button"
                    className="la-hint-link"
                    onClick={() => setShowDictationMeaning(true)}
                  >
                    Peek English meaning
                  </button>
                )}
              </>
            )}

            {currentQuestion.mode !== 'dictation' && (
              <div className="la-audio-inline">
                <button
                  type="button"
                  className="la-play-btn"
                  onClick={() => latinAudio.play(item, { voice, slow: false, tag: `inline:${qIndex}` })}
                >
                  🔊 Hear (1.0×)
                </button>
                <button
                  type="button"
                  className="la-play-btn is-slow"
                  onClick={() => latinAudio.play(item, { voice, slow: true, tag: `inline-slow:${qIndex}` })}
                >
                  🐢 0.75×
                </button>
                {item.hint && (
                  <button
                    type="button"
                    className="la-hint-link"
                    onClick={() => setShowHint(v => !v)}
                  >
                    {showHint ? 'Hide note' : '💡 Grammar note'}
                  </button>
                )}
              </div>
            )}

            {showHint && item.hint && (
              <div className="la-hint-box">{item.hint}</div>
            )}
          </div>

          <form onSubmit={handleSubmitAnswer} className="la-answer-form">
            <input
              ref={inputRef}
              type="text"
              className="la-answer-input"
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              disabled={Boolean(currentFeedback)}
              placeholder={
                currentQuestion.mode === 'typing'
                  ? `Type: ${item.la}`
                  : 'Type your Latin answer…'
              }
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              enterKeyHint="done"
              spellCheck={false}
            />

            <div className="la-macron-bar" aria-label="Insert Latin long vowel macrons">
              <button
                type="button"
                className={`la-macron-shift ${macronUpper ? 'is-active' : ''}`}
                disabled={Boolean(currentFeedback)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setMacronUpper(v => !v)}
                title="Toggle uppercase / lowercase macrons"
              >
                ⇧
              </button>
              {macronKeys.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  className="la-macron-key"
                  disabled={Boolean(currentFeedback)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleInsertMacron(ch)}
                >
                  {ch}
                </button>
              ))}
            </div>

            {!currentFeedback ? (
              <div className="la-form-actions">
                <button type="submit" className="tp-btn-primary la-full-mobile-btn">
                  <span>Check Answer</span>
                </button>
              </div>
            ) : (
              <div className={`la-feedback-box ${currentFeedback.isCorrect ? 'is-ok' : 'is-miss'}`}>
                <div className="la-feedback-copy">
                  <strong>{currentFeedback.feedback}</strong>
                  <div className="la-feedback-answer">
                    <span>Latin: <strong>{item.la}</strong></span>
                    <span>&middot;</span>
                    <span>English: <strong>{item.en}</strong></span>
                    <span>&middot;</span>
                    <span><code>{phoneticPreview}</code></span>
                  </div>
                  {item.hint && <p className="la-feedback-hint">{item.hint}</p>}
                </div>
                <button
                  type="button"
                  className="tp-btn-primary la-full-mobile-btn"
                  onClick={handleNextQuestion}
                >
                  <span>{qIndex + 1 >= totalQs ? 'Finish Round' : 'Next Question'}</span>
                  <ObservatoryIcon name="arrow-right" size={16} />
                </button>
              </div>
            )}
          </form>
        </section>
      </main>
    </div>
  )
}

export default LatinStudioPage
