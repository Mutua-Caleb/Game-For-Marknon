import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion as Motion, AnimatePresence } from 'framer-motion'
import { useSound } from '../context/SoundContext'
import { quizSessionApi, learnerApi } from '../utils/api'
import { recordDailyQuestAnswer } from '../data/curriculum'
import { isAdminPreviewMode } from '../utils/adminPreview'
import {
  CE_MATHS_QUESTIONS,
  MATHS_CHAPTERS,
  isMathsAnswerCorrect,
  readMathsChapterProgress,
  saveMathsChapterResult
} from '../data/ceMathsCurriculum'
import TopNavBar from '../components/TopNavBar'
import { ObservatoryIcon } from '../components/RealmIcons'
import { MathsVisualDiagram } from '../components/MathsVisualModels'
import './MathsForgePage.css'

function readLearnerAccount() {
  try {
    return JSON.parse(localStorage.getItem('learnerAccount'))
  } catch {
    return null
  }
}

function getTrackingId() {
  const account = readLearnerAccount()
  if (account?.id) return `learner_${account.id}`
  return localStorage.getItem('learnerId') || 'guest'
}

function formatSec(s) {
  const safe = Math.max(0, Math.ceil(s))
  const m = Math.floor(safe / 60)
  const rem = safe % 60
  return `${m}:${String(rem).padStart(2, '0')}`
}

function getDurationForQuestion(q) {
  if (!q) return 60
  if (q.difficulty === 'Scholarship') return 90
  if (q.difficulty === 'Stretch') return 75
  return 60
}

function getChapterStars(pct) {
  if (pct >= 90) return 3
  if (pct >= 70) return 2
  if (pct >= 40) return 1
  return 0
}

