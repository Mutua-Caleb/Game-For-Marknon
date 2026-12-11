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
import { useAdminPreviewMode } from '../utils/adminPreview'
import {
  DAILY_PAIR_REWARD_KSH,
  FOCUS_REWARD_KSH,
  saveDailySubjectsFromServer
} from '../utils/dailySubjects'
import TopNavBar from '../components/TopNavBar'
import WritingCanvas from '../components/WritingCanvas'
import { MathsVisualDiagram } from '../components/MathsVisualModels'
import { ObservatoryIcon } from '../components/RealmIcons'
import './StagingMathsWorksheetPage.css'

const PAGE_SIZE = 5
const DEFAULT_DAILY_QUOTA = 25
const DEFAULT_MASTERY_THRESHOLD = 80

const VALID_MATHS_WORDS = new Set([
  'rhombus', 'a rhombus', 'square', 'rectangle', 'triangle', 'parallelogram',
  'trapezium', 'kite', 'pentagon', 'hexagon', 'heptagon', 'octagon', 'nonagon',
  'decagon', 'circle', 'isosceles', 'equilateral', 'scalene', 'right',
  'acute', 'obtuse', 'reflex', 'even', 'odd', 'prime', 'true', 'false',
  'yes', 'no', 'north', 'south', 'east', 'west', 'clockwise', 'anticlockwise',
  'impossible', 'unlikely', 'evens', 'likely', 'certain'
])

function isPlausibleMathsAnswer(raw = '') {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return false
  if (VALID_MATHS_WORDS.has(trimmed.toLowerCase())) return true
  if (/\d/.test(trimmed)) return true
  if (/^[a-z0-9\s+\-−×*/^=().,:°%£$€]+$/i.test(trimmed) && /[=+\-*/]/.test(trimmed) && trimmed.length <= 24) {
    return true
  }
  return false
}

function readLearnerAccount() {
  try {
    return JSON.parse(localStorage.getItem('learnerAccount'))
  } catch {
    return null
  }
}

function getTodayIso() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function progressStorageKey(learnerKey) {
  return `wb-maths-curriculum-v3:${learnerKey}`
}

function dailyStorageKey(learnerKey) {
  return `wb-maths-daily-v3:${learnerKey}`
}

