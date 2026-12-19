import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSound } from '../context/SoundContext'
import { latinAudio } from '../utils/latinAudio'
import { latinToItalianPhonetic } from '../utils/latinPhonetics'
import {
  LATIN_AUDITION_SAMPLES,
  LATIN_CHAPTERS,
  LATIN_DEFAULT_MASTERY_PCT,
  LATIN_GRAMMAR_GUIDES,
  LATIN_MACRON_CHARS,
  TOTAL_LATIN_ITEMS,
  applyLatinItemResult,
  buildMixedLatinRound,
  buildSpacedLatinReviewRound,
  computeLatinChapterSummaries,
  getDueLatinReviewItems,
  getOverallLatinMastery,
  gradeLatinAnswer,
  normalizeLatinProgressState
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
      badge: 'Phase 2 · Translation (English → Latin)',
      instruction: 'Translate the English prompt into Classical Latin from memory.'
    }
  }
  if (mode === 'dictation') {
    return {
      key: 'dictation',
      stepNum: 3,
      shortLabel: 'Dictation',
      badge: 'Phase 3 · Audio Dictation (Listen & Type Latin)',
      instruction: 'Listen carefully to the Restored Classical Latin audio and type what you hear.'
    }
  }
  return {
    key: 'typing',
    stepNum: 1,
    shortLabel: 'Typing',
    badge: 'Phase 1 · Copy & Pronounce',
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
  const [voice, setVoice] = useState('marcus')
  const [strictMacrons, setStrictMacrons] = useState(false)
  const [unlockAllChapters, setUnlockAllChapters] = useState(true)
  const [showAuditionLab, setShowAuditionLab] = useState(true)
  const [openGrammarChapter, setOpenGrammarChapter] = useState(null)
  const [audioState, setAudioState] = useState({ isPlaying: false, tag: null, source: null })
  const [isPlayingAllSamples, setIsPlayingAllSamples] = useState(false)

  // Active round state (null = Roadmap View)
  const [activeSession, setActiveSession] = useState(null)
  const [qIndex, setQIndex] = useState(0)
  const [typedInput, setTypedInput] = useState('')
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

  const chapterSummaries = useMemo(
    () => computeLatinChapterSummaries(latinProgress, {
      masteryThreshold: LATIN_DEFAULT_MASTERY_PCT,
      adminOverrideLocks: unlockAllChapters,
      now: nowTs
    }),
    [latinProgress, unlockAllChapters, nowTs]
  )

  const overallMastery = useMemo(() => getOverallLatinMastery(latinProgress), [latinProgress])
  const dueReviewItems = useMemo(() => getDueLatinReviewItems(latinProgress, { now: nowTs }), [latinProgress, nowTs])
  const currentActiveChapter = useMemo(
    () => chapterSummaries.find(c => c.status === 'active') || chapterSummaries[0],
    [chapterSummaries]
  )
  const allChaptersMastered = chapterSummaries.every(c => c.isMasteredClosed)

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

  // Focus text input when moving to next question
  useEffect(() => {
    if (activeSession && !roundFinished && !currentFeedback) {
      inputRef.current?.focus()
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
        // Safety timeout so sequence never hangs
        setTimeout(finish, 7000)
      })
    }

    if (!cancelSequenceRef.current) {
      setIsPlayingAllSamples(false)
    }
  }, [isPlayingAllSamples, voice])

  const startChapterRound = useCallback((chapter) => {
    if (!chapter) return
    cancelSequenceRef.current = true
    setIsPlayingAllSamples(false)
    latinAudio.stop()
    playSound?.('click')
    const questions = buildMixedLatinRound(chapter, latinProgress)
    if (!questions.length) return

    setActiveSession({
      mode: 'chapter',
      chapterId: chapter.id,
      chapterNumber: chapter.number,
      chapterTitle: chapter.title,
      questions
    })
    setQIndex(0)
    setTypedInput('')
    setShowHint(false)
    setShowDictationMeaning(false)
    setCurrentFeedback(null)
    setRoundResults([])
    setRoundFinished(false)
    setJustUnlockedChapter(null)
  }, [latinProgress, playSound])

  const startMemoryReviewRound = useCallback(() => {
    const questions = buildSpacedLatinReviewRound(latinProgress)
    if (!questions.length) return
    cancelSequenceRef.current = true
    setIsPlayingAllSamples(false)
    latinAudio.stop()
    playSound?.('click')

    setActiveSession({
      mode: 'review',
      chapterId: 'review',
      chapterNumber: null,
      chapterTitle: 'Spaced Memory Review (Ch. 1–6)',
      questions
    })
    setQIndex(0)
    setTypedInput('')
    setShowHint(false)
    setShowDictationMeaning(false)
    setCurrentFeedback(null)
    setRoundResults([])
    setRoundFinished(false)
    setJustUnlockedChapter(null)
  }, [latinProgress, playSound])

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
      el.focus()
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
    // Play Restored Classical audio as reinforcement right after checking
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

    if (activeSession.mode === 'chapter') {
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
    if (!window.confirm('Reset your personal Latin Prep progress for Chapters 1–6?')) return
    const fresh = saveLocalLatinProgress(null)
    setLatinProgress(fresh)
  }

  const wordSamples = LATIN_AUDITION_SAMPLES.filter(s => s.kind === 'word')
  const sentenceSamples = LATIN_AUDITION_SAMPLES.filter(s => s.kind === 'sentence')

  // =========================================================================
  // VIEW 1: STANDALONE ADMIN LATIN PREP STUDIO ROADMAP & VOICE AUDITION LAB
  // =========================================================================
  if (!activeSession) {
    const masteredChaptersCount = chapterSummaries.filter(c => c.isMasteredClosed).length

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
                &larr; Admin Dashboard
              </button>
              <div className="la-brand-block">
                <span className="la-brand-title">Latin Prep Studio</span>
                <span className="la-brand-sub">
                  Personal Admin Studio · Galore Park Common Entrance One (Ch. 1–6)
                </span>
              </div>
            </div>

            <div className="la-topbar-controls">
              <label className="la-voice-select">
                <span>Neural Voice:</span>
                <select value={voice} onChange={(e) => setVoice(e.target.value)}>
                  <option value="marcus">Marcus (Male · Classical)</option>
                  <option value="livia">Livia (Female · Classical)</option>
                </select>
              </label>

              <label className="la-toggle-chip">
                <input
                  type="checkbox"
                  checked={strictMacrons}
                  onChange={(e) => setStrictMacrons(e.target.checked)}
                />
                <span>Strict Macrons</span>
              </label>
            </div>
          </div>
        </header>

        <main className="la-shell">
          {/* Private Personal Studio Notice */}
          <div className="la-private-banner">
            <div>
              <span className="tp-pill is-amber">Private Admin Studio</span>{' '}
              <strong>Isolated from Learner Daily Subjects</strong> — Maths, English &amp; French remain the 3 compulsory learner subjects. Your Latin progress is saved privately on this device.
            </div>
            <button
              type="button"
              className="la-ghost-btn"
              onClick={() => setShowAuditionLab(v => !v)}
            >
              {showAuditionLab ? 'Hide Voice Audition' : 'Show 5-Word + 2-Sentence Audition'}
            </button>
          </div>

          {/* RESTORED CLASSICAL LATIN VOICE AUDITION LAB (5 WORDS + 2 SENTENCES) */}
          {showAuditionLab && (
            <section className="tp-card la-audition-card" aria-label="Restored Classical Latin Voice Audition">
              <div className="la-audition-head">
                <div>
                  <div className="la-badges">
                    <span className="tp-pill is-blue">Studio Neural MP3 Sample</span>
                    <span className="tp-pill is-green">Restored Classical Pronunciation</span>
                    <span className="tp-pill is-amber">5 Words + 2 Sentences</span>
                  </div>
                  <h2>Restored Classical Latin — Voice Quality Audition</h2>
                  <p className="la-muted">
                    Listen to these <strong>5 curated words + 2 textbook sentences</strong> pre-generated with our Restored Classical phonetic engine (hard <code>c/g</code>, <code>v = w</code>, <code>ae = /ai/</code>, crisp double consonants, and Classical penultimate stress) via Italian neural voices. Switch between <strong>Marcus</strong> and <strong>Livia</strong> above to judge voice quality before batch-generating all {TOTAL_LATIN_ITEMS} clips.
                  </p>
                </div>

                <div className="la-audition-actions">
                  <button
                    type="button"
                    className="tp-btn-primary"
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

              <div className="la-audition-subhead">5 Benchmark Words (Testing Hard C, Hard G, V=W, AE, Double LL &amp; GN)</div>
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
                        <span className="la-phonetic-hint" title="Neural voice phonetic respelling">
                          → {sample.phonetic}
                        </span>
                      </div>

                      <p className="la-sample-rule">{sample.ruleNote}</p>

                      <div className="la-sample-btns">
                        <button
                          type="button"
                          className={`la-play-btn ${playingNorm ? 'is-active' : ''}`}
                          onClick={() => handlePlaySample(sample, false)}
                        >
                          {playingNorm ? '🔊 Playing…' : '▶ 1.0×'}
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

              <div className="la-audition-subhead">2 Galore Park Textbook Sentences (Testing Natural Cadence &amp; Flow)</div>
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
                            {playingSlow ? '🐢 Slow…' : '🐢 0.75×'}
                          </button>
                        </div>
                      </div>
                      <div className="la-sample-phonetics">
                        <span className="la-ipa mono-num">{sample.ipa}</span>
                      </div>
                      <p className="la-sample-rule">{sample.ruleNote}</p>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* Hero Curriculum Overview + Personal Mastery Stats */}
          <section className="tp-card la-hero-card">
            <div className="la-hero-copy">
              <div className="la-badges">
                <span className="tp-pill is-blue">Galore Park · Latin for Common Entrance One</span>
                <span className="tp-pill is-green">Chapters 1–6 ({TOTAL_LATIN_ITEMS} Items)</span>
                <span className="tp-pill is-amber">80% Mastery + SM-2 Spaced Review</span>
              </div>
              <h1>Guided Classical Latin Curriculum</h1>
              <p className="la-hero-lead">
                Built on the exact same 3-phase fluency engine as French: every 9-question round mixes <strong>3 Copy &amp; Pronounce</strong>, <strong>3 English → Latin Translation</strong>, and <strong>3 Classical Audio Dictation</strong> drills drawn directly from Galore Park Chapters 1–6 (pp. 1–72).
              </p>

              <div className="la-hero-actions">
                {!allChaptersMastered && currentActiveChapter ? (
                  <button
                    type="button"
                    className="tp-btn-primary"
                    onClick={() => startChapterRound(currentActiveChapter)}
                  >
                    <span>Start Chapter {currentActiveChapter.number}: {currentActiveChapter.title}</span>
                    <ObservatoryIcon name="arrow-right" size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tp-btn-primary"
                    onClick={startMemoryReviewRound}
                    disabled={overallMastery.mastered === 0}
                  >
                    <span>Start Spaced Memory Review</span>
                    <ObservatoryIcon name="arrow-right" size={16} />
                  </button>
                )}

                {dueReviewItems.length > 0 && !allChaptersMastered && (
                  <button
                    type="button"
                    className="tp-btn-secondary"
                    onClick={startMemoryReviewRound}
                  >
                    🔁 Memory Review ({dueReviewItems.length} Due)
                  </button>
                )}
              </div>
            </div>

            <aside className="la-stats-panel">
              <div className="la-stats-row">
                <span>Chapters 1–6 Mastery</span>
                <strong className="mono-num">{overallMastery.percent}%</strong>
              </div>
              <div className="tp-progress-track" style={{ height: '11px' }}>
                <div
                  className="tp-progress-fill"
                  style={{ width: `${overallMastery.percent}%`, background: '#b45309' }}
                />
              </div>
              <div className="la-stats-meta">
                <span>Mastered items: <strong>{overallMastery.mastered} / {overallMastery.total}</strong></span>
                <span>Chapters mastered: <strong>{masteredChaptersCount} / {LATIN_CHAPTERS.length}</strong> (80% bar)</span>
                <span>Rounds completed: <strong>{latinProgress.roundsCompleted || 0}</strong></span>
                <span>Spaced review due: <strong>{dueReviewItems.length}</strong></span>
              </div>
              <div className="la-stats-controls">
                <label className="la-unlock-toggle">
                  <input
                    type="checkbox"
                    checked={unlockAllChapters}
                    onChange={(e) => setUnlockAllChapters(e.target.checked)}
                  />
                  <span>Free Chapter Access (Admin)</span>
                </label>
                {latinProgress.totalAttempted > 0 && (
                  <button type="button" className="la-reset-link" onClick={handleResetProgress}>
                    Reset Progress
                  </button>
                )}
              </div>
            </aside>
          </section>

          {/* Chapters 1–6 Grid */}
          <div className="la-ladder-head">
            <div>
              <h2>Galore Park Chapters 1–6 Roadmap</h2>
              <p className="la-muted">
                Every chapter includes Vocabulary drills, Paradigm forms, authentic textbook sentences, and a quick Grammar Reference table.
              </p>
            </div>
          </div>

          <section className="la-chapter-grid" aria-label="Galore Park Latin Chapters 1 to 6">
            {chapterSummaries.map((ch) => {
              const isActive = ch.status === 'active'
              const isClosed = ch.status === 'mastered_closed'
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
                    {isActive && <span className="la-status-badge is-active">▶ Active</span>}
                    {isClosed && <span className="la-status-badge is-closed">✓ Mastered</span>}
                    {ch.status === 'upcoming' && (
                      <span className="la-status-badge is-locked">
                        {unlockAllChapters ? 'Unlocked (Personal)' : '🔒 Locked'}
                      </span>
                    )}
                  </div>

                  <h3 className="la-ch-title">{ch.title}</h3>
                  <p className="la-ch-subtitle">
                    <strong>{ch.englishTitle}</strong> — {ch.description}
                  </p>

                  <div className="la-ch-progress-box">
                    <div className="la-ch-progress-labels">
                      <span>Recall Mastery ({ch.masteredCount}/{ch.totalItems})</span>
                      <strong className="mono-num">{ch.pct}% / {LATIN_DEFAULT_MASTERY_PCT}%</strong>
                    </div>
                    <div className="tp-progress-track" style={{ height: '8px' }}>
                      <div
                        className="tp-progress-fill"
                        style={{
                          width: `${Math.min(100, ch.pct)}%`,
                          background: isClosed ? '#16a34a' : ch.accentColor
                        }}
                      />
                    </div>
                  </div>

                  <div className="la-lesson-chips">
                    {ch.lessonStats.map((lesson) => (
                      <span
                        key={lesson.id}
                        className={`la-lesson-chip ${lesson.isComplete ? 'is-done' : ''}`}
                      >
                        {lesson.isComplete ? '✓' : '○'} {lesson.number} {lesson.title} ({lesson.masteredCount}/{lesson.items.length})
                      </span>
                    ))}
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
                      onClick={() => startChapterRound(ch)}
                    >
                      <span>
                        {isLocked
                          ? `🔒 Reach ${LATIN_DEFAULT_MASTERY_PCT}% in Ch. ${ch.number - 1}`
                          : `Practice Chapter ${ch.number}`}
                      </span>
                      {ch.canOpen && <ObservatoryIcon name="arrow-right" size={15} />}
                    </button>

                    {guide && (
                      <button
                        type="button"
                        className="la-grammar-btn"
                        onClick={() => setOpenGrammarChapter(isGuideOpen ? null : ch.number)}
                      >
                        {isGuideOpen ? 'Hide Grammar' : '📖 Grammar'}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </section>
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
    const activeChapterObj = chapterSummaries.find(c => c.id === activeSession.chapterId) || currentActiveChapter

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
              &larr; Back to Latin Roadmap
            </button>
            <span className="la-brand-title">Round Summary · {activeSession.chapterTitle}</span>
          </div>
        </header>

        <main className="la-shell la-summary-shell">
          <section className="tp-card la-summary-card">
            <span className="tp-pill is-green">Mixed Round Complete</span>
            <h1>{accuracy >= 80 ? 'Optime! Strong Classical Recall' : 'Bene! Keep Building Mastery'}</h1>
            <p className="la-muted">
              You scored <strong>{correctCount} / {totalCount} ({accuracy}%)</strong> across Typing, English → Latin Translation, and Restored Classical Dictation.
            </p>

            {justUnlockedChapter && (
              <div className="la-unlock-callout">
                🎉 <strong>Chapter {justUnlockedChapter.completedChapter.number} Mastered!</strong>{' '}
                {justUnlockedChapter.nextChapter
                  ? `Chapter ${justUnlockedChapter.nextChapter.number} (${justUnlockedChapter.nextChapter.title}) is now unlocked!`
                  : 'You have mastered all 6 chapters of Galore Park Latin for Common Entrance One!'}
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
                      <small className="la-summary-given">Your answer: {row.given || '(blank)'}</small>
                    )}
                  </div>
                  <button
                    type="button"
                    className="la-play-btn"
                    onClick={() => latinAudio.play(row.item, { voice, slow: false, tag: `sum:${idx}` })}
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
              {activeChapterObj && (
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={() => startChapterRound(activeChapterObj)}
                >
                  <span>Next Mixed Round (Chapter {activeChapterObj.number})</span>
                  <ObservatoryIcon name="arrow-right" size={16} />
                </button>
              )}
              <button
                type="button"
                className="tp-btn-secondary"
                onClick={() => setActiveSession(null)}
              >
                Return to Chapters 1–6 Roadmap
              </button>
            </div>
          </section>
        </main>
      </div>
    )
  }

  // =========================================================================
  // VIEW 3: ACTIVE 3-PHASE MIXED ROUND PLAYER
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
              &larr; Roadmap
            </button>
            <div className="la-brand-block">
              <span className="la-brand-title">
                {activeSession.chapterNumber ? `Chapter ${activeSession.chapterNumber}: ` : ''}
                {activeSession.chapterTitle}
              </span>
              <span className="la-brand-sub">Question {qIndex + 1} of {totalQs} · Restored Classical Latin</span>
            </div>
          </div>

          <div className="la-topbar-controls">
            <label className="la-voice-select">
              <select value={voice} onChange={(e) => setVoice(e.target.value)}>
                <option value="marcus">Marcus (Male)</option>
                <option value="livia">Livia (Female)</option>
              </select>
            </label>
            <label className="la-toggle-chip">
              <input
                type="checkbox"
                checked={strictMacrons}
                onChange={(e) => setStrictMacrons(e.target.checked)}
              />
              <span>Strict Macrons</span>
            </label>
          </div>
        </div>
      </header>

      <main className="la-shell la-player-shell">
        <div className="la-progress-strip">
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
                <span className="tp-pill is-amber">🔁 Spaced Review</span>
              )}
              <span className="la-item-tag">{item.tag}</span>
            </div>
          </div>

          <p className="la-stage-instruction">{meta.instruction}</p>

          {/* Prompt area varies by phase */}
          <div className="la-prompt-box">
            {currentQuestion.mode === 'typing' && (
              <>
                <div className="la-ghost-line" aria-live="polite">
                  {renderTypingGhostText(item.la, typedInput)}
                </div>
                <div className="la-prompt-sub">
                  <strong>Meaning:</strong> {item.en} &nbsp;&middot;&nbsp;
                  <span className="la-phonetic-cue">Classical audio cue: <code>{phoneticPreview}</code></span>
                </div>
              </>
            )}

            {currentQuestion.mode === 'translation' && (
              <>
                <div className="la-prompt-english">{item.en}</div>
                <div className="la-prompt-sub">
                  Recall the Classical Latin from Chapter {item.chapterNumber} ({item.lessonTitle})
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
                    🔊 Listen in Classical Latin
                  </button>
                  <button
                    type="button"
                    className="la-play-btn is-slow"
                    onClick={() => latinAudio.play(item, { voice, slow: true, tag: `dict-slow:${qIndex}` })}
                  >
                    🐢 Slow (0.75×)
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
                  🔊 Hear Latin (1.0×)
                </button>
                <button
                  type="button"
                  className="la-play-btn is-slow"
                  onClick={() => latinAudio.play(item, { voice, slow: true, tag: `inline-slow:${qIndex}` })}
                >
                  🐢 Slow (0.75×)
                </button>
                {item.hint && (
                  <button
                    type="button"
                    className="la-hint-link"
                    onClick={() => setShowHint(v => !v)}
                  >
                    {showHint ? 'Hide grammar note' : '💡 Grammar note'}
                  </button>
                )}
              </div>
            )}

            {showHint && item.hint && (
              <div className="la-hint-box">{item.hint}</div>
            )}
          </div>

          {/* Input Form + Macron Toolbar */}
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
                  : 'Type your Classical Latin answer…'
              }
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />

            <div className="la-macron-bar" aria-label="Insert Latin long vowel macrons">
              <span className="la-macron-label">Macrons:</span>
              {LATIN_MACRON_CHARS.map((ch) => (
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
                <button type="submit" className="tp-btn-primary">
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
                    <span>Phonetic: <code>{phoneticPreview}</code></span>
                  </div>
                  {item.hint && <p className="la-feedback-hint">{item.hint}</p>}
                </div>
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={handleNextQuestion}
                >
                  <span>{qIndex + 1 >= totalQs ? 'Finish Round' : 'Next Question (Enter)'}</span>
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
