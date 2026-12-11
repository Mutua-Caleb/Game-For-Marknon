import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSound } from '../context/SoundContext'
import { handwrittenApi } from '../utils/api'
import {
  STAGING_ENGLISH_PASSAGES,
  TOTAL_STAGING_COMPREHENSION_COUNT,
  TOTAL_STAGING_VOCAB_COUNT,
  getStagingPassageProgress,
  readStagingEnglishProgress,
  updateStagingPassageProgress
} from '../data/stagingEnglishPassages'
import {
  hasInkStrokes,
  stitchQuestionCanvases
} from '../utils/canvasStitcher'
import {
  getRankedEnglishVoices,
  speakTextNeural,
  stopNeuralSpeech
} from '../utils/neuralVoice'
import TopNavBar from '../components/TopNavBar'
import WritingCanvas from '../components/WritingCanvas'
import { ObservatoryIcon } from '../components/RealmIcons'
import './ReadingStudioPage.css'
import './StagingEnglishStudioPage.css'

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩']
const SPEED_OPTIONS = [
  { label: '0.80× Slow', value: 0.8 },
  { label: '0.92× Natural', value: 0.92 },
  { label: '1.00× Normal', value: 1.0 }
]

const DEFAULT_ENGLISH_DAILY_QUOTA = 25
const DEFAULT_MASTERY_THRESHOLD = 80
const ENGLISH_DAILY_KEY = 'wb-staging-english-daily-v2'

function getTodayIso() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function readEnglishDailyStats() {
  const today = getTodayIso()
  try {
    const raw = localStorage.getItem(ENGLISH_DAILY_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    if (parsed && parsed.date === today) return parsed
  } catch {
    // Fallback
  }
  return { date: today, completedItemIds: [], sheetsSubmitted: 0 }
}

function saveEnglishDailyStats(stats) {
  try {
    localStorage.setItem(ENGLISH_DAILY_KEY, JSON.stringify(stats))
  } catch {
    // Ignore storage quota errors
  }
  return stats
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildParagraphSegments(text, paragraphVocab) {
  if (!paragraphVocab.length) return [{ type: 'text', value: text }]
  const formToVocab = new Map()
  const patterns = []
  for (const v of paragraphVocab) {
    for (const form of v.matchForms || [v.word]) {
      formToVocab.set(form.toLowerCase(), v)
      patterns.push(escapeRegExp(form))
    }
  }
  const regex = new RegExp(`\\b(${patterns.join('|')})\\b`, 'gi')
  const segments = []
  let lastIndex = 0
  let match
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) })
    }
    const matchedText = match[0]
    const vocabItem = formToVocab.get(matchedText.toLowerCase())
    if (vocabItem) {
      segments.push({ type: 'vocab', value: matchedText, vocab: vocabItem })
    } else {
      segments.push({ type: 'text', value: matchedText })
    }
    lastIndex = match.index + matchedText.length
  }
  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) })
  }
  return segments
}

