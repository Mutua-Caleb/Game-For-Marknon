import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSound } from '../context/SoundContext'
import { aiMarkingApi } from '../utils/api'
import {
  CE_MATHS_QUESTIONS,
  MATHS_CHAPTERS
} from '../data/ceMathsCurriculum'
import {
  buildStrokeDigest,
  hasInkStrokes,
  stitchQuestionCanvases
} from '../utils/canvasStitcher'
import TopNavBar from '../components/TopNavBar'
import WritingCanvas from '../components/WritingCanvas'
import { MathsVisualDiagram } from '../components/MathsVisualModels'
import { ObservatoryIcon } from '../components/RealmIcons'
import './StagingMathsWorksheetPage.css'

const PAGE_SIZE = 5
const DAILY_TARGET_QUESTIONS = 40
const UNLOCK_THRESHOLD_PCT = 70

const STAGING_MATHS_PROGRESS_KEY = 'wb-staging-maths-curriculum-v1'
const STAGING_MATHS_DAILY_KEY = 'wb-staging-maths-daily-v1'

function getTodayIso() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function readCurriculumProgress() {
  try {
    const raw = localStorage.getItem(STAGING_MATHS_PROGRESS_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveCurriculumProgress(map) {
  try {
    localStorage.setItem(STAGING_MATHS_PROGRESS_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage quota errors
  }
  return map
}

function readDailyStats() {
  const today = getTodayIso()
  try {
    const raw = localStorage.getItem(STAGING_MATHS_DAILY_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    if (parsed && parsed.date === today) return parsed
  } catch {
    // Fallback
  }
  return { date: today, completedQuestionIds: [], pagesSubmitted: 0 }
}

function saveDailyStats(stats) {
  try {
    localStorage.setItem(STAGING_MATHS_DAILY_KEY, JSON.stringify(stats))
  } catch {
    // Ignore
  }
  return stats
}

function StagingMathsWorksheetPage() {
  const navigate = useNavigate()
  const { playSound } = useSound()

  const [progressMap, setProgressMap] = useState(() => readCurriculumProgress())
  const [dailyStats, setDailyStats] = useState(() => readDailyStats())
  const [adminUnlockAll, setAdminUnlockAll] = useState(false)

  // Active worksheet state (null = Curriculum Roadmap view)
  const [activeChapterId, setActiveChapterId] = useState(null)
  const [pageNumber, setPageNumber] = useState(1)
  const [pageQuestions, setPageQuestions] = useState([])
  const [strokesByQid, setStrokesByQid] = useState({})
  const [typedByQid, setTypedByQid] = useState({})
  const [expandedCanvasQids, setExpandedCanvasQids] = useState(() => new Set())
  const [expandedStepsQids, setExpandedStepsQids] = useState(() => new Set())

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [offlinePending, setOfflinePending] = useState(false)
  const [pageReport, setPageReport] = useState(null)
  const [canvasResetCounter, setCanvasResetCounter] = useState(0)

  // Compute strict sequential Galore Park CE 13+ PDF chapter stats & unlock state
  const chapterSummaries = useMemo(() => {
    const list = []
    for (let i = 0; i < MATHS_CHAPTERS.length; i += 1) {
      const ch = MATHS_CHAPTERS[i]
      const qs = CE_MATHS_QUESTIONS.filter(q => q.chapterId === ch.id)
      const masteredSet = new Set(progressMap[ch.id]?.masteredIds || [])
      const masteredCount = qs.filter(q => masteredSet.has(q.id)).length
      const pct = qs.length > 0 ? Math.round((masteredCount / qs.length) * 100) : 0
      const prevPct = i === 0 ? 100 : list[i - 1].pct
      const isSequentiallyUnlocked = i === 0 || prevPct >= UNLOCK_THRESHOLD_PCT
      const isUnlocked = adminUnlockAll || isSequentiallyUnlocked
      const mentalCount = qs.filter(q => (q.marks || 1) <= 1).length
      const multiMarkCount = qs.length - mentalCount

      list.push({
        ...ch,
        index: i,
        questions: qs,
        total: qs.length,
        mentalCount,
        multiMarkCount,
        masteredCount,
        pct,
        isSequentiallyUnlocked,
        isUnlocked
      })
    }
    return list
  }, [progressMap, adminUnlockAll])

  // Active curriculum chapter (first chapter not yet 100% mastered)
  const nextCurriculumChapter = useMemo(() => {
    return chapterSummaries.find(c => c.pct < 100 && c.isSequentiallyUnlocked) || chapterSummaries[0]
  }, [chapterSummaries])

  const totalMasteredAll = useMemo(
    () => chapterSummaries.reduce((s, c) => s + c.masteredCount, 0),
    [chapterSummaries]
  )

  const activeChapter = useMemo(
    () => chapterSummaries.find(c => c.id === activeChapterId) || null,
    [chapterSummaries, activeChapterId]
  )

  const dailyCompletedCount = dailyStats.completedQuestionIds.length
  const dailyPct = Math.min(100, Math.round((dailyCompletedCount / DAILY_TARGET_QUESTIONS) * 100))

  // Launch a sequential 5-question worksheet page from a chapter (in exact PDF order)
  const openChapterPage = (chapterSummary, specificQuestions = null, customPageNum = null) => {
    const masteredSet = new Set(progressMap[chapterSummary.id]?.masteredIds || [])
    let batch = specificQuestions
    let computedPageNum = customPageNum

    if (!batch) {
      const remaining = chapterSummary.questions.filter(q => !masteredSet.has(q.id))
      const source = remaining.length > 0 ? remaining : chapterSummary.questions
      batch = source.slice(0, PAGE_SIZE)
      const donePages = Math.floor((chapterSummary.total - remaining.length) / PAGE_SIZE)
      computedPageNum = Math.max(1, donePages + 1)
    }

    setActiveChapterId(chapterSummary.id)
    setPageQuestions(batch)
    setPageNumber(computedPageNum || 1)
    setStrokesByQid({})
    setTypedByQid({})
    setExpandedCanvasQids(new Set())
    setExpandedStepsQids(new Set())
    setPageReport(null)
    setSubmitError('')
    setOfflinePending(false)
    setCanvasResetCounter(c => c + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const exitWorksheet = () => {
    setActiveChapterId(null)
    setPageQuestions([])
    setPageReport(null)
    setSubmitError('')
  }

  const toggleCanvasExpand = (qId) => {
    setExpandedCanvasQids(prev => {
      const next = new Set(prev)
      if (next.has(qId)) next.delete(qId)
      else next.add(qId)
      return next
    })
  }

  const toggleWorkedSteps = (qId) => {
    setExpandedStepsQids(prev => {
      const next = new Set(prev)
      if (next.has(qId)) next.delete(qId)
      else next.add(qId)
      return next
    })
  }

  const handleSubmitPage = async () => {
    if (!activeChapter || pageQuestions.length === 0 || submitting) return
    setSubmitError('')
    setOfflinePending(false)

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setOfflinePending(true)
      setSubmitError('You appear offline. Keep this page open and click "Mark When Back Online" once internet returns.')
      return
    }

    // Build BOTH stitched strips:
    // 1. adminSheetImage -> ALL 5 questions (including 1-mark mental maths!) so Admin sees every working
    // 2. aiSheetImage -> ONLY multi-mark (>= 2) questions that actually have strokes (0 tokens for mental math!)
    const adminItems = pageQuestions.map((q, idx) => {
      const isMental = (q.marks || 1) <= 1
      const typed = (typedByQid[q.id] || '').trim()
      return {
        label: `Q${idx + 1}`,
        headerText: `${q.section} · [${q.marks}m${isMental ? ' Mental/Local' : ' AI'}] · Answer: ${typed || '(blank)'}`,
        strokes: strokesByQid[q.id] || [],
        emptyNote: 'No handwritten working drawn for this question.'
      }
    })

    const aiEligibleItems = []
    pageQuestions.forEach((q) => {
      const isMental = (q.marks || 1) <= 1
      const strokes = strokesByQid[q.id] || []
      if (!isMental && hasInkStrokes(strokes)) {
        const aiIdx = aiEligibleItems.length + 1
        aiEligibleItems.push({
          label: `Q${aiIdx}`,
          headerText: `${q.id} · [${q.marks}m] · Typed final: ${(typedByQid[q.id] || '').trim() || '(see handwriting)'}`,
          strokes
        })
      }
    })

    const adminSheetImage = stitchQuestionCanvases(adminItems, { includeEmpty: true, maxWidth: 920 })
    const aiSheetImage = aiEligibleItems.length > 0
      ? stitchQuestionCanvases(aiEligibleItems, { includeEmpty: false, maxWidth: 920 })
      : null

    const questionsPayload = pageQuestions.map(q => {
      const strokes = strokesByQid[q.id] || []
      return {
        id: q.id,
        section: q.section,
        prompt: q.prompt,
        equation: q.equation || '',
        marks: q.marks || 1,
        isMentalLocal: (q.marks || 1) <= 1,
        answer: q.answer,
        acceptedAnswers: q.acceptedAnswers || [q.answer],
        unit: q.unit || '',
        workedSteps: q.workedSteps || [],
        typedAnswer: (typedByQid[q.id] || '').trim(),
        hasStrokes: hasInkStrokes(strokes),
        strokeDigest: buildStrokeDigest(strokes)
      }
    })

    setSubmitting(true)
    try {
      const learnerRaw = localStorage.getItem('learnerAccount')
      const learner = learnerRaw ? JSON.parse(learnerRaw) : null

      const report = await aiMarkingApi.markMathsWorksheet({
        learnerId: learner?.id ? `learner_${learner.id}` : 'admin_staging',
        learnerName: learner?.name ? `${learner.name} (Staging)` : 'Admin Staging',
        chapterId: activeChapter.id,
        chapterTitle: activeChapter.title,
        pageNumber,
        isStaging: true,
        questions: questionsPayload,
        adminSheetImage,
        aiSheetImage
      })

      setPageReport(report)
      playSound?.(report.totalMarksAwarded >= report.totalMarksPossible * 0.7 ? 'correct' : 'click')

      // Persist mastered questions (awarded full marks) in sequential curriculum progress
      const newlyMastered = (report.results || [])
        .filter(r => r && r.marksAwarded >= r.maxMarks)
        .map(r => r.questionId)

      if (newlyMastered.length > 0) {
        const nextMap = { ...progressMap }
        const prevRec = nextMap[activeChapter.id] || { masteredIds: [] }
        const merged = Array.from(new Set([...(prevRec.masteredIds || []), ...newlyMastered]))
        nextMap[activeChapter.id] = { masteredIds: merged, updatedAt: Date.now() }
        setProgressMap(saveCurriculumProgress(nextMap))
      }

      // Persist daily 40-question target count
      const todayStats = readDailyStats()
      const mergedDailyIds = Array.from(new Set([
        ...todayStats.completedQuestionIds,
        ...pageQuestions.map(q => q.id)
      ]))
      const nextDaily = {
        date: todayStats.date,
        completedQuestionIds: mergedDailyIds,
        pagesSubmitted: todayStats.pagesSubmitted + 1
      }
      setDailyStats(saveDailyStats(nextDaily))
    } catch (err) {
      if (/failed to fetch|network/i.test(err?.message || '')) {
        setOfflinePending(true)
      }
      setSubmitError(err.message || 'Could not reach the AI marking server.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRetryMissed = () => {
    if (!activeChapter || !pageReport) return
    const missedIds = new Set(
      (pageReport.results || [])
        .filter(r => r.marksAwarded < r.maxMarks)
        .map(r => r.questionId)
    )
    const retryBatch = pageQuestions.filter(q => missedIds.has(q.id))
    if (retryBatch.length > 0) {
      openChapterPage(activeChapter, retryBatch, pageNumber)
    }
  }

  const handleNextPage = () => {
    if (!activeChapter) return
    // Re-read fresh progress for next sequential 5 questions
    const fresh = readCurriculumProgress()
    const masteredSet = new Set(fresh[activeChapter.id]?.masteredIds || [])
    const remaining = activeChapter.questions.filter(q => !masteredSet.has(q.id))

    if (remaining.length > 0) {
      openChapterPage(activeChapter, remaining.slice(0, PAGE_SIZE), pageNumber + 1)
    } else {
      // Advance cleanly to the next chapter in PDF sequence!
      const nextCh = chapterSummaries[activeChapter.index + 1]
      if (nextCh) {
        openChapterPage(nextCh)
      } else {
        exitWorksheet()
      }
    }
  }

  // =========================================================================
  // VIEW 1: SEQUENTIAL GALORE PARK CE 13+ CURRICULUM ROADMAP (40 Qs/DAY)
  // =========================================================================
  if (!activeChapter) {
    return (
      <div className="smw-page">
        <TopNavBar
          activeRealm="maths"
          title="CE 13+ Maths Worksheets · Staging"
          subtitle="Structured PDF Curriculum · 40 Questions/Day · Writing Pad + Gemini Marking (No Timer)"
        />

        <main className="smw-shell">
          <div className="stg-banner-bar">
            <div>
              <span className="stg-pill">Admin Staging Preview · Hidden From Learners</span>
              <strong>Maths Curriculum Worksheet Prototype</strong> — No timer. Strict Galore Park CE 13+ chapter order. Mental/1-mark working saved for Admin at 0 AI tokens; multi-mark working marked by Gemini in 1 call per 5-question page.
            </div>
            <button type="button" className="tp-btn-secondary" onClick={() => navigate('/admin-dashboard')}>
              &larr; Back to Admin
            </button>
          </div>

          {/* Daily 40-Question Target & Sequential Next-Lesson Hero */}
          <section className="tp-card smw-hero">
            <div className="smw-hero-left">
              <div className="smw-badges">
                <span className="tp-pill is-blue">Galore Park CE 13+ PDF Order</span>
                <span className="tp-pill is-green">No Timer · Calm Working Pace</span>
                <span className="tp-pill is-amber">40 Questions / Day (8 Pages × 5)</span>
              </div>
              <h1>Structured Daily Maths Curriculum</h1>
              <p className="smw-muted">
                Follow the book chapter-by-chapter from <strong>Chapter 1 (Numbers &amp; Mental Strategies)</strong> through{' '}
                <strong>Fractions, Decimals &amp; Percentages</strong>, <strong>Ratio</strong>, <strong>Algebra</strong>,{' '}
                <strong>Measurement</strong>, <strong>Geometry</strong>, and <strong>Statistics</strong>.
                Every question has a squared-grid writing pad; 1-mark mental questions are graded locally (0 tokens) while still saving working for parent review.
              </p>

              <div className="smw-hero-actions">
                {nextCurriculumChapter && (
                  <button
                    type="button"
                    className="tp-btn-primary smw-cta-btn"
                    onClick={() => openChapterPage(nextCurriculumChapter)}
                  >
                    <span>
                      Continue Curriculum: Ch {nextCurriculumChapter.number} ({nextCurriculumChapter.shortTitle}) — Next 5 Qs
                    </span>
                    <ObservatoryIcon name="arrow-right" size={17} />
                  </button>
                )}
              </div>
            </div>

            <div className="smw-daily-card">
              <div className="smw-daily-top">
                <span>Today&apos;s Daily Target</span>
                <strong>{dailyCompletedCount} / {DAILY_TARGET_QUESTIONS} Questions</strong>
              </div>
              <div className="tp-progress-track smw-daily-track">
                <div className="tp-progress-fill" style={{ width: `${dailyPct}%` }} />
              </div>
              <div className="smw-daily-meta">
                <span>Pages submitted today: <strong>{dailyStats.pagesSubmitted} / 8</strong></span>
                <span>Curriculum mastered: <strong>{totalMasteredAll} / {CE_MATHS_QUESTIONS.length}</strong></span>
              </div>
            </div>
          </section>

          {/* Sequential Curriculum Roadmap */}
          <section className="smw-roadmap-head">
            <div>
              <h2>Sequential Curriculum Path (Galore Park CE 13+ PDF)</h2>
              <p className="smw-muted">
                Each chapter unlocks automatically once the previous chapter reaches {UNLOCK_THRESHOLD_PCT}% mastery so learning builds in order.
              </p>
            </div>
            <label className="smw-unlock-toggle">
              <input
                type="checkbox"
                checked={adminUnlockAll}
                onChange={(e) => setAdminUnlockAll(e.target.checked)}
              />
              <span>Admin Testing: Unlock All Chapters</span>
            </label>
          </section>

          <section className="smw-chapter-list">
            {chapterSummaries.map((ch) => {
              const isCurrentStep = nextCurriculumChapter?.id === ch.id
              return (
                <article
                  key={ch.id}
                  className={`tp-card smw-chapter-card ${!ch.isUnlocked ? 'is-locked' : ''} ${isCurrentStep ? 'is-current' : ''}`}
                  style={{ '--ch-accent': ch.accent }}
                >
                  <div className="smw-ch-num-col">
                    <span className="smw-ch-badge">Ch {ch.number}</span>
                    {isCurrentStep && <span className="smw-now-tag">Current</span>}
                    {!ch.isUnlocked && <span className="smw-lock-tag">🔒 Locked</span>}
                  </div>

                  <div className="smw-ch-main">
                    <h3>{ch.title}</h3>
                    <p className="smw-ch-sub">{ch.subtitle}</p>
                    <div className="smw-ch-tags">
                      <span>{ch.total} Questions ({Math.ceil(ch.total / PAGE_SIZE)} pages)</span>
                      <span>{ch.mentalCount} Local 0-token (1m)</span>
                      <span>{ch.multiMarkCount} Gemini AI Working (2–3m)</span>
                    </div>
                  </div>

                  <div className="smw-ch-right">
                    <div className="smw-ch-progress-text">
                      <strong>{ch.masteredCount}/{ch.total}</strong> ({ch.pct}%)
                    </div>
                    <div className="tp-progress-track smw-ch-track">
                      <div className="tp-progress-fill" style={{ width: `${ch.pct}%`, background: ch.accent }} />
                    </div>
                    <button
                      type="button"
                      className={ch.isUnlocked ? 'tp-btn-primary smw-open-ch-btn' : 'tp-btn-secondary smw-open-ch-btn'}
                      disabled={!ch.isUnlocked}
                      onClick={() => openChapterPage(ch)}
                    >
                      {!ch.isUnlocked
                        ? `Reach ${UNLOCK_THRESHOLD_PCT}% in Ch ${chapterSummaries[ch.index - 1]?.number}`
                        : ch.pct >= 100
                          ? 'Review Chapter →'
                          : 'Open 5-Q Worksheet →'}
                    </button>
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
  // VIEW 2: 5-QUESTION WORKSHEET PAGE (SQUARED WRITING PAD + NO TIMER)
  // =========================================================================
  const totalPageMarks = pageQuestions.reduce((s, q) => s + (q.marks || 1), 0)
  const aiCountOnPage = pageQuestions.filter(q => (q.marks || 1) >= 2 && hasInkStrokes(strokesByQid[q.id])).length
  const localCountOnPage = pageQuestions.length - aiCountOnPage
  const missedCount = pageReport
    ? (pageReport.results || []).filter(r => r.marksAwarded < r.maxMarks).length
    : 0

  return (
    <div className="smw-page">
      <TopNavBar
        activeRealm="maths"
        title={`Ch ${activeChapter.number}: ${activeChapter.shortTitle} · Page ${pageNumber}`}
        subtitle={`Today: ${dailyCompletedCount}/${DAILY_TARGET_QUESTIONS} Qs · No Timer · Show All Working`}
      />

      <main className="smw-worksheet-shell">
        {/* Sticky Top Worksheet Strip */}
        <div className="tp-card smw-ws-topbar">
          <div className="smw-ws-top-left">
            <button type="button" className="tp-btn-secondary" onClick={exitWorksheet}>
              &larr; Curriculum Roadmap
            </button>
            <div>
              <h2>{activeChapter.title} — Page {pageNumber}</h2>
              <span className="smw-muted">
                {pageQuestions.length} questions · {totalPageMarks} marks total · No timer — take your time and write neatly
              </span>
            </div>
          </div>

          <div className="smw-ws-top-right">
            <div className="smw-token-preview">
              <span className="smw-chip-local">{localCountOnPage} Local (0 tokens)</span>
              <span className="smw-chip-ai">{aiCountOnPage} Gemini Vision</span>
            </div>
            <div className="smw-mini-daily">
              Today: <strong>{dailyCompletedCount}/{DAILY_TARGET_QUESTIONS}</strong> Qs
            </div>
          </div>
        </div>

        {/* Page Marking Summary (after Submit) */}
        {pageReport && (
          <section className="tp-card smw-report-banner">
            <div className="smw-report-head">
              <div>
                <span className="tp-pill is-blue">
                  {pageReport.cached
                    ? 'Cached Grade (0 Tokens)'
                    : pageReport.aiCallsUsed > 0
                      ? `Marked via ${pageReport.modelUsed} (1 Batched Call)`
                      : 'Graded Locally (0 AI Tokens)'}
                </span>
                <h2>
                  Page Score: {pageReport.totalMarksAwarded} / {pageReport.totalMarksPossible} Marks (
                  {Math.round(((pageReport.totalMarksAwarded || 0) / Math.max(1, pageReport.totalMarksPossible || 1)) * 100)}%)
                </h2>
              </div>
              <div className="smw-report-tokens">
                <span>AI Calls: {pageReport.aiCallsUsed || 0}</span>
                <span>Tokens: {(pageReport.promptTokens || 0) + (pageReport.outputTokens || 0)}</span>
              </div>
            </div>
            <p className="smw-muted">
              Full handwritten working sheet (including mental maths) has been saved for Parent/Admin inspection.
            </p>
            {pageReport.geminiNotice && (
              <div className="stg-gemini-notice">{pageReport.geminiNotice}</div>
            )}
          </section>
        )}

        {/* 5 Question Cards with Squared Writing Pad */}
        <section className="smw-questions-stack">
          {pageQuestions.map((q, idx) => {
            const isMental = (q.marks || 1) <= 1
            const isExpanded = expandedCanvasQids.has(q.id)
            const stepsOpen = expandedStepsQids.has(q.id)
            const strokes = strokesByQid[q.id] || []
            const graded = pageReport?.results?.find(r => r.questionId === q.id) || null

            return (
              <article key={`${q.id}-${canvasResetCounter}`} className="tp-card smw-q-card">
                <div className="smw-q-head">
                  <div className="smw-q-title-row">
                    <span className="smw-q-num">Q{idx + 1}</span>
                    <span className="smw-q-section">{q.section}</span>
                    <span className={`smw-q-diff is-${(q.difficulty || 'Core').toLowerCase()}`}>
                      {q.difficulty || 'Core'}
                    </span>
                  </div>
                  <div className="smw-q-badges">
                    <span className={`smw-mark-pill ${isMental ? 'is-local' : 'is-ai'}`}>
                      [{q.marks} {q.marks === 1 ? 'mark' : 'marks'} · {isMental ? 'Mental · Local 0-token · Working Saved for Admin' : 'AI Marked Working'}]
                    </span>
                  </div>
                </div>

                <p className="smw-q-prompt">{q.prompt}</p>
                {q.equation && <div className="smw-q-equation">{q.equation}</div>}

                {q.diagram && (
                  <div className="smw-q-diagram">
                    <MathsVisualDiagram diagram={q.diagram} />
                  </div>
                )}

                {/* Working Canvas (Squared Maths Grid) */}
                <div className="smw-canvas-wrap">
                  <div className="smw-canvas-label-row">
                    <span>
                      ✍️ Show your working below ({strokes.filter(s => !s.isEraser).length} strokes)
                    </span>
                    <button
                      type="button"
                      className="smw-expand-btn"
                      onClick={() => toggleCanvasExpand(q.id)}
                    >
                      {isExpanded ? 'Shrink Canvas' : 'Expand Canvas Space'}
                    </button>
                  </div>
                  <WritingCanvas
                    paperMode="grid"
                    guideLines
                    compact
                    height={isExpanded ? 420 : 250}
                    placeholderText={
                      isMental
                        ? 'Jot down your mental method or quick working here (saved for Admin review — 0 AI tokens)...'
                        : 'Show every step of your working neatly with your writing pad for full method marks...'
                    }
                    onStrokesChange={(nextStrokes) => {
                      setStrokesByQid(prev => ({ ...prev, [q.id]: nextStrokes }))
                    }}
                  />
                </div>

                {/* Final Answer Box */}
                <div className="smw-answer-row">
                  <label htmlFor={`ans-${q.id}`} className="smw-ans-label">
                    Final Answer:
                  </label>
                  <div className="smw-ans-input-wrap">
                    <input
                      id={`ans-${q.id}`}
                      type="text"
                      className="smw-ans-input"
                      placeholder="Type final answer (e.g. 3/4, 42, 2.07)"
                      value={typedByQid[q.id] || ''}
                      onChange={(e) => setTypedByQid(prev => ({ ...prev, [q.id]: e.target.value }))}
                    />
                    {q.unit && <span className="smw-ans-unit">{q.unit}</span>}
                  </div>
                </div>

                {/* Per-Question AI / Local Grading Feedback */}
                {graded && (
                  <div className={`smw-grade-panel is-${graded.status || 'partial'}`}>
                    <div className="smw-grade-top">
                      <strong>
                        {graded.status === 'full' ? '✓ Full Marks' : graded.status === 'partial' ? '◐ Partial Credit' : graded.status === 'unreadable' ? '⚠ Please Rewrite Neatly' : '✕ Needs Revision'}
                        {' '}— {graded.marksAwarded} / {graded.maxMarks}
                      </strong>
                      <div className="smw-grade-meta">
                        {graded.gradingSource === 'gemini' && (
                          <span>Method: {graded.methodMarks} · Accuracy: {graded.accuracyMarks}</span>
                        )}
                        <span className="smw-source-pill">
                          {graded.gradingSource === 'gemini' ? 'Gemini AI' : 'Local (0 tokens)'}
                        </span>
                        <button
                          type="button"
                          className="stg-model-toggle"
                          onClick={() => toggleWorkedSteps(q.id)}
                        >
                          {stepsOpen ? 'Hide Official Steps' : 'Show Official Worked Steps'}
                        </button>
                      </div>
                    </div>

                    {graded.detectedWorkingSummary && (
                      <p className="smw-detected-line">
                        <strong>Working observed:</strong> {graded.detectedWorkingSummary}
                      </p>
                    )}
                    <p className="smw-feedback-line">{graded.feedback}</p>

                    {stepsOpen && (
                      <div className="smw-official-steps">
                        <strong>Official Answer: {q.answer}{q.unit ? ` ${q.unit}` : ''}</strong>
                        <ol>
                          {(q.workedSteps || []).map((step, sIdx) => (
                            <li key={sIdx}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </section>

        {submitError && <div className="stg-error-banner">{submitError}</div>}

        {/* Bottom Action Bar */}
        <div className="tp-card smw-submit-footer">
          <div className="smw-footer-note">
            <strong>Token Saver Active:</strong> Only the {aiCountOnPage} multi-mark question{aiCountOnPage === 1 ? '' : 's'} with drawings will be sent to Gemini in 1 cropped strip. All {pageQuestions.length} workings are saved for Admin review.
          </div>

          <div className="smw-footer-btns">
            {!pageReport ? (
              <button
                type="button"
                className="tp-btn-primary smw-submit-btn"
                disabled={submitting}
                onClick={handleSubmitPage}
              >
                {submitting
                  ? 'Marking Worksheet Page...'
                  : offlinePending
                    ? 'Mark When Back Online'
                    : `Submit Page (${pageQuestions.length} Questions)`}
              </button>
            ) : (
              <>
                {missedCount > 0 && (
                  <button
                    type="button"
                    className="tp-btn-secondary"
                    onClick={handleRetryMissed}
                  >
                    Retry {missedCount} Missed Question{missedCount === 1 ? '' : 's'}
                  </button>
                )}
                <button
                  type="button"
                  className="tp-btn-primary smw-submit-btn"
                  onClick={handleNextPage}
                >
                  Next 5 Questions in Curriculum &rarr;
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

export default StagingMathsWorksheetPage
