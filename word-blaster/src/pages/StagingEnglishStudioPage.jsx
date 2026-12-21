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
import { useAdminPreviewMode } from '../utils/adminPreview'
import {
  DAILY_PAIR_REWARD_KSH,
  FOCUS_REWARD_KSH,
  saveDailySubjectsFromServer
} from '../utils/dailySubjects'
import TopNavBar from '../components/TopNavBar'
import WritingCanvas from '../components/WritingCanvas'
import {
  PassageAnnotationCanvas,
  PassageAnnotationToolbar
} from '../components/PassageAnnotationLayer'
import {
  clearPassageAnnotations,
  countAnnotationStrokes,
  createEmptyAnnotations,
  pruneExpiredPassageAnnotations,
  readPassageAnnotations,
  savePassageAnnotations
} from '../utils/passageAnnotations'
import { ObservatoryIcon } from '../components/RealmIcons'
import './ReadingStudioPage.css'
import './StagingEnglishStudioPage.css'

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩']
const SPEED_OPTIONS = [
  { label: '0.80× Slow', value: 0.8 },
  { label: '0.92× Natural', value: 0.92 },
  { label: '1.00× Normal', value: 1.0 }
]

function readLearnerAccount() {
  try {
    return JSON.parse(localStorage.getItem('learnerAccount'))
  } catch {
    return null
  }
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

function StagingEnglishStudioPage({ mode = 'staging' }) {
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

  const [progressMap, setProgressMap] = useState(() => readStagingEnglishProgress())
  const [englishCurrentLevel, setEnglishCurrentLevel] = useState(1)
  const [todayEnglishWork, setTodayEnglishWork] = useState({
    englishVocabDone: false,
    englishCompDone: false,
    englishComplete: false
  })
  const [redoItems, setRedoItems] = useState([])
  const [adminOverrideLocks, setAdminOverrideLocks] = useState(false)

  const [activePassageId, setActivePassageId] = useState(null)
  const [activeRedoSubmission, setActiveRedoSubmission] = useState(null)
  const [stage, setStage] = useState('read') // 'read' | 'comprehension' | 'vocab-write'
  const [stageLockNotice, setStageLockNotice] = useState('')
  const [fontScale, setFontScale] = useState('normal')

  // Stage 1: Illuminated Reader + Local 24h Stylus Annotations state
  const [activeVocabId, setActiveVocabId] = useState(null)
  const [seenParagraphs, setSeenParagraphs] = useState(() => new Set())
  const [speakingTag, setSpeakingTag] = useState(null)
  const [passageAnnotations, setPassageAnnotations] = useState(() => createEmptyAnnotations())
  const [isAnnotating, setIsAnnotating] = useState(false)
  const [annotationTool, setAnnotationTool] = useState('red')
  const [annotationPenOnly, setAnnotationPenOnly] = useState(false)
  const [showAnnotations, setShowAnnotations] = useState(true)

  // Neural UK voice controls
  const [voices, setVoices] = useState(() => getRankedEnglishVoices())
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('')
  const [speechRate, setSpeechRate] = useState(0.92)

  // Stage 2: Listen & Write Vocabulary (Stylus Pen — Both Directions)
  const [vocabStrokes, setVocabStrokes] = useState({})
  const [peekingVocabId, setPeekingVocabId] = useState(null)
  const [vocabSubmitting, setVocabSubmitting] = useState(false)
  const [vocabSubmittedSheet, setVocabSubmittedSheet] = useState(null)
  const [vocabSyncNote, setVocabSyncNote] = useState('')
  const [vocabResetCounter, setVocabResetCounter] = useState(0)

  // Stage 3: Handwritten Comprehension (Stylus Pen on Wide Ruled Paper)
  const [compStrokes, setCompStrokes] = useState({})
  const [expandedCompIds, setExpandedCompIds] = useState(() => new Set())
  const [showPassagePane, setShowPassagePane] = useState(true)
  const [compSubmitting, setCompSubmitting] = useState(false)
  const [compSubmittedSheet, setCompSubmittedSheet] = useState(null)
  const [compSyncNote, setCompSyncNote] = useState('')
  const [compResetCounter, setCompResetCounter] = useState(0)

  const paragraphRefs = useRef({})
  const compParaRefs = useRef({})
  const peekTimerRef = useRef(null)

  useEffect(() => {
    pruneExpiredPassageAnnotations()
  }, [])

  const loadCurriculumMeta = useCallback(async () => {
    try {
      const [stateRes, redoRes] = await Promise.all([
        handwrittenApi.getCurriculumState(learnerKey).catch(() => null),
        handwrittenApi.getRedoQueue('english', learnerKey).catch(() => null)
      ])
      if (stateRes) {
        setEnglishCurrentLevel(Math.max(1, Number(stateRes.englishCurrentLevel) || 1))
        if (stateRes.todayWork) {
          setTodayEnglishWork({
            englishVocabDone: Boolean(stateRes.todayWork.englishVocabDone),
            englishCompDone: Boolean(stateRes.todayWork.englishCompDone),
            englishComplete: Boolean(stateRes.todayWork.englishComplete)
          })
        }
        if (stateRes.englishPassageProgress && typeof stateRes.englishPassageProgress === 'object') {
          setProgressMap(prev => {
            const merged = { ...prev }
            for (const [pId, serverRec] of Object.entries(stateRes.englishPassageProgress)) {
              const localRec = merged[pId] || {}
              merged[pId] = {
                ...localRec,
                ...serverRec,
                hasReadPassage: Boolean(localRec.hasReadPassage || serverRec?.hasReadPassage),
                vocabHandwrittenSubmitted: Boolean(localRec.vocabHandwrittenSubmitted || serverRec?.vocabHandwrittenSubmitted),
                compHandwrittenSubmitted: Boolean(localRec.compHandwrittenSubmitted || serverRec?.compHandwrittenSubmitted)
              }
            }
            return merged
          })
        }
      }
      if (redoRes && Array.isArray(redoRes.redoItems)) {
        setRedoItems(redoRes.redoItems)
      }
    } catch {
      // Offline fallback keeps cached state
    }
  }, [learnerKey])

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

  // Admin-Controlled 10-Level Classic Literature Ladder:
  // - Levels < englishCurrentLevel -> COMPLETED & CLOSED (locked from replay)
  // - Level === englishCurrentLevel -> ACTIVE CHAPTER
  // - Levels > englishCurrentLevel -> LOCKED (Parent advances from Admin after reading handwritten work!)
  const levelSummaries = useMemo(() => {
    return STAGING_ENGLISH_PASSAGES.map((passage, i) => {
      const levelNumber = i + 1
      const rec = getStagingPassageProgress(progressMap, passage.id)
      const hasRedo = redoItems.some(r => r.reference_id === passage.id)

      let status = 'upcoming'
      if (levelNumber < englishCurrentLevel) {
        status = 'mastered_closed'
      } else if (levelNumber === englishCurrentLevel) {
        status = 'active'
      } else {
        status = 'upcoming'
      }

      const bothStagesSubmitted = Boolean(rec.vocabHandwrittenSubmitted) && Boolean(rec.compHandwrittenSubmitted)
      const canOpen = (isStagingMode && adminOverrideLocks) || status === 'active' || hasRedo

      return {
        passage,
        levelNumber,
        index: i,
        rec,
        hasRedo,
        bothStagesSubmitted,
        status, // 'mastered_closed' | 'active' | 'upcoming'
        isMasteredClosed: status === 'mastered_closed',
        canOpen
      }
    })
  }, [progressMap, englishCurrentLevel, redoItems, isStagingMode, adminOverrideLocks])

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

  const isCompDoneForPassage = Boolean(
    compSubmittedSheet || activeRecord?.compHandwrittenSubmitted || activeLevel?.isMasteredClosed
  )
  const canOpenVocabStage = Boolean(
    isStagingMode ||
    isCompDoneForPassage ||
    activeRedoSubmission?.stage_type === 'vocab'
  )

  const openPassage = (passage, initialStage = 'read', redoSub = null) => {
    stopAudio()
    setActivePassageId(passage.id)
    setActiveRedoSubmission(redoSub)
    setStage(initialStage)
    setStageLockNotice('')
    setActiveVocabId(passage.vocab[0]?.id || null)
    setSeenParagraphs(new Set([0]))

    // Hydrate local 24h reader annotations for this passage (private to learner device)
    setPassageAnnotations(readPassageAnnotations(learnerKey, passage.id))
    setIsAnnotating(false)
    setShowAnnotations(true)

    setVocabStrokes({})
    setPeekingVocabId(null)
    setVocabSubmittedSheet(null)
    setVocabSyncNote('')
    setVocabResetCounter(c => c + 1)

    setCompStrokes({})
    setExpandedCompIds(new Set())
    setCompSubmittedSheet(null)
    setCompSyncNote('')
    setCompResetCounter(c => c + 1)

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleAddAnnotationStroke = useCallback((paraId, stroke) => {
    if (!activePassageId || !paraId || !stroke) return
    setPassageAnnotations(prev => {
      const existing = Array.isArray(prev.paragraphs?.[paraId]) ? prev.paragraphs[paraId] : []
      const next = {
        ...prev,
        paragraphs: {
          ...(prev.paragraphs || {}),
          [paraId]: [...existing, stroke]
        },
        history: [...(prev.history || []), { paraId, strokeId: stroke.id }]
      }
      return savePassageAnnotations(learnerKey, activePassageId, next)
    })
  }, [activePassageId, learnerKey])

  const handleUndoAnnotation = useCallback(() => {
    if (!activePassageId) return
    setPassageAnnotations(prev => {
      const history = Array.isArray(prev.history) ? prev.history : []
      if (history.length === 0) return prev
      const last = history[history.length - 1]
      const paraList = Array.isArray(prev.paragraphs?.[last.paraId]) ? prev.paragraphs[last.paraId] : []
      const nextParaList = paraList.filter(s => s.id !== last.strokeId)
      const next = {
        ...prev,
        paragraphs: {
          ...(prev.paragraphs || {}),
          [last.paraId]: nextParaList
        },
        history: history.slice(0, -1)
      }
      return savePassageAnnotations(learnerKey, activePassageId, next)
    })
  }, [activePassageId, learnerKey])

  const handleClearPassageAnnotations = useCallback(() => {
    if (!activePassageId) return
    setPassageAnnotations(clearPassageAnnotations(learnerKey, activePassageId))
  }, [activePassageId, learnerKey])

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
    setStageLockNotice('')
    setIsAnnotating(false)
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

  const handleCompleteReading = (targetStage = 'comprehension') => {
    if (!activePassage) return
    stopAudio()
    if (targetStage === 'vocab-write' && !canOpenVocabStage) {
      setStageLockNotice(
        `Complete and submit Stage 2: Comprehension (all ${activePassage.comprehension.length} questions) first to unlock Stage 3: Vocabulary Work.`
      )
      playSound?.('wrong')
      return
    }
    setStageLockNotice('')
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
    if (targetStage === 'vocab-write' && !canOpenVocabStage) {
      setStageLockNotice(
        `Complete and submit Stage 2: Comprehension (all ${activePassage.comprehension.length} questions) first to unlock Stage 3: Vocabulary Work.`
      )
      playSound?.('wrong')
      return
    }
    setStageLockNotice('')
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

  // =========================================================================
  // STAGE 2: SUBMIT ALL 10 HANDWRITTEN VOCAB ITEMS (ANTI-BLANK ENFORCED)
  // =========================================================================
  const handleSubmitVocabSheet = async () => {
    if (!activePassage || !activeLevel || vocabSubmitting) return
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

    const blankWords = items.filter(i => !i.hasWorking)
    if (!isStagingMode && blankWords.length > 0) {
      setVocabSyncNote(
        `Please write all 10 vocabulary answers with your stylus pen before submitting. Still blank: ${blankWords.map(b => `Word ${b.index}`).join(', ')}.`
      )
      playSound?.('wrong')
      return
    }

    if (items.every(i => !i.hasWorking)) {
      setVocabSyncNote('Write at least one vocabulary answer with your stylus pen before submitting.')
      return
    }

    const stripItems = items.map((item) => ({
      label: `V${item.index}`,
      headerText: item.direction === 'def_to_word'
        ? `[Hear Def → Write Word] Expected: "${item.word}" · Def: ${item.simpleDefinition}`
        : `[Hear Word → Write Meaning] Word: "${item.word}" · Key: ${item.simpleDefinition}`,
      strokes: vocabStrokes[item.id] || [],
      emptyNote: 'No handwritten answer written for this word.'
    }))
    const sheetImage = stitchQuestionCanvases(stripItems, { includeEmpty: true, maxWidth: 940 })

    setVocabSubmitting(true)
    let savedId = null
    let awardKsh = 0
    let justFinishedDaily = false
    try {
      const res = await handwrittenApi.submitEnglish({
        learnerId: learnerKey,
        learnerName,
        passageId: activePassage.id,
        passageTitle: activePassage.title,
        levelNumber: activeLevel.levelNumber,
        stageType: 'vocab',
        items,
        sheetImage,
        isStaging: isStagingMode
      })
      savedId = res.submissionId
      awardKsh = Number(res.awardKsh) || 0

      if (res.todayWork) {
        const wasComplete = todayEnglishWork.englishComplete
        setTodayEnglishWork({
          englishVocabDone: Boolean(res.todayWork.englishVocabDone),
          englishCompDone: Boolean(res.todayWork.englishCompDone),
          englishComplete: Boolean(res.todayWork.englishComplete)
        })
        if (!wasComplete && res.todayWork.englishComplete) {
          justFinishedDaily = true
        }
      }

      if (res.dailyFocus && learnerAccount?.id && !isStagingMode) {
        saveDailySubjectsFromServer(learnerAccount.id, res.dailyFocus)
      }
    } catch (err) {
      if (err?.status === 400) {
        setVocabSyncNote(err.message || 'Please complete all 10 vocabulary words before submitting.')
        setVocabSubmitting(false)
        return
      }
      setVocabSyncNote(`Answer Key unlocked locally, but upload to Parent Review failed (${err.message || 'offline'}).`)
    } finally {
      setVocabSubmitting(false)
    }

    const nextProgress = updateStagingPassageProgress(activePassage.id, prev => ({
      ...prev,
      hasReadPassage: true,
      vocabHandwrittenSubmitted: true,
      recalledVocabIds: items.filter(i => i.hasWorking).map(i => i.id)
    }))
    setProgressMap(nextProgress)
    playSound?.(awardKsh > 0 ? 'focusBlockComplete' : 'correct')

    setVocabSubmittedSheet({
      submissionId: savedId,
      writtenCount: items.filter(i => i.hasWorking).length,
      total: items.length,
      awardKsh,
      justFinishedDaily
    })
  }

  // =========================================================================
  // STAGE 3: SUBMIT ALL 6 HANDWRITTEN COMPREHENSION ANSWERS (ANTI-BLANK ENFORCED)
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
    if (!activePassage || !activeLevel || compSubmitting) return
    setCompSyncNote('')

    const items = activePassage.comprehension.map((q, idx) => {
      const strokes = compStrokes[q.id] || []
      const inkCount = strokes.filter(s => !s.isEraser).length
      const hasInk = inkCount >= 2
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
        strokeCount: inkCount
      }
    })

    const blankQs = items.filter(i => !i.hasWorking)
    if (!isStagingMode && blankQs.length > 0) {
      setCompSyncNote(
        `Please write full handwritten answers for all ${items.length} comprehension questions before submitting. Still missing: ${blankQs.map(b => `Question ${b.index}`).join(', ')}.`
      )
      playSound?.('wrong')
      return
    }

    if (items.every(i => i.strokeCount === 0)) {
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

    setCompSubmitting(true)
    let savedId = null
    let awardKsh = 0
    let justFinishedDaily = false
    try {
      const res = await handwrittenApi.submitEnglish({
        learnerId: learnerKey,
        learnerName,
        passageId: activePassage.id,
        passageTitle: activePassage.title,
        levelNumber: activeLevel.levelNumber,
        stageType: 'comprehension',
        items,
        sheetImage,
        isStaging: isStagingMode
      })
      savedId = res.submissionId
      awardKsh = Number(res.awardKsh) || 0

      if (res.todayWork) {
        const wasComplete = todayEnglishWork.englishComplete
        setTodayEnglishWork({
          englishVocabDone: Boolean(res.todayWork.englishVocabDone),
          englishCompDone: Boolean(res.todayWork.englishCompDone),
          englishComplete: Boolean(res.todayWork.englishComplete)
        })
        if (!wasComplete && res.todayWork.englishComplete) {
          justFinishedDaily = true
        }
      }

      if (res.dailyFocus && learnerAccount?.id && !isStagingMode) {
        saveDailySubjectsFromServer(learnerAccount.id, res.dailyFocus)
      }
    } catch (err) {
      if (err?.status === 400) {
        setCompSyncNote(err.message || 'Please complete all comprehension answers before submitting.')
        setCompSubmitting(false)
        return
      }
      setCompSyncNote(`Model answers unlocked locally, but upload to Parent Review failed (${err.message || 'offline'}).`)
    } finally {
      setCompSubmitting(false)
    }

    const nextProgress = updateStagingPassageProgress(activePassage.id, prev => ({
      ...prev,
      hasReadPassage: true,
      comprehensionSubmitted: true,
      compHandwrittenSubmitted: true
    }))
    setProgressMap(nextProgress)
    playSound?.(awardKsh > 0 ? 'focusBlockComplete' : 'correct')

    setCompSubmittedSheet({
      submissionId: savedId,
      writtenCount: items.filter(i => i.strokeCount > 0).length,
      total: items.length,
      awardKsh,
      justFinishedDaily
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

  const completedLevelsCount = Math.min(STAGING_ENGLISH_PASSAGES.length, Math.max(0, englishCurrentLevel - 1))
  const dailyStepsDone = (todayEnglishWork.englishVocabDone ? 1 : 0) + (todayEnglishWork.englishCompDone ? 1 : 0)
  const dailyEnglishPct = todayEnglishWork.englishComplete ? 100 : dailyStepsDone * 50

  // =========================================================================
  // VIEW 1: GUIDED 10-LEVEL CLASSIC LITERATURE LADDER (ADMIN-CONTROLLED)
  // =========================================================================
  if (!activePassage) {
    return (
      <div className="eng-studio-page">
        <TopNavBar />

        <main className="eng-library-shell">
          {isStagingMode && (
            <div className="stg-banner-bar">
              <div>
                <span className="stg-pill">Admin Preview Mode</span>
                <strong>English Classic Literature Curriculum</strong> — Previewing as Admin (learner rewards are not affected).
              </div>
              <button type="button" className="tp-btn-secondary" onClick={() => navigate('/admin-dashboard')}>
                &larr; Back to Admin
              </button>
            </div>
          )}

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

          {/* Hero & Today's Full-Passage Goal */}
          <section className="eng-hero-card tp-card">
            <div className="eng-hero-copy">
              <div className="eng-hero-badges">
                <span className="tp-pill is-blue">UK Year 7–8 · 10 Classic Stories</span>
                <span className="tp-pill is-green">Stylus Pen · No Timer</span>
                <span className="tp-pill is-amber">Full Passage = KSh {FOCUS_REWARD_KSH} Reward</span>
              </div>
              <h1>10-Level Classic Literature Curriculum</h1>
              <p className="eng-hero-lead">
                Read witty literary classics with illuminated margin definitions, handwrite all 10 comprehension answers with your stylus pen first, and then complete all 10 audio vocabulary words.
                Once your parent reviews your handwritten reasoning, they unlock the next classic chapter!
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
                    <strong>Write Comprehension (All 10)</strong>
                    <span>Ruled-paper answers with stylus pen (unlocks Vocab)</span>
                  </div>
                </div>
                <div className="eng-method-step">
                  <span className="eng-step-badge">3</span>
                  <div>
                    <strong>Listen &amp; Write Vocab (All 10)</strong>
                    <span>5 Hear Def → Write Word + 5 Hear Word → Write Meaning</span>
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
                      {englishCurrentLevel > STAGING_ENGLISH_PASSAGES.length
                        ? 'All 10 Classic Levels Completed!'
                        : `Open Active Level ${currentActiveLevel.levelNumber}: ${currentActiveLevel.passage.title}`}
                    </span>
                    <ObservatoryIcon name="arrow-right" size={16} />
                  </button>
                </div>
              )}
            </div>

            <div className={`stg-daily-quota-panel ${todayEnglishWork.englishComplete ? 'is-complete' : ''}`}>
              <div className="stg-daily-top">
                <span>Today&apos;s English Goal</span>
                <strong>{todayEnglishWork.englishComplete ? 'Complete ✓' : `${dailyStepsDone} / 2 Parts`}</strong>
              </div>
              <div className="tp-progress-track" style={{ height: '12px' }}>
                <div
                  className="tp-progress-fill"
                  style={{ width: `${dailyEnglishPct}%`, background: todayEnglishWork.englishComplete ? '#16a34a' : undefined }}
                />
              </div>
              <div className="stg-daily-meta">
                <span>
                  {todayEnglishWork.englishCompDone ? '✓ Stage 2: All 10 Comprehension Qs written' : '○ Stage 2: Write all 10 Comprehension answers'}
                </span>
                <span>
                  {todayEnglishWork.englishVocabDone ? '✓ Stage 3: All 10 Audio Vocab written' : '○ Stage 3: Write all 10 Audio Vocab words'}
                </span>
                <span>
                  Current unlocked level: <strong>Level {Math.min(STAGING_ENGLISH_PASSAGES.length, englishCurrentLevel)} / {STAGING_ENGLISH_PASSAGES.length}</strong> ({completedLevelsCount} closed)
                </span>
              </div>
            </div>
          </section>

          {/* Roadmap header + Admin Override Toggle (Admin only!) */}
          <div className="stg-ladder-head">
            <div>
              <h2>Guided 10-Level Classic Ladder (Parent-Approved Progression)</h2>
              <p className="stg-muted">
                Read the passage, answer all 10 comprehension questions first, then finish all 10 vocabulary words — your parent reviews your work in Admin and unlocks the next chapter! ({TOTAL_STAGING_COMPREHENSION_COUNT} comprehension Qs · {TOTAL_STAGING_VOCAB_COUNT} vocab words)
              </p>
            </div>
            {isStagingMode && (
              <label className="stg-override-toggle">
                <input
                  type="checkbox"
                  checked={adminOverrideLocks}
                  onChange={(e) => setAdminOverrideLocks(e.target.checked)}
                />
                <span>Admin Preview: Override Level Locks</span>
              </label>
            )}
          </div>

          {/* 10 Passage Level Cards */}
          <section className="eng-passage-grid" aria-label="10-Level Guided Public Domain English Curriculum">
            {levelSummaries.map((lvl) => {
              const { passage, levelNumber, rec, status, isMasteredClosed, canOpen, hasRedo, bothStagesSubmitted } = lvl
              const isUpcoming = status === 'upcoming'
              const isActive = status === 'active'

              return (
                <article
                  key={passage.id}
                  className={[
                    'eng-passage-card tp-card',
                    isActive ? 'stg-card-active' : '',
                    isMasteredClosed ? 'stg-card-mastered-closed' : '',
                    isUpcoming && !(isStagingMode && adminOverrideLocks) ? 'stg-card-locked' : ''
                  ].join(' ')}
                  style={{ '--eng-accent': passage.accent, '--eng-soft': passage.accentSoft }}
                >
                  <div className="eng-card-top">
                    <span className="eng-genre-pill">Level {levelNumber} · {passage.author}</span>
                    {isActive && !bothStagesSubmitted && <span className="stg-level-badge is-active">▶ Active Chapter</span>}
                    {isActive && bothStagesSubmitted && <span className="stg-level-badge is-waiting">📬 Awaiting Parent</span>}
                    {isMasteredClosed && <span className="stg-level-badge is-closed">✓ Completed · Closed</span>}
                    {isUpcoming && <span className="stg-level-badge is-locked">🔒 Locked</span>}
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
                    <span className={rec.hasReadPassage || isMasteredClosed ? 'is-done' : ''}>
                      {rec.hasReadPassage || isMasteredClosed ? '✓ Read' : '○ 8 Paras'}
                    </span>
                    <span className={rec.compHandwrittenSubmitted || isMasteredClosed ? 'is-done' : ''}>
                      ✍️ {rec.compHandwrittenSubmitted || isMasteredClosed ? `✓ ${passage.comprehension.length}/${passage.comprehension.length} Comp` : `${passage.comprehension.length} Comp Qs`}
                    </span>
                    <span className={rec.vocabHandwrittenSubmitted || isMasteredClosed ? 'is-done' : ''}>
                      🎧 {rec.vocabHandwrittenSubmitted || isMasteredClosed ? '✓ 10/10 Vocab' : '10 Audio Vocab'}
                    </span>
                  </div>

                  <button
                    type="button"
                    className={canOpen ? 'tp-btn-primary eng-open-btn' : 'tp-btn-secondary eng-open-btn'}
                    disabled={!canOpen}
                    onClick={() => openPassage(passage)}
                  >
                    <span>
                      {isMasteredClosed && !(isStagingMode && adminOverrideLocks)
                        ? '✓ Completed & Closed'
                        : isUpcoming && !(isStagingMode && adminOverrideLocks)
                          ? 'Parent Unlocks After Previous Level'
                          : isMasteredClosed
                            ? 'Admin Inspect Passage'
                            : bothStagesSubmitted
                              ? `Review Submitted Level ${levelNumber}`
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
  const compDrawnCount = activePassage.comprehension.filter(q => (compStrokes[q.id] || []).filter(s => !s.isEraser).length >= 2).length

  return (
    <div
      className="eng-studio-page"
      style={{ '--eng-accent': activePassage.accent, '--eng-soft': activePassage.accentSoft }}
    >
      <TopNavBar />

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
              className={`eng-step-btn ${stage === 'comprehension' ? 'is-active' : ''} ${isCompDoneForPassage ? 'is-complete' : ''}`}
              onClick={() => switchStage('comprehension')}
            >
              <span className="eng-step-num">{isCompDoneForPassage ? '✓' : '2'}</span>
              <span>Write Comprehension ({compDrawnCount}/{activePassage.comprehension.length})</span>
            </button>

            <span className="eng-step-connector" aria-hidden="true" />

            <button
              type="button"
              className={`eng-step-btn ${stage === 'vocab-write' ? 'is-active' : ''} ${activeRecord?.vocabHandwrittenSubmitted ? 'is-complete' : ''} ${!canOpenVocabStage ? 'is-locked' : ''}`}
              onClick={() => switchStage('vocab-write')}
              title={canOpenVocabStage ? 'Stage 3: Listen & Write Vocabulary' : 'Complete Stage 2: Comprehension first to unlock Vocabulary'}
            >
              <span className="eng-step-num">
                {activeRecord?.vocabHandwrittenSubmitted ? '✓' : !canOpenVocabStage ? '🔒' : '3'}
              </span>
              <span>Listen &amp; Write Vocab ({vocabDrawnCount}/10)</span>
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

      {stageLockNotice && (
        <div className="stg-lock-notice-wrap">
          <div className="stg-lock-notice-bar" role="alert">
            <span>🔒 {stageLockNotice}</span>
            <button
              type="button"
              className="tp-btn-primary"
              onClick={() => switchStage('comprehension')}
            >
              Go to Stage 2: Comprehension &rarr;
            </button>
          </div>
        </div>
      )}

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

          {mode === 'staging' && (
            <PassageAnnotationToolbar
              isAnnotating={isAnnotating}
              onToggleAnnotating={setIsAnnotating}
              toolId={annotationTool}
              onSelectTool={setAnnotationTool}
              penOnly={annotationPenOnly}
              onTogglePenOnly={setAnnotationPenOnly}
              showInk={showAnnotations}
              onToggleShowInk={setShowAnnotations}
              canUndo={(passageAnnotations.history || []).length > 0}
              onUndo={handleUndoAnnotation}
              strokeCount={countAnnotationStrokes(passageAnnotations)}
              onClearAll={handleClearPassageAnnotations}
            />
          )}

          <section className={`eng-illuminated-folio font-${fontScale}`} aria-label="Reading Passage with Margin Vocabulary">
            {activePassage.paragraphs.map((para, pIdx) => {
              const paraVocab = activePassage.vocab.filter(v => v.paragraphIndex === pIdx)
              const leftVocab = paraVocab.filter(v => v.side === 'left')
              const rightVocab = paraVocab.filter(v => v.side === 'right')
              const segments = buildParagraphSegments(para.text, paraVocab)
              const isSpeakingPara = speakingTag === `para:${pIdx}`
              const isSeen = seenParagraphs.has(pIdx)
              const annotationsEnabled = mode === 'staging'
              const paraStrokes = annotationsEnabled ? (passageAnnotations.paragraphs?.[para.id] || []) : []
              const paraInkCount = paraStrokes.filter(s => !s.isEraser).length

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

                  <article className={`eng-para-card ${isSeen ? 'is-seen' : ''} ${isSpeakingPara ? 'is-speaking' : ''} ${annotationsEnabled && isAnnotating ? 'is-annotate-active' : ''}`}>
                    <div className="eng-para-head">
                      <span className="eng-para-heading">{para.heading}</span>
                      <div className="eng-para-head-actions">
                        {annotationsEnabled && paraInkCount > 0 && (
                          <span className="eng-para-ink-badge">
                            ✍️ {paraInkCount}
                          </span>
                        )}
                        <button
                          type="button"
                          className={`eng-para-listen ${isSpeakingPara ? 'is-speaking' : ''}`}
                          onClick={() => handleSpeakParagraph(pIdx, para.text)}
                        >
                          {isSpeakingPara ? '■ Stop' : '🔊 Listen'}
                        </button>
                      </div>
                    </div>

                    <div className={`eng-para-annotatable ${annotationsEnabled && isAnnotating ? 'is-annotate-mode' : ''}`}>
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

                      {annotationsEnabled && (
                        <PassageAnnotationCanvas
                          strokes={paraStrokes}
                          active={isAnnotating}
                          visible={showAnnotations}
                          toolId={annotationTool}
                          penOnly={annotationPenOnly}
                          onStrokeComplete={(stroke) => handleAddAnnotationStroke(para.id, stroke)}
                        />
                      )}
                    </div>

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
              <span className="tp-pill is-green">All 8 Paragraphs Read</span>
              <h2>Next: Answer All {activePassage.comprehension.length} Comprehension Questions</h2>
              <p className="eng-big-picture-recap">{activePassage.bigPictureSummary}</p>
            </div>
            <div className="eng-finish-actions">
              <button
                type="button"
                className="tp-btn-primary eng-unlock-btn"
                onClick={() => handleCompleteReading('comprehension')}
              >
                <span>Stage 2: Write Comprehension (All {activePassage.comprehension.length})</span>
                <ObservatoryIcon name="arrow-right" size={17} />
              </button>
              {canOpenVocabStage && (
                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={() => handleCompleteReading('vocab-write')}
                >
                  Open Stage 3: Audio Vocabulary (Unlocked) &rarr;
                </button>
              )}
            </div>
          </section>
        </main>
      )}

      {/* ================================================================= */}
      {/* STAGE 3: LISTEN & WRITE VOCABULARY (STYLUS PEN — ALL 10 REQUIRED) */}
      {/* ================================================================= */}
      {stage === 'vocab-write' && (
        <main className="stg-recall-shell">
          <section className="tp-card stg-recall-header">
            <div>
              <span className="tp-pill is-blue">Stage 3 · Stylus Handwriting · All 10 Required</span>
              <h1>Listen &amp; Write Vocabulary by Hand</h1>
              <p className="stg-muted">
                <strong>Part A (Words 1–5):</strong> Listen to the meaning and write the exact vocabulary <strong>word</strong> on ruled paper.{' '}
                <strong>Part B (Words 6–10):</strong> Listen to the word and write its <strong>meaning</strong> in your own words.
                All 10 canvases must be written (no blanks) to submit for Parent Review!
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
                  <h2>Stage 3 Complete ({vocabSubmittedSheet.writtenCount}/{vocabSubmittedSheet.total} Written)</h2>
                </div>
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={exitPassage}
                >
                  Back to 10-Level Classic Ladder &rarr;
                </button>
              </div>

              {(vocabSubmittedSheet.justFinishedDaily || vocabSubmittedSheet.awardKsh > 0) && (
                <div className="stg-reward-celebration">
                  <strong>
                    {vocabSubmittedSheet.awardKsh > 0
                      ? `🎉 Full English Passage Complete! +KSh ${vocabSubmittedSheet.awardKsh} added to your Reward Vault!`
                      : `🎉 Full English Passage Complete! Finish all 3 of today's subjects to unlock KSh ${DAILY_PAIR_REWARD_KSH}!`}
                  </strong>
                </div>
              )}

              <div className="stg-parent-gate-box">
                <strong>📬 Waiting for Parent Review to Unlock Level {Math.min(STAGING_ENGLISH_PASSAGES.length, activeLevel.levelNumber + 1)}</strong>
                <p>
                  Compare your handwritten vocabulary below with the official Answer Key. Your Comprehension &amp; Vocabulary sheets are now ready in Admin — once your parent reviews your work, they will unlock the next classic story!
                </p>
              </div>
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
              const hasInk = hasInkStrokes(strokes)

              return (
                <article key={`${v.id}-${vocabResetCounter}`} className="tp-card stg-pen-vocab-card">
                  <div className="stg-pen-vocab-head">
                    <div className="stg-pen-vocab-title">
                      <span className="stg-q-num">{CIRCLED_NUMS[idx]} Word {idx + 1}</span>
                      <span className="stg-dir-chip is-a">Hear Definition → Write Word</span>
                      <span className={`stg-ready-pill ${hasInk ? 'is-ready' : 'is-pending'}`}>
                        {hasInk ? '✓ Written' : 'Blank'}
                      </span>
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
                          👁 Hint (3.5s)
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
                      <span>✍️ Write the matching vocabulary word neatly on the line ({inkCount} strokes)</span>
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
                    <div className="stg-selfcheck-box is-yes">
                      <div>
                        <strong>Official Answer: {v.word}</strong> ({v.pos} · <em>{v.phonetic}</em>)
                        <p className="stg-key-sub">Definition heard: {v.simpleDefinition}</p>
                      </div>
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
              const hasInk = hasInkStrokes(strokes)

              return (
                <article key={`${v.id}-${vocabResetCounter}`} className="tp-card stg-pen-vocab-card">
                  <div className="stg-pen-vocab-head">
                    <div className="stg-pen-vocab-title">
                      <span className="stg-q-num">{CIRCLED_NUMS[idx]} Word {idx + 1}</span>
                      <span className="stg-dir-chip is-b">Hear Word → Write Meaning</span>
                      <span className="stg-pos-badge">{v.word} ({v.pos})</span>
                      <span className={`stg-ready-pill ${hasInk ? 'is-ready' : 'is-pending'}`}>
                        {hasInk ? '✓ Written' : 'Blank'}
                      </span>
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
                          👁 Peek (3.5s)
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
                    <div className="stg-selfcheck-box is-yes">
                      <div>
                        <strong>Official Meaning of &ldquo;{v.word}&rdquo;:</strong> {v.simpleDefinition}
                        {v.plainClues?.length > 0 && (
                          <p className="stg-key-sub">Key ideas: {v.plainClues.join(' · ')}</p>
                        )}
                      </div>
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
              <strong>{vocabDrawnCount}/10 vocabulary answers written:</strong> All 10 must be completed (no blanks) to save for Parent Review.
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
                    : `Submit All 10 Handwritten Vocab Answers (${vocabDrawnCount}/10)`}
                </button>
              ) : (
                <button
                  type="button"
                  className="tp-btn-primary stg-submit-ai-btn"
                  onClick={exitPassage}
                >
                  Back to 10-Level Classic Ladder &rarr;
                </button>
              )}
            </div>
          </div>
        </main>
      )}

      {/* ================================================================= */}
      {/* STAGE 2: HANDWRITTEN COMPREHENSION (ALL 10 REQUIRED · UNLOCKS VOCAB) */}
      {/* ================================================================= */}
      {stage === 'comprehension' && (
        <main className="stg-comp-shell">
          <section className="tp-card stg-comp-banner">
            <div>
              <span className="tp-pill is-blue">
                Stage 2 · Stylus Handwriting on Wide Ruled Paper · All {activePassage.comprehension.length} Required
              </span>
              <h1>Handwritten Comprehension — {activePassage.title}</h1>
              <p className="stg-muted">
                Write neat full-sentence answers on the ruled lines for all {activePassage.comprehension.length} questions (blank answers don&apos;t count).
                Submitting all {activePassage.comprehension.length} answers unlocks Stage 3: Audio Vocabulary Work!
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
                  {activePassage.paragraphs.map((para, idx) => {
                    const refStrokes = mode === 'staging' ? (passageAnnotations.paragraphs?.[para.id] || []) : []
                    return (
                      <div
                        key={para.id}
                        ref={(el) => { compParaRefs.current[idx] = el }}
                        className="stg-comp-para"
                      >
                        <h4>{para.heading}</h4>
                        <div className="stg-comp-para-body-wrap">
                          <p>{para.text}</p>
                          {mode === 'staging' && refStrokes.length > 0 && (
                            <PassageAnnotationCanvas
                              strokes={refStrokes}
                              active={false}
                              readOnly
                              visible={showAnnotations}
                            />
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </aside>
            )}

            {/* Right: 10 Wide-Lined Stylus Comprehension Cards */}
            <section className="stg-comp-questions-pane">
              {compSubmittedSheet && (
                <div className="tp-card stg-report-summary">
                  <div className="stg-report-top">
                    <div>
                      <span className="tp-pill is-green">Submitted to Parent · Stage 3 Vocabulary Unlocked!</span>
                      <h2>
                        Stage 2 Complete ({compSubmittedSheet.writtenCount}/{compSubmittedSheet.total} Written)
                      </h2>
                    </div>
                    <button
                      type="button"
                      className="tp-btn-primary"
                      onClick={() => switchStage('vocab-write')}
                    >
                      Continue to Stage 3: Vocabulary (All 10) &rarr;
                    </button>
                  </div>

                  {(compSubmittedSheet.justFinishedDaily || compSubmittedSheet.awardKsh > 0) && (
                    <div className="stg-reward-celebration">
                      <strong>
                        {compSubmittedSheet.awardKsh > 0
                          ? `🎉 Full English Passage Complete! +KSh ${compSubmittedSheet.awardKsh} added to your Reward Vault!`
                          : `🎉 Full English Passage Complete! Finish all 3 of today's subjects to unlock KSh ${DAILY_PAIR_REWARD_KSH}!`}
                      </strong>
                    </div>
                  )}

                  <div className="stg-parent-gate-box">
                    {!todayEnglishWork.englishVocabDone ? (
                      <>
                        <strong>🎧 Next Up: Stage 3 — Listen &amp; Write Vocabulary (All 10 Words)</strong>
                        <p>
                          Great job completing all {activePassage.comprehension.length} comprehension questions! Compare your answers with the Model Answers below, then continue to Stage 3 to finish today&apos;s full English passage.
                        </p>
                      </>
                    ) : (
                      <>
                        <strong>📬 Waiting for Parent Review to Unlock Level {Math.min(STAGING_ENGLISH_PASSAGES.length, activeLevel.levelNumber + 1)}</strong>
                        <p>
                          Great effort! Both your Comprehension and Vocabulary sheets have been sent to Admin. Once your parent reviews your reasoning, they will unlock the next classic story for you.
                        </p>
                      </>
                    )}
                  </div>

                  {compSyncNote && <div className="stg-gemini-notice">{compSyncNote}</div>}
                </div>
              )}

              {activePassage.comprehension.map((q, idx) => {
                const isExpanded = expandedCompIds.has(q.id)
                const strokes = compStrokes[q.id] || []
                const inkCount = strokes.filter(s => !s.isEraser).length
                const isReady = inkCount >= 2

                return (
                  <article key={`${q.id}-${compResetCounter}`} className="tp-card stg-comp-q-card">
                    <div className="stg-q-meta">
                      <span className="stg-q-num">Question {idx + 1}</span>
                      <span className="stg-q-skill">{q.skill}</span>
                      <span className="stg-q-ref">{q.paragraphRef}</span>
                      <span className={`stg-ready-pill ${isReady ? 'is-ready' : 'is-pending'}`}>
                        {isReady ? '✓ Written' : 'Blank'}
                      </span>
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
                      <div className="stg-selfcheck-box is-stacked is-yes">
                        <div className="stg-selfcheck-top">
                          <strong>Official Model Answer &amp; Key Points</strong>
                        </div>
                        <p className="stg-model-prose">{q.modelAnswer}</p>
                        {q.markScheme && (
                          <p className="stg-key-sub">
                            <strong>What examiners look for:</strong>{' '}
                            {Array.isArray(q.markScheme) ? q.markScheme.join(' · ') : q.markScheme}
                          </p>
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
                      : `Submit All ${activePassage.comprehension.length} Handwritten Answers (${compDrawnCount}/${activePassage.comprehension.length})`}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tp-btn-primary stg-submit-ai-btn"
                    onClick={() => switchStage('vocab-write')}
                  >
                    Continue to Stage 3: Listen &amp; Write Vocabulary (All 10) &rarr;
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