function MathsForgePage() {
  const navigate = useNavigate()
  const { playSound } = useSound()
  const trackingId = getTrackingId()

  const [chapterProgress, setChapterProgress] = useState(() => readMathsChapterProgress())
  const [activeChapterId, setActiveChapterId] = useState(null)
  const [sessionQueue, setSessionQueue] = useState([])
  const [difficultyFilter, setDifficultyFilter] = useState('All') // 'All' | 'Core' | 'Stretch' | 'Scholarship'

  // Active working-through-questions state
  const [qIndex, setQIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(60)
  const [userAnswer, setUserAnswer] = useState('')
  const [scratchpad, setScratchpad] = useState('')
  const [showScratchpad, setShowScratchpad] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [status, setStatus] = useState('active') // 'active' | 'correct' | 'wrong' | 'timeout'
  const [isPaused, setIsPaused] = useState(false)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [bestStreak, setBestStreak] = useState(0)
  const [resultsLog, setResultsLog] = useState([])
  const [finished, setFinished] = useState(false)

  const inputRef = useRef(null)
  const sessionIdRef = useRef(null)
  const sessionPromiseRef = useRef(null)
  const sessionStartRef = useRef(0)
  const questionStartRef = useRef(0)
  const bestStreakRef = useRef(0)
  const scoreRef = useRef(0)
  const completedRef = useRef(false)

  const activeChapter = useMemo(
    () => MATHS_CHAPTERS.find(c => c.id === activeChapterId) || null,
    [activeChapterId]
  )

  const currentQuestion = sessionQueue[qIndex] || null

  // Overall mastery summary across all 240 CE 13+ questions
  const overallSummary = useMemo(() => {
    const total = CE_MATHS_QUESTIONS.length
    let mastered = 0
    let totalStars = 0
    for (const ch of MATHS_CHAPTERS) {
      const chTotal = CE_MATHS_QUESTIONS.filter(q => q.chapterId === ch.id).length
      const rec = chapterProgress[ch.id]
      const chMastered = Array.isArray(rec?.masteredIds)
        ? rec.masteredIds.length
        : Math.min(chTotal, Number(rec?.bestCorrect) || 0)
      mastered += chMastered
      const pct = chTotal > 0 ? Math.round((chMastered / chTotal) * 100) : 0
      totalStars += getChapterStars(pct)
    }
    return {
      total,
      mastered: Math.min(total, mastered),
      percent: total > 0 ? Math.round((Math.min(total, mastered) / total) * 100) : 0,
      totalStars,
      maxStars: MATHS_CHAPTERS.length * 3
    }
  }, [chapterProgress])

  const flushPartialSession = useCallback(() => {
    if (completedRef.current || !sessionIdRef.current || !sessionStartRef.current) return
    const durationSeconds = Math.max(1, Math.floor((Date.now() - sessionStartRef.current) / 1000))
    quizSessionApi.sendActivityBeacon(sessionIdRef.current, {
      score: scoreRef.current,
      bestStreak: bestStreakRef.current,
      durationSeconds
    })
    const learner = readLearnerAccount()
    if (learner?.id && durationSeconds >= 10) {
      learnerApi.recordTimeBeacon(learner.id, durationSeconds / 60)
    }
    sessionIdRef.current = null
    sessionPromiseRef.current = null
  }, [])

  useEffect(() => {
    return () => {
      flushPartialSession()
    }
  }, [flushPartialSession])

  // Record tab visibility switches during active chapter session
  useEffect(() => {
    if (!activeChapterId || finished) return undefined
    const handleVis = () => {
      const sid = sessionIdRef.current
      if (!sid) return
      quizSessionApi.recordTabEvent(sid, document.hidden ? 'left' : 'returned').catch(console.error)
    }
    document.addEventListener('visibilitychange', handleVis)
    return () => document.removeEventListener('visibilitychange', handleVis)
  }, [activeChapterId, finished])

  const recordSessionAnswer = useCallback((payload) => {
    if (sessionIdRef.current) {
      quizSessionApi.recordAnswer(sessionIdRef.current, payload).catch(console.error)
    } else if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then(sid => {
        if (sid) quizSessionApi.recordAnswer(sid, payload).catch(console.error)
      }).catch(console.error)
    }
  }, [])

  const startChapter = useCallback((chapterId, { unmasteredOnly = false } = {}) => {
    flushPartialSession()
    const allChapterQs = CE_MATHS_QUESTIONS.filter(q => q.chapterId === chapterId)
    const rec = chapterProgress[chapterId]
    const masteredSet = new Set(Array.isArray(rec?.masteredIds) ? rec.masteredIds : [])

    let queue = allChapterQs
    if (difficultyFilter !== 'All') {
      const filtered = allChapterQs.filter(q => q.difficulty === difficultyFilter)
      if (filtered.length > 0) queue = filtered
    }
    if (unmasteredOnly) {
      const remaining = queue.filter(q => !masteredSet.has(q.id))
      if (remaining.length > 0) queue = remaining
    } else {
      // Put unmastered questions first so the student always tackles new work first
      const unmastered = queue.filter(q => !masteredSet.has(q.id))
      const mastered = queue.filter(q => masteredSet.has(q.id))
      queue = [...unmastered, ...mastered]
    }

    if (!queue.length) return

    playSound('gameStart')
    setActiveChapterId(chapterId)
    setSessionQueue(queue)
    setQIndex(0)
    setSecondsLeft(getDurationForQuestion(queue[0]))
    setUserAnswer('')
    setScratchpad('')
    setShowScratchpad(false)
    setShowHint(false)
    setStatus('active')
    setIsPaused(false)
    setScore(0)
    setStreak(0)
    setResultsLog([])
    setFinished(false)

    const chapter = MATHS_CHAPTERS.find(c => c.id === chapterId)
    const learner = readLearnerAccount()
    const now = Date.now()
    sessionStartRef.current = now
    questionStartRef.current = now
    setBestStreak(0)
    bestStreakRef.current = 0
    scoreRef.current = 0
    completedRef.current = false
    sessionIdRef.current = null

    if (!isAdminPreviewMode()) {
      sessionPromiseRef.current = quizSessionApi.start({
        learnerId: learner?.id || null,
        playerName: learner?.name || 'Anonymous',
        subject: 'Maths',
        topics: [chapter?.shortTitle || chapterId],
        gameMode: 'maths-forge',
        minTimeRequired: 10 * 60
      }).then(res => {
        sessionIdRef.current = res?.sessionId || null
        return sessionIdRef.current
      }).catch(err => {
        console.error('Failed to start Maths Forge session:', err)
        return null
      })
    }

    window.setTimeout(() => inputRef.current?.focus(), 80)
  }, [chapterProgress, difficultyFilter, flushPartialSession, playSound])

  const exitToChapters = () => {
    flushPartialSession()
    playSound('click')
    setActiveChapterId(null)
    setSessionQueue([])
  }

  const moveToNextQuestion = useCallback((latestLog) => {
    const nextIdx = qIndex + 1
    if (nextIdx < sessionQueue.length) {
      const nextQ = sessionQueue[nextIdx]
      setQIndex(nextIdx)
      setSecondsLeft(getDurationForQuestion(nextQ))
      setUserAnswer('')
      setScratchpad('')
      setShowHint(false)
      setStatus('active')
      questionStartRef.current = Date.now()
      window.setTimeout(() => inputRef.current?.focus(), 60)
    } else {
      const finalLog = latestLog || resultsLog
      const correctEntries = finalLog.filter(r => r.outcome === 'correct')
      const correctTotal = correctEntries.length
      const wrongTotal = finalLog.length - correctTotal
      const masteredIds = correctEntries.map(r => r.question.id)

      if (activeChapterId) {
        const updated = saveMathsChapterResult(activeChapterId, {
          correct: correctTotal,
          total: sessionQueue.length,
          masteredIds
        })
        setChapterProgress(updated)
      }

      const durationSeconds = sessionStartRef.current
        ? Math.max(1, Math.floor((Date.now() - sessionStartRef.current) / 1000))
        : 0
      completedRef.current = true
      const finishPayload = {
        score: scoreRef.current,
        bestStreak: bestStreakRef.current,
        correctAnswers: correctTotal,
        wrongAnswers: wrongTotal,
        durationSeconds
      }
      if (sessionIdRef.current) {
        quizSessionApi.complete(sessionIdRef.current, finishPayload).catch(console.error)
      } else if (sessionPromiseRef.current) {
        sessionPromiseRef.current.then(sid => {
          if (sid) quizSessionApi.complete(sid, finishPayload).catch(console.error)
        }).catch(console.error)
      }
      const learner = readLearnerAccount()
      if (learner?.id && durationSeconds > 0) {
        learnerApi.recordTime(learner.id, durationSeconds / 60).catch(console.error)
      }
      playSound('focusBlockComplete')
      setFinished(true)
    }
  }, [qIndex, sessionQueue, resultsLog, activeChapterId, playSound])

  // Countdown timer per question
  useEffect(() => {
    if (!activeChapterId || finished || status !== 'active' || isPaused || !currentQuestion) {
      return undefined
    }

    const interval = window.setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          window.clearInterval(interval)
          playSound('wrong')
          setStreak(0)
          setStatus('timeout')
          const timeTakenMs = questionStartRef.current
            ? Date.now() - questionStartRef.current
            : getDurationForQuestion(currentQuestion) * 1000
          recordSessionAnswer({
            questionId: `ce_${currentQuestion.id}`,
            questionText: currentQuestion.prompt,
            correctAnswer: currentQuestion.answer,
            givenAnswer: '[Timed out]',
            isCorrect: false,
            timeTakenMs
          })
          setResultsLog(log => [...log, {
            question: currentQuestion,
            given: '(Timed out)',
            outcome: 'timeout'
          }])
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => window.clearInterval(interval)
  }, [activeChapterId, finished, status, isPaused, currentQuestion, playSound, recordSessionAnswer])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!currentQuestion || status !== 'active') return
    const trimmed = userAnswer.trim()
    if (!trimmed) return

    const correct = isMathsAnswerCorrect(trimmed, currentQuestion)
    const timeTakenMs = questionStartRef.current ? Date.now() - questionStartRef.current : 0
    const nextOutcome = correct ? 'correct' : 'wrong'

    recordSessionAnswer({
      questionId: `ce_${currentQuestion.id}`,
      questionText: currentQuestion.prompt,
      correctAnswer: currentQuestion.answer,
      givenAnswer: trimmed,
      isCorrect: correct,
      timeTakenMs
    })

    const nextLog = [...resultsLog, {
      question: currentQuestion,
      given: trimmed,
      outcome: nextOutcome
    }]
    setResultsLog(nextLog)

    if (correct) {
      playSound('correct')
      const nextStreak = streak + 1
      const points = (currentQuestion.marks || 1) * 15 + Math.min(30, nextStreak * 5)
      setStreak(nextStreak)
      setScore(s => s + points)
      const nextBest = Math.max(bestStreakRef.current, nextStreak)
      bestStreakRef.current = nextBest
      setBestStreak(nextBest)
      scoreRef.current += points
      setStatus('correct')
      recordDailyQuestAnswer(trackingId, 'Maths', 1)

      // Persist single-question mastery immediately so progress is never lost
      if (activeChapterId) {
        const updated = saveMathsChapterResult(activeChapterId, {
          correct: nextLog.filter(r => r.outcome === 'correct').length,
          total: sessionQueue.length,
          masteredIds: [currentQuestion.id]
        })
        setChapterProgress(updated)
      }
    } else {
      playSound('wrong')
      setStreak(0)
      setStatus('wrong')
    }
  }

  // Allow Enter key to advance once feedback is shown
  useEffect(() => {
    if (!activeChapterId || finished || status === 'active') return undefined
    const handleKey = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        moveToNextQuestion(resultsLog)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [activeChapterId, finished, status, moveToNextQuestion, resultsLog])

  // =========================================================================
  // VIEW 1: CHAPTER ROADMAP (Typing.com Curriculum Map)
  // =========================================================================
  if (!activeChapterId) {
    return (
      <div className="mf-page">
        <TopNavBar />

        <main className="mf-shell">
          {/* Typing.com Hero Banner */}
          <section className="mf-hero">
            <div>
              <span className="mf-eyebrow">Galore Park CE 13+ Mathematics (David E. Hanson)</span>
              <h1>Common Entrance 13+ Maths Curriculum</h1>
              <p>
                240 genuine exam-grade questions across all 7 Galore Park chapters — including 34 dedicated Fractions, Decimals &amp; Percentages questions, Simultaneous Equations, Area/Volume, and Geometry.
              </p>

              <div className="mf-hero-actions">
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={() => startChapter('ch2-fdp', { unmasteredOnly: true })}
                >
                  <ObservatoryIcon name="play" size={16} />
                  <span>Practise Fractions, Decimals &amp; %</span>
                </button>
                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={() => {
                    playSound('click')
                    navigate('/math')
                  }}
                >
                  <ObservatoryIcon name="bolt" size={16} />
                  <span>ISEB Mental Exam (Ch. 1)</span>
                </button>
                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={() => {
                    playSound('click')
                    navigate('/topics?realm=maths')
                  }}
                >
                  <span>Mixed Timed Drill</span>
                </button>
              </div>
            </div>

            <div className="mf-progress-panel">
              <div className="mf-panel-top">
                <span className="mf-panel-title">True Mastery Progress</span>
                <span className="mf-panel-pct mono-num">{overallSummary.percent}%</span>
              </div>
              <div className="tp-progress-track">
                <div className="tp-progress-fill" style={{ width: `${overallSummary.percent}%` }} />
              </div>

              <div className="mf-mini-stats">
                <div className="mf-mini-stat">
                  <div className="mf-mini-val mono-num">{overallSummary.mastered}</div>
                  <div className="mf-mini-lbl">Mastered</div>
                </div>
                <div className="mf-mini-stat">
                  <div className="mf-mini-val mono-num">{overallSummary.total}</div>
                  <div className="mf-mini-lbl">Exam Qs</div>
                </div>
                <div className="mf-mini-stat">
                  <div className="mf-mini-val mono-num">★ {overallSummary.totalStars}/{overallSummary.maxStars}</div>
                  <div className="mf-mini-lbl">Stars</div>
                </div>
              </div>
            </div>
          </section>

          {/* Difficulty Filter Bar */}
          <div className="mf-filter-bar">
            <div className="mf-filter-heading">
              <h2>Galore Park Chapters (1–7)</h2>
              <p>Mastery only increases when you solve unique exam questions accurately.</p>
            </div>

            <div className="mf-diff-switcher" role="group" aria-label="Filter question difficulty">
              {['All', 'Core', 'Stretch', 'Scholarship'].map(level => (
                <button
                  key={level}
                  type="button"
                  className={`mf-diff-btn ${difficultyFilter === level ? 'is-active' : ''}`}
                  onClick={() => {
                    playSound('click')
                    setDifficultyFilter(level)
                  }}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          {/* 9 Chapter Cards Grid */}
          <section className="mf-chapters-grid">
            {MATHS_CHAPTERS.map(ch => {
              const allQs = CE_MATHS_QUESTIONS.filter(q => q.chapterId === ch.id)
              const filteredCount = difficultyFilter === 'All'
                ? allQs.length
                : allQs.filter(q => q.difficulty === difficultyFilter).length
              const rec = chapterProgress[ch.id]
              const masteredCount = Array.isArray(rec?.masteredIds)
                ? rec.masteredIds.length
                : Math.min(allQs.length, Number(rec?.bestCorrect) || 0)
              const pct = allQs.length > 0 ? Math.round((masteredCount / allQs.length) * 100) : 0
              const stars = getChapterStars(pct)
              const remaining = Math.max(0, allQs.length - masteredCount)

              return (
                <article
                  key={ch.id}
                  className="mf-chapter-card tp-card"
                  style={{ '--ch-accent': ch.accent }}
                >
                  <div className="mf-card-top">
                    <span className="mf-ch-badge mono-num">Chapter {ch.number}</span>
                    <span className="mf-stars" aria-label={`${stars} of 3 stars`}>
                      {[1, 2, 3].map(n => (
                        <span key={n} className={n <= stars ? 'earned' : ''}>★</span>
                      ))}
                    </span>
                  </div>

                  <div>
                    <h3 className="mf-card-title">{ch.shortTitle}</h3>
                    <p className="mf-card-sub">{ch.subtitle}</p>
                  </div>

                  <div className="mf-subtopic-pills">
                    {ch.subtopics.map(st => (
                      <span key={st} className="mf-subtopic-pill">{st}</span>
                    ))}
                  </div>

                  <div className="mf-card-progress">
                    <div className="mf-card-progress-row">
                      <span className="mono-num">{masteredCount} / {allQs.length} solved</span>
                      <strong className="mono-num">{pct}%</strong>
                    </div>
                    <div className="tp-progress-track">
                      <div
                        className="tp-progress-fill"
                        style={{ width: `${pct}%`, background: ch.accent }}
                      />
                    </div>
                  </div>

                  <div className="mf-card-actions">
                    <button
                      type="button"
                      className="tp-btn-primary mf-start-btn"
                      onClick={() => startChapter(ch.id, { unmasteredOnly: remaining > 0 })}
                      disabled={filteredCount === 0}
                    >
                      <span>
                        {remaining > 0 && masteredCount > 0
                          ? `Continue (${remaining} left)`
                          : `Work Chapter (${filteredCount} Qs)`}
                      </span>
                    </button>
                    {masteredCount > 0 && remaining > 0 && (
                      <button
                        type="button"
                        className="tp-btn-secondary mf-all-btn"
                        onClick={() => startChapter(ch.id, { unmasteredOnly: false })}
                        title="Attempt all questions in this chapter"
                      >
                        All {allQs.length}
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
  // VIEW 2: CHAPTER COMPLETE SUMMARY
  // =========================================================================
  if (finished) {
    const correctCount = resultsLog.filter(r => r.outcome === 'correct').length
    const totalCount = resultsLog.length || sessionQueue.length
    const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0
    const missedItems = resultsLog.filter(r => r.outcome !== 'correct')

    return (
      <div className="mf-page">
        <TopNavBar />

        <main className="mf-stage-shell">
          <section className="mf-results-card tp-card">
            <span className={`tp-pill ${accuracy >= 80 ? 'is-green' : accuracy >= 50 ? 'is-amber' : 'is-red'}`}>
              {accuracy >= 80 ? 'Strong Mastery' : accuracy >= 50 ? 'Keep Building' : 'Needs Review'}
            </span>
            <h1>{activeChapter?.title} — Session Complete</h1>
            <p className="mf-results-sub">
              Every question and your working accuracy have been logged to the Parent Admin Dashboard.
            </p>

            <div className="mf-results-metrics">
              <div className="mf-res-stat">
                <span>Accuracy</span>
                <strong className="mono-num is-blue">{accuracy}%</strong>
              </div>
              <div className="mf-res-stat">
                <span>Correct</span>
                <strong className="mono-num is-good">{correctCount} / {totalCount}</strong>
              </div>
              <div className="mf-res-stat">
                <span>Score</span>
                <strong className="mono-num">{score}</strong>
              </div>
              <div className="mf-res-stat">
                <span>Best Streak</span>
                <strong className="mono-num is-amber">{bestStreak}</strong>
              </div>
            </div>

            {missedItems.length > 0 && (
              <div className="mf-review-list">
                <h3>Questions to Review ({missedItems.length})</h3>
                {missedItems.map((item, idx) => (
                  <div key={item.question.id + idx} className="mf-review-item">
                    <div className="mf-review-q">
                      <span className="mf-review-sec">{item.question.section}</span>
                      <p>{item.question.prompt}</p>
                    </div>
                    <div className="mf-review-ans">
                      <span className="is-wrong">Your answer: {item.given}</span>
                      <span className="is-right">Correct: {item.question.answer}</span>
                    </div>
                    {item.question.workedSteps?.length > 0 && (
                      <ul className="mf-review-steps">
                        {item.question.workedSteps.map((st, sIdx) => (
                          <li key={sIdx}>{st}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mf-results-actions">
              <button
                type="button"
                className="tp-btn-primary"
                onClick={() => startChapter(activeChapterId, { unmasteredOnly: true })}
              >
                Practise Unmastered Questions
              </button>
              <button
                type="button"
                className="tp-btn-secondary"
                onClick={exitToChapters}
              >
                Back to Chapters
              </button>
            </div>
          </section>
        </main>
      </div>
    )
  }

  // =========================================================================
  // VIEW 3: ACTIVE WORKING-THROUGH-QUESTIONS STAGE (Typing.com Card Stage)
  // =========================================================================
  const progressPct = sessionQueue.length > 0
    ? Math.round(((qIndex + (status !== 'active' ? 1 : 0)) / sessionQueue.length) * 100)
    : 0
  const maxSeconds = getDurationForQuestion(currentQuestion)
  const isLowTime = secondsLeft <= 12 && status === 'active'

  return (
    <div className="mf-page">
      <TopNavBar compact />

      <main className="mf-stage-shell">
        {/* Stage Header Row */}
        <div className="mf-stage-header">
          <div className="mf-stage-title-group">
            <button type="button" className="tp-btn-secondary" onClick={exitToChapters}>
              <ObservatoryIcon name="arrow-left" size={15} />
              <span>Chapters</span>
            </button>
            <div>
              <h1 className="mf-stage-title">{activeChapter?.shortTitle}</h1>
              <span className="mf-stage-meta">{activeChapter?.title}</span>
            </div>
          </div>

          <div className="mf-stage-controls">
            <button
              type="button"
              className={`mf-toggle-pill ${showScratchpad ? 'is-on' : ''}`}
              onClick={() => setShowScratchpad(v => !v)}
            >
              Working Pad
            </button>
            <button
              type="button"
              className={`mf-toggle-pill ${showHint ? 'is-on' : ''}`}
              onClick={() => setShowHint(v => !v)}
            >
              Hint
            </button>
            <button
              type="button"
              className={`mf-toggle-pill ${isPaused ? 'is-on' : ''}`}
              onClick={() => setIsPaused(p => !p)}
            >
              {isPaused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>

        {/* Typing.com Telemetry & Progress Ribbon */}
        <section className="mf-telemetry-bar tp-card">
          <div className="mf-telemetry-metrics">
            <div className="mf-metric">
              <span className="mf-metric-lbl">Question</span>
              <span className="mf-metric-val mono-num is-blue">
                {qIndex + 1}/{sessionQueue.length}
              </span>
            </div>
            <div className="mf-metric">
              <span className="mf-metric-lbl">Score</span>
              <span className="mf-metric-val mono-num">{score}</span>
            </div>
            <div className="mf-metric">
              <span className="mf-metric-lbl">Streak</span>
              <span className="mf-metric-val mono-num is-amber">{streak}</span>
            </div>
            <div className="mf-metric">
              <span className="mf-metric-lbl">Timer</span>
              <span className={`mf-metric-val mono-num ${isLowTime ? 'is-danger' : 'is-good'}`}>
                {formatSec(secondsLeft)}
              </span>
            </div>
          </div>

          <div className="mf-progress-inline">
            <div className="mf-progress-inline-head">
              <span>Chapter Progress</span>
              <span className="mono-num">{progressPct}%</span>
            </div>
            <div className="tp-progress-track">
              <div className="tp-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </section>

        {/* Main White Question Card */}
        <AnimatePresence mode="wait">
          {currentQuestion && (
            <Motion.section
              key={currentQuestion.id}
              className={`mf-question-card tp-card is-${status}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {/* Timer Accent Strip */}
              <div className="mf-timer-strip">
                <div
                  className={`mf-timer-strip-fill ${isLowTime ? 'is-low' : ''}`}
                  style={{ width: `${Math.max(0, (secondsLeft / maxSeconds) * 100)}%` }}
                />
              </div>

              <div className="mf-q-meta-row">
                <span className="tp-pill">{currentQuestion.section}</span>
                <span className={`tp-pill ${
                  currentQuestion.difficulty === 'Scholarship'
                    ? 'is-red'
                    : currentQuestion.difficulty === 'Stretch'
                      ? 'is-amber'
                      : 'is-teal'
                }`}>
                  {currentQuestion.difficulty || 'Core'}
                </span>
                <span className="mf-marks-pill mono-num">
                  ({currentQuestion.marks || 2} {currentQuestion.marks === 1 ? 'mark' : 'marks'})
                </span>
              </div>

              <h2 className="mf-q-prompt">{currentQuestion.prompt}</h2>

              {currentQuestion.equation && (
                <div className="mf-q-equation mono-num">{currentQuestion.equation}</div>
              )}

              {currentQuestion.visual && (
                <div className="mf-q-visual">
                  <MathsVisualDiagram visual={currentQuestion.visual} />
                </div>
              )}

              {showHint && currentQuestion.hint && (
                <div className="mf-hint-box">
                  <strong>Method Hint:</strong> {currentQuestion.hint}
                </div>
              )}

              {showScratchpad && (
                <div className="mf-scratchpad-wrap">
                  <label htmlFor="mf-scratchpad">Working Out / Rough Notes</label>
                  <textarea
                    id="mf-scratchpad"
                    value={scratchpad}
                    onChange={(e) => setScratchpad(e.target.value)}
                    placeholder="Write your intermediate steps here (e.g. common denominator, factors, substitution)..."
                    rows={3}
                  />
                </div>
              )}

              {/* Answer Input Form */}
              <form className="mf-answer-form" onSubmit={handleSubmit}>
                <div className="mf-input-group">
                  <input
                    ref={inputRef}
                    type="text"
                    className="mf-answer-input mono-num"
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    placeholder="Type your exact answer (e.g. 4/9, 1 3/4, 7.50, -18)..."
                    disabled={status !== 'active' || isPaused}
                    autoComplete="off"
                    autoFocus
                  />
                  {currentQuestion.unit && (
                    <span className="mf-unit-tag mono-num">{currentQuestion.unit}</span>
                  )}
                </div>

                {status === 'active' ? (
                  <button
                    type="submit"
                    className="tp-btn-primary mf-check-btn"
                    disabled={!userAnswer.trim() || isPaused}
                  >
                    Check Answer
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tp-btn-success mf-check-btn"
                    onClick={() => moveToNextQuestion(resultsLog)}
                  >
                    {qIndex + 1 < sessionQueue.length ? 'Next Question →' : 'View Results →'}
                  </button>
                )}
              </form>

              {/* Worked Solution Feedback Banner */}
              {status !== 'active' && (
                <div className={`mf-feedback-box is-${status}`}>
                  <div className="mf-feedback-head">
                    <strong>
                      {status === 'correct'
                        ? '✓ Correct! Well worked.'
                        : status === 'timeout'
                          ? `⏱ Time’s up — Correct answer: ${currentQuestion.answer}`
                          : `✕ Not quite — Correct answer: ${currentQuestion.answer}`}
                    </strong>
                    <span className="mf-enter-hint">Press Enter to continue</span>
                  </div>

                  {currentQuestion.workedSteps?.length > 0 && (
                    <ol className="mf-worked-steps">
                      {currentQuestion.workedSteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  )}
                </div>
              )}

              {isPaused && status === 'active' && (
                <div className="mf-pause-overlay">
                  <div className="mf-pause-card tp-card">
                    <h3>Session Paused</h3>
                    <p>Take a breath — your timer is paused.</p>
                    <button
                      type="button"
                      className="tp-btn-primary"
                      onClick={() => setIsPaused(false)}
                    >
                      Resume Working
                    </button>
                  </div>
                </div>
              )}
            </Motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}

export default MathsForgePage
