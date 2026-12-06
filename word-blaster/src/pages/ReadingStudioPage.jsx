import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion as Motion, AnimatePresence } from 'framer-motion'
import { useSound } from '../context/SoundContext'
import { learnerApi, quizSessionApi } from '../utils/api'
import { recordDailyQuestAnswer } from '../data/curriculum'
import { isAdminPreviewMode } from '../utils/adminPreview'
import {
  ENGLISH_PASSAGES,
  computeEnglishMasterySummary,
  getPassageProgress,
  readEnglishProgress,
  updateEnglishPassageProgress
} from '../data/englishPassages'
import TopNavBar from '../components/TopNavBar'
import EnglishTypingCanvas from '../components/EnglishTypingCanvas'
import { ObservatoryIcon } from '../components/RealmIcons'
import './ReadingStudioPage.css'

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫']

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

function pickUkEnglishVoice() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null
  return (
    voices.find(v => /Google UK English Female/i.test(v.name)) ||
    voices.find(v => /Google UK English Male/i.test(v.name)) ||
    voices.find(v => v.lang === 'en-GB') ||
    voices.find(v => v.lang.startsWith('en-')) ||
    voices.find(v => v.lang.startsWith('en')) ||
    null
  )
}

function speakText(text, { rate = 0.94, onEnd } = {}) {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    onEnd?.()
    return
  }
  window.speechSynthesis.cancel()
  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = 'en-GB'
  utter.rate = rate
  utter.pitch = 1
  const voice = pickUkEnglishVoice()
  if (voice) utter.voice = voice
  utter.onend = () => onEnd?.()
  utter.onerror = () => onEnd?.()
  window.speechSynthesis.speak(utter)
}

