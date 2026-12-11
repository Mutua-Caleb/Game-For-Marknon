import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSound } from '../context/SoundContext'
import { handwrittenApi } from '../utils/api'
import {
  CE_MATHS_QUESTIONS,
  MATHS_CHAPTERS,
  isMathsAnswerCorrect
} from '../data/ceMathsCurriculum'
import {
  hasInkStrokes,
  stitchQuestionCanvases
} from '../utils/canvasStitcher'
import TopNavBar from '../components/TopNavBar'
import WritingCanvas from '../components/WritingCanvas'
import { MathsVisualDiagram } from '../components/MathsVisualModels'
import { ObservatoryIcon } from '../components/RealmIcons'
import './StagingMathsWorksheetPage.css'

const PAGE_SIZE = 5
const DEFAULT_DAILY_QUOTA = 40
const DEFAULT_MASTERY_THRESHOLD = 80

const STAGING_MATHS_PROGRESS_KEY = 'wb-staging-maths-curriculum-v2'
const STAGING_MATHS_DAILY_KEY = 'wb-staging-maths-daily-v2'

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
  const [settings, setSettings] = useState({
    mathsDailyQuota: DEFAULT_DAILY_QUOTA,
    masteryThresholdPct: DEFAULT_MASTERY_THRESHOLD
  })
  const [redoItems, setRedoItems] = useState([])
  const [adminOverrideLocks, setAdminOverrideLocks] = useState(false)

  // Active worksheet state (null = Guided 9-Level Curriculum Roadmap)
  const [activeChapterId, setActiveChapterId] = useState(null)
  const [activeRedoSubmission, setActiveRedoSubmission] = useState(null)
  const [pageNumber, setPageNumber] = useState(1)
  const [pageQuestions, setPageQuestions] = useState([])
  const [strokesByQid, setStrokesByQid] = useState({})
  const [typedByQid, setTypedByQid] = useState({})
  const [expandedCanvasQids, setExpandedCanvasQids] = useState(() => new Set())
  const [expandedStepsQids, setExpandedStepsQids] = useState(() => new Set())

  const [submitting, setSubmitting] = useState(false)
  const [syncWarning, setSyncWarning] = useState('')
  const [pageReport, setPageReport] = useState(null)
  const [justMasteredChapterId, setJustMasteredChapterId] = useState(null)
  const [canvasResetCounter, setCanvasResetCounter] = useState(0)

  const loadCurriculumMeta = useCallback(async () => {
    try {
      const [cfg, redoRes] = await Promise.all([
        handwrittenApi.getSettings().catch(() => null),
        handwrittenApi.getRedoQueue('maths').catch(() => null)
      ])
      if (cfg) {
        setSettings({
          mathsDailyQuota: Number(cfg.mathsDailyQuota) || DEFAULT_DAILY_QUOTA,
          masteryThresholdPct: Number(cfg.masteryThresholdPct) || DEFAULT_MASTERY_THRESHOLD
        })
      }
      if (redoRes && Array.isArray(redoRes.redoItems)) {
        setRedoItems(redoRes.redoItems)
      }
    } catch {
      // Offline fallback uses default settings
    }
  }, [])

  useEffect(() => {
    loadCurriculumMeta()
  }, [loadCurriculumMeta])

  const masteryThreshold = settings.masteryThresholdPct || DEFAULT_MASTERY_THRESHOLD
  const dailyTarget = settings.mathsDailyQuota || DEFAULT_DAILY_QUOTA

  // Guided 9-level curriculum with 80% Mastery Lock-Out:
  // - Once a level reaches >= 80% unique mastery, it locks as MASTERED · CLOSED (prevents memorization/farming)
  //   and the next level automatically unlocks.
  // - Future levels stay UPCOMING · LOCKED until the active level reaches >= 80%.
  const chapterSummaries = useMemo(() => {
    const list = []
    let activeAssigned = false

    for (let i = 0; i < MATHS_CHAPTERS.length; i += 1) {
      const ch = MATHS_CHAPTERS[i]
      const qs = CE_MATHS_QUESTIONS.filter(q => q.chapterId === ch.id)
      const rec = progressMap[ch.id] || {}
      const masteredSet = new Set(rec.masteredIds || [])
      const masteredCount = qs.filter(q => masteredSet.has(q.id)).length
      const pct = qs.length > 0 ? Math.round((masteredCount / qs.length) * 100) : 0
      const isMasteredClosed = pct >= masteryThreshold

      let status = 'upcoming'
      if (isMasteredClosed) {
        status = 'mastered_closed'
      } else if (!activeAssigned) {
        status = 'active'
        activeAssigned = true
      } else {
        status = 'upcoming'
      }

      const canOpen = adminOverrideLocks || status === 'active'
      const mentalCount = qs.filter(q => (q.marks || 1) <= 1).length
      const multiMarkCount = qs.length - mentalCount
      const hasRedo = redoItems.some(r => r.reference_id === ch.id)

      list.push({
        ...ch,
        levelNumber: i + 1,
        index: i,
        questions: qs,
        total: qs.length,
        mentalCount,
        multiMarkCount,
        masteredCount,
        pct,
        status, // 'mastered_closed' | 'active' | 'upcoming'
        isMasteredClosed,
        canOpen,
        hasRedo
      })
    }
    return list
  }, [progressMap, masteryThreshold, adminOverrideLocks, redoItems])

  const currentActiveChapter = useMemo(() => {
    return chapterSummaries.find(c => c.status === 'active') || chapterSummaries[chapterSummaries.length - 1]
  }, [chapterSummaries])

  const masteredLevelsCount = useMemo(
    () => chapterSummaries.filter(c => c.isMasteredClosed).length,
    [chapterSummaries]
  )

  const totalMasteredAll = useMemo(
    () => chapterSummaries.reduce((s, c) => s + c.masteredCount, 0),
    [chapterSummaries]
  )

  const activeChapter = useMemo(
    () => chapterSummaries.find(c => c.id === activeChapterId) || null,
    [chapterSummaries, activeChapterId]
  )

  const dailyCompletedCount = dailyStats.completedQuestionIds.length
  const dailyPct = Math.min(100, Math.round((dailyCompletedCount / Math.max(1, dailyTarget)) * 100))
  const dailyPagesTarget = Math.max(1, Math.ceil(dailyTarget / PAGE_SIZE))

  // Launch a sequential 5-question worksheet page from a chapter (unseen/missed first in exact PDF order)
  const openChapterPage = (chapterSummary, specificQuestions = null, customPageNum = null, redoSub = null) => {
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
    setActiveRedoSubmission(redoSub)
    setPageQuestions(batch)
    setPageNumber(computedPageNum || 1)
    setStrokesByQid({})
    setTypedByQid({})
    setExpandedCanvasQids(new Set())
    setExpandedStepsQids(new Set())
    setPageReport(null)
    setJustMasteredChapterId(null)
    setSyncWarning('')
    setCanvasResetCounter(c => c + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openRedoSubmission = (redoSub) => {
    const ch = chapterSummaries.find(c => c.id === redoSub.reference_id)
    if (!ch) return
    const redoIdSet = new Set(Array.isArray(redoSub.redo_ids_json) ? redoSub.redo_ids_json : [])
    let batch = ch.questions.filter(q => redoIdSet.has(q.id))
    if (batch.length === 0) {
      const masteredSet = new Set(progressMap[ch.id]?.masteredIds || [])
      const remaining = ch.questions.filter(q => !masteredSet.has(q.id))
      batch = (remaining.length > 0 ? remaining : ch.questions).slice(0, PAGE_SIZE)
    }
    openChapterPage(ch, batch.slice(0, PAGE_SIZE), 1, redoSub)
  }

  const exitWorksheet = () => {
    setActiveChapterId(null)
    setActiveRedoSubmission(null)
    setPageQuestions([])
    setPageReport(null)
    setJustMasteredChapterId(null)
    setSyncWarning('')
    loadCurriculumMeta()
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
    setSyncWarning('')

    // 1. Instant 100% local deterministic evaluation (Zero AI, $0 cost)
    const evaluatedItems = pageQuestions.map((q) => {
      const strokes = strokesByQid[q.id] || []
      const inkCount = strokes.filter(s => !s.isEraser).length
      const typed = (typedByQid[q.id] || '').trim()
      const correct = isMathsAnswerCorrect(typed, q)
      return {
        questionId: q.id,
        section: q.section,
        prompt: q.prompt,
        equation: q.equation || '',
        marks: q.marks || 1,
        officialAnswer: q.answer,
        unit: q.unit || '',
        workedSteps: q.workedSteps || [],
        typedAnswer: typed,
        hasWorking: hasInkStrokes(strokes),
        strokeCount: inkCount,
        isCorrect: correct
      }
    })

    const autoCorrect = evaluatedItems.filter(i => i.isCorrect).length
    const autoTotal = evaluatedItems.length
    const autoPercent = autoTotal > 0 ? Math.round((autoCorrect / autoTotal) * 100) : 0

    // 2. Stitch ALL 5 handwritten working pads (including mental maths) into 1 crisp PNG for Parent Review
    const stripItems = pageQuestions.map((q, idx) => {
      const item = evaluatedItems[idx]
      const statusMark = item.isCorrect ? 'CORRECT' : 'CHECK'
      return {
        label: `Q${idx + 1}`,
        headerText: `${q.section} · [${q.marks}m] · Answer: ${item.typedAnswer || '(blank)'} (Key: ${q.answer}${q.unit ? ` ${q.unit}` : ''}) · ${statusMark}`,
        strokes: strokesByQid[q.id] || [],
        emptyNote: 'No handwritten working drawn for this question.'
      }
    })
    const sheetImage = stitchQuestionCanvases(stripItems, { includeEmpty: true, maxWidth: 940 })

    // 3. Update local guided-curriculum progress & check 80% Mastery Lock-Out immediately
    const wasAlreadyMastered = activeChapter.isMasteredClosed
    const newlyMasteredIds = evaluatedItems.filter(i => i.isCorrect).map(i => i.questionId)
    let updatedChapterPct = activeChapter.pct

    if (newlyMasteredIds.length > 0) {
      const nextMap = { ...progressMap }
      const prevRec = nextMap[activeChapter.id] || { masteredIds: [] }
      const merged = Array.from(new Set([...(prevRec.masteredIds || []), ...newlyMasteredIds]))
      nextMap[activeChapter.id] = { masteredIds: merged, updatedAt: Date.now() }
      setProgressMap(saveCurriculumProgress(nextMap))
      updatedChapterPct = activeChapter.total > 0
        ? Math.round((merged.length / activeChapter.total) * 100)
        : 0
    }

    if (!wasAlreadyMastered && updatedChapterPct >= masteryThreshold) {
      setJustMasteredChapterId(activeChapter.id)
    }

    // Update daily quota counter
    const todayStats = readDailyStats()
    const mergedDailyIds = Array.from(new Set([
      ...todayStats.completedQuestionIds,
      ...pageQuestions.map(q => q.id)
    ]))
    setDailyStats(saveDailyStats({
      date: todayStats.date,
      completedQuestionIds: mergedDailyIds,
      pagesSubmitted: todayStats.pagesSubmitted + 1
    }))

    playSound?.(autoPercent >= 80 ? 'correct' : 'click')

    // 4. Save stitched working PNG to server for Parent/Admin Review
    setSubmitting(true)
    let savedSubmissionId = null
    try {
      const learnerRaw = localStorage.getItem('learnerAccount')
      const learner = learnerRaw ? JSON.parse(learnerRaw) : null

      const serverRes = await handwrittenApi.submitMaths({
        learnerId: learner?.id ? `learner_${learner.id}` : 'admin_staging',
        learnerName: learner?.name ? `${learner.name} (Staging)` : 'Admin Staging',
        chapterId: activeChapter.id,
        chapterTitle: activeChapter.title,
        pageNumber,
        isStaging: true,
        sheetImage,
        questions: pageQuestions.map((q, idx) => ({
          id: q.id,
          section: q.section,
          prompt: q.prompt,
          equation: q.equation || '',
          marks: q.marks || 1,
          answer: q.answer,
          acceptedAnswers: q.acceptedAnswers || [q.answer],
          unit: q.unit || '',
          workedSteps: q.workedSteps || [],
          typedAnswer: evaluatedItems[idx].typedAnswer,
          hasWorking: evaluatedItems[idx].hasWorking,
          strokeCount: evaluatedItems[idx].strokeCount
        }))
      })
      savedSubmissionId = serverRes.submissionId
    } catch (err) {
      setSyncWarning(
        `Graded locally, but could not upload your working sheet to Parent Review right now (${err.message || 'offline'}).`
      )
    } finally {
      setSubmitting(false)
    }

    setPageReport({
      submissionId: savedSubmissionId,
      autoCorrect,
      autoTotal,
      autoPercent,
      updatedChapterPct,
      items: evaluatedItems,
      withWorkingCount: evaluatedItems.filter(i => i.hasWorking).length
    })
  }

  const handleRetryMissed = () => {
    if (!activeChapter || !pageReport) return
    const missedIds = new Set(
      (pageReport.items || []).filter(i => !i.isCorrect).map(i => i.questionId)
    )
    const retryBatch = pageQuestions.filter(q => missedIds.has(q.id))
    if (retryBatch.length > 0) {
      openChapterPage(activeChapter, retryBatch, pageNumber, activeRedoSubmission)
    }
  }

  const handleNextStep = () => {
    if (!activeChapter) return
    const fresh = readCurriculumProgress()
    const masteredSet = new Set(fresh[activeChapter.id]?.masteredIds || [])
    const freshPct = activeChapter.total > 0
      ? Math.round((masteredSet.size / activeChapter.total) * 100)
      : 0

    // If chapter just hit >= 80% Mastery Lock-Out (and not overriding locks), advance to next level!
    if (freshPct >= masteryThreshold && !adminOverrideLocks) {
      const nextCh = chapterSummaries[activeChapter.index + 1]
      if (nextCh) {
        openChapterPage(nextCh)
      } else {
        exitWorksheet()
      }
      return
    }

    const remaining = activeChapter.questions.filter(q => !masteredSet.has(q.id))
    if (remaining.length > 0) {
      openChapterPage(activeChapter, remaining.slice(0, PAGE_SIZE), pageNumber + 1)
    } else {
      const nextCh = chapterSummaries[activeChapter.index + 1]
      if (nextCh) openChapterPage(nextCh)
      else exitWorksheet()
    }
  }

  // =========================================================================
  // VIEW 1: GUIDED 9-LEVEL CURRICULUM ROADMAP (80% MASTERY LOCK-OUT · NO AI)
  // =========================================================================
  if (!activeChapter) {
    return (
      <div className="smw-page">
        <TopNavBar
          activeRealm="maths"
          title="CE 13+ Maths · Digital-Analog Curriculum (Staging)"
          subtitle={`Guided 9-Level PDF Path · ${dailyTarget} Qs/Day · ${masteryThreshold}% Mastery Lock-Out · Zero AI`}
        />

        <main className="smw-shell">
          <div className="stg-banner-bar">
            <div>
              <span className="stg-pill">Admin Staging Preview · Hidden From Learners</span>
              <strong>Digital-Analog Maths Curriculum (Zero AI)</strong> — Pen-on-grid working pad for every question + instant local answer engine. Once a level hits <strong>{masteryThreshold}% mastery</strong>, it closes automatically and unlocks the next chapter so he always moves forward.
            </div>
            <button type="button" className="tp-btn-secondary" onClick={() => navigate('/admin-dashboard')}>
              &larr; Back to Admin
            </button>
          </div>

          {/* Parent "Sent Back to Redo" Banner */}
          {redoItems.length > 0 && (
            <section className="tp-card smw-redo-banner">
              <div className="smw-redo-head">
                <div>
                  <span className="smw-redo-pill">Sent Back by Parent to Redo</span>
                  <h2>{redoItems.length} Maths Worksheet{redoItems.length === 1 ? '' : 's'} Waiting for Corrections</h2>
                </div>
              </div>
              <div className="smw-redo-list">
                {redoItems.slice(0, 4).map((item) => (
                  <div key={item.id} className="smw-redo-row">
                    <div>
                      <strong>{item.title}</strong>
                      {item.parent_note && (
                        <p className="smw-redo-note">Parent note: &ldquo;{item.parent_note}&rdquo;</p>
                      )}
                    </div>
                    <button
                      type="button"
                      className="tp-btn-primary"
                      onClick={() => openRedoSubmission(item)}
                    >
                      Open Redo Questions &rarr;
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Daily Quota & Active Level Hero */}
          <section className="tp-card smw-hero">
            <div className="smw-hero-left">
              <div className="smw-badges">
                <span className="tp-pill is-blue">Galore Park CE 13+ PDF Order</span>
                <span className="tp-pill is-green">Zero AI · Instant Local Engine</span>
                <span className="tp-pill is-amber">{dailyTarget} Questions / Day · No Timer</span>
              </div>
              <h1>Guided 9-Level Maths Curriculum</h1>
              <p className="smw-muted">
                Work through each chapter with your stylus pen on squared maths paper, then type your final answer at the bottom.
                Every handwritten working sheet (including mental maths) is saved for Parent Review.
                Hit <strong>{masteryThreshold}% mastery</strong> on a level to close it and unlock the next chapter — no repeating old answers!
              </p>

              <div className="smw-hero-actions">
                {currentActiveChapter && (
                  <button
                    type="button"
                    className="tp-btn-primary smw-cta-btn"
                    onClick={() => openChapterPage(currentActiveChapter)}
                  >
                    <span>
                      {currentActiveChapter.isMasteredClosed
                        ? 'All 9 Curriculum Levels Mastered!'
                        : `Continue Level ${currentActiveChapter.levelNumber}: ${currentActiveChapter.shortTitle} — Next 5 Qs`}
                    </span>
                    <ObservatoryIcon name="arrow-right" size={17} />
                  </button>
                )}
              </div>
            </div>

            <div className="smw-daily-card">
              <div className="smw-daily-top">
                <span>Today&apos;s Question Quota</span>
                <strong>{dailyCompletedCount} / {dailyTarget} Qs</strong>
              </div>
              <div className="tp-progress-track smw-daily-track">
                <div className="tp-progress-fill" style={{ width: `${dailyPct}%` }} />
              </div>
              <div className="smw-daily-meta">
                <span>Pages submitted today: <strong>{dailyStats.pagesSubmitted} / {dailyPagesTarget}</strong></span>
                <span>Levels mastered &amp; closed: <strong>{masteredLevelsCount} / {MATHS_CHAPTERS.length}</strong></span>
                <span>Total unique Qs mastered: <strong>{totalMasteredAll} / {CE_MATHS_QUESTIONS.length}</strong></span>
              </div>
            </div>
          </section>

          {/* Guided Curriculum Roadmap */}
          <section className="smw-roadmap-head">
            <div>
              <h2>Guided Curriculum Ladder ({masteryThreshold}% Mastery Lock-Out)</h2>
              <p className="smw-muted">
                Mastered chapters lock automatically at {masteryThreshold}% so the learner progresses into new chapters instead of memorizing old questions.
              </p>
            </div>
            <label className="smw-unlock-toggle">
              <input
                type="checkbox"
                checked={adminOverrideLocks}
                onChange={(e) => setAdminOverrideLocks(e.target.checked)}
              />
              <span>Admin Testing: Override Level Locks</span>
            </label>
          </section>

          <section className="smw-chapter-list">
            {chapterSummaries.map((ch) => {
              const isMastered = ch.status === 'mastered_closed'
              const isActive = ch.status === 'active'
              const isUpcoming = ch.status === 'upcoming'

              return (
                <article
                  key={ch.id}
                  className={[
                    'tp-card smw-chapter-card',
                    isActive ? 'is-current' : '',
                    isMastered ? 'is-mastered-closed' : '',
                    isUpcoming && !adminOverrideLocks ? 'is-locked' : ''
                  ].join(' ')}
                  style={{ '--ch-accent': ch.accent }}
                >
                  <div className="smw-ch-num-col">
                    <span className="smw-ch-badge">Level {ch.levelNumber}</span>
                    {isActive && <span className="smw-now-tag">▶ Active Level</span>}
                    {isMastered && <span className="smw-closed-tag">✓ Mastered · Closed</span>}
                    {isUpcoming && <span className="smw-lock-tag">🔒 Upcoming</span>}
                    {ch.hasRedo && <span className="smw-redo-mini">↺ Redo</span>}
                  </div>

                  <div className="smw-ch-main">
                    <h3>{ch.title}</h3>
                    <p className="smw-ch-sub">{ch.subtitle}</p>
                    <div className="smw-ch-tags">
                      <span>{ch.total} Questions ({Math.ceil(ch.total / PAGE_SIZE)} pages)</span>
                      <span>{ch.mentalCount} Mental (1m)</span>
                      <span>{ch.multiMarkCount} Working (2–3m)</span>
                      <span>Pass bar: {masteryThreshold}%</span>
                    </div>
                  </div>

                  <div className="smw-ch-right">
                    <div className="smw-ch-progress-text">
                      <strong>{ch.masteredCount}/{ch.total}</strong> ({ch.pct}%)
                    </div>
                    <div className="tp-progress-track smw-ch-track">
                      <div className="tp-progress-fill" style={{ width: `${ch.pct}%`, background: isMastered ? '#16a34a' : ch.accent }} />
                    </div>
                    <button
                      type="button"
                      className={ch.canOpen ? 'tp-btn-primary smw-open-ch-btn' : 'tp-btn-secondary smw-open-ch-btn'}
                      disabled={!ch.canOpen}
                      onClick={() => openChapterPage(ch)}
                    >
                      {isMastered && !adminOverrideLocks
                        ? `✓ Closed (${ch.pct}% ≥ ${masteryThreshold}%)`
                        : isUpcoming && !adminOverrideLocks
                          ? `Reach ${masteryThreshold}% in Level ${ch.levelNumber - 1}`
                          : isMastered
                            ? 'Admin Inspect Level →'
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
  // VIEW 2: 5-QUESTION DIGITAL-ANALOG WORKSHEET (STYLUS PAD + LOCAL ENGINE)
  // =========================================================================
  const totalPageMarks = pageQuestions.reduce((s, q) => s + (q.marks || 1), 0)
  const drawnCountOnPage = pageQuestions.filter(q => hasInkStrokes(strokesByQid[q.id])).length
  const missedCount = pageReport
    ? (pageReport.items || []).filter(i => !i.isCorrect).length
    : 0
  const nextLevelChapter = chapterSummaries[activeChapter.index + 1] || null

  return (
    <div className="smw-page">
      <TopNavBar
        activeRealm="maths"
        title={`Level ${activeChapter.levelNumber}: ${activeChapter.shortTitle} · Page ${pageNumber}`}
        subtitle={`Today: ${dailyCompletedCount}/${dailyTarget} Qs · No Timer · Show Working & Enter Answer`}
      />

      <main className="smw-worksheet-shell">
        {/* Sticky Top Worksheet Strip */}
        <div className="tp-card smw-ws-topbar">
          <div className="smw-ws-top-left">
            <button type="button" className="tp-btn-secondary" onClick={exitWorksheet}>
              &larr; Curriculum Ladder
            </button>
            <div>
              <h2>
                Level {activeChapter.levelNumber}: {activeChapter.title} — {activeRedoSubmission ? 'Parent Redo' : `Page ${pageNumber}`}
              </h2>
              <span className="smw-muted">
                {pageQuestions.length} questions · {totalPageMarks} marks · Show your working on the squared pad, then type your final answer
              </span>
            </div>
          </div>

          <div className="smw-ws-top-right">
            <div className="smw-token-preview">
              <span className="smw-chip-local">✍️ {drawnCountOnPage}/{pageQuestions.length} Working Drawn</span>
              <span className="smw-chip-ai">Level Mastery: {activeChapter.pct}% / {masteryThreshold}%</span>
            </div>
            <div className="smw-mini-daily">
              Today: <strong>{dailyCompletedCount}/{dailyTarget}</strong> Qs
            </div>
          </div>
        </div>

        {activeRedoSubmission?.parent_note && (
          <div className="smw-redo-inline-note">
            <strong>Parent Redo Note:</strong> &ldquo;{activeRedoSubmission.parent_note}&rdquo;
          </div>
        )}

        {/* Instant Local Evaluation Summary (after Submit) */}
        {pageReport && (
          <section className="tp-card smw-report-banner">
            <div className="smw-report-head">
              <div>
                <span className="tp-pill is-green">
                  Checked Instantly (Local Engine · Zero AI)
                </span>
                <h2>
                  Page Score: {pageReport.autoCorrect} / {pageReport.autoTotal} Correct ({pageReport.autoPercent}%)
                </h2>
              </div>
              <div className="smw-report-tokens">
                <span>Working Drawn: {pageReport.withWorkingCount}/{pageReport.autoTotal}</span>
                <span>{pageReport.submissionId ? '✓ Saved for Parent Review' : 'Local Only'}</span>
              </div>
            </div>
            <p className="smw-muted">
              Your full 5-question handwritten working sheet (including mental maths) has been stitched and saved for Parent Review in Admin.
            </p>

            {justMasteredChapterId === activeChapter.id && (
              <div className="smw-level-unlocked-box">
                <div>
                  <strong>🎉 Level {activeChapter.levelNumber} Mastered ({pageReport.updatedChapterPct}% ≥ {masteryThreshold}%) — Chapter Closed!</strong>
                  <p>
                    {nextLevelChapter
                      ? `This chapter is now locked so you don't repeat old material. Level ${nextLevelChapter.levelNumber} (${nextLevelChapter.shortTitle}) is now OPEN!`
                      : 'Incredible work! You have mastered and closed all 9 chapters of the Galore Park CE 13+ Maths curriculum!'}
                  </p>
                </div>
                {nextLevelChapter && (
                  <button
                    type="button"
                    className="tp-btn-primary"
                    onClick={() => openChapterPage(nextLevelChapter)}
                  >
                    Start Level {nextLevelChapter.levelNumber}: {nextLevelChapter.shortTitle} &rarr;
                  </button>
                )}
              </div>
            )}

            {syncWarning && <div className="stg-gemini-notice">{syncWarning}</div>}
          </section>
        )}

        {/* 5 Question Cards with Squared Stylus Writing Pad */}
        <section className="smw-questions-stack">
          {pageQuestions.map((q, idx) => {
            const isMental = (q.marks || 1) <= 1
            const isExpanded = expandedCanvasQids.has(q.id)
            const stepsOpen = expandedStepsQids.has(q.id)
            const strokes = strokesByQid[q.id] || []
            const graded = pageReport?.items?.find(i => i.questionId === q.id) || null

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
                      [{q.marks} {q.marks === 1 ? 'mark · Mental' : 'marks · Full Working'}] · Saved for Parent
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
                      ✍️ Show your working with your stylus pen ({strokes.filter(s => !s.isEraser).length} strokes)
                    </span>
                    <button
                      type="button"
                      className="smw-expand-btn"
                      onClick={() => toggleCanvasExpand(q.id)}
                    >
                      {isExpanded ? 'Shrink Grid' : 'Expand Grid Space'}
                    </button>
                  </div>
                  <WritingCanvas
                    paperMode="grid"
                    guideLines
                    compact
                    height={isExpanded ? 420 : 250}
                    placeholderText={
                      isMental
                        ? 'Jot down your mental method or quick working here (saved for Parent review)...'
                        : 'Show every step of your working neatly with your stylus pen (saved for Parent review)...'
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
                      placeholder="Enter final answer (e.g. 3/4, 42, 2.07)"
                      value={typedByQid[q.id] || ''}
                      onChange={(e) => setTypedByQid(prev => ({ ...prev, [q.id]: e.target.value }))}
                    />
                    {q.unit && <span className="smw-ans-unit">{q.unit}</span>}
                  </div>
                </div>

                {/* Instant Local Check + Worked Steps */}
                {graded && (
                  <div className={`smw-grade-panel ${graded.isCorrect ? 'is-full' : 'is-wrong'}`}>
                    <div className="smw-grade-top">
                      <strong>
                        {graded.isCorrect
                          ? `✓ Correct! (${q.answer}${q.unit ? ` ${q.unit}` : ''})`
                          : `✕ Not quite — Official Answer: ${q.answer}${q.unit ? ` ${q.unit}` : ''}`}
                      </strong>
                      <div className="smw-grade-meta">
                        <span className="smw-source-pill">
                          {graded.hasWorking ? '✍️ Working Recorded' : '⚠ No Working Drawn'}
                        </span>
                        <button
                          type="button"
                          className="stg-model-toggle"
                          onClick={() => toggleWorkedSteps(q.id)}
                        >
                          {stepsOpen ? 'Hide Worked Steps' : 'Show Worked Steps'}
                        </button>
                      </div>
                    </div>

                    {!graded.hasWorking && !isMental && (
                      <p className="smw-feedback-line">
                        Tip: Remember to show your method on the squared grid so your parent can check every step.
                      </p>
                    )}

                    {stepsOpen && (
                      <div className="smw-official-steps">
                        <strong>Official Method:</strong>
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

        {/* Bottom Action Bar */}
        <div className="tp-card smw-submit-footer">
          <div className="smw-footer-note">
            <strong>Digital-Analog Mode:</strong> Your final answers are checked instantly with zero AI cost, and all {pageQuestions.length} squared-grid workings are stitched into one sheet for Parent Review.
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
                  ? 'Saving Working Sheet...'
                  : `Check & Save Page (${pageQuestions.length} Questions)`}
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
                  onClick={handleNextStep}
                >
                  {justMasteredChapterId === activeChapter.id && nextLevelChapter
                    ? `Advance to Level ${nextLevelChapter.levelNumber} →`
                    : 'Next 5 Questions in Curriculum →'}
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