function StagingEnglishStudioPage() {
  const navigate = useNavigate()
  const { playSound } = useSound()

  const [progressMap, setProgressMap] = useState(() => readStagingEnglishProgress())
  const [dailyStats, setDailyStats] = useState(() => readEnglishDailyStats())
  const [settings, setSettings] = useState({
    englishDailyQuota: DEFAULT_ENGLISH_DAILY_QUOTA,
    masteryThresholdPct: DEFAULT_MASTERY_THRESHOLD
  })
  const [redoItems, setRedoItems] = useState([])
  const [approvedItems, setApprovedItems] = useState([])
  const [adminOverrideLocks, setAdminOverrideLocks] = useState(false)

  const [activePassageId, setActivePassageId] = useState(null)
  const [activeRedoSubmission, setActiveRedoSubmission] = useState(null)
  const [stage, setStage] = useState('read') // 'read' | 'vocab-write' | 'comprehension'
  const [fontScale, setFontScale] = useState('normal')

  // Stage 1: Illuminated Reader state
  const [activeVocabId, setActiveVocabId] = useState(null)
  const [seenParagraphs, setSeenParagraphs] = useState(() => new Set())
  const [speakingTag, setSpeakingTag] = useState(null)

  // Neural UK voice controls
  const [voices, setVoices] = useState(() => getRankedEnglishVoices())
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('')
  const [speechRate, setSpeechRate] = useState(0.92)

  // Stage 2: Listen & Write Vocabulary (Stylus Pen — Both Directions)
  const [vocabStrokes, setVocabStrokes] = useState({})
  const [peekingVocabId, setPeekingVocabId] = useState(null)
  const [vocabSubmitting, setVocabSubmitting] = useState(false)
  const [vocabSubmittedSheet, setVocabSubmittedSheet] = useState(null)
  const [vocabSelfCheck, setVocabSelfCheck] = useState({}) // { [vocabId]: true | false }
  const [vocabSyncNote, setVocabSyncNote] = useState('')
  const [vocabResetCounter, setVocabResetCounter] = useState(0)

  // Stage 3: Handwritten Comprehension (Stylus Pen on Wide Ruled Paper)
  const [compStrokes, setCompStrokes] = useState({})
  const [expandedCompIds, setExpandedCompIds] = useState(() => new Set())
  const [showPassagePane, setShowPassagePane] = useState(true)
  const [compSubmitting, setCompSubmitting] = useState(false)
  const [compSubmittedSheet, setCompSubmittedSheet] = useState(null)
  const [compSelfCheck, setCompSelfCheck] = useState({}) // { [qId]: true | false }
  const [compSyncNote, setCompSyncNote] = useState('')
  const [compResetCounter, setCompResetCounter] = useState(0)

  const paragraphRefs = useRef({})
  const compParaRefs = useRef({})
  const peekTimerRef = useRef(null)

  const loadCurriculumMeta = useCallback(async () => {
    try {
      const [cfg, redoRes] = await Promise.all([
        handwrittenApi.getSettings().catch(() => null),
        handwrittenApi.getRedoQueue('english').catch(() => null)
      ])
      if (cfg) {
        setSettings({
          englishDailyQuota: Number(cfg.englishDailyQuota) || DEFAULT_ENGLISH_DAILY_QUOTA,
          masteryThresholdPct: Number(cfg.masteryThresholdPct) || DEFAULT_MASTERY_THRESHOLD
        })
      }
      if (redoRes) {
        if (Array.isArray(redoRes.redoItems)) setRedoItems(redoRes.redoItems)
        if (Array.isArray(redoRes.approvedItems)) setApprovedItems(redoRes.approvedItems)
      }
    } catch {
      // Offline fallback uses default settings
    }
  }, [])

  useEffect(() => {
    loadCurriculumMeta()
  }, [loadCurriculumMeta])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return undefined
    const refresh = () => {
      const ranked = getRankedEnglishVoices()
      setVoices(ranked)
      if (!selectedVoiceURI && ranked.length > 0) {
        setSelectedVoiceURI(ranked[0].voiceURI)
      }
    }
    refresh()
    window.speechSynthesis.onvoiceschanged = refresh
    return () => {
      stopNeuralSpeech()
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current)
    }
  }, [selectedVoiceURI])

  const masteryThreshold = settings.masteryThresholdPct || DEFAULT_MASTERY_THRESHOLD
  const dailyQuota = settings.englishDailyQuota || DEFAULT_ENGLISH_DAILY_QUOTA

  // Guided 10-Level English Curriculum with 80% Mastery Lock-Out:
  // Once a passage reaches >= 80% combined mastery (Vocab + Comprehension or Parent Approval),
  // it locks as MASTERED · CLOSED and unlocks the next classic passage!
  const levelSummaries = useMemo(() => {
    const list = []
    let activeAssigned = false

    for (let i = 0; i < STAGING_ENGLISH_PASSAGES.length; i += 1) {
      const passage = STAGING_ENGLISH_PASSAGES[i]
      const rec = getStagingPassageProgress(progressMap, passage.id)
      const totalItems = passage.vocab.length + passage.comprehension.length

      const vocabCorrect = Number(rec.vocabSelfCheckedCorrect) || 0
      const compCorrect = Number(rec.compSelfCheckedCorrect) || 0
      const localPct = totalItems > 0 ? Math.round(((vocabCorrect + compCorrect) / totalItems) * 100) : 0

      // Check Parent approval records from server
      const passageApprovals = approvedItems.filter(a => a.reference_id === passage.id)
      const hasParentVocabApproved = passageApprovals.some(a => a.stage_type === 'vocab')
      const hasParentCompApproved = passageApprovals.some(a => a.stage_type === 'comprehension')
      const bestParentPct = passageApprovals.reduce((m, a) => Math.max(m, Number(a.parent_percent) || 0), 0)
      const parentApprovedLevel = (hasParentVocabApproved && hasParentCompApproved) || bestParentPct >= masteryThreshold

      const hasRedo = redoItems.some(r => r.reference_id === passage.id)
      const effectivePct = parentApprovedLevel ? Math.max(localPct, bestParentPct || 100) : localPct
      const isMasteredClosed = !hasRedo && (
        parentApprovedLevel ||
        (Boolean(rec.vocabHandwrittenSubmitted) && Boolean(rec.compHandwrittenSubmitted) && localPct >= masteryThreshold)
      )

      let status = 'upcoming'
      if (isMasteredClosed) {
        status = 'mastered_closed'
      } else if (!activeAssigned) {
        status = 'active'
        activeAssigned = true
      } else {
        status = 'upcoming'
      }

      const canOpen = adminOverrideLocks || status === 'active' || hasRedo

      list.push({
        passage,
        levelNumber: i + 1,
        index: i,
        rec,
        vocabCorrect,
        compCorrect,
        totalItems,
        pct: effectivePct,
        parentApprovedLevel,
        hasRedo,
        status, // 'mastered_closed' | 'active' | 'upcoming'
        isMasteredClosed,
        canOpen
      })
    }
    return list
  }, [progressMap, approvedItems, redoItems, masteryThreshold, adminOverrideLocks])

  const currentActiveLevel = useMemo(
    () => levelSummaries.find(l => l.status === 'active') || levelSummaries[levelSummaries.length - 1],
    [levelSummaries]
  )

  const activeLevel = useMemo(
    () => levelSummaries.find(l => l.passage.id === activePassageId) || null,
    [levelSummaries, activePassageId]
  )
  const activePassage = activeLevel?.passage || null
  const activeRecord = activeLevel?.rec || null

  const vocabNumberMap = useMemo(() => {
    const map = new Map()
    if (activePassage) {
      activePassage.vocab.forEach((v, idx) => map.set(v.id, idx))
    }
    return map
  }, [activePassage])

  const speak = useCallback((text, tag) => {
    stopNeuralSpeech()
    setSpeakingTag(tag)
    speakTextNeural(text, {
      voiceURI: selectedVoiceURI,
      rate: speechRate,
      onEnd: () => setSpeakingTag(prev => (prev === tag ? null : prev))
    })
  }, [selectedVoiceURI, speechRate])

  const stopAudio = useCallback(() => {
    stopNeuralSpeech()
    setSpeakingTag(null)
  }, [])

  // Track seen paragraphs as learner scrolls in Stage 1
  useEffect(() => {
    if (!activePassage || stage !== 'read') return undefined
    const nodes = Object.values(paragraphRefs.current).filter(Boolean)
    if (!nodes.length || typeof IntersectionObserver === 'undefined') return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        setSeenParagraphs(prev => {
          let changed = false
          const next = new Set(prev)
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const idx = Number(entry.target.dataset.paraIndex)
              if (Number.isFinite(idx) && !next.has(idx)) {
                next.add(idx)
                changed = true
              }
            }
          }
          return changed ? next : prev
        })
      },
      { threshold: 0.35 }
    )

    nodes.forEach(n => observer.observe(n))
    return () => observer.disconnect()
  }, [activePassage, stage])

  const openPassage = (passage, initialStage = 'read', redoSub = null) => {
    stopAudio()
    setActivePassageId(passage.id)
    setActiveRedoSubmission(redoSub)
    setStage(initialStage)
    setActiveVocabId(passage.vocab[0]?.id || null)
    setSeenParagraphs(new Set([0]))

    setVocabStrokes({})
    setPeekingVocabId(null)
    setVocabSubmittedSheet(null)
    setVocabSelfCheck({})
    setVocabSyncNote('')
    setVocabResetCounter(c => c + 1)

    setCompStrokes({})
    setExpandedCompIds(new Set())
    setCompSubmittedSheet(null)
    setCompSelfCheck({})
    setCompSyncNote('')
    setCompResetCounter(c => c + 1)

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openRedoSubmission = (redoSub) => {
    const passage = STAGING_ENGLISH_PASSAGES.find(p => p.id === redoSub.reference_id)
    if (!passage) return
    const targetStage = redoSub.stage_type === 'vocab' ? 'vocab-write' : 'comprehension'
    openPassage(passage, targetStage, redoSub)
  }

  const exitPassage = () => {
    stopAudio()
    setActivePassageId(null)
    setActiveRedoSubmission(null)
    setStage('read')
    loadCurriculumMeta()
  }

  const handleInspectVocab = (vocabItem) => {
    setActiveVocabId(vocabItem.id)
    if (!activePassage) return
    const next = updateStagingPassageProgress(activePassage.id, prev => {
      const explored = new Set(prev.exploredVocabIds || [])
      explored.add(vocabItem.id)
      return { ...prev, exploredVocabIds: Array.from(explored) }
    })
    setProgressMap(next)
  }

  const handleSpeakVocab = (vocabItem) => {
    handleInspectVocab(vocabItem)
    speak(`${vocabItem.word}. ${vocabItem.simpleDefinition}`, `vocab:${vocabItem.id}`)
  }

  const handleSpeakParagraph = (pIdx, text) => {
    const tag = `para:${pIdx}`
    if (speakingTag === tag) {
      stopAudio()
      return
    }
    speak(text, tag)
  }

  const handleCompleteReading = (targetStage = 'vocab-write') => {
    if (!activePassage) return
    stopAudio()
    const next = updateStagingPassageProgress(activePassage.id, prev => ({
      ...prev,
      hasReadPassage: true
    }))
    setProgressMap(next)
    setStage(targetStage)
    playSound?.('click')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const switchStage = (targetStage) => {
    if (!activePassage) return
    stopAudio()
    if (targetStage !== 'read' && !activeRecord?.hasReadPassage) {
      const next = updateStagingPassageProgress(activePassage.id, prev => ({
        ...prev,
        hasReadPassage: true
      }))
      setProgressMap(next)
    }
    setStage(targetStage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleQuickPeek = (vocabId) => {
    setPeekingVocabId(vocabId)
    if (peekTimerRef.current) clearTimeout(peekTimerRef.current)
    peekTimerRef.current = setTimeout(() => setPeekingVocabId(null), 3500)
  }

  const recordDailyEnglishItems = (itemIds) => {
    const today = readEnglishDailyStats()
    const merged = Array.from(new Set([...today.completedItemIds, ...itemIds]))
    setDailyStats(saveEnglishDailyStats({
      date: today.date,
      completedItemIds: merged,
      sheetsSubmitted: today.sheetsSubmitted + 1
    }))
  }

  // =========================================================================
  // STAGE 2: SUBMIT ALL 10 HANDWRITTEN VOCAB ITEMS (BOTH DIRECTIONS)
  // =========================================================================
  const handleSubmitVocabSheet = async () => {
    if (!activePassage || vocabSubmitting) return
    setVocabSyncNote('')

    const items = activePassage.vocab.map((v, idx) => {
      const direction = idx < 5 ? 'def_to_word' : 'word_to_def'
      const strokes = vocabStrokes[v.id] || []
      const hasInk = hasInkStrokes(strokes)
      return {
        id: v.id,
        index: idx + 1,
        direction,
        directionLabel: direction === 'def_to_word' ? 'Hear Definition → Write Word' : 'Hear Word → Write Meaning',
        word: v.word,
        pos: v.pos,
        simpleDefinition: v.simpleDefinition,
        plainClues: v.plainClues || [],
        hasWorking: hasInk,
        strokeCount: strokes.filter(s => !s.isEraser).length
      }
    })

    const writtenItems = items.filter(i => i.hasWorking)
    if (writtenItems.length === 0) {
      setVocabSyncNote('Write at least one vocabulary answer with your stylus pen before submitting.')
      return
    }

    // Stitch all 10 handwritten vocab answers into 1 crisp PNG for Parent Review
    const stripItems = items.map((item) => ({
      label: `V${item.index}`,
      headerText: item.direction === 'def_to_word'
        ? `[Hear Def → Write Word] Expected: "${item.word}" · Def: ${item.simpleDefinition}`
        : `[Hear Word → Write Meaning] Word: "${item.word}" · Key: ${item.simpleDefinition}`,
      strokes: vocabStrokes[item.id] || [],
      emptyNote: 'No handwritten answer written for this word.'
    }))
    const sheetImage = stitchQuestionCanvases(stripItems, { includeEmpty: true, maxWidth: 940 })

    // Default self-check pre-selects written items so student can toggle any mistakes honestly
    const initialCheck = {}
    items.forEach(item => {
      initialCheck[item.id] = item.hasWorking
    })
    setVocabSelfCheck(initialCheck)

    const initialCorrectCount = Object.values(initialCheck).filter(Boolean).length

    // Update progress & daily quota immediately
    const nextProgress = updateStagingPassageProgress(activePassage.id, prev => ({
      ...prev,
      vocabHandwrittenSubmitted: true,
      vocabSelfCheckedCorrect: Math.max(prev.vocabSelfCheckedCorrect || 0, initialCorrectCount),
      recalledVocabIds: items.filter(i => i.hasWorking).map(i => i.id)
    }))
    setProgressMap(nextProgress)
    recordDailyEnglishItems(writtenItems.map(i => `v:${activePassage.id}:${i.id}`))
    playSound?.('correct')

    setVocabSubmitting(true)
    let savedId = null
    try {
      const learnerRaw = localStorage.getItem('learnerAccount')
      const learner = learnerRaw ? JSON.parse(learnerRaw) : null

      const res = await handwrittenApi.submitEnglish({
        learnerId: learner?.id ? `learner_${learner.id}` : 'admin_staging',
        learnerName: learner?.name ? `${learner.name} (Staging)` : 'Admin Staging',
        passageId: activePassage.id,
        passageTitle: activePassage.title,
        stageType: 'vocab',
        items,
        sheetImage,
        selfCheckedCount: initialCorrectCount,
        isStaging: true
      })
      savedId = res.submissionId
    } catch (err) {
      setVocabSyncNote(`Answer Key unlocked locally, but upload to Parent Review failed (${err.message || 'offline'}).`)
    } finally {
      setVocabSubmitting(false)
    }

    setVocabSubmittedSheet({
      submissionId: savedId,
      writtenCount: writtenItems.length,
      total: items.length
    })
  }

  const toggleVocabSelfCheck = (vocabId) => {
    if (!activePassage) return
    setVocabSelfCheck(prev => {
      const next = { ...prev, [vocabId]: !prev[vocabId] }
      const correctCount = Object.values(next).filter(Boolean).length
      const updated = updateStagingPassageProgress(activePassage.id, rec => ({
        ...rec,
        vocabHandwrittenSubmitted: true,
        vocabSelfCheckedCorrect: correctCount
      }))
      setProgressMap(updated)
      return next
    })
  }

  // =========================================================================
  // STAGE 3: SUBMIT ALL 6 HANDWRITTEN COMPREHENSION ANSWERS (WIDE RULED PAPER)
  // =========================================================================
  const toggleCompExpand = (qId) => {
    setExpandedCompIds(prev => {
      const next = new Set(prev)
      if (next.has(qId)) next.delete(qId)
      else next.add(qId)
      return next
    })
  }

  const handleSubmitCompSheet = async () => {
    if (!activePassage || compSubmitting) return
    setCompSyncNote('')

    const items = activePassage.comprehension.map((q, idx) => {
      const strokes = compStrokes[q.id] || []
      const hasInk = hasInkStrokes(strokes)
      return {
        questionId: q.id,
        index: idx + 1,
        question: q.question,
        skill: q.skill,
        paragraphRef: q.paragraphRef,
        maxMarks: q.maxMarks,
        markScheme: q.markScheme,
        modelAnswer: q.modelAnswer,
        hasWorking: hasInk,
        strokeCount: strokes.filter(s => !s.isEraser).length
      }
    })

    const writtenItems = items.filter(i => i.hasWorking)
    if (writtenItems.length === 0) {
      setCompSyncNote('Write at least one comprehension answer with your stylus pen before submitting.')
      return
    }

    const stripItems = items.map((item) => ({
      label: `Q${item.index}`,
      headerText: `[${item.skill} · ${item.maxMarks}m · ${item.paragraphRef}] ${item.question.slice(0, 110)}`,
      strokes: compStrokes[item.questionId] || [],
      emptyNote: 'No handwritten answer written for this question.'
    }))
    const sheetImage = stitchQuestionCanvases(stripItems, { includeEmpty: true, maxWidth: 940 })

    const initialCheck = {}
    items.forEach(item => {
      initialCheck[item.questionId] = item.hasWorking
    })
    setCompSelfCheck(initialCheck)
    const initialCorrectCount = Object.values(initialCheck).filter(Boolean).length

    const nextProgress = updateStagingPassageProgress(activePassage.id, prev => ({
      ...prev,
      comprehensionSubmitted: true,
      compHandwrittenSubmitted: true,
      compSelfCheckedCorrect: Math.max(prev.compSelfCheckedCorrect || 0, initialCorrectCount)
    }))
    setProgressMap(nextProgress)
    recordDailyEnglishItems(writtenItems.map(i => `c:${activePassage.id}:${i.questionId}`))
    playSound?.('correct')

    setCompSubmitting(true)
    let savedId = null
    try {
      const learnerRaw = localStorage.getItem('learnerAccount')
      const learner = learnerRaw ? JSON.parse(learnerRaw) : null

      const res = await handwrittenApi.submitEnglish({
        learnerId: learner?.id ? `learner_${learner.id}` : 'admin_staging',
        learnerName: learner?.name ? `${learner.name} (Staging)` : 'Admin Staging',
        passageId: activePassage.id,
        passageTitle: activePassage.title,
        stageType: 'comprehension',
        items,
        sheetImage,
        selfCheckedCount: initialCorrectCount,
        isStaging: true
      })
      savedId = res.submissionId
    } catch (err) {
      setCompSyncNote(`Model answers unlocked locally, but upload to Parent Review failed (${err.message || 'offline'}).`)
    } finally {
      setCompSubmitting(false)
    }

    setCompSubmittedSheet({
      submissionId: savedId,
      writtenCount: writtenItems.length,
      total: items.length
    })
  }

  const toggleCompSelfCheck = (qId) => {
    if (!activePassage) return
    setCompSelfCheck(prev => {
      const next = { ...prev, [qId]: !prev[qId] }
      const correctCount = Object.values(next).filter(Boolean).length
      const updated = updateStagingPassageProgress(activePassage.id, rec => ({
        ...rec,
        comprehensionSubmitted: true,
        compHandwrittenSubmitted: true,
        compSelfCheckedCorrect: correctCount
      }))
      setProgressMap(updated)
      return next
    })
  }

  // Render fancy margin vocabulary card (preserved from ReadingStudioPage)
  const renderMarginCard = (vocabItem) => {
    const numIdx = vocabNumberMap.get(vocabItem.id) ?? 0
    const isActive = activeVocabId === vocabItem.id
    const isExplored = (activeRecord?.exploredVocabIds || []).includes(vocabItem.id)
    const isSpeaking = speakingTag === `vocab:${vocabItem.id}`

    return (
      <article
        key={vocabItem.id}
        className={`eng-margin-card ${isActive ? 'is-active' : ''} ${isExplored ? 'is-explored' : ''}`}
        onClick={() => handleInspectVocab(vocabItem)}
        onMouseEnter={() => setActiveVocabId(vocabItem.id)}
      >
        <div className="eng-margin-card-top">
          <span className="eng-margin-num">{CIRCLED_NUMS[numIdx]}</span>
          <div className="eng-margin-title-block">
            <strong className="eng-margin-word">{vocabItem.word}</strong>
            <span className="eng-margin-meta">
              {vocabItem.pos} · <em>{vocabItem.phonetic}</em>
            </span>
          </div>
          <button
            type="button"
            className={`eng-audio-btn ${isSpeaking ? 'is-speaking' : ''}`}
            onClick={(e) => {
              e.stopPropagation()
              handleSpeakVocab(vocabItem)
            }}
            title={`Pronounce & hear meaning of ${vocabItem.word}`}
          >
            {isSpeaking ? '■' : '🔊'}
          </button>
        </div>

        <p className="eng-margin-def">{vocabItem.simpleDefinition}</p>

        {vocabItem.plainClues?.length > 0 && (
          <div className="eng-margin-clues">
            {vocabItem.plainClues.map((clue, i) => (
              <span key={i} className="eng-clue-chip">{clue}</span>
            ))}
          </div>
        )}

        <p className="eng-margin-example">
          <strong>Everyday use:</strong> {vocabItem.everydaySentence}
        </p>
      </article>
    )
  }

  const dailyDoneCount = dailyStats.completedItemIds.length
  const dailyPct = Math.min(100, Math.round((dailyDoneCount / Math.max(1, dailyQuota)) * 100))
  const masteredLevelsCount = levelSummaries.filter(l => l.isMasteredClosed).length

  // =========================================================================
  // VIEW 1: GUIDED 10-LEVEL ENGLISH CURRICULUM (80% MASTERY LOCK-OUT · NO AI)
  // =========================================================================
  if (!activePassage) {
    return (
      <div className="eng-studio-page">
        <TopNavBar
          activeRealm="english"
          title="English Studio · Digital-Analog Curriculum (Staging)"
          subtitle={`10 Public Domain Classics (UK Year 7–8) · Stylus Pen · ${dailyQuota} Items/Day · ${masteryThreshold}% Mastery Lock-Out`}
        />

        <main className="eng-library-shell">
          <div className="stg-banner-bar">
            <div>
              <span className="stg-pill">Admin Staging Preview · Hidden From Learners</span>
              <strong>Digital-Analog English Curriculum (Zero AI · Stylus Pen)</strong> — 10 witty Project Gutenberg public-domain classics (8 paragraphs each), fancy illuminated margin vocabulary, stylus-written Audio Vocab (both directions), and stylus-written Comprehension saved for Parent Review.
            </div>
            <button type="button" className="tp-btn-secondary" onClick={() => navigate('/admin-dashboard')}>
              &larr; Back to Admin
            </button>
          </div>

          {/* Parent Sent Back to Redo Banner */}
          {redoItems.length > 0 && (
            <section className="tp-card stg-redo-banner">
              <div>
                <span className="stg-redo-pill">Sent Back by Parent to Redo</span>
                <h2>{redoItems.length} English Sheet{redoItems.length === 1 ? '' : 's'} Waiting for Rewrite</h2>
              </div>
              <div className="stg-redo-list">
                {redoItems.slice(0, 4).map((item) => (
                  <div key={item.id} className="stg-redo-row">
                    <div>
                      <strong>{item.title}</strong>
                      {item.parent_note && (
                        <p className="stg-redo-note">Parent note: &ldquo;{item.parent_note}&rdquo;</p>
                      )}
                    </div>
                    <button
                      type="button"
                      className="tp-btn-primary"
                      onClick={() => openRedoSubmission(item)}
                    >
                      Open to Redo &rarr;
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Hero & Daily Quota */}
          <section className="eng-hero-card tp-card">
            <div className="eng-hero-copy">
              <div className="eng-hero-badges">
                <span className="tp-pill is-blue">UK Year 7–8 · Age 12–13</span>
                <span className="tp-pill is-green">Zero AI · Paper &amp; Pen on Screen</span>
                <span className="tp-pill is-amber">{dailyQuota} Handwritten Items / Day · No Timer</span>
              </div>
              <h1>10-Level Classic Literature Curriculum</h1>
              <p className="eng-hero-lead">
                Authentic public-domain comedy and adventure excerpts (Jerome, Saki, Wilde, Grahame, Nesbit, Carroll,
                Dickens, Twain, Conan Doyle &amp; O. Henry). Complete each passage with your stylus pen — once a level reaches{' '}
                <strong>{masteryThreshold}% mastery</strong>, it closes automatically and unlocks the next classic!
              </p>

              <div className="eng-method-strip">
                <div className="eng-method-step">
                  <span className="eng-step-badge">1</span>
                  <div>
                    <strong>Read &amp; Explore</strong>
                    <span>8 paragraphs with illuminated margin definitions</span>
                  </div>
                </div>
                <div className="eng-method-step">
                  <span className="eng-step-badge">2</span>
                  <div>
                    <strong>Listen &amp; Write Vocab (Pen)</strong>
                    <span>5 Hear Def → Write Word + 5 Hear Word → Write Meaning</span>
                  </div>
                </div>
                <div className="eng-method-step">
                  <span className="eng-step-badge">3</span>
                  <div>
                    <strong>Write Comprehension (Pen)</strong>
                    <span>6 ruled-paper answers saved for Parent Review + Model Key</span>
                  </div>
                </div>
              </div>

              {currentActiveLevel && (
                <div style={{ marginTop: '14px' }}>
                  <button
                    type="button"
                    className="tp-btn-primary"
                    onClick={() => openPassage(currentActiveLevel.passage)}
                  >
                    <span>
                      {currentActiveLevel.isMasteredClosed
                        ? 'All 10 Classic Levels Mastered!'
                        : `Continue Level ${currentActiveLevel.levelNumber}: ${currentActiveLevel.passage.title}`}
                    </span>
                    <ObservatoryIcon name="arrow-right" size={16} />
                  </button>
                </div>
              )}
            </div>

            <div className="stg-daily-quota-panel">
              <div className="stg-daily-top">
                <span>Today&apos;s Writing Quota</span>
                <strong>{dailyDoneCount} / {dailyQuota} items</strong>
              </div>
              <div className="tp-progress-track" style={{ height: '12px' }}>
                <div className="tp-progress-fill" style={{ width: `${dailyPct}%` }} />
              </div>
              <div className="stg-daily-meta">
                <span>Levels mastered &amp; closed: <strong>{masteredLevelsCount} / {STAGING_ENGLISH_PASSAGES.length}</strong></span>
                <span>Mastery lock-out bar: <strong>{masteryThreshold}%</strong></span>
                <span>Total bank: <strong>{TOTAL_STAGING_VOCAB_COUNT} vocab · {TOTAL_STAGING_COMPREHENSION_COUNT} comp Qs</strong></span>
              </div>
            </div>
          </section>

          {/* Roadmap header + Admin Override Toggle */}
          <div className="stg-ladder-head">
            <div>
              <h2>Guided 10-Level Classic Ladder ({masteryThreshold}% Mastery Lock-Out)</h2>
              <p className="stg-muted">
                Mastered passages lock automatically so he reads fresh classics instead of replaying memorized texts.
              </p>
            </div>
            <label className="stg-override-toggle">
              <input
                type="checkbox"
                checked={adminOverrideLocks}
                onChange={(e) => setAdminOverrideLocks(e.target.checked)}
              />
              <span>Admin Testing: Override Level Locks</span>
            </label>
          </div>

          {/* 10 Passage Level Cards */}
          <section className="eng-passage-grid" aria-label="10-Level Guided Public Domain English Curriculum">
            {levelSummaries.map((lvl) => {
              const { passage, levelNumber, rec, pct, status, isMasteredClosed, canOpen, hasRedo } = lvl
              const isUpcoming = status === 'upcoming'
              const isActive = status === 'active'

              return (
                <article
                  key={passage.id}
                  className={[
                    'eng-passage-card tp-card',
                    isActive ? 'stg-card-active' : '',
                    isMasteredClosed ? 'stg-card-mastered-closed' : '',
                    isUpcoming && !adminOverrideLocks ? 'stg-card-locked' : ''
                  ].join(' ')}
                  style={{ '--eng-accent': passage.accent, '--eng-soft': passage.accentSoft }}
                >
                  <div className="eng-card-top">
                    <span className="eng-genre-pill">Level {levelNumber} · {passage.author}</span>
                    {isActive && <span className="stg-level-badge is-active">▶ Active Level</span>}
                    {isMasteredClosed && <span className="stg-level-badge is-closed">✓ Mastered · Closed</span>}
                    {isUpcoming && <span className="stg-level-badge is-locked">🔒 Upcoming</span>}
                    {hasRedo && <span className="stg-level-badge is-redo">↺ Redo</span>}
                  </div>

                  <h2 className="eng-card-title">{passage.title}</h2>
                  <p className="eng-card-subtitle">
                    <strong>{passage.sourceBook}</strong> — {passage.subtitle}
                  </p>

                  <div className="eng-card-vocab-preview">
                    {passage.vocab.slice(0, 5).map(v => (
                      <span key={v.id} className="eng-preview-word">{v.word}</span>
                    ))}
                    <span className="eng-preview-more">+{passage.vocab.length - 5} words</span>
                  </div>

                  <div className="stg-card-metrics">
                    <span className={rec.hasReadPassage ? 'is-done' : ''}>
                      {rec.hasReadPassage ? '✓ Read' : '○ 8 Paras'}
                    </span>
                    <span className={rec.vocabHandwrittenSubmitted ? 'is-done' : ''}>
                      🎧 {rec.vocabHandwrittenSubmitted ? `${lvl.vocabCorrect}/${passage.vocab.length} vocab` : '10 Audio Vocab'}
                    </span>
                    <span className={rec.compHandwrittenSubmitted ? 'is-done' : ''}>
                      ✍️ {rec.compHandwrittenSubmitted ? `${lvl.compCorrect}/${passage.comprehension.length} comp` : `${passage.comprehension.length} Comp Qs`}
                    </span>
                    <span className={pct >= masteryThreshold ? 'is-done' : ''}>
                      Mastery: {pct}%
                    </span>
                  </div>

                  <button
                    type="button"
                    className={canOpen ? 'tp-btn-primary eng-open-btn' : 'tp-btn-secondary eng-open-btn'}
                    disabled={!canOpen}
                    onClick={() => openPassage(passage)}
                  >
                    <span>
                      {isMasteredClosed && !adminOverrideLocks
                        ? `✓ Closed (${pct}% ≥ ${masteryThreshold}%)`
                        : isUpcoming && !adminOverrideLocks
                          ? `Reach ${masteryThreshold}% in Level ${levelNumber - 1}`
                          : isMasteredClosed
                            ? 'Admin Inspect Passage'
                            : `Open Level ${levelNumber}`}
                    </span>
                    {canOpen && <ObservatoryIcon name="arrow-right" size={16} />}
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
  // ACTIVE PASSAGE WORKSPACE (STAGE 1 READER · STAGE 2 PEN VOCAB · STAGE 3 PEN COMP)
  // =========================================================================
  const exploredSet = new Set(activeRecord?.exploredVocabIds || [])
  const readProgressPct = Math.round((seenParagraphs.size / activePassage.paragraphs.length) * 100)
  const vocabDrawnCount = activePassage.vocab.filter(v => hasInkStrokes(vocabStrokes[v.id])).length
  const compDrawnCount = activePassage.comprehension.filter(q => hasInkStrokes(compStrokes[q.id])).length
  const vocabCheckedCount = Object.values(vocabSelfCheck).filter(Boolean).length
  const compCheckedCount = Object.values(compSelfCheck).filter(Boolean).length
  const nextLevel = levelSummaries[activeLevel.index + 1] || null

  return (
    <div
      className="eng-studio-page"
      style={{ '--eng-accent': activePassage.accent, '--eng-soft': activePassage.accentSoft }}
    >
      <TopNavBar
        activeRealm="english"
        title={`Level ${activeLevel.levelNumber}: ${activePassage.title}`}
        subtitle={`${activePassage.author} · ${activePassage.sourceBook} · Today: ${dailyDoneCount}/${dailyQuota} items`}
      />

      {/* Sticky 3-Stage Stepper Bar */}
      <div className="eng-stage-bar">
        <div className="eng-stage-bar-inner">
          <button type="button" className="eng-back-link" onClick={exitPassage}>
            &larr; 10-Level Ladder
          </button>

          <nav className="eng-stepper" aria-label="English study stages">
            <button
              type="button"
              className={`eng-step-btn ${stage === 'read' ? 'is-active' : ''} ${activeRecord?.hasReadPassage ? 'is-complete' : ''}`}
              onClick={() => switchStage('read')}
            >
              <span className="eng-step-num">{activeRecord?.hasReadPassage ? '✓' : '1'}</span>
              <span>Read &amp; Margin Vocab</span>
            </button>

            <span className="eng-step-connector" aria-hidden="true" />

            <button
              type="button"
              className={`eng-step-btn ${stage === 'vocab-write' ? 'is-active' : ''} ${activeRecord?.vocabHandwrittenSubmitted ? 'is-complete' : ''}`}
              onClick={() => switchStage('vocab-write')}
            >
              <span className="eng-step-num">{activeRecord?.vocabHandwrittenSubmitted ? '✓' : '2'}</span>
              <span>Listen &amp; Write Vocab ({vocabDrawnCount}/10)</span>
            </button>

            <span className="eng-step-connector" aria-hidden="true" />

            <button
              type="button"
              className={`eng-step-btn ${stage === 'comprehension' ? 'is-active' : ''} ${activeRecord?.compHandwrittenSubmitted ? 'is-complete' : ''}`}
              onClick={() => switchStage('comprehension')}
            >
              <span className="eng-step-num">{activeRecord?.compHandwrittenSubmitted ? '✓' : '3'}</span>
              <span>Write Comprehension ({compDrawnCount}/{activePassage.comprehension.length})</span>
            </button>
          </nav>

          <div className="eng-stage-tools">
            {stage === 'read' && (
              <div className="eng-font-toggle" role="group" aria-label="Text size">
                {['normal', 'large'].map(sz => (
                  <button
                    key={sz}
                    type="button"
                    className={fontScale === sz ? 'is-active' : ''}
                    onClick={() => setFontScale(sz)}
                  >
                    {sz === 'normal' ? 'A' : 'A+'}
                  </button>
                ))}
              </div>
            )}
            <select
              className="stg-voice-select"
              value={speechRate}
              onChange={(e) => setSpeechRate(Number(e.target.value))}
              aria-label="Speech speed"
            >
              {SPEED_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            {voices.length > 0 && (
              <select
                className="stg-voice-select"
                value={selectedVoiceURI}
                onChange={(e) => setSelectedVoiceURI(e.target.value)}
                aria-label="UK Voice"
              >
                {voices.slice(0, 6).map(v => (
                  <option key={v.voiceURI} value={v.voiceURI}>{v.name.slice(0, 26)}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {activeRedoSubmission?.parent_note && (
        <div className="stg-redo-inline-wrap">
          <div className="stg-redo-inline-note">
            <strong>Parent Redo Note:</strong> &ldquo;{activeRedoSubmission.parent_note}&rdquo;
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STAGE 1: ILLUMINATED READER WITH FANCY MARGIN VOCABULARY          */}
      {/* ================================================================= */}
      {stage === 'read' && (
        <main className="eng-reader-shell">
          <header className="eng-reader-banner tp-card">
            <div className="eng-reader-banner-top">
              <div className="eng-reader-tags">
                <span className="eng-genre-pill">Level {activeLevel.levelNumber} · {activePassage.genre}</span>
                <span className="eng-meta-pill">{activePassage.ukLevel}</span>
                <span className="eng-meta-pill">8 Paragraphs</span>
                <span className="eng-copyright-pill">{activePassage.copyrightNotice}</span>
              </div>
              <div className="eng-reading-progress-wrap">
                <div className="eng-reading-progress-labels">
                  <span>Reading Progress: {seenParagraphs.size}/8 paragraphs</span>
                  <span>Vocab Explored: {exploredSet.size}/{activePassage.vocab.length}</span>
                </div>
                <div className="tp-progress-track">
                  <div className="tp-progress-fill" style={{ width: `${readProgressPct}%` }} />
                </div>
              </div>
            </div>

            <h1 className="eng-folio-title">{activePassage.title}</h1>
            <p className="eng-folio-subtitle">{activePassage.contextBrief}</p>

            <div className="eng-vocab-glance-bar">
              <span className="eng-glance-label">Words to master from this passage:</span>
              <div className="eng-glance-chips">
                {activePassage.vocab.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    className={`eng-glance-chip ${activeVocabId === v.id ? 'is-active' : ''} ${exploredSet.has(v.id) ? 'is-explored' : ''}`}
                    onClick={() => {
                      handleInspectVocab(v)
                      paragraphRefs.current[v.paragraphIndex]?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center'
                      })
                    }}
                  >
                    <span>{CIRCLED_NUMS[idx]}</span>
                    <span>{v.word}</span>
                  </button>
                ))}
              </div>
            </div>
          </header>

          <section className={`eng-illuminated-folio font-${fontScale}`} aria-label="Reading Passage with Margin Vocabulary">
            {activePassage.paragraphs.map((para, pIdx) => {
              const paraVocab = activePassage.vocab.filter(v => v.paragraphIndex === pIdx)
              const leftVocab = paraVocab.filter(v => v.side === 'left')
              const rightVocab = paraVocab.filter(v => v.side === 'right')
              const segments = buildParagraphSegments(para.text, paraVocab)
              const isSpeakingPara = speakingTag === `para:${pIdx}`
              const isSeen = seenParagraphs.has(pIdx)

              return (
                <div
                  key={para.id}
                  ref={(el) => { paragraphRefs.current[pIdx] = el }}
                  data-para-index={pIdx}
                  className={`eng-folio-row ${isSpeakingPara ? 'is-speaking' : ''}`}
                >
                  <div className="eng-margin-rail is-left">
                    {leftVocab.map(renderMarginCard)}
                  </div>

                  <article className={`eng-para-card ${isSeen ? 'is-seen' : ''} ${isSpeakingPara ? 'is-speaking' : ''}`}>
                    <div className="eng-para-head">
                      <span className="eng-para-heading">{para.heading}</span>
                      <button
                        type="button"
                        className={`eng-para-listen ${isSpeakingPara ? 'is-speaking' : ''}`}
                        onClick={() => handleSpeakParagraph(pIdx, para.text)}
                      >
                        {isSpeakingPara ? '■ Stop' : '🔊 Listen'}
                      </button>
                    </div>

                    <p className="eng-para-body">
                      {segments.map((seg, sIdx) => {
                        if (seg.type === 'text') return <span key={sIdx}>{seg.value}</span>
                        const v = seg.vocab
                        const numIdx = vocabNumberMap.get(v.id) ?? 0
                        const isSpotlit = activeVocabId === v.id
                        return (
                          <button
                            key={sIdx}
                            type="button"
                            className={`eng-inline-vocab side-${v.side} ${isSpotlit ? 'is-spotlit' : ''}`}
                            onClick={() => handleInspectVocab(v)}
                            onMouseEnter={() => setActiveVocabId(v.id)}
                            title={`${v.word}: ${v.simpleDefinition}`}
                          >
                            <sup className="eng-inline-num">{CIRCLED_NUMS[numIdx]}</sup>
                            {seg.value}
                          </button>
                        )
                      })}
                    </p>

                    {paraVocab.length > 0 && (
                      <div className="eng-mobile-vocab-stack">
                        {paraVocab.map(renderMarginCard)}
                      </div>
                    )}
                  </article>

                  <div className="eng-margin-rail is-right">
                    {rightVocab.map(renderMarginCard)}
                  </div>
                </div>
              )
            })}
          </section>

          <section className="eng-read-finish-card tp-card">
            <div className="eng-finish-copy">
              <span className="tp-pill is-green">All 8 Paragraphs Complete</span>
              <h2>Pick Up Your Stylus Pen: Listen &amp; Write Vocabulary Next</h2>
              <p className="eng-big-picture-recap">{activePassage.bigPictureSummary}</p>
            </div>
            <div className="eng-finish-actions">
              <button
                type="button"
                className="tp-btn-primary eng-unlock-btn"
                onClick={() => handleCompleteReading('vocab-write')}
              >
                <span>Stage 2: Listen &amp; Write Vocabulary (Stylus Pen)</span>
                <ObservatoryIcon name="arrow-right" size={17} />
              </button>
              <button
                type="button"
                className="tp-btn-secondary"
                onClick={() => handleCompleteReading('comprehension')}
              >
                Jump to Stage 3: Handwritten Comprehension &rarr;
              </button>
            </div>
          </section>
        </main>
      )}

      {/* ================================================================= */}
      {/* STAGE 2: LISTEN & WRITE VOCABULARY (STYLUS PEN — BOTH DIRECTIONS) */}
      {/* ================================================================= */}
      {stage === 'vocab-write' && (
        <main className="stg-recall-shell">
          <section className="tp-card stg-recall-header">
            <div>
              <span className="tp-pill is-blue">Stage 2 · Stylus Handwriting · Both Directions</span>
              <h1>Listen &amp; Write Vocabulary by Hand</h1>
              <p className="stg-muted">
                <strong>Part A (Words 1–5):</strong> Listen to the meaning and write the exact vocabulary <strong>word</strong> on ruled paper.{' '}
                <strong>Part B (Words 6–10):</strong> Listen to the word and write its <strong>meaning</strong> in your own words.
                When you submit, your full sheet is saved for Parent Review and the Answer Key unlocks!
              </p>
            </div>
            <div className="stg-recall-counter">
              <strong>{vocabDrawnCount} / {activePassage.vocab.length}</strong>
              <span>Written by Hand</span>
            </div>
          </section>

          {vocabSubmittedSheet && (
            <section className="tp-card stg-report-summary">
              <div className="stg-report-top">
                <div>
                  <span className="tp-pill is-green">Saved for Parent Review · Answer Key Unlocked</span>
                  <h2>Self-Check Score: {vocabCheckedCount} / {activePassage.vocab.length} ({Math.round((vocabCheckedCount / activePassage.vocab.length) * 100)}%)</h2>
                </div>
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={() => switchStage('comprehension')}
                >
                  Continue to Stage 3: Comprehension &rarr;
                </button>
              </div>
              <p className="stg-overall-comment">
                Compare your handwritten words and definitions below against the official key, and tick honestly how many you got right. Your parent will also inspect your full handwritten sheet!
              </p>
              {vocabSyncNote && <div className="stg-gemini-notice">{vocabSyncNote}</div>}
            </section>
          )}

          {/* Part A: Words 1–5 — Hear Definition → Write the Word */}
          <div className="stg-part-divider">
            <span className="stg-part-pill is-a">Part A · Words 1–5</span>
            <strong>Hear the Definition → Write the Vocabulary Word with Your Stylus Pen</strong>
          </div>

          <section className="stg-pen-vocab-stack">
            {activePassage.vocab.slice(0, 5).map((v, idx) => {
              const tag = `v-def:${v.id}`
              const isSpeaking = speakingTag === tag
              const isPeeking = peekingVocabId === v.id
              const strokes = vocabStrokes[v.id] || []
              const inkCount = strokes.filter(s => !s.isEraser).length

              return (
                <article key={`${v.id}-${vocabResetCounter}`} className="tp-card stg-pen-vocab-card">
                  <div className="stg-pen-vocab-head">
                    <div className="stg-pen-vocab-title">
                      <span className="stg-q-num">{CIRCLED_NUMS[idx]} Word {idx + 1}</span>
                      <span className="stg-dir-chip is-a">Hear Definition → Write the Word</span>
                      <span className="stg-pos-badge">{v.pos} · Paragraph {v.paragraphIndex + 1}</span>
                    </div>
                    <div className="stg-audio-controls">
                      <button
                        type="button"
                        className={`tp-btn-primary stg-listen-btn ${isSpeaking ? 'is-playing' : ''}`}
                        onClick={() => speak(`Listen to the definition and write the word: ${v.simpleDefinition}`, tag)}
                      >
                        {isSpeaking ? '■ Playing...' : '🔊 Hear Definition'}
                      </button>
                      {!vocabSubmittedSheet && (
                        <button
                          type="button"
                          className="tp-btn-secondary"
                          onClick={() => handleQuickPeek(v.id)}
                        >
                          👁 Quick Hint (3.5s)
                        </button>
                      )}
                    </div>
                  </div>

                  {isPeeking && !vocabSubmittedSheet && (
                    <div className="stg-peek-box">
                      <strong>Quick Hint:</strong> Starts with <strong>&ldquo;{v.word[0].toUpperCase()}&rdquo;</strong> ({v.word.length} letters) — Clues: {(v.plainClues || []).join(', ')}
                    </div>
                  )}

                  <div className="stg-canvas-field">
                    <div className="stg-canvas-caption">
                      <span>✍️ Write the matching vocabulary word neatly on the line below ({inkCount} strokes)</span>
                    </div>
                    <WritingCanvas
                      paperMode="lined"
                      lineSpacing={44}
                      guideLines
                      compact
                      height={132}
                      placeholderText="Press 'Hear Definition' above, then write the matching word with your stylus pen..."
                      onStrokesChange={(nextStrokes) => {
                        setVocabStrokes(prev => ({ ...prev, [v.id]: nextStrokes }))
                      }}
                    />
                  </div>

                  {vocabSubmittedSheet && (
                    <div className={`stg-selfcheck-box ${vocabSelfCheck[v.id] ? 'is-yes' : 'is-no'}`}>
                      <div>
                        <strong>Official Answer: {v.word}</strong> ({v.pos} · <em>{v.phonetic}</em>)
                        <p className="stg-key-sub">Definition heard: {v.simpleDefinition}</p>
                      </div>
                      <button
                        type="button"
                        className={`stg-selfcheck-btn ${vocabSelfCheck[v.id] ? 'is-yes' : 'is-no'}`}
                        onClick={() => toggleVocabSelfCheck(v.id)}
                      >
                        {vocabSelfCheck[v.id] ? '✓ I Wrote It Right' : '✕ Needs Practice'}
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </section>

          {/* Part B: Words 6–10 — Hear Word → Write the Meaning */}
          <div className="stg-part-divider">
            <span className="stg-part-pill is-b">Part B · Words 6–10</span>
            <strong>Hear the Word → Write the Meaning in Your Own Words with Your Stylus Pen</strong>
          </div>

          <section className="stg-pen-vocab-stack">
            {activePassage.vocab.slice(5, 10).map((v, offsetIdx) => {
              const idx = offsetIdx + 5
              const tag = `v-word:${v.id}`
              const isSpeaking = speakingTag === tag
              const isPeeking = peekingVocabId === v.id
              const strokes = vocabStrokes[v.id] || []
              const inkCount = strokes.filter(s => !s.isEraser).length

              return (
                <article key={`${v.id}-${vocabResetCounter}`} className="tp-card stg-pen-vocab-card">
                  <div className="stg-pen-vocab-head">
                    <div className="stg-pen-vocab-title">
                      <span className="stg-q-num">{CIRCLED_NUMS[idx]} Word {idx + 1}</span>
                      <span className="stg-dir-chip is-b">Hear Word → Write Meaning</span>
                      <span className="stg-pos-badge">{v.word} ({v.pos})</span>
                    </div>
                    <div className="stg-audio-controls">
                      <button
                        type="button"
                        className={`tp-btn-primary stg-listen-btn ${isSpeaking ? 'is-playing' : ''}`}
                        onClick={() => speak(`${v.word}. Write what ${v.word} means in your own words.`, tag)}
                      >
                        {isSpeaking ? '■ Playing...' : '🔊 Hear Word'}
                      </button>
                      {!vocabSubmittedSheet && (
                        <button
                          type="button"
                          className="tp-btn-secondary"
                          onClick={() => handleQuickPeek(v.id)}
                        >
                          👁 Quick Peek (3.5s)
                        </button>
                      )}
                    </div>
                  </div>

                  {isPeeking && !vocabSubmittedSheet && (
                    <div className="stg-peek-box">
                      <strong>Quick Peek (hides in 3.5s):</strong> {v.simpleDefinition}
                    </div>
                  )}

                  <div className="stg-canvas-field">
                    <div className="stg-canvas-caption">
                      <span>✍️ Write what <strong>&ldquo;{v.word}&rdquo;</strong> means on the ruled lines ({inkCount} strokes)</span>
                    </div>
                    <WritingCanvas
                      paperMode="lined"
                      lineSpacing={44}
                      guideLines
                      compact
                      height={176}
                      placeholderText={`Write the meaning of "${v.word}" from memory with your stylus pen...`}
                      onStrokesChange={(nextStrokes) => {
                        setVocabStrokes(prev => ({ ...prev, [v.id]: nextStrokes }))
                      }}
                    />
                  </div>

                  {vocabSubmittedSheet && (
                    <div className={`stg-selfcheck-box ${vocabSelfCheck[v.id] ? 'is-yes' : 'is-no'}`}>
                      <div>
                        <strong>Official Meaning of &ldquo;{v.word}&rdquo;:</strong> {v.simpleDefinition}
                        {v.plainClues?.length > 0 && (
                          <p className="stg-key-sub">Key ideas: {v.plainClues.join(' · ')}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        className={`stg-selfcheck-btn ${vocabSelfCheck[v.id] ? 'is-yes' : 'is-no'}`}
                        onClick={() => toggleVocabSelfCheck(v.id)}
                      >
                        {vocabSelfCheck[v.id] ? '✓ Meaning Matches' : '✕ Needs Practice'}
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </section>

          {vocabSyncNote && !vocabSubmittedSheet && (
            <div className="stg-error-banner">{vocabSyncNote}</div>
          )}

          <div className="tp-card stg-bottom-submit-bar">
            <span className="stg-muted">
              All 10 handwritten vocabulary canvases are stitched into 1 sheet for Parent Review (Zero AI).
            </span>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {!vocabSubmittedSheet ? (
                <button
                  type="button"
                  className="tp-btn-primary stg-submit-ai-btn"
                  disabled={vocabSubmitting}
                  onClick={handleSubmitVocabSheet}
                >
                  {vocabSubmitting
                    ? 'Saving Handwritten Vocab Sheet...'
                    : `Submit 10 Handwritten Vocab Answers (${vocabDrawnCount}/10 Written)`}
                </button>
              ) : (
                <button
                  type="button"
                  className="tp-btn-primary stg-submit-ai-btn"
                  onClick={() => switchStage('comprehension')}
                >
                  Continue to Stage 3: Handwritten Comprehension &rarr;
                </button>
              )}
            </div>
          </div>
        </main>
      )}

      {/* ================================================================= */}
      {/* STAGE 3: HANDWRITTEN COMPREHENSION ON WIDE RULED PAPER (NO AI)    */}
      {/* ================================================================= */}
      {stage === 'comprehension' && (
        <main className="stg-comp-shell">
          <section className="tp-card stg-comp-banner">
            <div>
              <span className="tp-pill is-blue">Stage 3 · Stylus Handwriting on Wide Lined Paper · Zero AI</span>
              <h1>Handwritten Comprehension — {activePassage.title}</h1>
              <p className="stg-muted">
                Write your answers neatly using your stylus pen on the ruled lines below — just like an English exercise book.
                When finished, submit to save your full handwritten sheet for Parent Review and unlock the Official Model Answers.
              </p>
            </div>
            <div className="stg-comp-stats">
              <strong>{compDrawnCount} / {activePassage.comprehension.length} Written</strong>
              <button
                type="button"
                className="tp-btn-secondary"
                onClick={() => setShowPassagePane(v => !v)}
              >
                {showPassagePane ? 'Hide Passage (Full-Width Paper)' : 'Show Passage Alongside'}
              </button>
            </div>
          </section>

          <div className={`stg-comp-split ${!showPassagePane ? 'is-full-paper' : ''}`}>
            {/* Left: Sticky Scrollable 8-Paragraph Passage Reference */}
            {showPassagePane && (
              <aside className="tp-card stg-comp-passage-pane">
                <div className="stg-pane-head">
                  <h3>Passage Reference ({activePassage.paragraphs.length} Paragraphs)</h3>
                  <div className="stg-para-jump-pills">
                    {activePassage.paragraphs.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        className="stg-jump-pill"
                        onClick={() => compParaRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                      >
                        P{idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="stg-comp-passage-scroll">
                  {activePassage.paragraphs.map((para, idx) => (
                    <div
                      key={para.id}
                      ref={(el) => { compParaRefs.current[idx] = el }}
                      className="stg-comp-para"
                    >
                      <h4>{para.heading}</h4>
                      <p>{para.text}</p>
                    </div>
                  ))}
                </div>
              </aside>
            )}

            {/* Right: 6 Wide-Lined Stylus Comprehension Cards */}
            <section className="stg-comp-questions-pane">
              {compSubmittedSheet && (
                <div className="tp-card stg-report-summary">
                  <div className="stg-report-top">
                    <div>
                      <span className="tp-pill is-green">Saved for Parent Review · Model Answers Unlocked</span>
                      <h2>
                        Self-Check: {compCheckedCount} / {activePassage.comprehension.length} Key Points Covered · Level Mastery: {activeLevel.pct}%
                      </h2>
                    </div>
                  </div>
                  <p className="stg-overall-comment">
                    Compare each of your handwritten answers against the Official Model Answer below. Your parent will also inspect your full stitched sheet in Admin!
                  </p>

                  {activeLevel.isMasteredClosed && (
                    <div className="smw-level-unlocked-box">
                      <div>
                        <strong>🎉 Level {activeLevel.levelNumber} Mastered ({activeLevel.pct}% ≥ {masteryThreshold}%) — Passage Closed!</strong>
                        <p>
                          {nextLevel
                            ? `You have mastered this classic! Level ${nextLevel.levelNumber} (${nextLevel.passage.title}) is now OPEN.`
                            : 'Congratulations! You have mastered all 10 classic English literature levels!'}
                        </p>
                      </div>
                      {nextLevel && (
                        <button
                          type="button"
                          className="tp-btn-primary"
                          onClick={() => openPassage(nextLevel.passage)}
                        >
                          Start Level {nextLevel.levelNumber}: {nextLevel.passage.title} &rarr;
                        </button>
                      )}
                    </div>
                  )}

                  {compSyncNote && <div className="stg-gemini-notice">{compSyncNote}</div>}
                </div>
              )}

              {activePassage.comprehension.map((q, idx) => {
                const isExpanded = expandedCompIds.has(q.id)
                const strokes = compStrokes[q.id] || []
                const inkCount = strokes.filter(s => !s.isEraser).length

                return (
                  <article key={`${q.id}-${compResetCounter}`} className="tp-card stg-comp-q-card">
                    <div className="stg-q-meta">
                      <span className="stg-q-num">Question {idx + 1}</span>
                      <span className="stg-q-skill">{q.skill}</span>
                      <span className="stg-q-ref">{q.paragraphRef}</span>
                      <span className="stg-q-marks">[{q.maxMarks} {q.maxMarks === 1 ? 'mark' : 'marks'}]</span>
                    </div>

                    <p className="stg-q-prompt">{q.question}</p>

                    <div className="stg-canvas-field">
                      <div className="stg-canvas-caption">
                        <span>✍️ Write your answer neatly on the ruled paper ({inkCount} strokes)</span>
                        <button
                          type="button"
                          className="smw-expand-btn"
                          onClick={() => toggleCompExpand(q.id)}
                        >
                          {isExpanded ? 'Compact Paper' : '+ Add More Lines'}
                        </button>
                      </div>
                      <WritingCanvas
                        paperMode="lined"
                        lineSpacing={44}
                        guideLines
                        compact
                        height={isExpanded ? 360 : 220}
                        placeholderText="Write a full-sentence answer using evidence from the passage..."
                        onStrokesChange={(nextStrokes) => {
                          setCompStrokes(prev => ({ ...prev, [q.id]: nextStrokes }))
                        }}
                      />
                    </div>

                    {compSubmittedSheet && (
                      <div className={`stg-selfcheck-box is-stacked ${compSelfCheck[q.id] ? 'is-yes' : 'is-no'}`}>
                        <div className="stg-selfcheck-top">
                          <strong>Official Model Answer &amp; Key Points</strong>
                          <button
                            type="button"
                            className={`stg-selfcheck-btn ${compSelfCheck[q.id] ? 'is-yes' : 'is-no'}`}
                            onClick={() => toggleCompSelfCheck(q.id)}
                          >
                            {compSelfCheck[q.id] ? '✓ Covered Key Points' : '✕ Needs More Detail'}
                          </button>
                        </div>
                        <p className="stg-model-prose">{q.modelAnswer}</p>
                        {q.markScheme && (
                          <p className="stg-key-sub"><strong>What examiners look for:</strong> {q.markScheme}</p>
                        )}
                      </div>
                    )}
                  </article>
                )
              })}

              {compSyncNote && !compSubmittedSheet && (
                <div className="stg-error-banner">{compSyncNote}</div>
              )}

              <div className="stg-comp-submit-bar">
                {!compSubmittedSheet ? (
                  <button
                    type="button"
                    className="tp-btn-primary stg-submit-ai-btn"
                    disabled={compSubmitting}
                    onClick={handleSubmitCompSheet}
                  >
                    {compSubmitting
                      ? 'Saving Handwritten Comprehension Sheet...'
                      : `Submit All ${activePassage.comprehension.length} Handwritten Answers (${compDrawnCount}/${activePassage.comprehension.length} Written)`}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tp-btn-primary stg-submit-ai-btn"
                    onClick={exitPassage}
                  >
                    Back to 10-Level Curriculum Ladder &rarr;
                  </button>
                )}
              </div>
            </section>
          </div>
        </main>
      )}
    </div>
  )
}

export default StagingEnglishStudioPage
