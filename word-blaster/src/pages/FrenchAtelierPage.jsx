import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSound } from '../context/SoundContext'
import { handwrittenApi } from '../utils/api'
import { useAdminPreviewMode } from '../utils/adminPreview'
import { frenchAudio } from '../utils/frenchAudio'
import {
  FRENCH_ACCENT_CHARS,
  FRENCH_CHAPTERS,
  FRENCH_DEFAULT_MASTERY_PCT,
  TOTAL_FRENCH_ITEMS,
  applyFrenchItemResult,
  buildMixedFrenchRound,
  buildSpacedReviewRound,
  computeFrenchChapterSummaries,
  getDueReviewItems,
  getOverallFrenchMastery,
  gradeFrenchAnswer,
  mergeFrenchProgressStates,
  normalizeFrenchProgressState
} from '../utils/frenchEngine'
import TopNavBar from '../components/TopNavBar'
import { ObservatoryIcon } from '../components/RealmIcons'
import './FrenchAtelierPage.css'

function readLearnerAccount() {
  try {
    return JSON.parse(localStorage.getItem('learnerAccount'))
  } catch {
    return null
  }
}

function localFrenchKey(learnerKey) {
  return `wb-french-curriculum-v1:${learnerKey}`
}

function readLocalFrenchProgress(learnerKey) {
  try {
    const raw = localStorage.getItem(localFrenchKey(learnerKey))
    return normalizeFrenchProgressState(raw ? JSON.parse(raw) : null)
  } catch {
    return normalizeFrenchProgressState(null)
  }
}

function saveLocalFrenchProgress(learnerKey, state) {
  const normalized = normalizeFrenchProgressState(state)
  try {
    localStorage.setItem(localFrenchKey(learnerKey), JSON.stringify(normalized))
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
      badge: '🔄 Phase 2 · Translation (English → French)',
      instruction: 'Translate the English phrase into French from memory.'
    }
  }
  if (mode === 'dictation') {
    return {
      key: 'dictation',
      stepNum: 3,
      shortLabel: 'Dictation',
      badge: '🎧 Phase 3 · Dictation (Listen & Type French)',
      instruction: 'Listen carefully to the spoken French and type exactly what you hear.'
    }
  }
  return {
    key: 'typing',
    stepNum: 1,
    shortLabel: 'Typing',
    badge: '⌨️ Phase 1 · Typing (Copy & Learn)',
    instruction: 'Listen to the pronunciation and type the French phrase cleanly.'
  }
}

function renderTypingGhostText(target, typed) {
  const chars = Array.from(target || '')
  const inputChars = Array.from(typed || '')
  return chars.map((ch, idx) => {
    let cls = 'fr-ghost-pending'
    if (idx < inputChars.length) {
      const a = inputChars[idx].toLowerCase().replace(/[’‘]/g, "'")
      const b = ch.toLowerCase().replace(/[’‘]/g, "'")
      cls = a === b ? 'fr-ghost-correct' : 'fr-ghost-wrong'
    } else if (idx === inputChars.length) {
      cls = 'fr-ghost-caret'
    }
    return (
      <span key={idx} className={cls}>
        {ch}
      </span>
    )
  })
}