function readLocalCurriculumProgress(learnerKey) {
  try {
    const raw = localStorage.getItem(progressStorageKey(learnerKey))
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveLocalCurriculumProgress(learnerKey, map) {
  try {
    localStorage.setItem(progressStorageKey(learnerKey), JSON.stringify(map))
  } catch {
    // Ignore storage quota errors
  }
  return map
}

function readLocalDailyStats(learnerKey) {
  const today = getTodayIso()
  try {
    const raw = localStorage.getItem(dailyStorageKey(learnerKey))
    const parsed = raw ? JSON.parse(raw) : null
    if (parsed && parsed.date === today) return parsed
  } catch {
    // Fallback
  }
  return { date: today, completedCount: 0, pagesSubmitted: 0 }
}

function saveLocalDailyStats(learnerKey, stats) {
  try {
    localStorage.setItem(dailyStorageKey(learnerKey), JSON.stringify(stats))
  } catch {
    // Ignore
  }
  return stats
}

function StagingMathsWorksheetPage({ mode = 'staging' }) {
  const navigate = useNavigate()
  const { playSound } = useSound()
  const isAdminPreview = useAdminPreviewMode()
  const isStagingMode = mode === 'staging' || isAdminPreview

  const learnerAccount = useMemo(() => readLearnerAccount(), [])
  const learnerKey = !isStagingMode && learnerAccount?.id
    ? `learner_${learnerAccount.id}`
    : 'admin_staging'
  const learnerName = !isStagingMode && learnerAccount?.name
    ? learnerAccount.name
    : 'Admin Staging'

  const [progressMap, setProgressMap] = useState(() => readLocalCurriculumProgress(learnerKey))
  const [dailyStats, setDailyStats] = useState(() => readLocalDailyStats(learnerKey))
  const [serverTodayMathsDone, setServerTodayMathsDone] = useState(null)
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
  const [validationError, setValidationError] = useState('')
  const [syncWarning, setSyncWarning] = useState('')
  const [pageReport, setPageReport] = useState(null)
  const [justMasteredChapterId, setJustMasteredChapterId] = useState(null)
  const [canvasResetCounter, setCanvasResetCounter] = useState(0)

  const loadCurriculumMeta = useCallback(async () => {
    try {
      const [stateRes, redoRes] = await Promise.all([
        handwrittenApi.getCurriculumState(learnerKey).catch(() => null),
        handwrittenApi.getRedoQueue('maths', learnerKey).catch(() => null)
      ])
      if (stateRes) {
        if (stateRes.settings) {
          setSettings({
            mathsDailyQuota: Number(stateRes.settings.mathsDailyQuota) || DEFAULT_DAILY_QUOTA,
            masteryThresholdPct: Number(stateRes.settings.masteryThresholdPct) || DEFAULT_MASTERY_THRESHOLD
          })
        }
        if (stateRes.mathsChapterProgress && typeof stateRes.mathsChapterProgress === 'object') {
          setProgressMap(prev => {
            const merged = { ...prev }
            for (const [chId, serverRec] of Object.entries(stateRes.mathsChapterProgress)) {
              const localRec = merged[chId] || {}
              merged[chId] = {
                masteredIds: Array.from(new Set([...(localRec.masteredIds || []), ...(serverRec?.masteredIds || [])])),
                attemptedIds: Array.from(new Set([...(localRec.attemptedIds || []), ...(serverRec?.attemptedIds || [])])),
                updatedAt: Math.max(Number(localRec.updatedAt) || 0, Number(serverRec?.updatedAt) || 0)
              }
            }
            return saveLocalCurriculumProgress(learnerKey, merged)
          })
        }
        if (stateRes.todayWork && typeof stateRes.todayWork.mathsDone === 'number') {
          setServerTodayMathsDone(stateRes.todayWork.mathsDone)
        }
      }
      if (redoRes && Array.isArray(redoRes.redoItems)) {
        setRedoItems(redoRes.redoItems)
      }
    } catch {
      // Offline fallback uses cached state
    }
  }, [learnerKey])

  useEffect(() => {
    loadCurriculumMeta()
  }, [loadCurriculumMeta])

  const masteryThreshold = settings.masteryThresholdPct || DEFAULT_MASTERY_THRESHOLD
  const dailyTarget = settings.mathsDailyQuota || DEFAULT_DAILY_QUOTA

  // Guided 9-level curriculum with 80% Mastery Auto-Advancement:
  // - >= 80% correct -> MASTERED · CLOSED (auto-unlocks next level!)
  // - < 80% after trying all chapter Qs -> Active · Needs Parent Review & Redo (next level stays locked!)
  const chapterSummaries = useMemo(() => {
    const list = []
    let activeAssigned = false

    for (let i = 0; i < MATHS_CHAPTERS.length; i += 1) {
      const ch = MATHS_CHAPTERS[i]
      const qs = CE_MATHS_QUESTIONS.filter(q => q.chapterId === ch.id)
      const rec = progressMap[ch.id] || {}
      const masteredSet = new Set(rec.masteredIds || [])
      const attemptedSet = new Set([...(rec.attemptedIds || []), ...(rec.masteredIds || [])])
      const masteredCount = qs.filter(q => masteredSet.has(q.id)).length
      const attemptedCount = qs.filter(q => attemptedSet.has(q.id)).length
      const pct = qs.length > 0 ? Math.round((masteredCount / qs.length) * 100) : 0
      const isMasteredClosed = pct >= masteryThreshold
      const needsReviewRedo = !isMasteredClosed && attemptedCount >= qs.length

      let status = 'upcoming'
      if (isMasteredClosed) {
        status = 'mastered_closed'
      } else if (!activeAssigned) {
        status = 'active'
        activeAssigned = true
      } else {
        status = 'upcoming'
      }

      const canOpen = (isStagingMode && adminOverrideLocks) || status === 'active'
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
        attemptedCount,
        missedCount: Math.max(0, qs.length - masteredCount),
        pct,
        status, // 'mastered_closed' | 'active' | 'upcoming'
        isMasteredClosed,
        needsReviewRedo,
        canOpen,
        hasRedo
      })
    }
    return list
  }, [progressMap, masteryThreshold, isStagingMode, adminOverrideLocks, redoItems])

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

  const dailyCompletedCount = serverTodayMathsDone !== null
    ? Math.max(serverTodayMathsDone, dailyStats.completedCount || 0)
    : (dailyStats.completedCount || 0)
  const dailyComplete = dailyCompletedCount >= dailyTarget
  const dailyPct = Math.min(100, Math.round((dailyCompletedCount / Math.max(1, dailyTarget)) * 100))
  const dailyPagesTarget = Math.max(1, Math.ceil(dailyTarget / PAGE_SIZE))

  // Launch a sequential 5-question worksheet page from a chapter (unattempted first, then missed)
  const openChapterPage = (chapterSummary, specificQuestions = null, customPageNum = null, redoSub = null) => {
    const rec = progressMap[chapterSummary.id] || {}
    const masteredSet = new Set(rec.masteredIds || [])
    const attemptedSet = new Set([...(rec.attemptedIds || []), ...(rec.masteredIds || [])])
    let batch = specificQuestions
    let computedPageNum = customPageNum

    if (!batch) {
      const unattempted = chapterSummary.questions.filter(q => !attemptedSet.has(q.id))
      const missed = chapterSummary.questions.filter(q => !masteredSet.has(q.id))
      const source = unattempted.length > 0 ? unattempted : (missed.length > 0 ? missed : chapterSummary.questions)
      batch = source.slice(0, PAGE_SIZE)
      const donePages = Math.floor((chapterSummary.total - source.length) / PAGE_SIZE)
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
    setValidationError('')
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
    setValidationError('')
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
    setValidationError('')
    setSyncWarning('')

    // Strict Anti-Gibberish + Required Working check on Live student submissions
    if (!isStagingMode) {
      const missingWorking = []
      const badAnswers = []
      pageQuestions.forEach((q, idx) => {
        const strokes = strokesByQid[q.id] || []
        if (!hasInkStrokes(strokes)) {
          missingWorking.push(`Q${idx + 1}`)
        }
        if (!isPlausibleMathsAnswer(typedByQid[q.id] || '')) {
          badAnswers.push(`Q${idx + 1}`)
        }
      })

      if (missingWorking.length > 0 || badAnswers.length > 0) {
        const parts = []
        if (missingWorking.length > 0) {
          parts.push(`show your working with your stylus pen on ${missingWorking.join(', ')}`)
        }
        if (badAnswers.length > 0) {
          parts.push(`type a real maths answer (no blanks or random letters) for ${badAnswers.join(', ')}`)
        }
        setValidationError(`Before checking this page, please ${parts.join(' and ')}.`)
        playSound?.('wrong')
        return
      }
    }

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

    // 2. Stitch ALL 5 handwritten working pads into 1 crisp PNG for Parent Review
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

    // 3. Submit to backend (saves working PNG, updates Postgres chapter mastery & settles KSh reward!)
    setSubmitting(true)
    let savedSubmissionId = null
    let awardKsh = 0
    let justCompletedDaily = false
    let updatedTodayCount = dailyCompletedCount + pageQuestions.length

    try {
      const serverRes = await handwrittenApi.submitMaths({
        learnerId: learnerKey,
        learnerName,
        chapterId: activeChapter.id,
        chapterTitle: activeChapter.title,
        pageNumber,
        isStaging: isStagingMode,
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
      awardKsh = Number(serverRes.awardKsh) || 0

      if (serverRes.todayWork) {
        const prevDone = dailyCompletedCount
        updatedTodayCount = Number(serverRes.todayWork.mathsDone) || updatedTodayCount
        setServerTodayMathsDone(updatedTodayCount)
        if (prevDone < dailyTarget && updatedTodayCount >= dailyTarget) {
          justCompletedDaily = true
        }
      }

      if (serverRes.dailyFocus && learnerAccount?.id && !isStagingMode) {
        saveDailySubjectsFromServer(learnerAccount.id, serverRes.dailyFocus)
      }
    } catch (err) {
      if (err?.status === 400) {
        setValidationError(err.message || 'Please complete all working and valid answers before submitting.')
        setSubmitting(false)
        return
      }
      setSyncWarning(
        `Graded locally, but could not upload your working sheet right now (${err.message || 'offline'}).`
      )
    } finally {
      setSubmitting(false)
    }

    // 4. Update local chapter progress & check 80% Mastery Auto-Advance
    const wasAlreadyMastered = activeChapter.isMasteredClosed
    const newlyMasteredIds = evaluatedItems.filter(i => i.isCorrect).map(i => i.questionId)
    const attemptedIds = evaluatedItems.map(i => i.questionId)
    const nextMap = { ...progressMap }
    const prevRec = nextMap[activeChapter.id] || { masteredIds: [], attemptedIds: [] }
    const mergedMastered = Array.from(new Set([...(prevRec.masteredIds || []), ...newlyMasteredIds]))
    const mergedAttempted = Array.from(new Set([...(prevRec.attemptedIds || []), ...attemptedIds]))
    nextMap[activeChapter.id] = {
      masteredIds: mergedMastered,
      attemptedIds: mergedAttempted,
      updatedAt: Date.now()
    }
    setProgressMap(saveLocalCurriculumProgress(learnerKey, nextMap))

    const updatedChapterPct = activeChapter.total > 0
      ? Math.round((mergedMastered.length / activeChapter.total) * 100)
      : 0

    if (!wasAlreadyMastered && updatedChapterPct >= masteryThreshold) {
      setJustMasteredChapterId(activeChapter.id)
    }

    const todayLocal = readLocalDailyStats(learnerKey)
    setDailyStats(saveLocalDailyStats(learnerKey, {
      date: todayLocal.date,
      completedCount: Math.max((todayLocal.completedCount || 0) + pageQuestions.length, updatedTodayCount),
      pagesSubmitted: (todayLocal.pagesSubmitted || 0) + 1
    }))

    playSound?.(awardKsh > 0 ? 'focusBlockComplete' : autoPercent >= 80 ? 'correct' : 'click')

    setPageReport({
      submissionId: savedSubmissionId,
      autoCorrect,
      autoTotal,
      autoPercent,
      updatedChapterPct,
      chapterAttemptedAll: mergedAttempted.length >= activeChapter.total,
      awardKsh,
      justCompletedDaily,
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
    const fresh = readLocalCurriculumProgress(learnerKey)
    const rec = fresh[activeChapter.id] || { masteredIds: [], attemptedIds: [] }
    const masteredSet = new Set(rec.masteredIds || [])
    const attemptedSet = new Set([...(rec.attemptedIds || []), ...(rec.masteredIds || [])])
    const freshPct = activeChapter.total > 0
      ? Math.round((masteredSet.size / activeChapter.total) * 100)
      : 0

    // Auto-advance once >= 80% mastered!
    if (freshPct >= masteryThreshold && !(isStagingMode && adminOverrideLocks)) {
      const nextCh = chapterSummaries[activeChapter.index + 1]
      if (nextCh) {
        openChapterPage(nextCh)
      } else {
        exitWorksheet()
      }
      return
    }

    const unattempted = activeChapter.questions.filter(q => !attemptedSet.has(q.id))
    if (unattempted.length > 0) {
      openChapterPage(activeChapter, unattempted.slice(0, PAGE_SIZE), pageNumber + 1)
    } else {
      // Chapter attempted completely, still < 80% -> serve missed questions to redo!
      const missed = activeChapter.questions.filter(q => !masteredSet.has(q.id))
      if (missed.length > 0) {
        openChapterPage(activeChapter, missed.slice(0, PAGE_SIZE), pageNumber + 1)
      } else {
        exitWorksheet()
      }
    }
  }

  // =========================================================================
  // VIEW 1: GUIDED 9-LEVEL MATHS CURRICULUM ROADMAP
  // =========================================================================
  if (!activeChapter) {
    return (
      <div className="smw-page">
        <TopNavBar />

        <main className="smw-shell">
          {isStagingMode && (
            <div className="stg-banner-bar">
              <div>
                <span className="stg-pill">Admin Preview Mode</span>
                <strong>Maths Guided Curriculum</strong> — Changes tested here do not award learner KSh rewards.
              </div>
              <button type="button" className="tp-btn-secondary" onClick={() => navigate('/admin-dashboard')}>
                &larr; Back to Admin
              </button>
            </div>
          )}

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

          {/* Daily 25-Question Quota & Active Level Hero */}
          <section className="tp-card smw-hero">
            <div className="smw-hero-left">
              <div className="smw-badges">
                <span className="tp-pill is-blue">Galore Park CE 13+ Curriculum</span>
                <span className="tp-pill is-green">Show Working + Answer · No Timer</span>
                <span className="tp-pill is-amber">
                  {dailyTarget} Qs / Day · KSh {FOCUS_REWARD_KSH} Reward
                </span>
              </div>
              <h1>Guided 9-Level Maths Curriculum</h1>
              <p className="smw-muted">
                Work through each chapter neatly with your stylus pen on the squared pad and enter your final answer.
                Reach <strong>{masteryThreshold}% mastery</strong> to automatically close the chapter and unlock the next level!
                If a chapter finishes below {masteryThreshold}%, review your mistakes with your parent and redo missed questions until you pass.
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
                        : currentActiveChapter.needsReviewRedo
                          ? `Redo Missed Qs in Level ${currentActiveChapter.levelNumber} (${currentActiveChapter.pct}% / ${masteryThreshold}%)`
                          : `Continue Level ${currentActiveChapter.levelNumber}: ${currentActiveChapter.shortTitle} — Next 5 Qs`}
                    </span>
                    <ObservatoryIcon name="arrow-right" size={17} />
                  </button>
                )}
              </div>
            </div>

            <div className={`smw-daily-card ${dailyComplete ? 'is-complete' : ''}`}>
              <div className="smw-daily-top">
                <span>Today&apos;s Maths Goal</span>
                <strong>{dailyCompletedCount} / {dailyTarget} Qs</strong>
              </div>
              <div className="tp-progress-track smw-daily-track">
                <div
                  className="tp-progress-fill"
                  style={{ width: `${dailyPct}%`, background: dailyComplete ? '#16a34a' : undefined }}
                />
              </div>
              <div className="smw-daily-meta">
                <span>
                  {dailyComplete
                    ? `✓ Daily goal complete! (KSh ${FOCUS_REWARD_KSH} credited toward today's KSh ${DAILY_PAIR_REWARD_KSH} total)`
                    : `${Math.max(0, dailyTarget - dailyCompletedCount)} worked Qs left today (${dailyPagesTarget} pages × 5 Qs)`}
                </span>
                <span>Levels mastered &amp; closed: <strong>{masteredLevelsCount} / {MATHS_CHAPTERS.length}</strong></span>
                <span>Total unique Qs mastered: <strong>{totalMasteredAll} / {CE_MATHS_QUESTIONS.length}</strong></span>
              </div>
            </div>
          </section>

          {/* Guided Curriculum Roadmap */}
          <section className="smw-roadmap-head">
            <div>
              <h2>9-Level Curriculum Ladder ({masteryThreshold}% Auto-Advance)</h2>
              <p className="smw-muted">
                Score {masteryThreshold}%+ to close a chapter and unlock the next level automatically. Chapters below {masteryThreshold}% stay open for review &amp; redo.
              </p>
            </div>
            {isStagingMode && (
              <label className="smw-unlock-toggle">
                <input
                  type="checkbox"
                  checked={adminOverrideLocks}
                  onChange={(e) => setAdminOverrideLocks(e.target.checked)}
                />
                <span>Admin Preview: Override Level Locks</span>
              </label>
            )}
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
                    isUpcoming && !(isStagingMode && adminOverrideLocks) ? 'is-locked' : ''
                  ].join(' ')}
                  style={{ '--ch-accent': ch.accent }}
                >
                  <div className="smw-ch-num-col">
                    <span className="smw-ch-badge">Level {ch.levelNumber}</span>
                    {isActive && !ch.needsReviewRedo && <span className="smw-now-tag">▶ Active Level</span>}
                    {isActive && ch.needsReviewRedo && <span className="smw-redo-mini">Review &amp; Redo</span>}
                    {isMastered && <span className="smw-closed-tag">✓ Mastered · Closed</span>}
                    {isUpcoming && <span className="smw-lock-tag">🔒 Locked</span>}
                    {ch.hasRedo && <span className="smw-redo-mini">↺ Parent Redo</span>}
                  </div>

                  <div className="smw-ch-main">
                    <h3>{ch.title}</h3>
                    <p className="smw-ch-sub">{ch.subtitle}</p>
                    <div className="smw-ch-tags">
                      <span>{ch.total} Questions ({Math.ceil(ch.total / PAGE_SIZE)} pages)</span>
                      <span>Pass bar: {masteryThreshold}%</span>
                      {ch.needsReviewRedo && (
                        <span className="smw-tag-warn">
                          Below {masteryThreshold}% — review with parent &amp; redo {ch.missedCount} missed Qs
                        </span>
                      )}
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
                      {isMastered && !(isStagingMode && adminOverrideLocks)
                        ? `✓ Closed (${ch.pct}% ≥ ${masteryThreshold}%)`
                        : isUpcoming && !(isStagingMode && adminOverrideLocks)
                          ? `Score ${masteryThreshold}% in Level ${ch.levelNumber - 1}`
                          : isMastered
                            ? 'Admin Inspect Level →'
                            : ch.needsReviewRedo
                              ? 'Redo Missed Questions →'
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
  // VIEW 2: 5-QUESTION WORKSHEET (SQUARED STYLUS PAD + ANTI-GIBBERISH CHECK)
  // =========================================================================
  const totalPageMarks = pageQuestions.reduce((s, q) => s + (q.marks || 1), 0)
  const readyCountOnPage = pageQuestions.filter(q =>
    hasInkStrokes(strokesByQid[q.id]) && isPlausibleMathsAnswer(typedByQid[q.id] || '')
  ).length
  const missedCount = pageReport
    ? (pageReport.items || []).filter(i => !i.isCorrect).length
    : 0
  const nextLevelChapter = chapterSummaries[activeChapter.index + 1] || null

  return (
    <div className="smw-page">
      <TopNavBar />

      <main className="smw-worksheet-shell">
        {/* Sticky Top Worksheet Strip */}
        <div className="tp-card smw-ws-topbar">
          <div className="smw-ws-top-left">
            <button type="button" className="tp-btn-secondary" onClick={exitWorksheet}>
              &larr; Curriculum Ladder
            </button>
            <div>
              <h2>
                Level {activeChapter.levelNumber}: {activeChapter.shortTitle} — {activeRedoSubmission ? 'Parent Redo' : `Page ${pageNumber}`}
              </h2>
              <span className="smw-muted">
                {pageQuestions.length} questions · {totalPageMarks} marks · Show your working on the squared pad &amp; enter every final answer
              </span>
            </div>
          </div>

          <div className="smw-ws-top-right">
            <div className="smw-token-preview">
              <span className="smw-chip-local">✓ {readyCountOnPage}/{pageQuestions.length} Complete</span>
              <span className="smw-chip-ai">Chapter: {activeChapter.pct}% / {masteryThreshold}%</span>
            </div>
            <div className={`smw-mini-daily ${dailyComplete ? 'is-complete' : ''}`}>
              Today: <strong>{dailyCompletedCount}/{dailyTarget}</strong> Qs {dailyComplete ? '✓' : ''}
            </div>
          </div>
        </div>

        {activeRedoSubmission?.parent_note && (
          <div className="smw-redo-inline-note">
            <strong>Parent Redo Note:</strong> &ldquo;{activeRedoSubmission.parent_note}&rdquo;
          </div>
        )}

        {/* Instant Evaluation Summary (after Submit) */}
        {pageReport && (
          <section className="tp-card smw-report-banner">
            <div className="smw-report-head">
              <div>
                <span className="tp-pill is-green">
                  Checked Instantly · Working Sheet Saved for Parent
                </span>
                <h2>
                  Page Score: {pageReport.autoCorrect} / {pageReport.autoTotal} Correct ({pageReport.autoPercent}%)
                </h2>
              </div>
              <div className="smw-report-tokens">
                <span>Today: {dailyCompletedCount}/{dailyTarget} Qs</span>
                <span>Chapter Mastery: {pageReport.updatedChapterPct}%</span>
              </div>
            </div>

            {(pageReport.justCompletedDaily || pageReport.awardKsh > 0) && (
              <div className="smw-reward-celebration">
                <strong>
                  {pageReport.awardKsh > 0
                    ? `🎉 Daily Goal Complete! +KSh ${pageReport.awardKsh} added to your Reward Vault!`
                    : `🎉 Daily Maths Goal Complete (${dailyTarget}/${dailyTarget} worked Qs)! Finish all 3 of today's subjects to unlock KSh ${DAILY_PAIR_REWARD_KSH}!`}
                </strong>
              </div>
            )}

            {justMasteredChapterId === activeChapter.id && (
              <div className="smw-level-unlocked-box">
                <div>
                  <strong>🏆 Level {activeChapter.levelNumber} Mastered ({pageReport.updatedChapterPct}% ≥ {masteryThreshold}%) — Next Level Unlocked!</strong>
                  <p>
                    {nextLevelChapter
                      ? `Level ${activeChapter.levelNumber} is now closed so you keep advancing. Level ${nextLevelChapter.levelNumber} (${nextLevelChapter.shortTitle}) is OPEN!`
                      : 'Outstanding! You have mastered all 9 chapters of the Galore Park CE 13+ Maths curriculum!'}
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

            {pageReport.chapterAttemptedAll && pageReport.updatedChapterPct < masteryThreshold && (
              <div className="smw-below-bar-box">
                <strong>
                  Level {activeChapter.levelNumber} is at {pageReport.updatedChapterPct}% — needs {masteryThreshold}% to unlock Level {activeChapter.levelNumber + 1}
                </strong>
                <p>
                  This chapter stays open until you reach {masteryThreshold}%. Review your mistakes with your parent, then redo the missed questions!
                </p>
              </div>
            )}

            {syncWarning && <div className="stg-gemini-notice">{syncWarning}</div>}
          </section>
        )}

        {/* 5 Question Cards with Squared Stylus Writing Pad */}
        <section className="smw-questions-stack">
          {pageQuestions.map((q, idx) => {
            const isExpanded = expandedCanvasQids.has(q.id)
            const stepsOpen = expandedStepsQids.has(q.id)
            const strokes = strokesByQid[q.id] || []
            const hasInk = hasInkStrokes(strokes)
            const hasAnswer = isPlausibleMathsAnswer(typedByQid[q.id] || '')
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
                    <span className={`smw-ready-pill ${hasInk && hasAnswer ? 'is-ready' : 'is-pending'}`}>
                      {hasInk && hasAnswer
                        ? '✓ Working + Answer Ready'
                        : !hasInk && !hasAnswer
                          ? 'Needs working & answer'
                          : !hasInk
                            ? 'Draw working on pad'
                            : 'Enter valid answer'}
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
                    placeholderText="Show your steps neatly here with your stylus pen (required before submitting)..."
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
                          {graded.hasWorking ? '✍️ Working Saved' : '⚠ No Working Drawn'}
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

        {validationError && <div className="stg-error-banner">{validationError}</div>}

        {/* Bottom Action Bar */}
        <div className="tp-card smw-submit-footer">
          <div className="smw-footer-note">
            <strong>{readyCountOnPage} / {pageQuestions.length} questions ready:</strong> Every question needs working on the squared pad plus a real final answer to count toward your daily {dailyTarget}-question goal.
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
                    Redo {missedCount} Missed Question{missedCount === 1 ? '' : 's'}
                  </button>
                )}
                <button
                  type="button"
                  className="tp-btn-primary smw-submit-btn"
                  onClick={handleNextStep}
                >
                  {justMasteredChapterId === activeChapter.id && nextLevelChapter
                    ? `Advance to Level ${nextLevelChapter.levelNumber} →`
                    : 'Next 5 Questions →'}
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