function stopSpeech() {
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel()
  }
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function shuffleWithSeed(items, seedStr) {
  const arr = [...items]
  let h = 2166136261
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    h = Math.imul(h ^ (h >>> 15), 2246822519)
    h ^= h >>> 13
    const j = Math.abs(h) % (i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * Splits a paragraph into plain text segments and interactive highlighted vocabulary tokens.
 */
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

/**
 * Highlights the target word inside an MCQ sentence.
 */
function renderHighlightedSentence(sentence, target) {
  if (!target) return sentence
  const regex = new RegExp(`(\\b${escapeRegExp(target)}\\b)`, 'gi')
  const parts = sentence.split(regex)
  return parts.map((part, idx) =>
    part.toLowerCase() === target.toLowerCase() ? (
      <mark key={idx} className="eng-mcq-highlight">{part}</mark>
    ) : (
      <span key={idx}>{part}</span>
    )
  )
}

/**
 * Renders a fill-in-the-blank MCQ sentence with a tactile blank pill.
 */
function renderFillSentence(sentence, filledWord, isSubmitted, isCorrect) {
  const parts = sentence.split('________')
  if (parts.length < 2) return sentence
  return (
    <>
      {parts[0]}
      <span
        className={`eng-mcq-blank ${
          filledWord ? 'has-word' : ''
        } ${
          isSubmitted ? (isCorrect ? 'is-correct' : 'is-wrong') : ''
        }`}
      >
        {filledWord || '________'}
      </span>
      {parts.slice(1).join('________')}
    </>
  )
}

/**
 * Builds the Stage 3 unrelated-sentence MCQ deck for a passage.
 */
function buildMcqDeck(passage, mode = 'standard') {
  const deck = []
  passage.vocab.forEach((v, idx) => {
    const fillQ = {
      id: `${v.id}_fill`,
      vocabId: v.id,
      word: v.word,
      type: 'fill',
      badge: 'Fill the Blank · New Context',
      prompt: 'Choose the vocabulary word that fits this everyday sentence:',
      sentence: v.mcqFill.sentence,
      options: shuffleWithSeed(v.mcqFill.options, `${v.id}-fill`),
      answer: v.mcqFill.answer,
      explanation: v.mcqFill.explanation,
      simpleDefinition: v.simpleDefinition,
      plainClues: v.plainClues
    }
    const meaningQ = {
      id: `${v.id}_meaning`,
      vocabId: v.id,
      word: v.word,
      type: 'meaning',
      badge: 'Word Meaning · New Context',
      prompt: `What does "${v.mcqMeaning.highlighted}" mean in this sentence?`,
      sentence: v.mcqMeaning.sentence,
      highlighted: v.mcqMeaning.highlighted,
      options: shuffleWithSeed(v.mcqMeaning.options, `${v.id}-meaning`),
      answer: v.mcqMeaning.answer,
      explanation: v.mcqMeaning.explanation,
      simpleDefinition: v.simpleDefinition,
      plainClues: v.plainClues
    }

    if (mode === 'deep') {
      deck.push(fillQ, meaningQ)
    } else {
      // Standard mode: 10 varied questions (alternating Fill-in-the-Blank & Meaning-in-Sentence)
      deck.push(idx % 2 === 0 ? fillQ : meaningQ)
    }
  })
  return deck
}

function ReadingStudioPage() {
  const { playSound } = useSound()
  const trackingId = getTrackingId()

  const [progressMap, setProgressMap] = useState(() => readEnglishProgress())
  const [activePassageId, setActivePassageId] = useState(null)
  const [stage, setStage] = useState('read') // 'read' | 'type' | 'mcq'

  // Stage 1: Illuminated Reader state
  const [fontScale, setFontScale] = useState('md') // 'sm' | 'md' | 'lg'
  const [activeVocabId, setActiveVocabId] = useState(null)
  const [seenParagraphs, setSeenParagraphs] = useState(() => new Set([0]))
  const [speakingTarget, setSpeakingTarget] = useState(null) // null | 'full' | paragraphIndex | vocabId
  const [lockNotice, setLockNotice] = useState('')

  // Stage 2: Typing Practice state
  const [typingMode, setTypingMode] = useState('vocab') // 'vocab' | 'passage'
  const [vocabTypeIdx, setVocabTypeIdx] = useState(0)
  const [vocabTypeStep, setVocabTypeStep] = useState('word') // 'word' | 'sentence' | 'done'
  const [paraTypeIdx, setParaTypeIdx] = useState(0)
  const [paraTypeDone, setParaTypeDone] = useState(false)
  const [showKeyboard, setShowKeyboard] = useState(true)
  const [liveMetrics, setLiveMetrics] = useState({ wpm: 0, accuracy: 100, progress: 0 })

  // Stage 3: Vocab MCQ Lab state
  const [mcqDeckMode, setMcqDeckMode] = useState('standard') // 'standard' | 'deep'
  const [mcqQueue, setMcqQueue] = useState([])
  const [mcqIdx, setMcqIdx] = useState(0)
  const [mcqSelected, setMcqSelected] = useState(null)
  const [mcqSubmitted, setMcqSubmitted] = useState(false)
  const [mcqLog, setMcqLog] = useState([])
  const [mcqStreak, setMcqStreak] = useState(0)
  const [mcqFinished, setMcqFinished] = useState(false)

  // Session & focus reporting refs
  const sessionIdRef = useRef(null)
  const sessionPromiseRef = useRef(null)
  const sessionStartRef = useRef(0)
  const scoreRef = useRef(0)
  const bestStreakRef = useRef(0)
  const paragraphRefs = useRef({})
  const readAllCancelRef = useRef(false)

  const activePassage = useMemo(
    () => ENGLISH_PASSAGES.find(p => p.id === activePassageId) || null,
    [activePassageId]
  )

  const activeRecord = useMemo(
    () => (activePassage ? getPassageProgress(progressMap, activePassage.id) : null),
    [progressMap, activePassage]
  )

  const overallSummary = useMemo(
    () => computeEnglishMasterySummary(progressMap),
    [progressMap]
  )

  // Clean up speech on unmount or passage change
  useEffect(() => {
    return () => {
      readAllCancelRef.current = true
      stopSpeech()
    }
  }, [activePassageId, stage])

  // Flush backend quiz session safely
  const flushSession = useCallback(() => {
    if (!sessionIdRef.current || !sessionStartRef.current) return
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
    const onUnload = () => flushSession()
    window.addEventListener('beforeunload', onUnload)
    return () => {
      window.removeEventListener('beforeunload', onUnload)
      flushSession()
    }
  }, [flushSession])

  // Track tab visibility during active passage study
  useEffect(() => {
    if (!activePassageId) return undefined
    const handleVisibility = () => {
      const sid = sessionIdRef.current
      if (!sid) return
      quizSessionApi.recordTabEvent(sid, document.hidden ? 'left' : 'returned').catch(console.error)
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [activePassageId])

  const recordSessionAnswer = useCallback((payload) => {
    if (sessionIdRef.current) {
      quizSessionApi.recordAnswer(sessionIdRef.current, payload).catch(console.error)
    } else if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then(sid => {
        if (sid) quizSessionApi.recordAnswer(sid, payload).catch(console.error)
      }).catch(console.error)
    }
  }, [])

  // Observe paragraphs scrolling into view during Stage 1 reading
  useEffect(() => {
    if (!activePassage || stage !== 'read') return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.dataset.paraIndex)
            if (Number.isFinite(idx)) {
              setSeenParagraphs(prev => {
                if (prev.has(idx)) return prev
                const next = new Set(prev)
                next.add(idx)
                return next
              })
            }
          }
        })
      },
      { threshold: 0.35 }
    )

    activePassage.paragraphs.forEach((_, idx) => {
      const el = paragraphRefs.current[idx]
      if (el) observer.observe(el)
    })

    return () => observer.disconnect()
  }, [activePassage, stage])

  // Open a passage — ALWAYS lands on Stage 1 (Read First!)
  const handleOpenPassage = useCallback((passage) => {
    flushSession()
    readAllCancelRef.current = true
    stopSpeech()
    playSound('gameStart')

    setActivePassageId(passage.id)
    setStage('read')
    setActiveVocabId(passage.vocab[0]?.id || null)
    setSeenParagraphs(new Set([0]))
    setSpeakingTarget(null)
    setLockNotice('')

    setTypingMode('vocab')
    setVocabTypeIdx(0)
    setVocabTypeStep('word')
    setParaTypeIdx(0)
    setParaTypeDone(false)
    setLiveMetrics({ wpm: 0, accuracy: 100, progress: 0 })

    setMcqDeckMode('standard')
    setMcqQueue(buildMcqDeck(passage, 'standard'))
    setMcqIdx(0)
    setMcqSelected(null)
    setMcqSubmitted(false)
    setMcqLog([])
    setMcqStreak(0)
    setMcqFinished(false)

    if (!isAdminPreviewMode()) {
      const learner = readLearnerAccount()
      sessionStartRef.current = Date.now()
      scoreRef.current = 0
      bestStreakRef.current = 0
      sessionIdRef.current = null
      sessionPromiseRef.current = quizSessionApi.start({
        learnerId: learner?.id || null,
        playerName: learner?.name || 'Anonymous',
        subject: 'English',
        topics: [passage.title],
        gameMode: 'english-studio',
        minTimeRequired: 30 * 60
      }).then(res => {
        sessionIdRef.current = res?.sessionId || null
        return sessionIdRef.current
      }).catch(err => {
        console.error('Failed to start English Studio session:', err)
        return null
      })
    }

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [flushSession, playSound])

  const handleBackToLibrary = () => {
    flushSession()
    readAllCancelRef.current = true
    stopSpeech()
    playSound('click')
    setActivePassageId(null)
    setSpeakingTarget(null)
  }

  // Vocabulary click / discovery in Stage 1
  const handleInspectVocab = (vocabItem) => {
    playSound('click')
    setActiveVocabId(vocabItem.id)
    if (!activePassage) return
    const updated = updateEnglishPassageProgress(activePassage.id, (prev) => {
      const set = new Set(prev.exploredVocabIds)
      set.add(vocabItem.id)
      return { ...prev, exploredVocabIds: Array.from(set) }
    })
    setProgressMap(updated)
  }

  const handleSpeakWord = (vocabItem, e) => {
    e?.stopPropagation()
    readAllCancelRef.current = true
    if (speakingTarget === vocabItem.id) {
      stopSpeech()
      setSpeakingTarget(null)
      return
    }
    setSpeakingTarget(vocabItem.id)
    speakText(`${vocabItem.word}. ${vocabItem.simpleDefinition}`, {
      rate: 0.9,
      onEnd: () => setSpeakingTarget(prev => (prev === vocabItem.id ? null : prev))
    })
  }

  const handleSpeakParagraph = (idx, text) => {
    readAllCancelRef.current = true
    if (speakingTarget === idx) {
      stopSpeech()
      setSpeakingTarget(null)
      return
    }
    setSpeakingTarget(idx)
    setSeenParagraphs(prev => new Set(prev).add(idx))
    speakText(text, {
      rate: 0.93,
      onEnd: () => setSpeakingTarget(prev => (prev === idx ? null : prev))
    })
  }

  const handleToggleReadWholePassage = () => {
    if (!activePassage) return
    if (speakingTarget === 'full') {
      readAllCancelRef.current = true
      stopSpeech()
      setSpeakingTarget(null)
      return
    }
    readAllCancelRef.current = false
    setSpeakingTarget('full')

    const playNext = (index) => {
      if (readAllCancelRef.current || index >= activePassage.paragraphs.length) {
        setSpeakingTarget(null)
        return
      }
      setSeenParagraphs(prev => new Set(prev).add(index))
      const el = paragraphRefs.current[index]
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      speakText(activePassage.paragraphs[index].text, {
        rate: 0.94,
        onEnd: () => {
          if (!readAllCancelRef.current) playNext(index + 1)
        }
      })
    }
    playNext(0)
  }

  // Mark passage read & unlock Typing + MCQ stages
  const handleCompleteReading = (nextStage = 'type') => {
    if (!activePassage) return
    readAllCancelRef.current = true
    stopSpeech()
    setSpeakingTarget(null)
    playSound('streak')

    const updated = updateEnglishPassageProgress(activePassage.id, (prev) => ({
      ...prev,
      hasReadPassage: true
    }))
    setProgressMap(updated)
    recordDailyQuestAnswer(trackingId, 'English', 1)
    setLockNotice('')
    setStage(nextStage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleStageSwitch = (targetStage) => {
    if (targetStage === stage) return
    if (targetStage !== 'read' && !activeRecord?.hasReadPassage) {
      playSound('wrong')
      setLockNotice('Read the full passage first so you have the whole picture before practising!')
      window.setTimeout(() => setLockNotice(''), 3800)
      return
    }
    readAllCancelRef.current = true
    stopSpeech()
    setSpeakingTarget(null)
    playSound('click')
    setLockNotice('')
    setStage(targetStage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Stage 2: Typing handlers
  const currentTypingVocab = activePassage?.vocab[vocabTypeIdx] || null
  const currentTypingPara = activePassage?.paragraphs[paraTypeIdx] || null

  const handleTypingKeystroke = useCallback((isCorrect) => {
    if (!isCorrect) {
      playSound('wrong')
    }
  }, [playSound])

  const handleVocabWordTyped = useCallback((summary) => {
    if (!activePassage || !currentTypingVocab) return
    playSound('correct')
    if (vocabTypeStep === 'word') {
      setVocabTypeStep('sentence')
    } else if (vocabTypeStep === 'sentence') {
      scoreRef.current += 15
      const updated = updateEnglishPassageProgress(activePassage.id, (prev) => {
        const typedSet = new Set(prev.typedVocabIds)
        typedSet.add(currentTypingVocab.id)
        return {
          ...prev,
          typedVocabIds: Array.from(typedSet),
          bestWpm: Math.max(prev.bestWpm || 0, summary.wpm || 0),
          bestAccuracy: Math.max(prev.bestAccuracy || 0, summary.accuracy || 0)
        }
      })
      setProgressMap(updated)
      recordDailyQuestAnswer(trackingId, 'English', 1)
      recordSessionAnswer({
        questionId: `eng_type_${currentTypingVocab.id}`,
        questionText: `[Vocab Typing · ${activePassage.title}] Type "${currentTypingVocab.word}" in context`,
        correctAnswer: currentTypingVocab.typingSentence,
        givenAnswer: `${currentTypingVocab.word} (${summary.wpm} WPM · ${summary.accuracy}% acc)`,
        isCorrect: summary.accuracy >= 80,
        outcome: summary.accuracy >= 80 ? 'correct' : 'wrong',
        subject: 'English',
        topic: `${activePassage.title} · Typing`,
        timeTakenMs: 0
      })
      setVocabTypeStep('done')
    }
  }, [activePassage, currentTypingVocab, vocabTypeStep, playSound, trackingId, recordSessionAnswer])

  const handleNextVocabWord = () => {
    if (!activePassage) return
    playSound('click')
    if (vocabTypeIdx + 1 < activePassage.vocab.length) {
      setVocabTypeIdx(prev => prev + 1)
      setVocabTypeStep('word')
      setLiveMetrics({ wpm: 0, accuracy: 100, progress: 0 })
    } else {
      playSound('streak')
      setStage('mcq')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handlePassageParaTyped = useCallback((summary) => {
    if (!activePassage || !currentTypingPara) return
    playSound('streak')
    scoreRef.current += 25
    const updated = updateEnglishPassageProgress(activePassage.id, (prev) => {
      const paraSet = new Set(prev.typedParagraphIds)
      paraSet.add(currentTypingPara.id)
      return {
        ...prev,
        typedParagraphIds: Array.from(paraSet),
        bestWpm: Math.max(prev.bestWpm || 0, summary.wpm || 0),
        bestAccuracy: Math.max(prev.bestAccuracy || 0, summary.accuracy || 0)
      }
    })
    setProgressMap(updated)
    recordDailyQuestAnswer(trackingId, 'English', 1)
    recordSessionAnswer({
      questionId: `eng_para_${currentTypingPara.id}`,
      questionText: `[Passage Typing · ${activePassage.title}] ${currentTypingPara.heading}`,
      correctAnswer: currentTypingPara.heading,
      givenAnswer: `Completed (${summary.wpm} WPM · ${summary.accuracy}% acc)`,
      isCorrect: true,
      outcome: 'correct',
      subject: 'English',
      topic: `${activePassage.title} · Passage Typing`,
      timeTakenMs: 0
    })
    setParaTypeDone(true)
  }, [activePassage, currentTypingPara, playSound, trackingId, recordSessionAnswer])

  // Stage 3: MCQ Lab handlers
  const currentMcq = mcqQueue[mcqIdx] || null

  const startMcqRound = (mode, customQueue = null) => {
    if (!activePassage) return
    playSound('click')
    const queue = customQueue || buildMcqDeck(activePassage, mode)
    setMcqDeckMode(mode)
    setMcqQueue(queue)
    setMcqIdx(0)
    setMcqSelected(null)
    setMcqSubmitted(false)
    setMcqLog([])
    setMcqStreak(0)
    setMcqFinished(false)
  }

  const handleSelectMcqOption = useCallback((option) => {
    if (mcqSubmitted || !currentMcq || !activePassage) return
    const isCorrect = option === currentMcq.answer
    setMcqSelected(option)
    setMcqSubmitted(true)

    const nextStreak = isCorrect ? mcqStreak + 1 : 0
    setMcqStreak(nextStreak)
    if (nextStreak > bestStreakRef.current) bestStreakRef.current = nextStreak

    if (isCorrect) {
      scoreRef.current += 20
      playSound('correct', { streak: nextStreak })
    } else {
      playSound('wrong')
    }

    const entry = { question: currentMcq, chosen: option, isCorrect }
    setMcqLog(prev => [...prev, entry])
    recordDailyQuestAnswer(trackingId, 'English', 1)

    if (isCorrect) {
      const updated = updateEnglishPassageProgress(activePassage.id, (prev) => {
        const mastered = new Set(prev.mcqMasteredIds)
        mastered.add(currentMcq.vocabId)
        return { ...prev, mcqMasteredIds: Array.from(mastered) }
      })
      setProgressMap(updated)
    }

    recordSessionAnswer({
      questionId: currentMcq.id,
      questionText: `[Vocab MCQ · ${currentMcq.word}] ${currentMcq.sentence}`,
      correctAnswer: currentMcq.answer,
      givenAnswer: option,
      isCorrect,
      outcome: isCorrect ? 'correct' : 'wrong',
      subject: 'English',
      topic: `${activePassage.title} · Vocab MCQs`,
      timeTakenMs: 0
    })
  }, [mcqSubmitted, currentMcq, activePassage, mcqStreak, playSound, trackingId, recordSessionAnswer])

  const handleAdvanceMcq = useCallback(() => {
    if (!mcqSubmitted || !activePassage) return
    playSound('click')
    if (mcqIdx + 1 < mcqQueue.length) {
      setMcqIdx(prev => prev + 1)
      setMcqSelected(null)
      setMcqSubmitted(false)
    } else {
      const correctCount = mcqLog.filter(item => item.isCorrect).length
      const updated = updateEnglishPassageProgress(activePassage.id, (prev) => ({
        ...prev,
        bestMcqScore: Math.max(prev.bestMcqScore || 0, correctCount),
        bestMcqTotal: Math.max(prev.bestMcqTotal || 0, mcqQueue.length)
      }))
      setProgressMap(updated)
      playSound('focusBlockComplete')
      setMcqFinished(true)
    }
  }, [mcqSubmitted, activePassage, mcqIdx, mcqQueue.length, mcqLog, playSound])

  // Keyboard shortcuts for Stage 3 MCQs (1-4 or A-D to select, Enter to continue)
  useEffect(() => {
    if (stage !== 'mcq' || mcqFinished || !currentMcq) return undefined
    const onKeyDown = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return
      if (!mcqSubmitted) {
        const keyMap = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 }
        const idx = keyMap[e.key.toLowerCase()]
        if (idx !== undefined && currentMcq.options[idx]) {
          e.preventDefault()
          handleSelectMcqOption(currentMcq.options[idx])
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        handleAdvanceMcq()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [stage, mcqFinished, currentMcq, mcqSubmitted, handleSelectMcqOption, handleAdvanceMcq])

  // Build quick lookup map: vocabId -> 1-based number badge
  const vocabNumberMap = useMemo(() => {
    const map = new Map()
    if (!activePassage) return map
    activePassage.vocab.forEach((v, idx) => {
      map.set(v.id, idx)
    })
    return map
  }, [activePassage])

  // =========================================================================
  // VIEW 0: PASSAGE LIBRARY SHELF
  // =========================================================================
  if (!activePassage) {
    return (
      <div className="eng-studio-page" data-realm="english">
        <TopNavBar />
        <main className="eng-shell">
          <Motion.section
            className="eng-library-hero tp-card"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
          >
            <div className="eng-hero-copy">
              <span className="eng-eyebrow">
                UK Year 9–10 · Age 14–15 · Copyright-Free Anthology
              </span>
              <h1>English Reading, Vocab &amp; Typing Studio</h1>
              <p>
                Read the full <strong>7–8 paragraph passage first</strong> with easy-English
                vocabulary clues arranged right beside each paragraph so you grasp the whole
                picture. Then lock every word into memory through <strong>touch typing</strong> and{' '}
                <strong>brand-new sentence MCQs</strong>.
              </p>

              <div className="eng-method-strip">
                <span className="eng-method-step">
                  <strong>1</strong> Read Full Passage + Margin Vocab
                </span>
                <span className="eng-method-arrow">&rarr;</span>
                <span className="eng-method-step">
                  <strong>2</strong> Touch-Type Words &amp; Paragraphs
                </span>
                <span className="eng-method-arrow">&rarr;</span>
                <span className="eng-method-step">
                  <strong>3</strong> Fresh-Context Vocab MCQs
                </span>
              </div>
            </div>

            <div className="eng-hero-stats">
              <div className="eng-stat-box">
                <span className="eng-stat-label">Passages Read</span>
                <strong className="mono-num">
                  {overallSummary.passagesRead} / {overallSummary.totalPassages}
                </strong>
              </div>
              <div className="eng-stat-box">
                <span className="eng-stat-label">Words Typed</span>
                <strong className="mono-num">
                  {overallSummary.vocabTyped} / {overallSummary.totalVocab}
                </strong>
              </div>
              <div className="eng-stat-box">
                <span className="eng-stat-label">MCQs Mastered</span>
                <strong className="mono-num">
                  {overallSummary.vocabMcqMastered} / {overallSummary.totalVocab}
                </strong>
              </div>
              <div className="eng-stat-box">
                <span className="eng-stat-label">Best Speed</span>
                <strong className="mono-num">
                  {overallSummary.bestWpm > 0 ? `${overallSummary.bestWpm} WPM` : '—'}
                </strong>
              </div>
            </div>
          </Motion.section>

          <section className="eng-passages-grid" aria-label="Reading Passages Anthology">
            {ENGLISH_PASSAGES.map((passage, idx) => {
              const rec = getPassageProgress(progressMap, passage.id)
              const typedCount = rec.typedVocabIds.length
              const mcqCount = rec.mcqMasteredIds.length
              return (
                <Motion.article
                  key={passage.id}
                  className="eng-passage-card tp-card"
                  style={{ '--p-accent': passage.accent, '--p-soft': passage.accentSoft }}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                  onClick={() => handleOpenPassage(passage)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleOpenPassage(passage)
                    }
                  }}
                >
                  <div className="eng-card-top">
                    <span className="eng-genre-pill">{passage.genre}</span>
                    <span className="eng-copyright-pill">{passage.copyrightNotice}</span>
                  </div>

                  <h2 className="eng-card-title">{passage.title}</h2>
                  <p className="eng-card-subtitle">{passage.subtitle}</p>
                  <p className="eng-card-excerpt">
                    {passage.paragraphs[0].text.slice(0, 148)}&hellip;
                  </p>

                  <div className="eng-card-meta">
                    <span>{passage.paragraphs.length} Paragraphs</span>
                    <span>&middot;</span>
                    <span>{passage.vocab.length} Key Words</span>
                    <span>&middot;</span>
                    <span>~{passage.readingTimeMin} min read</span>
                  </div>

                  <div className="eng-card-progress-pills">
                    <span className={`eng-mini-badge ${rec.hasReadPassage ? 'is-done' : ''}`}>
                      {rec.hasReadPassage ? '✓ Read' : '1. Read First'}
                    </span>
                    <span className={`eng-mini-badge ${typedCount >= passage.vocab.length ? 'is-done' : ''}`}>
                      {typedCount >= passage.vocab.length
                        ? `✓ Typed ${typedCount}/${passage.vocab.length}`
                        : `2. Type ${typedCount}/${passage.vocab.length}`}
                    </span>
                    <span className={`eng-mini-badge ${mcqCount >= passage.vocab.length ? 'is-done' : ''}`}>
                      {mcqCount >= passage.vocab.length
                        ? `✓ MCQs ${mcqCount}/${passage.vocab.length}`
                        : `3. MCQs ${mcqCount}/${passage.vocab.length}`}
                    </span>
                  </div>

                  <div className="eng-card-footer">
                    <span className="eng-level-tag">{passage.ukLevel}</span>
                    <span className="eng-open-cta">
                      {rec.hasReadPassage ? 'Continue Study' : 'Start Reading'}
                      <ObservatoryIcon name="arrow-right" size={15} />
                    </span>
                  </div>
                </Motion.article>
              )
            })}
          </section>
        </main>
      </div>
    )
  }

  // =========================================================================
  // ACTIVE PASSAGE STUDIO (STAGE 1: READ -> STAGE 2: TYPE -> STAGE 3: MCQ)
  // =========================================================================
  const hasRead = Boolean(activeRecord?.hasReadPassage)
  const exploredSet = new Set(activeRecord?.exploredVocabIds || [])
  const typedVocabSet = new Set(activeRecord?.typedVocabIds || [])
  const typedParaSet = new Set(activeRecord?.typedParagraphIds || [])
  const readProgressPct = Math.round((seenParagraphs.size / activePassage.paragraphs.length) * 100)

  const renderMarginCard = (vocabItem) => {
    const numIdx = vocabNumberMap.get(vocabItem.id) ?? 0
    const isActive = activeVocabId === vocabItem.id
    const isExplored = exploredSet.has(vocabItem.id)
    const isSpeaking = speakingTarget === vocabItem.id
    return (
      <aside
        key={vocabItem.id}
        className={`eng-margin-card side-${vocabItem.side} ${isActive ? 'is-active' : ''} ${isExplored ? 'is-explored' : ''}`}
        onClick={() => handleInspectVocab(vocabItem)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleInspectVocab(vocabItem)
          }
        }}
      >
        <div className="eng-margin-head">
          <div className="eng-margin-word-wrap">
            <span className="eng-margin-num">{CIRCLED_NUMS[numIdx] || `${numIdx + 1}.`}</span>
            <strong className="eng-margin-word">{vocabItem.word}</strong>
          </div>
          <button
            type="button"
            className={`eng-margin-speak ${isSpeaking ? 'is-speaking' : ''}`}
            onClick={(e) => handleSpeakWord(vocabItem, e)}
            title={`Pronounce ${vocabItem.word}`}
            aria-label={`Pronounce ${vocabItem.word}`}
          >
            {isSpeaking ? '■' : '🔊'}
          </button>
        </div>

        <div className="eng-margin-phonetic">
          <span>/{vocabItem.phonetic}/</span>
          <span>&middot;</span>
          <em>{vocabItem.pos}</em>
          {isExplored && <span className="eng-explored-tick">✓</span>}
        </div>

        <p className="eng-margin-def">{vocabItem.simpleDefinition}</p>

        <div className="eng-margin-clues">
          {vocabItem.plainClues.map((clue) => (
            <span key={clue} className="eng-clue-chip">{clue}</span>
          ))}
        </div>

        {isActive && (
          <div className="eng-margin-example">
            <span className="eng-example-lbl">Everyday use:</span>
            <p>&ldquo;{vocabItem.everydaySentence}&rdquo;</p>
          </div>
        )}
      </aside>
    )
  }

  return (
    <div
      className="eng-studio-page"
      data-realm="english"
      style={{ '--p-accent': activePassage.accent, '--p-soft': activePassage.accentSoft }}
    >
      <TopNavBar compact />

      {/* Sticky 3-Stage Journey Stepper Bar */}
      <div className="eng-journey-bar">
        <div className="eng-journey-inner">
          <button
            type="button"
            className="tp-btn-secondary eng-back-btn"
            onClick={handleBackToLibrary}
          >
            &larr; Passages
          </button>

          <nav className="eng-stepper" aria-label="English study stages">
            <button
              type="button"
              className={`eng-step-btn ${stage === 'read' ? 'is-active' : ''} ${hasRead ? 'is-complete' : ''}`}
              onClick={() => handleStageSwitch('read')}
            >
              <span className="eng-step-num">{hasRead ? '✓' : '1'}</span>
              <span>Read &amp; Vocab</span>
            </button>

            <span className="eng-step-connector" aria-hidden="true" />

            <button
              type="button"
              className={`eng-step-btn ${stage === 'type' ? 'is-active' : ''} ${!hasRead ? 'is-locked' : ''} ${typedVocabSet.size >= activePassage.vocab.length ? 'is-complete' : ''}`}
              onClick={() => handleStageSwitch('type')}
              title={hasRead ? 'Practise vocabulary and passage typing' : 'Read the passage first to unlock'}
            >
              <span className="eng-step-num">
                {!hasRead ? '🔒' : typedVocabSet.size >= activePassage.vocab.length ? '✓' : '2'}
              </span>
              <span>Typing Practice</span>
            </button>

            <span className="eng-step-connector" aria-hidden="true" />

            <button
              type="button"
              className={`eng-step-btn ${stage === 'mcq' ? 'is-active' : ''} ${!hasRead ? 'is-locked' : ''} ${(activeRecord?.mcqMasteredIds?.length || 0) >= activePassage.vocab.length ? 'is-complete' : ''}`}
              onClick={() => handleStageSwitch('mcq')}
              title={hasRead ? 'Practise vocabulary MCQs in unrelated sentences' : 'Read the passage first to unlock'}
            >
              <span className="eng-step-num">
                {!hasRead ? '🔒' : (activeRecord?.mcqMasteredIds?.length || 0) >= activePassage.vocab.length ? '✓' : '3'}
              </span>
              <span>Vocab MCQs</span>
            </button>
          </nav>

          <div className="eng-journey-tools">
            {stage === 'read' && (
              <>
                <div className="eng-font-controls" role="group" aria-label="Text size">
                  {['sm', 'md', 'lg'].map(sz => (
                    <button
                      key={sz}
                      type="button"
                      className={`eng-font-btn ${fontScale === sz ? 'is-active' : ''}`}
                      onClick={() => setFontScale(sz)}
                    >
                      {sz === 'sm' ? 'A-' : sz === 'md' ? 'A' : 'A+'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={`eng-listen-all-btn ${speakingTarget === 'full' ? 'is-speaking' : ''}`}
                  onClick={handleToggleReadWholePassage}
                >
                  {speakingTarget === 'full' ? '■ Stop Audio' : '🔊 Read Aloud'}
                </button>
              </>
            )}

            {stage === 'type' && (
              <div className="eng-live-hud mono-num">
                <span>{liveMetrics.wpm} WPM</span>
                <span>&middot;</span>
                <span>{liveMetrics.accuracy}% Acc</span>
              </div>
            )}

            {stage === 'mcq' && (
              <div className="eng-live-hud mono-num">
                <span>Streak: {mcqStreak}</span>
              </div>
            )}
          </div>
        </div>

        {lockNotice && (
          <div className="eng-lock-toast" role="alert">
            {lockNotice}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* STAGE 1: ILLUMINATED READER WITH FANCY MARGIN VOCABULARY          */}
      {/* ================================================================= */}
      {stage === 'read' && (
        <main className="eng-reader-shell">
          {/* Reader Header Banner */}
          <header className="eng-reader-banner tp-card">
            <div className="eng-reader-banner-top">
              <div className="eng-reader-tags">
                <span className="eng-genre-pill">{activePassage.genre}</span>
                <span className="eng-meta-pill">{activePassage.ukLevel}</span>
                <span className="eng-meta-pill">{activePassage.paragraphs.length} Paragraphs</span>
                <span className="eng-copyright-pill">{activePassage.copyrightNotice}</span>
              </div>
              <div className="eng-reading-progress-wrap">
                <div className="eng-reading-progress-labels">
                  <span>Reading Progress: {seenParagraphs.size}/{activePassage.paragraphs.length} paragraphs</span>
                  <span>Vocab Clues Checked: {exploredSet.size}/{activePassage.vocab.length}</span>
                </div>
                <div className="tp-progress-track">
                  <div className="tp-progress-fill" style={{ width: `${readProgressPct}%` }} />
                </div>
              </div>
            </div>

            <h1 className="eng-folio-title">{activePassage.title}</h1>
            <p className="eng-folio-subtitle">{activePassage.contextBrief}</p>

            <div className="eng-vocab-glance-bar">
              <span className="eng-glance-label">Words to spot as you read:</span>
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

          {/* 3-Column Illuminated Folio: Left Margin Vocab | Centre Passage | Right Margin Vocab */}
          <section className={`eng-illuminated-folio font-${fontScale}`} aria-label="Reading Passage with Margin Vocabulary">
            {activePassage.paragraphs.map((para, pIdx) => {
              const paraVocab = activePassage.vocab.filter(v => v.paragraphIndex === pIdx)
              const leftVocab = paraVocab.filter(v => v.side === 'left')
              const rightVocab = paraVocab.filter(v => v.side === 'right')
              const segments = buildParagraphSegments(para.text, paraVocab)
              const isSpeakingPara = speakingTarget === pIdx
              const isSeen = seenParagraphs.has(pIdx)

              return (
                <div
                  key={para.id}
                  ref={(el) => { paragraphRefs.current[pIdx] = el }}
                  data-para-index={pIdx}
                  className={`eng-folio-row ${isSpeakingPara ? 'is-speaking' : ''}`}
                >
                  {/* Left Vocab Margin */}
                  <div className="eng-margin-rail is-left">
                    {leftVocab.map(renderMarginCard)}
                  </div>

                  {/* Centre Passage Paragraph */}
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
                        if (seg.type === 'text') {
                          return <span key={sIdx}>{seg.value}</span>
                        }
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

                    {/* Compact Mobile/Tablet Vocab Cards (shown below paragraph when < 1140px) */}
                    {paraVocab.length > 0 && (
                      <div className="eng-mobile-vocab-stack">
                        {paraVocab.map(renderMarginCard)}
                      </div>
                    )}
                  </article>

                  {/* Right Vocab Margin */}
                  <div className="eng-margin-rail is-right">
                    {rightVocab.map(renderMarginCard)}
                  </div>
                </div>
              )
            })}
          </section>

          {/* Bottom Whole-Picture Wrap-Up & Unlock CTA */}
          <section className="eng-read-finish-card tp-card">
            <div className="eng-finish-copy">
              <span className="tp-pill is-green">Whole Picture Complete</span>
              <h2>Ready to Put Your New Words into Action?</h2>
              <p className="eng-big-picture-recap">{activePassage.bigPictureSummary}</p>
              <p className="eng-finish-note">
                You now have the full story and easy-English clues for all{' '}
                <strong>{activePassage.vocab.length} vocabulary words</strong>. Next, practise
                spelling and using them through typing, then test your understanding in brand-new
                sentences!
              </p>
            </div>

            <div className="eng-finish-actions">
              <button
                type="button"
                className="tp-btn-primary eng-unlock-btn"
                onClick={() => handleCompleteReading('type')}
              >
                <span>I&apos;ve Read the Whole Passage — Start Typing Practice</span>
                <ObservatoryIcon name="arrow-right" size={17} />
              </button>

              {hasRead && (
                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={() => handleCompleteReading('mcq')}
                >
                  Jump to Vocab MCQs &rarr;
                </button>
              )}
            </div>
          </section>
        </main>
      )}

      {/* ================================================================= */}
      {/* STAGE 2: TYPING PRACTICE (VOCAB DOJO + FULL PASSAGE TYPING)       */}
      {/* ================================================================= */}
      {stage === 'type' && (
        <main className="eng-stage-shell">
          <section className="eng-stage-header tp-card">
            <div className="eng-stage-header-copy">
              <span className="eng-eyebrow">Stage 2 · Touch Typing Mastery</span>
              <h1>{activePassage.title} — Typing Studio</h1>
              <p>
                Practise each vocabulary word through character-by-character typing, or type
                straight through the full passage you just read with Power Words highlighted.
              </p>
            </div>

            <div className="eng-submode-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={typingMode === 'vocab'}
                className={`eng-subtab ${typingMode === 'vocab' ? 'is-active' : ''}`}
                onClick={() => {
                  playSound('click')
                  setTypingMode('vocab')
                  setLiveMetrics({ wpm: 0, accuracy: 100, progress: 0 })
                }}
              >
                Vocab Word &amp; Sentence Typing ({typedVocabSet.size}/{activePassage.vocab.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={typingMode === 'passage'}
                className={`eng-subtab ${typingMode === 'passage' ? 'is-active' : ''}`}
                onClick={() => {
                  playSound('click')
                  setTypingMode('passage')
                  setParaTypeDone(false)
                  setLiveMetrics({ wpm: 0, accuracy: 100, progress: 0 })
                }}
              >
                Passage Paragraph Typing ({typedParaSet.size}/{activePassage.paragraphs.length})
              </button>
            </div>
          </section>

          {/* Sub-mode A: Vocabulary Typing Dojo */}
          {typingMode === 'vocab' && currentTypingVocab && (
            <section className="eng-typing-card tp-card">
              {/* Word selector tracker pills */}
              <div className="eng-word-tracker">
                {activePassage.vocab.map((v, idx) => {
                  const done = typedVocabSet.has(v.id)
                  const active = idx === vocabTypeIdx
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`eng-tracker-pill ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}
                      onClick={() => {
                        playSound('click')
                        setVocabTypeIdx(idx)
                        setVocabTypeStep('word')
                        setLiveMetrics({ wpm: 0, accuracy: 100, progress: 0 })
                      }}
                    >
                      <span>{done ? '✓' : idx + 1}</span>
                      <span>{v.word}</span>
                    </button>
                  )
                })}
              </div>

              {/* Word Definition & Clue Header */}
              <div className="eng-vocab-dojo-brief">
                <div className="eng-vocab-brief-top">
                  <div>
                    <span className="tp-pill">
                      Word {vocabTypeIdx + 1} of {activePassage.vocab.length} &middot; {currentTypingVocab.pos}
                    </span>
                    <div className="eng-vocab-brief-word-row">
                      <h2>{currentTypingVocab.word}</h2>
                      <span className="eng-phonetic-tag">/{currentTypingVocab.phonetic}/</span>
                      <button
                        type="button"
                        className="eng-speak-pill-btn"
                        onClick={(e) => handleSpeakWord(currentTypingVocab, e)}
                      >
                        🔊 Hear Word
                      </button>
                    </div>
                  </div>

                  <div className="eng-step-indicator-pills">
                    <span className={`eng-micro-step ${vocabTypeStep === 'word' ? 'is-now' : 'is-done'}`}>
                      {vocabTypeStep === 'word' ? 'Step 1: Type Word' : '✓ Word Typed'}
                    </span>
                    <span className={`eng-micro-step ${vocabTypeStep === 'sentence' ? 'is-now' : vocabTypeStep === 'done' ? 'is-done' : ''}`}>
                      {vocabTypeStep === 'done' ? '✓ Sentence Typed' : 'Step 2: Type Sentence'}
                    </span>
                  </div>
                </div>

                <p className="eng-vocab-simple-meaning">
                  <strong>Meaning:</strong> {currentTypingVocab.simpleDefinition}
                </p>
                <div className="eng-margin-clues">
                  <span className="eng-clues-prefix">Plain clues:</span>
                  {currentTypingVocab.plainClues.map(clue => (
                    <span key={clue} className="eng-clue-chip">{clue}</span>
                  ))}
                </div>
              </div>

              {/* Active Typing Canvas */}
              {vocabTypeStep === 'word' && (
                <EnglishTypingCanvas
                  key={`word-${currentTypingVocab.id}`}
                  targetText={currentTypingVocab.word}
                  highlightWords={[currentTypingVocab.word]}
                  label="Step 1 of 2 · Type the vocabulary word accurately"
                  size="xl"
                  showKeyboard={showKeyboard}
                  onKeystroke={handleTypingKeystroke}
                  onMetricsChange={setLiveMetrics}
                  onComplete={handleVocabWordTyped}
                />
              )}

              {vocabTypeStep === 'sentence' && (
                <EnglishTypingCanvas
                  key={`sent-${currentTypingVocab.id}`}
                  targetText={currentTypingVocab.typingSentence}
                  highlightWords={currentTypingVocab.matchForms}
                  label="Step 2 of 2 · Now type the word inside a complete sentence"
                  size="lg"
                  showKeyboard={showKeyboard}
                  onKeystroke={handleTypingKeystroke}
                  onMetricsChange={setLiveMetrics}
                  onComplete={handleVocabWordTyped}
                />
              )}

              {vocabTypeStep === 'done' && (
                <Motion.div
                  className="eng-word-cleared-banner"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <div>
                    <span className="tp-pill is-green">Word Locked In ✓</span>
                    <h3>
                      Great typing on &ldquo;{currentTypingVocab.word}&rdquo;!
                    </h3>
                    <p className="mono-num">
                      Speed: <strong>{liveMetrics.wpm} WPM</strong> &middot; Accuracy:{' '}
                      <strong>{liveMetrics.accuracy}%</strong>
                    </p>
                  </div>
                  <div className="eng-cleared-actions">
                    <button
                      type="button"
                      className="tp-btn-secondary"
                      onClick={() => setVocabTypeStep('word')}
                    >
                      Type Again
                    </button>
                    <button
                      type="button"
                      className="tp-btn-primary"
                      onClick={handleNextVocabWord}
                    >
                      {vocabTypeIdx + 1 < activePassage.vocab.length
                        ? `Next Word (${activePassage.vocab[vocabTypeIdx + 1].word}) →`
                        : 'Continue to Vocab MCQ Lab →'}
                    </button>
                  </div>
                </Motion.div>
              )}

              <div className="eng-typing-footer-bar">
                <label className="eng-toggle-label">
                  <input
                    type="checkbox"
                    checked={showKeyboard}
                    onChange={(e) => setShowKeyboard(e.target.checked)}
                  />
                  <span>Show visual key guide</span>
                </label>

                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={() => handleStageSwitch('mcq')}
                >
                  Practice Words in Unrelated-Sentence MCQs &rarr;
                </button>
              </div>
            </section>
          )}

          {/* Sub-mode B: Passage Paragraph Typing */}
          {typingMode === 'passage' && currentTypingPara && (
            <section className="eng-typing-card tp-card">
              <div className="eng-word-tracker">
                {activePassage.paragraphs.map((p, idx) => {
                  const done = typedParaSet.has(p.id)
                  const active = idx === paraTypeIdx
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`eng-tracker-pill ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}
                      onClick={() => {
                        playSound('click')
                        setParaTypeIdx(idx)
                        setParaTypeDone(false)
                        setLiveMetrics({ wpm: 0, accuracy: 100, progress: 0 })
                      }}
                    >
                      <span>{done ? '✓' : `P${idx + 1}`}</span>
                    </button>
                  )
                })}
              </div>

              <div className="eng-para-type-head">
                <div>
                  <span className="tp-pill">
                    Paragraph {paraTypeIdx + 1} of {activePassage.paragraphs.length}
                  </span>
                  <h2>{currentTypingPara.heading}</h2>
                </div>
                <button
                  type="button"
                  className="eng-speak-pill-btn"
                  onClick={() => handleSpeakParagraph(paraTypeIdx, currentTypingPara.text)}
                >
                  {speakingTarget === paraTypeIdx ? '■ Stop Audio' : '🔊 Listen First'}
                </button>
              </div>

              {/* Show vocab clue pills for any words appearing in this paragraph */}
              {activePassage.vocab.filter(v => v.paragraphIndex === paraTypeIdx).length > 0 && (
                <div className="eng-para-power-hints">
                  <span className="eng-power-hint-title">★ Power Words in this paragraph:</span>
                  <div className="eng-power-hint-list">
                    {activePassage.vocab
                      .filter(v => v.paragraphIndex === paraTypeIdx)
                      .map(v => (
                        <span key={v.id} className="eng-power-hint-chip">
                          <strong>{v.word}</strong> — {v.simpleDefinition}
                        </span>
                      ))}
                  </div>
                </div>
              )}

              <EnglishTypingCanvas
                key={`para-${currentTypingPara.id}`}
                targetText={currentTypingPara.text}
                highlightWords={activePassage.vocab.flatMap(v => v.matchForms)}
                label={`Type Paragraph ${paraTypeIdx + 1} · Power Words glow gold as you type them`}
                size="md"
                showKeyboard={showKeyboard}
                disabled={paraTypeDone}
                onKeystroke={handleTypingKeystroke}
                onMetricsChange={setLiveMetrics}
                onComplete={handlePassageParaTyped}
              />

              {paraTypeDone && (
                <Motion.div
                  className="eng-word-cleared-banner"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div>
                    <span className="tp-pill is-green">Paragraph Complete ✓</span>
                    <h3>{currentTypingPara.heading} Cleared!</h3>
                    <p className="mono-num">
                      Speed: <strong>{liveMetrics.wpm} WPM</strong> &middot; Accuracy:{' '}
                      <strong>{liveMetrics.accuracy}%</strong>
                    </p>
                  </div>
                  <div className="eng-cleared-actions">
                    {paraTypeIdx + 1 < activePassage.paragraphs.length ? (
                      <button
                        type="button"
                        className="tp-btn-primary"
                        onClick={() => {
                          setParaTypeIdx(prev => prev + 1)
                          setParaTypeDone(false)
                          setLiveMetrics({ wpm: 0, accuracy: 100, progress: 0 })
                        }}
                      >
                        Next Paragraph (P{paraTypeIdx + 2}) &rarr;
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="tp-btn-primary"
                        onClick={() => handleStageSwitch('mcq')}
                      >
                        All Paragraphs Done — Start Vocab MCQs &rarr;
                      </button>
                    )}
                  </div>
                </Motion.div>
              )}

              <div className="eng-typing-footer-bar">
                <label className="eng-toggle-label">
                  <input
                    type="checkbox"
                    checked={showKeyboard}
                    onChange={(e) => setShowKeyboard(e.target.checked)}
                  />
                  <span>Show visual key guide</span>
                </label>

                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={() => handleStageSwitch('mcq')}
                >
                  Go to Vocab MCQ Lab &rarr;
                </button>
              </div>
            </section>
          )}
        </main>
      )}

      {/* ================================================================= */}
      {/* STAGE 3: VOCABULARY MCQ LAB (FRESH UNRELATED SENTENCES)           */}
      {/* ================================================================= */}
      {stage === 'mcq' && (
        <main className="eng-stage-shell">
          <section className="eng-stage-header tp-card">
            <div className="eng-stage-header-copy">
              <span className="eng-eyebrow">Stage 3 · Vocab Transfer Lab</span>
              <h1>Use Your Words in Brand-New Sentences</h1>
              <p>
                These sentences are completely <strong>unrelated to the passage you read</strong>.
                Choosing the right meaning in fresh everyday situations proves you truly own each
                word!
              </p>
            </div>

            <div className="eng-submode-tabs" role="tablist">
              <button
                type="button"
                className={`eng-subtab ${mcqDeckMode === 'standard' ? 'is-active' : ''}`}
                onClick={() => startMcqRound('standard')}
              >
                Mixed Mastery ({activePassage.vocab.length} Qs)
              </button>
              <button
                type="button"
                className={`eng-subtab ${mcqDeckMode === 'deep' ? 'is-active' : ''}`}
                onClick={() => startMcqRound('deep')}
              >
                Full Deep Drill ({activePassage.vocab.length * 2} Qs)
              </button>
            </div>
          </section>

          {!mcqFinished && currentMcq && (
            <Motion.section
              key={currentMcq.id}
              className="eng-mcq-card tp-card"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="eng-mcq-top">
                <span className={`tp-pill ${currentMcq.type === 'fill' ? '' : 'is-teal'}`}>
                  {currentMcq.badge}
                </span>
                <span className="eng-mcq-counter mono-num">
                  Question {mcqIdx + 1} / {mcqQueue.length}
                </span>
              </div>

              <div className="tp-progress-track">
                <div
                  className="tp-progress-fill"
                  style={{ width: `${Math.round(((mcqIdx + (mcqSubmitted ? 1 : 0)) / mcqQueue.length) * 100)}%` }}
                />
              </div>

              <p className="eng-mcq-prompt">{currentMcq.prompt}</p>

              <blockquote className="eng-mcq-sentence">
                {currentMcq.type === 'fill'
                  ? renderFillSentence(
                      currentMcq.sentence,
                      mcqSubmitted ? currentMcq.answer : mcqSelected,
                      mcqSubmitted,
                      mcqSelected === currentMcq.answer
                    )
                  : renderHighlightedSentence(currentMcq.sentence, currentMcq.highlighted)}
              </blockquote>

              <div className="eng-mcq-options">
                {currentMcq.options.map((opt, idx) => {
                  const letter = ['A', 'B', 'C', 'D'][idx]
                  const isChosen = mcqSelected === opt
                  const isRight = opt === currentMcq.answer
                  let cls = ''
                  if (mcqSubmitted) {
                    if (isRight) cls = 'is-correct'
                    else if (isChosen) cls = 'is-wrong'
                    else cls = 'is-dimmed'
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`eng-mcq-option ${cls}`}
                      onClick={() => handleSelectMcqOption(opt)}
                      disabled={mcqSubmitted}
                    >
                      <span className="eng-opt-key">{letter}</span>
                      <span className="eng-opt-label">{opt}</span>
                      {mcqSubmitted && isRight && <span className="eng-opt-mark">✓</span>}
                      {mcqSubmitted && isChosen && !isRight && <span className="eng-opt-mark">✗</span>}
                    </button>
                  )
                })}
              </div>

              <AnimatePresence>
                {mcqSubmitted && (
                  <Motion.div
                    className={`eng-mcq-feedback ${mcqSelected === currentMcq.answer ? 'is-correct' : 'is-wrong'}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    <div className="eng-feedback-head">
                      <strong>
                        {mcqSelected === currentMcq.answer
                          ? 'Spot on! You nailed that context.'
                          : `Not quite — the right answer is "${currentMcq.answer}".`}
                      </strong>
                      <span className="eng-feedback-word-pill">{currentMcq.word}</span>
                    </div>
                    <p>{currentMcq.explanation}</p>
                    <div className="eng-feedback-reminder">
                      <strong>Easy meaning:</strong> {currentMcq.simpleDefinition}
                    </div>
                    <div className="eng-feedback-actions">
                      <button
                        type="button"
                        className="tp-btn-primary"
                        onClick={handleAdvanceMcq}
                      >
                        {mcqIdx + 1 < mcqQueue.length ? 'Next Question →' : 'See Results →'}
                      </button>
                    </div>
                  </Motion.div>
                )}
              </AnimatePresence>

              {!mcqSubmitted && (
                <div className="eng-mcq-shortcut-hint">
                  Tip: Click an option or press keys <kbd>1</kbd>–<kbd>4</kbd> (or <kbd>A</kbd>–<kbd>D</kbd>).
                </div>
              )}
            </Motion.section>
          )}

          {/* Stage 3 End-of-Round Summary */}
          {mcqFinished && (
            <Motion.section
              className="eng-mcq-summary tp-card"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              {(() => {
                const correctCount = mcqLog.filter(item => item.isCorrect).length
                const total = mcqLog.length
                const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0
                const missedQuestions = mcqLog.filter(item => !item.isCorrect).map(item => item.question)
                return (
                  <>
                    <span className={`tp-pill ${pct >= 80 ? 'is-green' : 'is-amber'}`}>
                      {pct >= 90 ? 'Outstanding Mastery!' : pct >= 70 ? 'Strong Vocabulary Transfer!' : 'Keep Building!'}
                    </span>
                    <h2>
                      You scored {correctCount} / {total} ({pct}%)
                    </h2>
                    <p className="eng-summary-sub">
                      You applied the vocabulary from <strong>{activePassage.title}</strong> inside
                      brand-new everyday sentences!
                    </p>

                    <div className="eng-summary-review-grid">
                      {mcqLog.map((item, i) => (
                        <div
                          key={`${item.question.id}-${i}`}
                          className={`eng-review-chip ${item.isCorrect ? 'is-ok' : 'is-miss'}`}
                        >
                          <span>{item.isCorrect ? '✓' : '✗'}</span>
                          <strong>{item.question.word}</strong>
                          <small>{item.question.type === 'fill' ? 'Fill Blank' : 'Meaning'}</small>
                        </div>
                      ))}
                    </div>

                    <div className="eng-summary-actions">
                      {missedQuestions.length > 0 && (
                        <button
                          type="button"
                          className="tp-btn-primary"
                          onClick={() => startMcqRound(mcqDeckMode, missedQuestions)}
                        >
                          Retry {missedQuestions.length} Missed{' '}
                          {missedQuestions.length === 1 ? 'Word' : 'Words'} &rarr;
                        </button>
                      )}
                      {mcqDeckMode === 'standard' && (
                        <button
                          type="button"
                          className={missedQuestions.length > 0 ? 'tp-btn-secondary' : 'tp-btn-primary'}
                          onClick={() => startMcqRound('deep')}
                        >
                          Challenge Full 20-Question Deep Drill
                        </button>
                      )}
                      <button
                        type="button"
                        className="tp-btn-secondary"
                        onClick={() => handleStageSwitch('type')}
                      >
                        Back to Typing Practice
                      </button>
                      <button
                        type="button"
                        className="tp-btn-secondary"
                        onClick={handleBackToLibrary}
                      >
                        Choose Another Passage
                      </button>
                    </div>
                  </>
                )
              })()}
            </Motion.section>
          )}
        </main>
      )}
    </div>
  )
}

export default ReadingStudioPage
