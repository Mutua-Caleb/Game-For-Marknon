import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSound } from '../context/SoundContext'
import { aiMarkingApi } from '../utils/api'
import {
  STAGING_ENGLISH_PASSAGES,
  TOTAL_STAGING_COMPREHENSION_COUNT,
  TOTAL_STAGING_VOCAB_COUNT,
  getStagingPassageProgress,
  readStagingEnglishProgress,
  updateStagingPassageProgress
} from '../data/stagingEnglishPassages'
import { evaluateDefinitionRecall, tokenizeWords } from '../utils/recallSimilarity'
import {
  getRankedEnglishVoices,
  speakTextNeural,
  stopNeuralSpeech
} from '../utils/neuralVoice'
import TopNavBar from '../components/TopNavBar'
import { ObservatoryIcon } from '../components/RealmIcons'
import './ReadingStudioPage.css'
import './StagingEnglishStudioPage.css'

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩']
const SPEED_OPTIONS = [
  { label: '0.80× Slow', value: 0.8 },
  { label: '0.92× Natural', value: 0.92 },
  { label: '1.00× Normal', value: 1.0 }
]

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

function readDraftAnswers(passageId) {
  try {
    const raw = localStorage.getItem(`wb-staging-eng-draft:${passageId}`)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveDraftAnswers(passageId, map) {
  try {
    localStorage.setItem(`wb-staging-eng-draft:${passageId}`, JSON.stringify(map))
  } catch {
    // Ignore storage quota issues
  }
}

function StagingEnglishStudioPage() {
  const navigate = useNavigate()
  const { playSound } = useSound()

  const [progressMap, setProgressMap] = useState(() => readStagingEnglishProgress())
  const [activePassageId, setActivePassageId] = useState(null)
  const [stage, setStage] = useState('read') // 'read' | 'listen-recall' | 'comprehension'
  const [fontScale, setFontScale] = useState('normal')

  // Stage 1: Illuminated Reader state
  const [activeVocabId, setActiveVocabId] = useState(null)
  const [seenParagraphs, setSeenParagraphs] = useState(() => new Set())
  const [speakingTag, setSpeakingTag] = useState(null)

  // Neural UK voice controls
  const [voices, setVoices] = useState(() => getRankedEnglishVoices())
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('')
  const [speechRate, setSpeechRate] = useState(0.92)

  // Stage 2: Listen to Definition & Type Meaning from Memory state
  const [recallIdx, setRecallIdx] = useState(0)
  const [recallInput, setRecallInput] = useState('')
  const [recallResult, setRecallResult] = useState(null)
  const [hasListenedCurrent, setHasListenedCurrent] = useState(false)
  const [peekingDef, setPeekingDef] = useState(false)
  const [pasteWarning, setPasteWarning] = useState('')

  // Stage 3: Written Comprehension + Gemini AI Marking state
  const [answersMap, setAnswersMap] = useState({})
  const [markingLoading, setMarkingLoading] = useState(false)
  const [markingError, setMarkingError] = useState('')
  const [markingReport, setMarkingReport] = useState(null)
  const [expandedModelIds, setExpandedModelIds] = useState(() => new Set())
  const [offlinePending, setOfflinePending] = useState(false)

  const paragraphRefs = useRef({})
  const compParaRefs = useRef({})
  const peekTimerRef = useRef(null)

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

  const activePassage = useMemo(
    () => STAGING_ENGLISH_PASSAGES.find(p => p.id === activePassageId) || null,
    [activePassageId]
  )

  const activeRecord = useMemo(
    () => (activePassage ? getStagingPassageProgress(progressMap, activePassage.id) : null),
    [activePassage, progressMap]
  )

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

  const openPassage = (passage) => {
    stopAudio()
    setActivePassageId(passage.id)
    setStage('read')
    setActiveVocabId(passage.vocab[0]?.id || null)
    setSeenParagraphs(new Set([0]))
    setRecallIdx(0)
    setRecallInput('')
    setRecallResult(null)
    setHasListenedCurrent(false)
    setPeekingDef(false)
    setAnswersMap(readDraftAnswers(passage.id))
    setMarkingReport(null)
    setMarkingError('')
    setOfflinePending(false)
    setExpandedModelIds(new Set())
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const exitPassage = () => {
    stopAudio()
    setActivePassageId(null)
    setStage('read')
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

  const handleCompleteReading = (targetStage = 'listen-recall') => {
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

  // =========================================================================
  // STAGE 2: LISTEN TO DEFINITION & TYPE MEANING FROM MEMORY
  // =========================================================================
  const currentRecallVocab = activePassage?.vocab[recallIdx] || null
  const recalledSet = useMemo(() => new Set(activeRecord?.recalledVocabIds || []), [activeRecord])

  const handleListenDefinitionPrompt = () => {
    if (!currentRecallVocab) return
    const spoken = `${currentRecallVocab.word}. Listen carefully to its meaning: ${currentRecallVocab.simpleDefinition}`
    setHasListenedCurrent(true)
    speak(spoken, `recall-def:${currentRecallVocab.id}`)
  }

  const handleListenWordOnly = () => {
    if (!currentRecallVocab) return
    speak(currentRecallVocab.word, `recall-word:${currentRecallVocab.id}`)
  }

  const handlePeekDefinition = () => {
    setPeekingDef(true)
    if (peekTimerRef.current) clearTimeout(peekTimerRef.current)
    peekTimerRef.current = setTimeout(() => setPeekingDef(false), 3500)
  }

  const handleCheckRecallMeaning = (e) => {
    e?.preventDefault()
    if (!currentRecallVocab || !activePassage) return
    const evaluation = evaluateDefinitionRecall(recallInput, currentRecallVocab, {
      passThreshold: 80,
      mode: 'balanced'
    })
    setRecallResult(evaluation)

    if (evaluation.passed) {
      playSound?.('correct')
      const next = updateStagingPassageProgress(activePassage.id, prev => {
        const set = new Set(prev.recalledVocabIds || [])
        set.add(currentRecallVocab.id)
        return { ...prev, recalledVocabIds: Array.from(set) }
      })
      setProgressMap(next)
    } else {
      playSound?.('wrong')
    }
  }

  const selectRecallWord = (idx) => {
    stopAudio()
    setRecallIdx(idx)
    setRecallInput('')
    setRecallResult(null)
    setHasListenedCurrent(false)
    setPeekingDef(false)
    setPasteWarning('')
  }

  const handleNextRecallWord = () => {
    if (!activePassage) return
    const nextIdx = (recallIdx + 1) % activePassage.vocab.length
    selectRecallWord(nextIdx)
  }

  // =========================================================================
  // STAGE 3: WRITTEN COMPREHENSION + GEMINI AI MARKING (1 BATCHED CALL)
  // =========================================================================
  const handleAnswerChange = (qId, val) => {
    if (!activePassage) return
    const nextMap = { ...answersMap, [qId]: val }
    setAnswersMap(nextMap)
    saveDraftAnswers(activePassage.id, nextMap)
  }

  const handleSubmitComprehension = async () => {
    if (!activePassage || markingLoading) return
    setMarkingError('')
    setOfflinePending(false)

    const answersPayload = activePassage.comprehension.map(q => ({
      questionId: q.id,
      question: q.question,
      skill: q.skill,
      maxMarks: q.maxMarks,
      markScheme: q.markScheme,
      modelAnswer: q.modelAnswer,
      studentAnswer: answersMap[q.id] || ''
    }))

    const attemptedCount = answersPayload.filter(a => a.studentAnswer.trim().length >= 3).length
    if (attemptedCount === 0) {
      setMarkingError('Type at least one answer before submitting to your AI teacher.')
      return
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setOfflinePending(true)
      setMarkingError('You appear offline. Your typed answers are safely saved — click "Mark When Back Online" once reconnected.')
      return
    }

    setMarkingLoading(true)
    try {
      const learnerRaw = localStorage.getItem('learnerAccount')
      const learner = learnerRaw ? JSON.parse(learnerRaw) : null

      const report = await aiMarkingApi.markEnglishPassage({
        learnerId: learner?.id ? `learner_${learner.id}` : 'admin_staging',
        learnerName: learner?.name ? `${learner.name} (Staging)` : 'Admin Staging',
        passageId: activePassage.id,
        passageTitle: activePassage.title,
        paragraphs: activePassage.paragraphs.map(p => ({ heading: p.heading, text: p.text })),
        answers: answersPayload,
        isStaging: true
      })

      setMarkingReport(report)
      playSound?.('correct')

      const next = updateStagingPassageProgress(activePassage.id, prev => ({
        ...prev,
        comprehensionSubmitted: true,
        comprehensionMaxMarks: report.totalMarksPossible || prev.comprehensionMaxMarks,
        comprehensionBestScore: Math.max(prev.comprehensionBestScore || 0, report.totalMarksAwarded || 0)
      }))
      setProgressMap(next)
    } catch (err) {
      if (/failed to fetch|network/i.test(err?.message || '')) {
        setOfflinePending(true)
      }
      setMarkingError(err.message || 'Could not reach the Gemini marking endpoint. Your answers remain saved.')
    } finally {
      setMarkingLoading(false)
    }
  }

  const toggleModelAnswer = (qId) => {
    setExpandedModelIds(prev => {
      const next = new Set(prev)
      if (next.has(qId)) next.delete(qId)
      else next.add(qId)
      return next
    })
  }

  // Overall staging summary across all 10 passages
  const summary = useMemo(() => {
    let passagesRead = 0
    let recalledWords = 0
    let passagesMarked = 0
    for (const p of STAGING_ENGLISH_PASSAGES) {
      const rec = getStagingPassageProgress(progressMap, p.id)
      if (rec.hasReadPassage) passagesRead += 1
      recalledWords += Math.min(p.vocab.length, (rec.recalledVocabIds || []).length)
      if (rec.comprehensionSubmitted) passagesMarked += 1
    }
    return { passagesRead, recalledWords, passagesMarked }
  }, [progressMap])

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

  // =========================================================================
  // LIBRARY VIEW — ALL 10 UK 13+ PASSAGES (8 PARAGRAPHS EACH)
  // =========================================================================
  if (!activePassage) {
    return (
      <div className="eng-studio-page">
        <TopNavBar
          activeRealm="english"
          title="English Studio v2 · Staging"
          subtitle="10 Public Domain Classics (UK Year 7–8 · Age 12–13) · Listen & Recall · Gemini AI Marking"
        />

        <main className="eng-library-shell">
          <div className="stg-banner-bar">
            <div>
              <span className="stg-pill">Admin Staging Preview · Hidden From Learners</span>
              <strong>English Studio v2 (UK Year 7–8 · Age 12–13 · No MCQs)</strong> — 10 witty public-domain literary classics (8 paragraphs each from Project Gutenberg), illuminated margin vocabulary, audio definition recall, and Gemini-marked written comprehension.
            </div>
            <button type="button" className="tp-btn-secondary" onClick={() => navigate('/admin-dashboard')}>
              &larr; Back to Admin
            </button>
          </div>

          <section className="eng-hero-card tp-card">
            <div className="eng-hero-copy">
              <div className="eng-hero-badges">
                <span className="tp-pill is-blue">UK Year 7–8 · Age 12–13</span>
                <span className="tp-pill is-green">10 Public Domain Classics · 8 Paragraphs Each</span>
                <span className="tp-pill is-amber">Witty Classic Literature (Project Gutenberg)</span>
              </div>
              <h1>Laugh-Out-Loud Classics, Sharp Memory, Strong Writing</h1>
              <p className="eng-hero-lead">
                Authentic public-domain comedy and adventure excerpts by Jerome K. Jerome, Saki, Oscar Wilde,
                Kenneth Grahame, E. Nesbit, Lewis Carroll, Charles Dickens, Mark Twain, Arthur Conan Doyle, and O. Henry —
                paired with illuminated margin vocabulary, audio recall from memory, and Gemini AI teacher feedback.
              </p>
              <div className="eng-method-strip">
                <div className="eng-method-step">
                  <span className="eng-step-badge">1</span>
                  <div>
                    <strong>Read &amp; Discover</strong>
                    <span>8 paragraphs with illuminated margin definitions</span>
                  </div>
                </div>
                <div className="eng-method-step">
                  <span className="eng-step-badge">2</span>
                  <div>
                    <strong>Listen &amp; Recall</strong>
                    <span>Hear definitions aloud &amp; type meanings from memory</span>
                  </div>
                </div>
                <div className="eng-method-step">
                  <span className="eng-step-badge">3</span>
                  <div>
                    <strong>Written Comprehension</strong>
                    <span>Type full answers — Gemini marks &amp; coaches (1 call)</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="eng-hero-stats">
              <div className="eng-stat-box">
                <span className="eng-stat-value">{summary.passagesRead}/{STAGING_ENGLISH_PASSAGES.length}</span>
                <span className="eng-stat-label">Passages Read</span>
              </div>
              <div className="eng-stat-box">
                <span className="eng-stat-value">{summary.recalledWords}/{TOTAL_STAGING_VOCAB_COUNT}</span>
                <span className="eng-stat-label">Meanings Recalled</span>
              </div>
              <div className="eng-stat-box">
                <span className="eng-stat-value">{summary.passagesMarked}/{STAGING_ENGLISH_PASSAGES.length}</span>
                <span className="eng-stat-label">AI Comprehensions</span>
              </div>
              <div className="eng-stat-box">
                <span className="eng-stat-value">{TOTAL_STAGING_COMPREHENSION_COUNT}</span>
                <span className="eng-stat-label">Written Questions</span>
              </div>
            </div>
          </section>

          <section className="eng-passage-grid" aria-label="10 Public Domain UK Year 7-8 Passages">
            {STAGING_ENGLISH_PASSAGES.map((passage, index) => {
              const rec = getStagingPassageProgress(progressMap, passage.id)
              const recalledCount = Math.min(passage.vocab.length, (rec.recalledVocabIds || []).length)
              const totalMarks = passage.comprehension.reduce((s, q) => s + q.maxMarks, 0)

              return (
                <article
                  key={passage.id}
                  className="eng-passage-card tp-card"
                  style={{ '--eng-accent': passage.accent, '--eng-soft': passage.accentSoft }}
                >
                  <div className="eng-card-top">
                    <span className="eng-genre-pill">#{index + 1} · {passage.author}</span>
                    <span className="eng-meta-pill">{passage.paragraphs.length} Paragraphs</span>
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
                      {rec.hasReadPassage ? '✓ Read' : '○ Unread'}
                    </span>
                    <span className={recalledCount >= passage.vocab.length ? 'is-done' : ''}>
                      🎧 {recalledCount}/{passage.vocab.length} recalled
                    </span>
                    <span className={rec.comprehensionSubmitted ? 'is-done' : ''}>
                      ✍️ {rec.comprehensionSubmitted ? `${rec.comprehensionBestScore}/${totalMarks} marks` : `${passage.comprehension.length} Qs (${totalMarks}m)`}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="tp-btn-primary eng-open-btn"
                    onClick={() => openPassage(passage)}
                  >
                    <span>Open Passage</span>
                    <ObservatoryIcon name="arrow-right" size={16} />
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
  // ACTIVE PASSAGE WORKSPACE (STAGES 1, 2, 3 — ZERO MCQs)
  // =========================================================================
  const exploredSet = new Set(activeRecord?.exploredVocabIds || [])
  const readProgressPct = Math.round((seenParagraphs.size / activePassage.paragraphs.length) * 100)
  const totalCompMarks = activePassage.comprehension.reduce((s, q) => s + q.maxMarks, 0)

  return (
    <div
      className="eng-studio-page"
      style={{ '--eng-accent': activePassage.accent, '--eng-soft': activePassage.accentSoft }}
    >
      <TopNavBar
        activeRealm="english"
        title={activePassage.title}
        subtitle={`${activePassage.author} · ${activePassage.sourceBook} · 8 Paragraphs`}
      />

      {/* Sticky 3-Stage Stepper Bar (No MCQs) */}
      <div className="eng-stage-bar">
        <div className="eng-stage-bar-inner">
          <button type="button" className="eng-back-link" onClick={exitPassage}>
            &larr; All 10 Passages
          </button>

          <nav className="eng-stepper" aria-label="English study stages">
            <button
              type="button"
              className={`eng-step-btn ${stage === 'read' ? 'is-active' : ''} ${activeRecord?.hasReadPassage ? 'is-complete' : ''}`}
              onClick={() => switchStage('read')}
            >
              <span className="eng-step-num">{activeRecord?.hasReadPassage ? '✓' : '1'}</span>
              <span>Read &amp; Vocab</span>
            </button>

            <span className="eng-step-connector" aria-hidden="true" />

            <button
              type="button"
              className={`eng-step-btn ${stage === 'listen-recall' ? 'is-active' : ''} ${recalledSet.size >= activePassage.vocab.length ? 'is-complete' : ''}`}
              onClick={() => switchStage('listen-recall')}
            >
              <span className="eng-step-num">2</span>
              <span>Listen &amp; Recall ({recalledSet.size}/{activePassage.vocab.length})</span>
            </button>

            <span className="eng-step-connector" aria-hidden="true" />

            <button
              type="button"
              className={`eng-step-btn ${stage === 'comprehension' ? 'is-active' : ''} ${activeRecord?.comprehensionSubmitted ? 'is-complete' : ''}`}
              onClick={() => switchStage('comprehension')}
            >
              <span className="eng-step-num">3</span>
              <span>Written Comprehension ({totalCompMarks}m)</span>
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

      {/* ================================================================= */}
      {/* STAGE 1: ILLUMINATED READER WITH FANCY MARGIN VOCABULARY          */}
      {/* ================================================================= */}
      {stage === 'read' && (
        <main className="eng-reader-shell">
          <header className="eng-reader-banner tp-card">
            <div className="eng-reader-banner-top">
              <div className="eng-reader-tags">
                <span className="eng-genre-pill">{activePassage.genre}</span>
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
              <h2>Next: Listen &amp; Recall Meanings — Then Written Comprehension</h2>
              <p className="eng-big-picture-recap">{activePassage.bigPictureSummary}</p>
            </div>
            <div className="eng-finish-actions">
              <button
                type="button"
                className="tp-btn-primary eng-unlock-btn"
                onClick={() => handleCompleteReading('listen-recall')}
              >
                <span>Stage 2: Listen &amp; Type Meanings From Memory</span>
                <ObservatoryIcon name="arrow-right" size={17} />
              </button>
              <button
                type="button"
                className="tp-btn-secondary"
                onClick={() => handleCompleteReading('comprehension')}
              >
                Jump Straight to Written Comprehension &rarr;
              </button>
            </div>
          </section>
        </main>
      )}

      {/* ================================================================= */}
      {/* STAGE 2: LISTEN TO DEFINITIONS & TYPE MEANING FROM MEMORY         */}
      {/* ================================================================= */}
      {stage === 'listen-recall' && currentRecallVocab && (
        <main className="stg-recall-shell">
          <section className="tp-card stg-recall-header">
            <div>
              <span className="tp-pill is-blue">Stage 2 · Audio Memory Recall (0 AI Tokens)</span>
              <h1>Listen to the Definition — Then Type the Meaning From Memory</h1>
              <p className="stg-muted">
                Every word comes directly from <strong>{activePassage.title}</strong>. Press Listen to hear
                the spoken definition, then explain what the word means in your own words without looking!
              </p>
            </div>
            <div className="stg-recall-counter">
              <strong>{recalledSet.size} / {activePassage.vocab.length}</strong>
              <span>Words Mastered</span>
            </div>
          </section>

          <div className="stg-word-pills">
            {activePassage.vocab.map((v, i) => (
              <button
                key={v.id}
                type="button"
                className={`stg-word-pill ${i === recallIdx ? 'is-current' : ''} ${recalledSet.has(v.id) ? 'is-mastered' : ''}`}
                onClick={() => selectRecallWord(i)}
              >
                <span>{recalledSet.has(v.id) ? '✓' : CIRCLED_NUMS[i]}</span>
                <span>{v.word}</span>
              </button>
            ))}
          </div>

          <section className="tp-card stg-recall-card">
            <div className="stg-recall-word-top">
              <div>
                <span className="stg-pos-badge">{currentRecallVocab.pos} · {currentRecallVocab.phonetic}</span>
                <h2 className="stg-target-word">{currentRecallVocab.word}</h2>
                <p className="stg-context-quote">
                  From Paragraph {currentRecallVocab.paragraphIndex + 1} · <em>“{currentRecallVocab.everydaySentence}”</em>
                </p>
              </div>
              <div className="stg-audio-controls">
                <button
                  type="button"
                  className={`tp-btn-primary stg-listen-btn ${speakingTag === `recall-def:${currentRecallVocab.id}` ? 'is-playing' : ''}`}
                  onClick={handleListenDefinitionPrompt}
                >
                  🔊 {hasListenedCurrent ? 'Replay Definition Audio' : 'Listen to Definition'}
                </button>
                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={handleListenWordOnly}
                >
                  Hear Word Only
                </button>
                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={handlePeekDefinition}
                >
                  👁 Quick Peek (3.5s)
                </button>
              </div>
            </div>

            {peekingDef && (
              <div className="stg-peek-box">
                <strong>Quick Peek:</strong> {currentRecallVocab.simpleDefinition}
              </div>
            )}

            <form onSubmit={handleCheckRecallMeaning} className="stg-recall-form">
              <label htmlFor="recall-meaning-input" className="stg-field-label">
                Type what <strong>“{currentRecallVocab.word}”</strong> means from memory (paste disabled):
              </label>
              <textarea
                id="recall-meaning-input"
                rows={3}
                className="stg-recall-textarea"
                placeholder={`Listen to the definition above, then type the meaning of "${currentRecallVocab.word}" in your own words...`}
                value={recallInput}
                onChange={(e) => setRecallInput(e.target.value)}
                onPaste={(e) => {
                  e.preventDefault()
                  setPasteWarning('Paste is disabled here — type the meaning from memory!')
                }}
              />
              {pasteWarning && <p className="stg-paste-warn">{pasteWarning}</p>}

              <div className="stg-recall-actions">
                <button
                  type="submit"
                  className="tp-btn-primary"
                  disabled={recallInput.trim().length < 4}
                >
                  Check Meaning From Memory
                </button>
                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={handleNextRecallWord}
                >
                  Next Word &rarr;
                </button>
                <button
                  type="button"
                  className="tp-btn-secondary stg-jump-comp"
                  onClick={() => switchStage('comprehension')}
                >
                  Go to Written Comprehension &rarr;
                </button>
              </div>
            </form>

            {recallResult && (
              <div className={`stg-recall-feedback ${recallResult.passed ? 'is-pass' : 'is-retry'}`}>
                <div className="stg-recall-score-row">
                  <strong>
                    {recallResult.passed ? '✓ Mastered!' : 'Keep Trying'} — {recallResult.score}% Closeness
                  </strong>
                  <span>
                    Key concepts hit: {recallResult.matchedConcepts}/{recallResult.totalConcepts}
                  </span>
                </div>
                <p>{recallResult.feedback}</p>
                <div className="stg-canonical-def">
                  <strong>Model Definition:</strong> {currentRecallVocab.simpleDefinition}
                  {currentRecallVocab.plainClues?.length > 0 && (
                    <span className="stg-clues-inline">
                      {' '}· Synonyms: {currentRecallVocab.plainClues.join(', ')}
                    </span>
                  )}
                </div>
              </div>
            )}
          </section>
        </main>
      )}

      {/* ================================================================= */}
      {/* STAGE 3: WRITTEN COMPREHENSION (TYPED ANSWERS + GEMINI AI MARKING) */}
      {/* ================================================================= */}
      {stage === 'comprehension' && (
        <main className="stg-comp-shell">
          <section className="tp-card stg-comp-banner">
            <div>
              <span className="tp-pill is-green">Stage 3 · Written Comprehension · Gemini AI Teacher</span>
              <h1>Answer in Full Sentences Using Evidence From the Passage</h1>
              <p className="stg-muted">
                All {activePassage.comprehension.length} questions ({totalCompMarks} marks total) are marked together
                in <strong>1 batched Gemini call</strong> so token usage stays tiny while giving teacher-level feedback.
              </p>
            </div>
            <div className="stg-comp-stats">
              <span>
                Answered: {activePassage.comprehension.filter(q => (answersMap[q.id] || '').trim().length >= 3).length}/{activePassage.comprehension.length}
              </span>
              <strong>{totalCompMarks} Marks Available</strong>
            </div>
          </section>

          <div className="stg-comp-split">
            {/* Left column: scrollable 8-paragraph reference passage */}
            <aside className="tp-card stg-comp-passage-pane">
              <div className="stg-pane-head">
                <h3>{activePassage.title}</h3>
                <div className="stg-para-jump-pills">
                  {activePassage.paragraphs.map((p, i) => (
                    <button
                      key={p.id}
                      type="button"
                      className="stg-jump-pill"
                      onClick={() => compParaRefs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    >
                      P{i + 1}
                    </button>
                  ))}
                </div>
              </div>
              <div className="stg-comp-passage-scroll">
                {activePassage.paragraphs.map((para, i) => (
                  <div
                    key={para.id}
                    ref={(el) => { compParaRefs.current[i] = el }}
                    className="stg-comp-para"
                  >
                    <h4>{para.heading}</h4>
                    <p>{para.text}</p>
                  </div>
                ))}
              </div>
            </aside>

            {/* Right column: typed comprehension questions + Gemini teacher feedback */}
            <section className="stg-comp-questions-pane">
              {markingReport && (
                <div className="tp-card stg-report-summary">
                  <div className="stg-report-top">
                    <div>
                      <span className="tp-pill is-blue">
                        {markingReport.cached ? 'Cached Grade (0 Tokens)' : `Marked by ${markingReport.modelUsed}`}
                      </span>
                      <h2>
                        Total Score: {markingReport.totalMarksAwarded} / {markingReport.totalMarksPossible} Marks (
                        {Math.round(((markingReport.totalMarksAwarded || 0) / Math.max(1, markingReport.totalMarksPossible || 1)) * 100)}%)
                      </h2>
                    </div>
                    <div className="stg-token-chip">
                      <span>Calls: {markingReport.aiCallsUsed || 0}</span>
                      <span>Tokens: {(markingReport.promptTokens || 0) + (markingReport.outputTokens || 0)}</span>
                    </div>
                  </div>
                  {markingReport.overallComment && (
                    <p className="stg-overall-comment"><strong>Teacher Note:</strong> {markingReport.overallComment}</p>
                  )}
                  {markingReport.geminiNotice && (
                    <p className="stg-gemini-notice">{markingReport.geminiNotice}</p>
                  )}
                </div>
              )}

              {activePassage.comprehension.map((q, idx) => {
                const typed = answersMap[q.id] || ''
                const wordCount = tokenizeWords(typed).length
                const graded = markingReport?.results?.find(r => r.questionId === q.id) || null
                const modelOpen = expandedModelIds.has(q.id)

                return (
                  <article key={q.id} className="tp-card stg-comp-q-card">
                    <div className="stg-q-meta">
                      <span className="stg-q-num">Question {idx + 1}</span>
                      <span className="stg-q-skill">{q.skill}</span>
                      <span className="stg-q-ref">{q.paragraphRef}</span>
                      <span className="stg-q-marks">[{q.maxMarks} marks]</span>
                    </div>

                    <p className="stg-q-prompt">{q.question}</p>

                    <textarea
                      rows={q.maxMarks >= 3 ? 4 : 3}
                      className="stg-comp-textarea"
                      placeholder="Type your answer in full sentences, referring to details or short quotes from the passage..."
                      value={typed}
                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                    />
                    <div className="stg-q-foot">
                      <span>{wordCount} words</span>
                      <span>Auto-saved locally</span>
                    </div>

                    {graded && (
                      <div className={`stg-ai-grade-box ${graded.marksAwarded >= graded.maxMarks ? 'is-full' : graded.marksAwarded > 0 ? 'is-partial' : 'is-zero'}`}>
                        <div className="stg-ai-grade-head">
                          <strong>Score: {graded.marksAwarded} / {graded.maxMarks}</strong>
                          <button
                            type="button"
                            className="stg-model-toggle"
                            onClick={() => toggleModelAnswer(q.id)}
                          >
                            {modelOpen ? 'Hide Model Answer' : 'View Model Answer'}
                          </button>
                        </div>
                        <p className="stg-ai-line is-good"><strong>What you got right:</strong> {graded.strengths}</p>
                        <p className="stg-ai-line is-tip"><strong>To earn full marks:</strong> {graded.missingPoints}</p>
                        {graded.feedback && <p className="stg-ai-feedback">{graded.feedback}</p>}
                        {modelOpen && (
                          <div className="stg-model-answer">
                            <strong>Model Answer:</strong> {q.modelAnswer}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                )
              })}

              {markingError && <div className="stg-error-banner">{markingError}</div>}

              <div className="stg-comp-submit-bar">
                <button
                  type="button"
                  className="tp-btn-primary stg-submit-ai-btn"
                  disabled={markingLoading}
                  onClick={handleSubmitComprehension}
                >
                  {markingLoading
                    ? 'Gemini Teacher is Marking Your Answers...'
                    : offlinePending
                      ? 'Mark When Back Online'
                      : markingReport
                        ? 'Re-Mark Revised Answers (1 Gemini Call)'
                        : `Submit All ${activePassage.comprehension.length} Answers for AI Marking`}
                </button>
              </div>
            </section>
          </div>
        </main>
      )}
    </div>
  )
}

export default StagingEnglishStudioPage