function FrenchAtelierPage() {
  const navigate = useNavigate()
  const { playSound } = useSound()
  const isAdminPreview = useAdminPreviewMode()

  const learnerAccount = useMemo(() => readLearnerAccount(), [])
  const learnerKey = !isAdminPreview && learnerAccount?.id
    ? `learner_${learnerAccount.id}`
    : 'admin_staging'
  const learnerName = !isAdminPreview && learnerAccount?.name
    ? learnerAccount.name
    : 'Admin Staging'

  const [frenchProgress, setFrenchProgress] = useState(() => readLocalFrenchProgress(learnerKey))
  const [masteryThreshold, setMasteryThreshold] = useState(FRENCH_DEFAULT_MASTERY_PCT)
  const [adminOverrideLocks, setAdminOverrideLocks] = useState(false)
  const [voice, setVoice] = useState('denise')
  const [strictAccents, setStrictAccents] = useState(false)
  const [audioState, setAudioState] = useState({ isPlaying: false, tag: null })

  // Active round state (null = Roadmap View)
  const [activeSession, setActiveSession] = useState(null) // { mode: 'chapter' | 'review', chapterId, chapterNumber, chapterTitle, questions }
  const [qIndex, setQIndex] = useState(0)
  const [typedInput, setTypedInput] = useState('')
  const [showHint, setShowHint] = useState(false)
  const [showDictationMeaning, setShowDictationMeaning] = useState(false)
  const [currentFeedback, setCurrentFeedback] = useState(null)
  const [roundResults, setRoundResults] = useState([])
  const [roundFinished, setRoundFinished] = useState(false)
  const [justUnlockedChapter, setJustUnlockedChapter] = useState(null)
  const [syncNote, setSyncNote] = useState('')

  const inputRef = useRef(null)
  const questionStartRef = useRef(0)
  const roundStartRef = useRef(0)

  const applyServerCurriculumState = useCallback((stateRes) => {
    if (!stateRes) return
    if (stateRes.settings?.masteryThresholdPct) {
      setMasteryThreshold(Number(stateRes.settings.masteryThresholdPct) || FRENCH_DEFAULT_MASTERY_PCT)
    }
    if (stateRes.frenchProgress && typeof stateRes.frenchProgress === 'object') {
      setFrenchProgress(prev => {
        const merged = mergeFrenchProgressStates(prev, stateRes.frenchProgress)
        return saveLocalFrenchProgress(learnerKey, merged)
      })
    }
  }, [learnerKey])

  const loadFromServer = useCallback(async () => {
    try {
      const stateRes = await handwrittenApi.getCurriculumState(learnerKey)
      applyServerCurriculumState(stateRes)
    } catch {
      // Offline fallback uses localStorage seamlessly
    }
  }, [learnerKey, applyServerCurriculumState])

  useEffect(() => {
    let cancelled = false
    handwrittenApi.getCurriculumState(learnerKey)
      .then((stateRes) => {
        if (!cancelled) applyServerCurriculumState(stateRes)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [learnerKey, applyServerCurriculumState])

  useEffect(() => {
    const unsub = frenchAudio.subscribe(setAudioState)
    return () => {
      unsub()
      frenchAudio.stop()
    }
  }, [])

  const chapterSummaries = useMemo(
    () =>
      computeFrenchChapterSummaries(frenchProgress, {
        masteryThreshold,
        adminOverrideLocks: isAdminPreview && adminOverrideLocks
      }),
    [frenchProgress, masteryThreshold, isAdminPreview, adminOverrideLocks]
  )

  const currentActiveChapter = useMemo(
    () => chapterSummaries.find(c => c.status === 'active') || chapterSummaries[chapterSummaries.length - 1],
    [chapterSummaries]
  )

  const allChaptersMastered = useMemo(
    () => chapterSummaries.length > 0 && chapterSummaries.every(c => c.isMasteredClosed),
    [chapterSummaries]
  )

  const overallMastery = useMemo(() => getOverallFrenchMastery(frenchProgress), [frenchProgress])

  const dueReviewItems = useMemo(() => getDueReviewItems(frenchProgress), [frenchProgress])

  const currentQuestion = activeSession && !roundFinished
    ? activeSession.questions[qIndex] || null
    : null

  // Auto-play audio on Typing and Dictation questions (never before answering in Translation!)
  useEffect(() => {
    if (!currentQuestion || roundFinished || currentFeedback) return undefined
    questionStartRef.current = Date.now()
    if (currentQuestion.mode === 'typing' || currentQuestion.mode === 'dictation') {
      const timer = window.setTimeout(() => {
        frenchAudio.play(currentQuestion.item, { voice, slow: false, tag: currentQuestion.roundKey })
      }, 180)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [currentQuestion, roundFinished, currentFeedback, voice])

  // Keep input focused when moving to a new question
  useEffect(() => {
    if (currentQuestion && !currentFeedback && !roundFinished) {
      window.setTimeout(() => inputRef.current?.focus(), 60)
    }
  }, [currentQuestion, currentFeedback, roundFinished])

  const startChapterRound = useCallback((chapterSummary, progressOverride = null) => {
    if (!chapterSummary) return
    const effectiveProgress = progressOverride || frenchProgress
    const questions = buildMixedFrenchRound(chapterSummary, effectiveProgress, { masteryThreshold })
    if (questions.length === 0) return

    frenchAudio.stop()
    frenchAudio.preload(questions.map(q => q.item), voice)
    playSound?.('click')

    setActiveSession({
      sessionKind: 'chapter',
      chapterId: chapterSummary.id,
      chapterNumber: chapterSummary.number,
      chapterTitle: `Chapter ${chapterSummary.number}: ${chapterSummary.title}`,
      chapterSubtitle: chapterSummary.englishTitle,
      wasMasteredBefore: chapterSummary.isMasteredClosed,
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
    setSyncNote('')
    roundStartRef.current = Date.now()
    questionStartRef.current = Date.now()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [frenchProgress, masteryThreshold, voice, playSound])

  const startMemoryReviewRound = useCallback(() => {
    const questions = buildSpacedReviewRound(frenchProgress)
    if (questions.length === 0) return

    frenchAudio.stop()
    frenchAudio.preload(questions.map(q => q.item), voice)
    playSound?.('click')

    setActiveSession({
      sessionKind: 'review',
      chapterId: 'spaced_review',
      chapterNumber: null,
      chapterTitle: 'Spaced-Repetition Memory Review',
      chapterSubtitle: 'Revisit learned French across all chapters',
      wasMasteredBefore: false,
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
    setSyncNote('')
    roundStartRef.current = Date.now()
    questionStartRef.current = Date.now()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [frenchProgress, voice, playSound])

  const exitToRoadmap = () => {
    frenchAudio.stop()
    setActiveSession(null)
    setRoundFinished(false)
    setCurrentFeedback(null)
    setJustUnlockedChapter(null)
    loadFromServer()
  }

  const insertAccentChar = (ch) => {
    const el = inputRef.current
    if (!el) {
      setTypedInput(prev => prev + ch)
      return
    }
    const start = el.selectionStart ?? typedInput.length
    const end = el.selectionEnd ?? typedInput.length
    const next = typedInput.slice(0, start) + ch + typedInput.slice(end)
    setTypedInput(next)
    window.requestAnimationFrame(() => {
      el.focus()
      const pos = start + ch.length
      el.setSelectionRange(pos, pos)
    })
  }

  const persistCompletedRound = useCallback(async (finalProgress, finalResults, sessionInfo) => {
    const durationSeconds = Math.max(10, Math.round((Date.now() - roundStartRef.current) / 1000))
    const roundAnswers = finalResults.map(r => ({
      itemId: r.item.id,
      mode: r.mode,
      promptText: r.mode === 'translation' ? r.item.en : r.item.fr,
      expectedFrench: r.item.fr,
      givenAnswer: r.givenAnswer,
      isCorrect: r.isCorrect,
      timeTakenMs: r.timeTakenMs
    }))

    try {
      const res = await handwrittenApi.submitFrench({
        learnerId: learnerKey,
        learnerName,
        chapterId: sessionInfo.chapterId,
        chapterTitle: sessionInfo.chapterTitle,
        roundAnswers,
        frenchProgress: finalProgress,
        durationSeconds,
        isStaging: isAdminPreview
      })
      if (res?.frenchProgress) {
        const merged = mergeFrenchProgressStates(finalProgress, res.frenchProgress)
        setFrenchProgress(saveLocalFrenchProgress(learnerKey, merged))
      }
      setSyncNote('')
    } catch {
      setSyncNote('Progress saved locally on this device (will sync when online).')
    }
  }, [learnerKey, learnerName, isAdminPreview])

  const handleCheckAnswer = (e) => {
    e?.preventDefault()
    if (!currentQuestion || currentFeedback) return

    const grade = gradeFrenchAnswer(typedInput, currentQuestion.item.fr, { strictAccents })
    if (!typedInput.trim()) {
      playSound?.('wrong')
      return
    }

    const timeTakenMs = Math.max(0, Date.now() - questionStartRef.current)
    const updatedProgress = saveLocalFrenchProgress(
      learnerKey,
      applyFrenchItemResult(frenchProgress, currentQuestion.item.id, currentQuestion.mode, grade.isCorrect)
    )
    setFrenchProgress(updatedProgress)

    const itemRec = updatedProgress.items[currentQuestion.item.id]
    const resultEntry = {
      ...currentQuestion,
      givenAnswer: typedInput.trim(),
      isCorrect: grade.isCorrect,
      accentCoaching: grade.accentCoaching,
      feedback: grade.feedback,
      timeTakenMs,
      nextIntervalDays: itemRec?.intervalDays || 0,
      isNowMastered: Boolean(itemRec?.mastered)
    }

    setCurrentFeedback(resultEntry)
    setRoundResults(prev => [...prev, resultEntry])
    playSound?.(grade.isCorrect ? 'correct' : 'wrong')

    // Always play native French pronunciation on feedback so sound & spelling lock together!
    frenchAudio.play(currentQuestion.item, { voice, slow: false, tag: `fb:${currentQuestion.roundKey}` })
  }

  const handleNextQuestion = useCallback(() => {
    if (!activeSession || !currentFeedback) return
    frenchAudio.stop()

    const nextIdx = qIndex + 1
    if (nextIdx < activeSession.questions.length) {
      setQIndex(nextIdx)
      setTypedInput('')
      setShowHint(false)
      setShowDictationMeaning(false)
      setCurrentFeedback(null)
      questionStartRef.current = Date.now()
      return
    }

    // Complete the round!
    const finalProgress = saveLocalFrenchProgress(learnerKey, {
      ...frenchProgress,
      roundsCompleted: (frenchProgress.roundsCompleted || 0) + 1
    })
    setFrenchProgress(finalProgress)
    setCurrentFeedback(null)
    setRoundFinished(true)

    // Check if the active chapter JUST crossed the 80% mastery threshold!
    if (activeSession.sessionKind === 'chapter' && !activeSession.wasMasteredBefore) {
      const updatedSummaries = computeFrenchChapterSummaries(finalProgress, { masteryThreshold })
      const finishedCh = updatedSummaries.find(c => c.id === activeSession.chapterId)
      if (finishedCh?.isMasteredClosed) {
        const nextCh = updatedSummaries.find(c => c.number > finishedCh.number && !c.isMasteredClosed) || null
        setJustUnlockedChapter({
          completedChapter: finishedCh,
          nextChapter: nextCh
        })
        playSound?.('focusBlockComplete')
      }
    }

    persistCompletedRound(finalProgress, roundResults, activeSession)
  }, [
    activeSession,
    currentFeedback,
    qIndex,
    frenchProgress,
    learnerKey,
    masteryThreshold,
    roundResults,
    persistCompletedRound,
    playSound
  ])

  // Allow pressing Enter to advance cleanly once feedback is visible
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

  // =========================================================================
  // VIEW 1: GUIDED FRENCH CURRICULUM ROADMAP (CHAPTERS 2–6 · 80% LOCK-OUT)
  // =========================================================================
  if (!activeSession) {
    const masteredChaptersCount = chapterSummaries.filter(c => c.isMasteredClosed).length

    return (
      <div className="fr-page">
        <TopNavBar />

        <main className="fr-roadmap-shell">
          {isAdminPreview && (
            <div className="fr-admin-banner">
              <div>
                <span className="tp-pill is-amber">Admin Preview Mode</span>{' '}
                <strong>Guided French Curriculum</strong> — Previewing as Admin (learner progress is not affected).
              </div>
              <button type="button" className="tp-btn-secondary" onClick={() => navigate('/admin-dashboard')}>
                &larr; Back to Admin
              </button>
            </div>
          )}

          {/* Hero Card */}
          <section className="tp-card fr-hero-card">
            <div className="fr-hero-copy">
              <div className="fr-hero-badges">
                <span className="tp-pill is-blue">French 1 · Chapters 2–6 ({TOTAL_FRENCH_ITEMS} Phrases)</span>
                <span className="tp-pill is-green">Typing → Translation → Dictation</span>
                <span className="tp-pill is-amber">{masteryThreshold}% Auto-Lock &amp; Spaced Review</span>
              </div>

              <h1>Guided French Curriculum</h1>
              <p className="fr-hero-lead">
                Every 9-question round guides you through <strong>3 Typing</strong>, <strong>3 English → French Translation</strong>, and <strong>3 French Audio Dictation</strong> challenges so you build full fluency instead of getting stuck typing.
                Reach <strong>{masteryThreshold}% mastery</strong> in your active chapter to automatically lock it and advance to the next chapter — while mastered words automatically repeat over time so you remember them!
              </p>

              <div className="fr-method-strip">
                <div className="fr-method-step">
                  <span className="fr-step-num is-typing">1</span>
                  <div>
                    <strong>Typing (Q1–Q3)</strong>
                    <span>Hear native Parisian French &amp; copy cleanly</span>
                  </div>
                </div>
                <div className="fr-method-step">
                  <span className="fr-step-num is-translation">2</span>
                  <div>
                    <strong>Translation (Q4–Q6)</strong>
                    <span>See English only &amp; recall the French</span>
                  </div>
                </div>
                <div className="fr-method-step">
                  <span className="fr-step-num is-dictation">3</span>
                  <div>
                    <strong>Dictation (Q7–Q9)</strong>
                    <span>Listen in French only &amp; type what you hear</span>
                  </div>
                </div>
              </div>

              <div className="fr-hero-actions">
                {!allChaptersMastered && currentActiveChapter ? (
                  <button
                    type="button"
                    className="tp-btn-primary"
                    onClick={() => startChapterRound(currentActiveChapter)}
                  >
                    <span>
                      Start Mixed Round: Chapter {currentActiveChapter.number} — {currentActiveChapter.title}
                    </span>
                    <ObservatoryIcon name="arrow-right" size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tp-btn-primary"
                    onClick={startMemoryReviewRound}
                    disabled={overallMastery.mastered === 0}
                  >
                    <span>All Chapters Mastered! Start Spaced Memory Review</span>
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

            {/* Right Stats Panel */}
            <aside className="fr-stats-panel">
              <div className="fr-stats-row">
                <span>Overall French Mastery</span>
                <strong className="mono-num">{overallMastery.percent}%</strong>
              </div>
              <div className="tp-progress-track" style={{ height: '11px' }}>
                <div
                  className="tp-progress-fill"
                  style={{ width: `${overallMastery.percent}%`, background: '#0ea5a4' }}
                />
              </div>

              <div className="fr-stats-meta">
                <span>
                  Mastered phrases: <strong>{overallMastery.mastered} / {overallMastery.total}</strong>
                </span>
                <span>
                  Chapters closed: <strong>{masteredChaptersCount} / {FRENCH_CHAPTERS.length}</strong> ({masteryThreshold}% pass bar)
                </span>
                <span>
                  Mixed rounds completed: <strong>{frenchProgress.roundsCompleted || 0}</strong>
                </span>
                <span className={dueReviewItems.length > 0 ? 'fr-due-highlight' : ''}>
                  🔁 Spaced review queue: <strong>{dueReviewItems.length} due</strong> (auto-mixed into rounds)
                </span>
              </div>

              <div className="fr-voice-bar">
                <label>
                  Voice:
                  <select value={voice} onChange={(e) => setVoice(e.target.value)}>
                    <option value="denise">Denise (Parisian Female)</option>
                    <option value="henri">Henri (Parisian Male)</option>
                  </select>
                </label>
                <label className="fr-accent-toggle">
                  <input
                    type="checkbox"
                    checked={strictAccents}
                    onChange={(e) => setStrictAccents(e.target.checked)}
                  />
                  <span>Strict Accents</span>
                </label>
              </div>
            </aside>
          </section>

          {/* Sequential Chapter Ladder Header */}
          <div className="fr-ladder-head">
            <div>
              <h2>Sequential Chapter Ladder ({masteryThreshold}% Mastery Auto-Advance)</h2>
              <p className="fr-muted">
                No skipping ahead: reach {masteryThreshold}% active recall (Translation &amp; Dictation) in your active chapter to automatically lock it and unlock the next chapter. Mastered words resurface automatically after 1, 3, 7, 14, and 30 days.
              </p>
            </div>
            {isAdminPreview && (
              <label className="fr-override-toggle">
                <input
                  type="checkbox"
                  checked={adminOverrideLocks}
                  onChange={(e) => setAdminOverrideLocks(e.target.checked)}
                />
                <span>Admin Preview: Override Chapter Locks</span>
              </label>
            )}
          </div>

          {/* Chapters 2–6 Cards */}
          <section className="fr-chapter-grid" aria-label="French Curriculum Chapters 2 to 6">
            {chapterSummaries.map((ch) => {
              const isActive = ch.status === 'active'
              const isClosed = ch.status === 'mastered_closed'
              const isLocked = ch.status === 'upcoming' && !(isAdminPreview && adminOverrideLocks)

              return (
                <article
                  key={ch.id}
                  className={[
                    'tp-card fr-chapter-card',
                    isActive ? 'is-active' : '',
                    isClosed ? 'is-closed' : '',
                    isLocked ? 'is-locked' : ''
                  ].join(' ')}
                  style={{ '--fr-accent': ch.accentColor || '#0ea5a4' }}
                >
                  <div className="fr-card-top">
                    <span className="fr-ch-pill">Chapter {ch.number} · {ch.pages}</span>
                    {isActive && <span className="fr-status-badge is-active">▶ Active Chapter</span>}
                    {isClosed && <span className="fr-status-badge is-closed">✓ Mastered · Locked</span>}
                    {ch.status === 'upcoming' && <span className="fr-status-badge is-locked">🔒 Locked</span>}
                  </div>

                  <h3 className="fr-ch-title">{ch.title}</h3>
                  <p className="fr-ch-subtitle">
                    <strong>{ch.englishTitle}</strong> — {ch.description}
                  </p>

                  {/* Mastery progress bar toward 80% lock-out */}
                  <div className="fr-ch-progress-box">
                    <div className="fr-ch-progress-labels">
                      <span>Recall Mastery ({ch.masteredCount}/{ch.totalItems})</span>
                      <strong className="mono-num">{ch.pct}% / {masteryThreshold}%</strong>
                    </div>
                    <div className="tp-progress-track" style={{ height: '9px' }}>
                      <div
                        className="tp-progress-fill"
                        style={{
                          width: `${Math.min(100, ch.pct)}%`,
                          background: isClosed ? '#16a34a' : ch.accentColor
                        }}
                      />
                    </div>
                  </div>

                  {/* Lessons preview */}
                  <div className="fr-lesson-chips">
                    {ch.lessonStats.map((lesson) => (
                      <span
                        key={lesson.id}
                        className={`fr-lesson-chip ${lesson.isComplete ? 'is-done' : ''}`}
                      >
                        {lesson.isComplete ? '✓' : '○'} {lesson.number} {lesson.title} ({lesson.masteredCount}/{lesson.items.length})
                      </span>
                    ))}
                  </div>

                  {isClosed && ch.dueReviewCount > 0 && (
                    <div className="fr-review-note">
                      🔁 {ch.dueReviewCount} phrase{ch.dueReviewCount === 1 ? '' : 's'} due — automatically mixed into your active chapter rounds!
                    </div>
                  )}

                  <button
                    type="button"
                    className={ch.canOpen ? 'tp-btn-primary fr-open-btn' : 'tp-btn-secondary fr-open-btn'}
                    disabled={!ch.canOpen}
                    onClick={() => startChapterRound(ch)}
                  >
                    <span>
                      {isClosed && !(isAdminPreview && adminOverrideLocks)
                        ? `✓ Chapter ${ch.number} Mastered & Locked`
                        : isLocked
                          ? `🔒 Reach ${masteryThreshold}% in Chapter ${ch.number - 1} First`
                          : isClosed
                            ? `Admin Inspect Chapter ${ch.number}`
                            : `Start Mixed Round (Chapter ${ch.number})`}
                    </span>
                    {ch.canOpen && <ObservatoryIcon name="arrow-right" size={15} />}
                  </button>
                </article>
              )
            })}
          </section>
        </main>
      </div>
    )
  }

  // =========================================================================
  // VIEW 2B: ROUND SUMMARY + AUTO-UNLOCK CELEBRATION
  // =========================================================================
  if (roundFinished) {
    const total = roundResults.length
    const correct = roundResults.filter(r => r.isCorrect).length
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0
    const byMode = (m) => {
      const list = roundResults.filter(r => r.mode === m)
      return { correct: list.filter(r => r.isCorrect).length, total: list.length }
    }
    const typingStat = byMode('typing')
    const translationStat = byMode('translation')
    const dictationStat = byMode('dictation')
    const updatedChapter = chapterSummaries.find(c => c.id === activeSession.chapterId) || currentActiveChapter

    return (
      <div className="fr-page">
        <TopNavBar />

        <main className="fr-stage-shell">
          <section className="tp-card fr-summary-card">
            <div className="fr-summary-head">
              <div>
                <span className="tp-pill is-green">Mixed Round Complete</span>
                <h1>{activeSession.chapterTitle}</h1>
                <p className="fr-muted">
                  You practised Typing, Translation, and French Audio Dictation in one round.
                </p>
              </div>
              <div className="fr-summary-score">
                <strong className="mono-num">{correct} / {total}</strong>
                <span>{pct}% Accuracy</span>
              </div>
            </div>

            {/* 3-Skill Mode Breakdown */}
            <div className="fr-skill-breakdown">
              <div className="fr-skill-box is-typing">
                <span>⌨️ Typing</span>
                <strong className="mono-num">{typingStat.correct} / {typingStat.total}</strong>
              </div>
              <div className="fr-skill-box is-translation">
                <span>🔄 Translation</span>
                <strong className="mono-num">{translationStat.correct} / {translationStat.total}</strong>
              </div>
              <div className="fr-skill-box is-dictation">
                <span>🎧 Dictation</span>
                <strong className="mono-num">{dictationStat.correct} / {dictationStat.total}</strong>
              </div>
            </div>

            {/* Chapter Auto-Advance & Lock Celebration */}
            {justUnlockedChapter && (
              <div className="fr-unlock-banner">
                <strong>
                  🎉 Chapter {justUnlockedChapter.completedChapter.number} Mastered ({justUnlockedChapter.completedChapter.pct}%) &amp; Automatically Locked!
                </strong>
                <p>
                  {justUnlockedChapter.nextChapter
                    ? `Amazing work! Chapter ${justUnlockedChapter.nextChapter.number}: ${justUnlockedChapter.nextChapter.title} (${justUnlockedChapter.nextChapter.englishTitle}) is now unlocked. Key Chapter ${justUnlockedChapter.completedChapter.number} phrases will automatically return later for spaced memory review!`
                    : 'Incredible! You have mastered all French 1 chapters (Chapters 2–6)! Keep sharpening your memory with Spaced Review rounds.'}
                </p>
              </div>
            )}

            {/* Updated Chapter Progress */}
            {activeSession.sessionKind === 'chapter' && updatedChapter && (
              <div className="fr-summary-chapter-bar">
                <div className="fr-ch-progress-labels">
                  <span>
                    Chapter {updatedChapter.number} Mastery Progress ({updatedChapter.masteredCount}/{updatedChapter.totalItems} phrases)
                  </span>
                  <strong className="mono-num">{updatedChapter.pct}% / {masteryThreshold}% to unlock next</strong>
                </div>
                <div className="tp-progress-track" style={{ height: '11px' }}>
                  <div
                    className="tp-progress-fill"
                    style={{
                      width: `${Math.min(100, updatedChapter.pct)}%`,
                      background: updatedChapter.isMasteredClosed ? '#16a34a' : '#0ea5a4'
                    }}
                  />
                </div>
              </div>
            )}

            {syncNote && <div className="fr-sync-note">{syncNote}</div>}

            {/* Primary Next Actions */}
            <div className="fr-summary-actions">
              {justUnlockedChapter?.nextChapter ? (
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={() => startChapterRound(justUnlockedChapter.nextChapter, frenchProgress)}
                >
                  <span>
                    Start Chapter {justUnlockedChapter.nextChapter.number}: {justUnlockedChapter.nextChapter.title}
                  </span>
                  <ObservatoryIcon name="arrow-right" size={16} />
                </button>
              ) : activeSession.sessionKind === 'review' ? (
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={startMemoryReviewRound}
                >
                  <span>Start Another Memory Review Round</span>
                  <ObservatoryIcon name="arrow-right" size={16} />
                </button>
              ) : currentActiveChapter && !allChaptersMastered ? (
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={() => startChapterRound(currentActiveChapter, frenchProgress)}
                >
                  <span>
                    Next Mixed Round (Chapter {currentActiveChapter.number})
                  </span>
                  <ObservatoryIcon name="arrow-right" size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={startMemoryReviewRound}
                >
                  <span>Continue Spaced Memory Review</span>
                  <ObservatoryIcon name="arrow-right" size={16} />
                </button>
              )}

              <button type="button" className="tp-btn-secondary" onClick={exitToRoadmap}>
                &larr; Back to Chapter Ladder
              </button>
            </div>

            {/* Question-by-Question Review Table */}
            <div className="fr-review-list">
              <h3>Round Breakdown &amp; Spaced Repetition Schedule</h3>
              {roundResults.map((res, idx) => (
                <div
                  key={`${res.roundKey}-${idx}`}
                  className={`fr-review-row ${res.isCorrect ? 'is-ok' : 'is-miss'}`}
                >
                  <div className="fr-review-row-top">
                    <span className={`fr-mode-mini is-${res.mode}`}>
                      {modeMeta(res.mode).shortLabel}
                    </span>
                    {res.isSpacedReview && (
                      <span className="fr-review-mini-pill">🔁 Ch. {res.item.chapterNumber} Review</span>
                    )}
                    <strong>{res.item.fr}</strong>
                    <span className="fr-muted">— {res.item.en}</span>
                    <button
                      type="button"
                      className="fr-mini-audio-btn"
                      onClick={() => frenchAudio.play(res.item, { voice, slow: false, tag: `sum:${idx}` })}
                      title="Hear pronunciation"
                    >
                      🔊
                    </button>
                  </div>
                  <div className="fr-review-row-bottom">
                    <span>
                      {res.isCorrect ? '✓' : '✕'} You typed: <strong>{res.givenAnswer || '(blank)'}</strong>
                    </span>
                    <span className="fr-schedule-tag">
                      {res.mode === 'typing'
                        ? (res.isCorrect ? 'Ready for Translation/Dictation recall' : 'Will repeat in next round')
                        : res.isCorrect
                          ? `Mastered · Next review in ${res.nextIntervalDays} day${res.nextIntervalDays === 1 ? '' : 's'}`
                          : '🔁 Repeats in next round'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>
    )
  }

  // =========================================================================
  // VIEW 2A: LIVE MIXED-MODE PRACTICE STAGE (TYPING -> TRANSLATION -> DICTATION)
  // =========================================================================
  const meta = modeMeta(currentQuestion.mode)
  const item = currentQuestion.item
  const roundPct = Math.round(((qIndex + (currentFeedback ? 1 : 0)) / activeSession.questions.length) * 100)
  const isPlayingCurrent = audioState.isPlaying && audioState.tag === currentQuestion.roundKey
  const wordCount = item.fr.trim().split(/\s+/).length

  return (
    <div className="fr-page">
      <TopNavBar />

      {/* Sticky Mixed-Stage Stepper Bar */}
      <div className="fr-stage-bar">
        <div className="fr-stage-bar-inner">
          <button type="button" className="fr-back-btn" onClick={exitToRoadmap}>
            &larr; Chapters
          </button>

          <div className="fr-phase-stepper" aria-label="Mixed French round phases">
            <span className={`fr-phase-pill ${currentQuestion.mode === 'typing' ? 'is-active' : qIndex >= 3 ? 'is-done' : ''}`}>
              ⌨️ 1. Typing
            </span>
            <span className="fr-phase-arrow">&rarr;</span>
            <span className={`fr-phase-pill ${currentQuestion.mode === 'translation' ? 'is-active' : qIndex >= 6 ? 'is-done' : ''}`}>
              🔄 2. Translation
            </span>
            <span className="fr-phase-arrow">&rarr;</span>
            <span className={`fr-phase-pill ${currentQuestion.mode === 'dictation' ? 'is-active' : ''}`}>
              🎧 3. Dictation
            </span>
          </div>

          <div className="fr-bar-tools">
            <span className="fr-q-counter mono-num">
              Q {qIndex + 1} / {activeSession.questions.length}
            </span>
            <select
              className="fr-compact-select"
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              aria-label="French voice"
            >
              <option value="denise">Denise (FR)</option>
              <option value="henri">Henri (FR)</option>
            </select>
          </div>
        </div>
        <div className="fr-thin-progress">
          <div className="fr-thin-progress-fill" style={{ width: `${roundPct}%` }} />
        </div>
      </div>

      <main className="fr-stage-shell">
        <section className={`tp-card fr-question-card is-${currentQuestion.mode}`}>
          <div className="fr-q-header">
            <div className="fr-q-badges">
              <span className={`fr-mode-badge is-${currentQuestion.mode}`}>{meta.badge}</span>
              {currentQuestion.isSpacedReview && (
                <span className="fr-spaced-badge">🔁 Memory Review · Chapter {item.chapterNumber}</span>
              )}
              <span className="fr-tag-badge">{item.lessonNumber} · {item.tag}</span>
            </div>
            <span className="fr-chapter-crumb">{activeSession.chapterTitle}</span>
          </div>

          <p className="fr-mode-instruction">{meta.instruction}</p>

          {/* MODE 1: TYPING (Copy & Learn with live ghost feedback + native audio) */}
          {currentQuestion.mode === 'typing' && (
            <div className="fr-prompt-panel is-typing">
              <div className="fr-target-french" aria-label="French text to type">
                {renderTypingGhostText(item.fr, typedInput)}
              </div>
              <p className="fr-meaning-line">
                English meaning: <strong>{item.en}</strong>
              </p>
              <div className="fr-audio-row">
                <button
                  type="button"
                  className={`tp-btn-secondary fr-audio-btn ${isPlayingCurrent ? 'is-playing' : ''}`}
                  onClick={() => frenchAudio.play(item, { voice, slow: false, tag: currentQuestion.roundKey })}
                >
                  {isPlayingCurrent ? '■ Playing...' : '🔊 Hear French (1.0×)'}
                </button>
                <button
                  type="button"
                  className="tp-btn-secondary fr-audio-btn"
                  onClick={() => frenchAudio.play(item, { voice, slow: true, tag: `${currentQuestion.roundKey}:slow` })}
                >
                  🐢 Slow (0.75×)
                </button>
              </div>
            </div>
          )}

          {/* MODE 2: TRANSLATION (English prompt ONLY -> recall French from memory!) */}
          {currentQuestion.mode === 'translation' && (
            <div className="fr-prompt-panel is-translation">
              <span className="fr-prompt-kicker">Translate into French ({wordCount} {wordCount === 1 ? 'word' : 'words'})</span>
              <div className="fr-target-english">&ldquo;{item.en}&rdquo;</div>

              {!currentFeedback && (
                <div className="fr-hint-row">
                  <button
                    type="button"
                    className="tp-btn-secondary"
                    onClick={() => setShowHint(v => !v)}
                  >
                    {showHint ? 'Hide Grammar Hint' : '💡 Grammar Hint'}
                  </button>
                  {showHint && (
                    <span className="fr-hint-bubble">
                      {item.hint || `Starts with "${item.fr[0]}" (${item.fr.length} characters)`}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* MODE 3: DICTATION (Listen in French ONLY -> type exact French!) */}
          {currentQuestion.mode === 'dictation' && (
            <div className="fr-prompt-panel is-dictation">
              <span className="fr-prompt-kicker">
                French Audio Dictation ({wordCount} {wordCount === 1 ? 'word' : 'words'})
              </span>
              <div className="fr-dictation-controls">
                <button
                  type="button"
                  className={`tp-btn-primary fr-big-listen-btn ${isPlayingCurrent ? 'is-playing' : ''}`}
                  onClick={() => frenchAudio.play(item, { voice, slow: false, tag: currentQuestion.roundKey })}
                >
                  {isPlayingCurrent ? '🔊 Playing Native French...' : '🔊 Play French Audio (1.0×)'}
                </button>
                <button
                  type="button"
                  className="tp-btn-secondary fr-big-slow-btn"
                  onClick={() => frenchAudio.play(item, { voice, slow: true, tag: `${currentQuestion.roundKey}:slow` })}
                >
                  🐢 Play Slowly (0.75×)
                </button>
              </div>

              {!currentFeedback && (
                <div className="fr-hint-row">
                  <button
                    type="button"
                    className="tp-btn-secondary"
                    onClick={() => setShowDictationMeaning(v => !v)}
                  >
                    {showDictationMeaning ? 'Hide Meaning Hint' : '👁 Peek English Meaning'}
                  </button>
                  {showDictationMeaning && (
                    <span className="fr-hint-bubble">
                      Meaning: <strong>{item.en}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Typing Input + Clickable French Accent Bar */}
          <form onSubmit={handleCheckAnswer} className="fr-answer-form">
            <label htmlFor="fr-answer-input" className="fr-input-label">
              {currentQuestion.mode === 'typing'
                ? 'Type the French phrase above:'
                : currentQuestion.mode === 'translation'
                  ? 'Type the French translation from memory:'
                  : 'Type the French word or sentence you heard:'}
            </label>

            <input
              id="fr-answer-input"
              ref={inputRef}
              type="text"
              className={`fr-answer-input ${currentFeedback ? (currentFeedback.isCorrect ? 'is-correct' : 'is-wrong') : ''}`}
              value={typedInput}
              disabled={Boolean(currentFeedback)}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder="Type your French answer here..."
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
            />

            {/* On-screen French Accent Bar */}
            {!currentFeedback && (
              <div className="fr-accent-bar" role="group" aria-label="French accented characters">
                <span className="fr-accent-label">Accents:</span>
                {FRENCH_ACCENT_CHARS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    className="fr-accent-key"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertAccentChar(ch)}
                  >
                    {ch}
                  </button>
                ))}
                <span className="fr-accent-mode-note">
                  {strictAccents ? 'Strict accents ON' : 'Smart accents ON (base letters accepted)'}
                </span>
              </div>
            )}

            {!currentFeedback && (
              <div className="fr-submit-row">
                <button
                  type="submit"
                  className="tp-btn-primary fr-check-btn"
                  disabled={!typedInput.trim()}
                >
                  Check Answer (Enter)
                </button>
              </div>
            )}
          </form>

          {/* Instant Grading & Spaced Repetition Feedback */}
          {currentFeedback && (
            <div className={`fr-feedback-card ${currentFeedback.isCorrect ? 'is-correct' : 'is-wrong'}`}>
              <div className="fr-feedback-top">
                <div>
                  <strong>
                    {currentFeedback.isCorrect ? '✓ ' : '✕ '}
                    {currentFeedback.feedback}
                  </strong>
                  <div className="fr-feedback-reveal">
                    <span className="fr-reveal-fr">{item.fr}</span>
                    <span className="fr-reveal-sep">·</span>
                    <span className="fr-reveal-en">{item.en}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={() => frenchAudio.play(item, { voice, slow: false, tag: `fb-btn:${currentQuestion.roundKey}` })}
                >
                  🔊 Hear Again
                </button>
              </div>

              {item.hint && (
                <p className="fr-feedback-hint">
                  <strong>Grammar tip:</strong> {item.hint}
                </p>
              )}

              <div className="fr-feedback-footer">
                <span className="fr-srs-pill">
                  {currentFeedback.mode === 'typing'
                    ? '✓ Warm-up complete — you will recall this in Translation & Dictation!'
                    : currentFeedback.isCorrect
                      ? `✓ Mastered! Spaced review scheduled in ${currentFeedback.nextIntervalDays} day${currentFeedback.nextIntervalDays === 1 ? '' : 's'}.`
                      : '🔁 Added to your repeat queue so you see it again in the next round.'}
                </span>

                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={handleNextQuestion}
                >
                  <span>
                    {qIndex + 1 < activeSession.questions.length
                      ? 'Next Question (Enter)'
                      : 'Finish Mixed Round & See Results'}
                  </span>
                  <ObservatoryIcon name="arrow-right" size={16} />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default FrenchAtelierPage
