import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion as Motion, AnimatePresence } from 'framer-motion'
import { useSound } from '../context/SoundContext'
import { buildStagingMemoryLessons } from '../data/englishMemoryStagingData'
import {
  buildParagraphHints,
  evaluateDefinitionRecall,
  evaluateEssayPractice,
  evaluateParagraphRecall,
  splitIntoSentences,
  tokenizeWords
} from '../utils/recallSimilarity'
import {
  getRankedEnglishVoices,
  speakSentenceSequence,
  speakTextNeural,
  stopNeuralSpeech
} from '../utils/neuralVoice'
import './EnglishMemoryLabPage.css'

const THRESHOLD_OPTIONS = [80, 85, 90, 95]
const SPEED_OPTIONS = [
  { label: '0.80× Slow', value: 0.8 },
  { label: '0.92× Natural', value: 0.92 },
  { label: '1.00× Normal', value: 1.0 }
]

function buildFirstLetterLine(text = '') {
  return String(text)
    .split(/\s+/)
    .filter(Boolean)
    .map(raw => {
      const lead = (raw.match(/^[^A-Za-z0-9]+/) || [''])[0]
      const trail = (raw.match(/[^A-Za-z0-9]+$/) || [''])[0]
      const core = raw.slice(lead.length, raw.length - trail.length)
      if (!core) return raw
      const rest = Math.max(0, Math.min(core.length - 1, 8))
      return `${lead}${core.charAt(0)}${'_'.repeat(rest)}${trail}`
    })
    .join(' ')
}

function highlightLessonVocab(text, vocabList) {
  if (!vocabList?.length) return text
  const forms = vocabList
    .flatMap(v => v.matchForms || [v.word])
    .filter(Boolean)
    .map(f => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!forms.length) return text
  const regex = new RegExp(`(\\b(?:${forms.join('|')})\\b)`, 'gi')
  const parts = text.split(regex)
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} className="eml-vocab-mark">{part}</mark>
    ) : (
      <span key={idx}>{part}</span>
    )
  )
}

function EnglishMemoryLabPage() {
  const navigate = useNavigate()
  const { playSound } = useSound()

  const lessons = useMemo(() => buildStagingMemoryLessons(), [])
  const [lessonId, setLessonId] = useState(lessons[0].id)
  const lesson = useMemo(
    () => lessons.find(l => l.id === lessonId) || lessons[0],
    [lessons, lessonId]
  )

  // Admin staging tuning controls
  const [paragraphCount, setParagraphCount] = useState(2) // 1 | 2
  const [passThreshold, setPassThreshold] = useState(90) // 80 | 85 | 90 | 95
  const [defMode, setDefMode] = useState('balanced') // 'balanced' | 'strict-text'
  const [blockPaste, setBlockPaste] = useState(true)
  const [showTuning, setShowTuning] = useState(true)

  // Neural voice state
  const [voices, setVoices] = useState(() => getRankedEnglishVoices())
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('')
  const [speechRate, setSpeechRate] = useState(0.92)
  const [speakingTag, setSpeakingTag] = useState(null) // null | 'vocab' | 'full' | sentenceIndex

  // Active stage: 'vocab' | 'paragraph' | 'essay'
  const [activeStage, setActiveStage] = useState('vocab')

  // Stage 1: Vocabulary Definition Recall state
  const [vocabIdx, setVocabIdx] = useState(0)
  const [vocabPhase, setVocabPhase] = useState('study') // 'study' | 'recall'
  const [vocabInput, setVocabInput] = useState('')
  const [vocabResult, setVocabResult] = useState(null)
  const [vocabShowHint, setVocabShowHint] = useState(false)
  const [vocabPeeking, setVocabPeeking] = useState(false)
  const [masteredVocabIds, setMasteredVocabIds] = useState(() => new Set())

  // Stage 2: Listen & Reconstruct Paragraph state
  const [paraPhase, setParaPhase] = useState('listen') // 'listen' | 'recall'
  const [hintMode, setHintMode] = useState('first-letter') // 'first-letter' | 'first-word' | 'audio-only'
  const [paraInput, setParaInput] = useState('')
  const [paraResult, setParaResult] = useState(null)
  const [paraPeeking, setParaPeeking] = useState(false)
  const [paraPeekCount, setParaPeekCount] = useState(0)
  const [paraPassed, setParaPassed] = useState(false)
  const [pasteNotice, setPasteNotice] = useState('')

  // Stage 3: Essay Imitation state
  const [essayInput, setEssayInput] = useState('')
  const [essayResult, setEssayResult] = useState(null)
  const [essayPassed, setEssayPassed] = useState(false)
  const [showStructureGuide, setShowStructureGuide] = useState(true)

  const peekTimerRef = useRef(null)

  // Load browser neural voices asynchronously
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return undefined
    const refresh = () => {
      const ranked = getRankedEnglishVoices()
      setVoices(ranked)
      setSelectedVoiceURI(prev => prev || ranked[0]?.voiceURI || '')
    }
    refresh()
    window.speechSynthesis.onvoiceschanged = refresh
    return () => {
      stopNeuralSpeech()
      if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current)
    }
  }, [])

  const activeParagraphs = useMemo(
    () => lesson.paragraphs.slice(0, paragraphCount),
    [lesson, paragraphCount]
  )

  const fullTargetText = useMemo(
    () => activeParagraphs.map(p => p.text).join('\n\n'),
    [activeParagraphs]
  )

  const allSentences = useMemo(() => {
    const list = []
    activeParagraphs.forEach((p, pIdx) => {
      splitIntoSentences(p.text).forEach((s, sIdx) => {
        list.push({
          globalIndex: list.length,
          paraIndex: pIdx,
          sentenceIndex: sIdx,
          label: `P${pIdx + 1}·S${sIdx + 1}`,
          text: s
        })
      })
    })
    return list
  }, [activeParagraphs])

  const structuredHints = useMemo(
    () => buildParagraphHints(activeParagraphs, hintMode),
    [activeParagraphs, hintMode]
  )

  const targetWordCount = useMemo(
    () => tokenizeWords(fullTargetText).length,
    [fullTargetText]
  )

  const typedWordCount = useMemo(
    () => tokenizeWords(paraInput).length,
    [paraInput]
  )

  const currentVocab = lesson.vocab[vocabIdx] || lesson.vocab[0]

  // Proof-of-Work Mastery Points (replaces passive timer)
  const totalVocab = lesson.vocab.length
  const vocabPoints = totalVocab > 0
    ? Math.round((masteredVocabIds.size / totalVocab) * 45)
    : 0
  const paraPoints = paraPassed ? 40 : 0
  const essayPoints = essayPassed ? 15 : 0
  const totalMasteryPoints = vocabPoints + paraPoints + essayPoints
  const missionComplete = totalMasteryPoints >= 100

  const resetLessonProgress = useCallback(() => {
    stopNeuralSpeech()
    setSpeakingTag(null)
    setActiveStage('vocab')
    setVocabIdx(0)
    setVocabPhase('study')
    setVocabInput('')
    setVocabResult(null)
    setVocabShowHint(false)
    setVocabPeeking(false)
    setMasteredVocabIds(new Set())
    setParaPhase('listen')
    setParaInput('')
    setParaResult(null)
    setParaPeeking(false)
    setParaPeekCount(0)
    setParaPassed(false)
    setEssayInput('')
    setEssayResult(null)
    setEssayPassed(false)
  }, [])

  const handleSelectLesson = (nextId) => {
    playSound('click')
    setLessonId(nextId)
    resetLessonProgress()
  }

  const handleToggleParagraphCount = (count) => {
    playSound('click')
    stopNeuralSpeech()
    setSpeakingTag(null)
    setParagraphCount(count)
    setParaInput('')
    setParaResult(null)
    setParaPassed(false)
  }

  // Audio playback handlers
  const handleStopAudio = () => {
    stopNeuralSpeech()
    setSpeakingTag(null)
  }

  const handleSpeakVocab = (includeDefinition = false) => {
    if (!currentVocab) return
    if (speakingTag === 'vocab') {
      handleStopAudio()
      return
    }
    const text = includeDefinition
      ? `${currentVocab.word}. ${currentVocab.simpleDefinition}`
      : currentVocab.word
    setSpeakingTag('vocab')
    speakTextNeural(text, {
      voiceURI: selectedVoiceURI,
      rate: speechRate,
      onEnd: () => setSpeakingTag(null)
    })
  }

  const handleSpeakFullPassage = () => {
    if (speakingTag === 'full' || typeof speakingTag === 'number') {
      handleStopAudio()
      return
    }
    setSpeakingTag('full')
    speakSentenceSequence(
      allSentences.map(s => s.text),
      {
        voiceURI: selectedVoiceURI,
        rate: speechRate,
        onSentenceStart: (idx) => setSpeakingTag(idx),
        onComplete: () => setSpeakingTag(null)
      }
    )
  }

  const handleSpeakSingleSentence = (sentenceObj) => {
    if (speakingTag === sentenceObj.globalIndex) {
      handleStopAudio()
      return
    }
    setSpeakingTag(sentenceObj.globalIndex)
    speakTextNeural(sentenceObj.text, {
      voiceURI: selectedVoiceURI,
      rate: speechRate,
      onEnd: () => setSpeakingTag(null)
    })
  }

  // Stage 1: Vocab handlers
  const handleSelectVocab = (idx) => {
    playSound('click')
    handleStopAudio()
    setVocabIdx(idx)
    setVocabPhase('study')
    setVocabInput('')
    setVocabResult(null)
    setVocabShowHint(false)
    setVocabPeeking(false)
  }

  const handleCheckDefinition = () => {
    if (!currentVocab) return
    const vocabPassBar = Math.max(75, passThreshold - 5) // e.g., 85% when paragraph bar is 90%
    const res = evaluateDefinitionRecall(vocabInput, currentVocab, {
      passThreshold: vocabPassBar,
      mode: defMode
    })
    setVocabResult(res)
    if (res.passed) {
      playSound('correct')
      setMasteredVocabIds(prev => {
        const next = new Set(prev)
        next.add(currentVocab.id)
        return next
      })
    } else {
      playSound('wrong')
    }
  }

  const handleVocabPeek = () => {
    if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current)
    setVocabPeeking(true)
    peekTimerRef.current = window.setTimeout(() => setVocabPeeking(false), 3200)
  }

  const handleNextVocab = () => {
    playSound('click')
    handleStopAudio()
    if (vocabIdx + 1 < lesson.vocab.length) {
      handleSelectVocab(vocabIdx + 1)
    } else {
      setActiveStage('paragraph')
    }
  }

  // Stage 2: Paragraph handlers
  const handleParaPeek = () => {
    if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current)
    setParaPeeking(true)
    setParaPeekCount(c => c + 1)
    peekTimerRef.current = window.setTimeout(() => setParaPeeking(false), 4000)
  }

  const handleCheckParagraph = () => {
    const res = evaluateParagraphRecall(paraInput, fullTargetText, {
      passThreshold
    })
    setParaResult(res)
    if (res.passed) {
      playSound('focusBlockComplete')
      setParaPassed(true)
    } else {
      playSound('wrong')
    }
  }

  const handleParaPaste = (e) => {
    if (!blockPaste) return
    e.preventDefault()
    setPasteNotice('Paste is blocked so learners recall from memory (toggle in Staging Settings above).')
    window.setTimeout(() => setPasteNotice(''), 3400)
  }

  // Admin quick-test helpers (makes evaluating fuzzy closeness effortless)
  const simulateParagraphTest = (variant) => {
    const words = fullTargetText.split(/\s+/).filter(Boolean)
    if (variant === 'near-perfect') {
      // Strip all punctuation, lowercase everything, introduce 2 small typos & drop 2 filler words
      const stripped = words
        .filter((_, idx) => idx !== 7 && idx !== Math.floor(words.length / 2))
        .map((w, idx) => {
          const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '')
          if (idx === 4 && clean.length > 5) return clean.slice(0, -1) // 1-char typo
          if (idx === 14 && clean.length > 6) return clean.slice(0, 3) + clean.slice(4) // 1-char typo
          return clean
        })
        .join(' ')
      setParaInput(stripped)
      setParaResult(null)
    } else if (variant === 'partial') {
      const half = words
        .slice(0, Math.floor(words.length * 0.62))
        .map(w => w.toLowerCase().replace(/[^a-z0-9]/g, ''))
        .join(' ')
      setParaInput(half)
      setParaResult(null)
    } else if (variant === 'spam') {
      setParaInput('the and storm rock water cliff wall good essay testing random words clicking fast fast fast')
      setParaResult(null)
    }
  }

  const simulateVocabTest = (variant) => {
    if (!currentVocab) return
    if (variant === 'paraphrase') {
      if (currentVocab.id === 'demo_impermeable') {
        setVocabInput('water or liquid cannot pass through it')
      } else {
        const stripped = currentVocab.simpleDefinition.toLowerCase().replace(/[^a-z0-9\s]/g, '')
        setVocabInput(stripped)
      }
      setVocabResult(null)
    } else if (variant === 'no-punct-typo') {
      const words = currentVocab.simpleDefinition
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
      if (words.length > 2 && words[1].length > 5) {
        words[1] = words[1].slice(0, -1)
      }
      setVocabInput(words.join(' '))
      setVocabResult(null)
    } else if (variant === 'spam') {
      setVocabInput('something very nice and good')
      setVocabResult(null)
    }
  }

  // Stage 3: Essay handlers
  const liveEssayPreview = useMemo(
    () => evaluateEssayPractice(essayInput, lesson.vocab),
    [essayInput, lesson.vocab]
  )

  const handleCheckEssay = () => {
    const res = evaluateEssayPractice(essayInput, lesson.vocab)
    setEssayResult(res)
    if (res.passed) {
      playSound('focusBlockComplete')
      setEssayPassed(true)
    } else {
      playSound('wrong')
    }
  }

  const selectedVoiceObj = voices.find(v => v.voiceURI === selectedVoiceURI) || voices[0] || null

  return (
    <div className="eml-page" data-realm="english">
      {/* Admin-Only Staging Top Bar */}
      <header className="eml-staging-bar">
        <div className="eml-staging-bar-inner">
          <div className="eml-bar-left">
            <button
              type="button"
              className="tp-btn-secondary eml-back-btn"
              onClick={() => {
                handleStopAudio()
                navigate('/admin-dashboard')
              }}
            >
              &larr; Admin Dashboard
            </button>
            <span className="eml-staging-badge">
              ADMIN STAGING PROTOTYPE &middot; NOT LIVE FOR STUDENTS
            </span>
          </div>

          <div className="eml-bar-right">
            <button
              type="button"
              className="tp-btn-secondary"
              onClick={() => setShowTuning(prev => !prev)}
            >
              {showTuning ? 'Hide Lab Settings' : 'Lab Settings'}
            </button>
            <button
              type="button"
              className="tp-btn-secondary"
              onClick={resetLessonProgress}
            >
              Reset Test Run
            </button>
          </div>
        </div>
      </header>

      <main className="eml-container">
        {/* Proof-of-Work Mastery Header (Replaces Passive Focus Timer) */}
        <section className="tp-card eml-mission-card">
          <div className="eml-mission-top">
            <div>
              <div className="eml-kicker-row">
                <span className="tp-pill is-green">Mastery-Based Completion</span>
                <span className="tp-pill is-amber">Passive Timer: OFF (Clicking Earns 0%)</span>
              </div>
              <h1 className="eml-title">{lesson.title}</h1>
              <p className="eml-subtitle">{lesson.subtitle}</p>
            </div>

            <div className="eml-score-summary">
              <div className="eml-score-big mono-num">
                {totalMasteryPoints}
                <span>/ 100 pts</span>
              </div>
              <div className="eml-score-caption">
                {missionComplete ? 'Daily English Unlocked ✓' : 'Complete recall tasks to unlock'}
              </div>
            </div>
          </div>

          <div className="tp-progress-track eml-mission-track">
            <div
              className="tp-progress-fill eml-mission-fill"
              style={{ width: `${totalMasteryPoints}%` }}
            />
          </div>

          <div className="eml-stage-tabs" role="tablist" aria-label="Memory Lab Stages">
            <button
              type="button"
              role="tab"
              aria-selected={activeStage === 'vocab'}
              className={`eml-stage-tab ${activeStage === 'vocab' ? 'is-active' : ''} ${masteredVocabIds.size === totalVocab ? 'is-done' : ''}`}
              onClick={() => {
                playSound('click')
                handleStopAudio()
                setActiveStage('vocab')
              }}
            >
              <span className="eml-tab-num">1</span>
              <span className="eml-tab-meta">
                <strong>Vocab Recall (No MCQs)</strong>
                <small>{masteredVocabIds.size} / {totalVocab} mastered &middot; {vocabPoints}/45 pts</small>
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeStage === 'paragraph'}
              className={`eml-stage-tab ${activeStage === 'paragraph' ? 'is-active' : ''} ${paraPassed ? 'is-done' : ''}`}
              onClick={() => {
                playSound('click')
                handleStopAudio()
                setActiveStage('paragraph')
              }}
            >
              <span className="eml-tab-num">2</span>
              <span className="eml-tab-meta">
                <strong>Listen &amp; Reconstruct ({paragraphCount} {paragraphCount === 1 ? 'Para' : 'Paras'})</strong>
                <small>{paraPassed ? `Passed ≥ ${passThreshold}% ✓` : `Need ≥ ${passThreshold}% closeness`} &middot; {paraPoints}/40 pts</small>
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeStage === 'essay'}
              className={`eml-stage-tab ${activeStage === 'essay' ? 'is-active' : ''} ${essayPassed ? 'is-done' : ''}`}
              onClick={() => {
                playSound('click')
                handleStopAudio()
                setActiveStage('essay')
              }}
            >
              <span className="eml-tab-num">3</span>
              <span className="eml-tab-meta">
                <strong>Essay Imitation Bridge</strong>
                <small>{essayPassed ? 'Applied Writing Passed ✓' : 'Use 3+ memorized words'} &middot; {essayPoints}/15 pts</small>
              </span>
            </button>
          </div>
        </section>

        {/* Celebration Banner when 100/100 Mastery is Reached */}
        <AnimatePresence>
          {missionComplete && (
            <Motion.section
              className="eml-complete-banner"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <div>
                <strong>Daily English Mastery Complete (100 / 100)!</strong>
                <p>
                  In the live app, this mastery proof would now mark today&apos;s English requirement complete toward the KSh 40 reward — without rewarding idle time or blind MCQ clicking.
                </p>
              </div>
              <button
                type="button"
                className="tp-btn-success"
                onClick={resetLessonProgress}
              >
                Run Another Test
              </button>
            </Motion.section>
          )}
        </AnimatePresence>

        {/* Admin Tuning Strip */}
        <AnimatePresence initial={false}>
          {showTuning && (
            <Motion.section
              className="tp-card eml-tuning-panel"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              <div className="eml-tuning-head">
                <strong>Staging Tuning Controls</strong>
                <span>Adjust pass strictness, paragraph length, neural voice, and grading style live to test what feels right.</span>
              </div>

              <div className="eml-tuning-grid">
                <div className="eml-tune-field">
                  <label htmlFor="eml-lesson-select">Test Lesson / Passage</label>
                  <select
                    id="eml-lesson-select"
                    value={lessonId}
                    onChange={e => handleSelectLesson(e.target.value)}
                  >
                    {lessons.map(l => (
                      <option key={l.id} value={l.id}>
                        [{l.badge}] {l.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="eml-tune-field">
                  <label>Paragraph Recall Length</label>
                  <div className="eml-pill-group">
                    <button
                      type="button"
                      className={`eml-chip-btn ${paragraphCount === 1 ? 'is-on' : ''}`}
                      onClick={() => handleToggleParagraphCount(1)}
                    >
                      1 Paragraph
                    </button>
                    <button
                      type="button"
                      className={`eml-chip-btn ${paragraphCount === 2 ? 'is-on' : ''}`}
                      onClick={() => handleToggleParagraphCount(2)}
                    >
                      2 Paragraphs
                    </button>
                  </div>
                </div>

                <div className="eml-tune-field">
                  <label>Closeness Pass Bar</label>
                  <div className="eml-pill-group">
                    {THRESHOLD_OPTIONS.map(t => (
                      <button
                        key={t}
                        type="button"
                        className={`eml-chip-btn mono-num ${passThreshold === t ? 'is-on' : ''}`}
                        onClick={() => {
                          setPassThreshold(t)
                          setParaResult(null)
                          setVocabResult(null)
                        }}
                      >
                        {t}%
                      </button>
                    ))}
                  </div>
                </div>

                <div className="eml-tune-field">
                  <label>Definition Grading</label>
                  <div className="eml-pill-group">
                    <button
                      type="button"
                      className={`eml-chip-btn ${defMode === 'balanced' ? 'is-on' : ''}`}
                      onClick={() => {
                        setDefMode('balanced')
                        setVocabResult(null)
                      }}
                    >
                      Closeness + Meaning
                    </button>
                    <button
                      type="button"
                      className={`eml-chip-btn ${defMode === 'strict-text' ? 'is-on' : ''}`}
                      onClick={() => {
                        setDefMode('strict-text')
                        setVocabResult(null)
                      }}
                    >
                      Sentence Closeness Only
                    </button>
                  </div>
                </div>

                <div className="eml-tune-field eml-tune-voice">
                  <label htmlFor="eml-voice-select">
                    Neural Voice {selectedVoiceObj?.isNeural ? '(★ Neural Detected)' : ''}
                  </label>
                  <select
                    id="eml-voice-select"
                    value={selectedVoiceURI}
                    onChange={e => setSelectedVoiceURI(e.target.value)}
                  >
                    {voices.length === 0 ? (
                      <option value="">Browser Default English Voice</option>
                    ) : (
                      voices.slice(0, 18).map(v => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.isNeural ? '★ ' : ''}{v.name} ({v.lang})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="eml-tune-field">
                  <label>Voice Speed &amp; Anti-Paste</label>
                  <div className="eml-pill-group">
                    {SPEED_OPTIONS.map(s => (
                      <button
                        key={s.value}
                        type="button"
                        className={`eml-chip-btn ${speechRate === s.value ? 'is-on' : ''}`}
                        onClick={() => setSpeechRate(s.value)}
                      >
                        {s.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`eml-chip-btn ${blockPaste ? 'is-on' : ''}`}
                      onClick={() => setBlockPaste(b => !b)}
                      title="Block Ctrl+V paste in the paragraph recall box"
                    >
                      {blockPaste ? 'Paste Blocked' : 'Paste Allowed'}
                    </button>
                  </div>
                </div>
              </div>
            </Motion.section>
          )}
        </AnimatePresence>

        {/* ================================================================
            STAGE 1: VOCABULARY DEFINITION RECALL (NO MCQs)
           ================================================================ */}
        {activeStage === 'vocab' && currentVocab && (
          <section className="tp-card eml-stage-card">
            <div className="eml-stage-header">
              <div>
                <span className="tp-pill">Stage 1 &middot; Active Definition Recall</span>
                <h2>Rewrite the Meaning From Memory</h2>
                <p>
                  Study the word, hide the meaning, then explain it from memory. Punctuation, full stops, commas, and capitalization are ignored.
                </p>
              </div>
              <div className="eml-word-pills">
                {lesson.vocab.map((v, idx) => {
                  const done = masteredVocabIds.has(v.id)
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`eml-word-pill ${idx === vocabIdx ? 'is-current' : ''} ${done ? 'is-mastered' : ''}`}
                      onClick={() => handleSelectVocab(idx)}
                    >
                      <span>{idx + 1}. {v.word}</span>
                      {done && <strong>✓</strong>}
                    </button>
                  )
                })}
              </div>
            </div>

            {vocabPhase === 'study' ? (
              <div className="eml-vocab-study-box">
                <div className="eml-vocab-hero-row">
                  <div>
                    <span className="eml-pos-tag">{currentVocab.pos || 'vocabulary'}</span>
                    <h3 className="eml-big-word">{currentVocab.word}</h3>
                    {currentVocab.phonetic && (
                      <div className="eml-phonetic">/{currentVocab.phonetic}/</div>
                    )}
                  </div>
                  <div className="eml-audio-btn-row">
                    <button
                      type="button"
                      className={`tp-btn-secondary ${speakingTag === 'vocab' ? 'is-speaking' : ''}`}
                      onClick={() => handleSpeakVocab(false)}
                    >
                      {speakingTag === 'vocab' ? '■ Stop' : '🔊 Hear Word'}
                    </button>
                    <button
                      type="button"
                      className="tp-btn-secondary"
                      onClick={() => handleSpeakVocab(true)}
                    >
                      🔊 Read Meaning Aloud
                    </button>
                  </div>
                </div>

                <div className="eml-def-callout">
                  <span className="eml-callout-label">Meaning to Remember</span>
                  <p className="eml-def-text">{currentVocab.simpleDefinition}</p>
                  {currentVocab.plainClues?.length > 0 && (
                    <div className="eml-clues-row">
                      <span>Key synonyms:</span>
                      {currentVocab.plainClues.map(clue => (
                        <span key={clue} className="eml-clue-chip">{clue}</span>
                      ))}
                    </div>
                  )}
                </div>

                {currentVocab.everydaySentence && (
                  <div className="eml-example-box">
                    <span className="eml-callout-label">In a Sentence</span>
                    <p>{highlightLessonVocab(currentVocab.everydaySentence, [currentVocab])}</p>
                  </div>
                )}

                <div className="eml-action-row">
                  <button
                    type="button"
                    className="tp-btn-primary"
                    onClick={() => {
                      playSound('click')
                      handleStopAudio()
                      setVocabPhase('recall')
                      setVocabInput('')
                      setVocabResult(null)
                      setVocabShowHint(false)
                    }}
                  >
                    Hide Meaning &amp; Rewrite From Memory &rarr;
                  </button>
                </div>
              </div>
            ) : (
              <div className="eml-vocab-recall-box">
                <div className="eml-recall-prompt-top">
                  <div>
                    <span className="eml-pos-tag">Recall Challenge</span>
                    <h3 className="eml-big-word">{currentVocab.word}</h3>
                  </div>
                  <div className="eml-recall-tools">
                    <button
                      type="button"
                      className="tp-btn-secondary"
                      onClick={() => handleSpeakVocab(false)}
                    >
                      🔊 Hear Word
                    </button>
                    <button
                      type="button"
                      className={`tp-btn-secondary ${vocabShowHint ? 'is-active-tool' : ''}`}
                      onClick={() => setVocabShowHint(h => !h)}
                    >
                      {vocabShowHint ? 'Hide First Letters' : 'Hint: First Letters'}
                    </button>
                    <button
                      type="button"
                      className="tp-btn-secondary"
                      onClick={handleVocabPeek}
                    >
                      👁 Peek (3s)
                    </button>
                    <button
                      type="button"
                      className="tp-btn-secondary"
                      onClick={() => setVocabPhase('study')}
                    >
                      Back to Study Card
                    </button>
                  </div>
                </div>

                {vocabPeeking && (
                  <div className="eml-peek-banner">
                    <strong>Quick Peek:</strong> {currentVocab.simpleDefinition}
                  </div>
                )}

                {vocabShowHint && !vocabPeeking && (
                  <div className="eml-inline-hint mono-num">
                    <span>First-letter scaffold:</span>
                    <code>{buildFirstLetterLine(currentVocab.simpleDefinition)}</code>
                  </div>
                )}

                <label className="eml-input-label" htmlFor="eml-vocab-input">
                  Type what <strong>&ldquo;{currentVocab.word}&rdquo;</strong> means from memory (punctuation &amp; capitalization don&apos;t matter):
                </label>
                <textarea
                  id="eml-vocab-input"
                  className="eml-textarea eml-textarea-sm"
                  rows={3}
                  value={vocabInput}
                  onChange={e => setVocabInput(e.target.value)}
                  onKeyDown={e => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault()
                      handleCheckDefinition()
                    }
                  }}
                  placeholder={`Example: not allowing liquid or gas to pass through...`}
                  autoFocus
                />

                {/* Admin Quick-Test Shortcuts */}
                <div className="eml-quicktest-strip">
                  <span>Admin Quick-Test:</span>
                  <button type="button" onClick={() => simulateVocabTest('paraphrase')}>
                    Fill Good Own-Words Answer
                  </button>
                  <button type="button" onClick={() => simulateVocabTest('no-punct-typo')}>
                    Fill No-Punctuation + Typo
                  </button>
                  <button type="button" onClick={() => simulateVocabTest('spam')}>
                    Fill Weak / Random Guess
                  </button>
                </div>

                <div className="eml-action-row">
                  <button
                    type="button"
                    className="tp-btn-primary"
                    onClick={handleCheckDefinition}
                    disabled={!vocabInput.trim()}
                  >
                    Check Closeness &amp; Meaning
                  </button>
                  {masteredVocabIds.has(currentVocab.id) && (
                    <button
                      type="button"
                      className="tp-btn-success"
                      onClick={handleNextVocab}
                    >
                      {vocabIdx + 1 < lesson.vocab.length ? 'Next Word →' : 'Continue to Paragraph Recall →'}
                    </button>
                  )}
                </div>

                {vocabResult && (
                  <div className={`eml-result-box ${vocabResult.passed ? 'is-pass' : 'is-retry'}`}>
                    <div className="eml-result-head">
                      <div className="eml-result-score-pill mono-num">
                        <strong>{vocabResult.score}%</strong>
                        <span>{vocabResult.passed ? 'MASTERED ✓' : `NEED ${vocabResult.passThreshold}%`}</span>
                      </div>
                      <div className="eml-result-meta">
                        <p className="eml-result-verdict">{vocabResult.feedback}</p>
                        <div className="eml-metric-chips">
                          <span>Sentence Closeness: <strong className="mono-num">{vocabResult.textCloseness}%</strong></span>
                          <span>Meaning Match: <strong className="mono-num">{vocabResult.conceptCloseness}%</strong> ({vocabResult.matchedConcepts}/{vocabResult.totalConcepts} key ideas)</span>
                          <span>Punctuation Ignored ✓</span>
                        </div>
                      </div>
                    </div>

                    <div className="eml-diff-section">
                      <span className="eml-diff-label">Word-by-Word Comparison Against Target Definition:</span>
                      <div className="eml-diff-flow">
                        {vocabResult.alignment.map((tok, i) => (
                          <span
                            key={i}
                            className={`eml-diff-tok is-${tok.status}`}
                            title={
                              tok.status === 'close'
                                ? `Close spelling: typed "${tok.typed}", target "${tok.expected}"`
                                : tok.status === 'missing'
                                  ? `Missed word: "${tok.expected}"`
                                  : tok.status === 'extra'
                                    ? `Extra word: "${tok.typed}"`
                                    : 'Exact match'
                            }
                          >
                            {tok.status === 'missing' ? tok.expected : tok.typed}
                            {tok.status === 'close' && (
                              <small className="eml-diff-fix">({tok.expected})</small>
                            )}
                          </span>
                        ))}
                      </div>
                      <div className="eml-target-reveal">
                        <strong>Target definition:</strong> {currentVocab.simpleDefinition}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ================================================================
            STAGE 2: NEURAL VOICE LISTEN & RECONSTRUCT (1 OR 2 PARAGRAPHS)
           ================================================================ */}
        {activeStage === 'paragraph' && (
          <section className="tp-card eml-stage-card">
            <div className="eml-stage-header">
              <div>
                <span className="tp-pill">Stage 2 &middot; Neural Voice &amp; Paragraph Memory</span>
                <h2>Listen, Memorize &amp; Reconstruct ({paragraphCount} {paragraphCount === 1 ? 'Paragraph' : 'Paragraphs'})</h2>
                <p>
                  Listen to the computer read the passage in a natural voice, then hide the text and write it from memory using first-letter hints. Full stops, commas, and spacing do not count against you.
                </p>
              </div>
              <div className="eml-phase-toggle">
                <button
                  type="button"
                  className={`eml-chip-btn ${paraPhase === 'listen' ? 'is-on' : ''}`}
                  onClick={() => {
                    playSound('click')
                    setParaPhase('listen')
                  }}
                >
                  1. Listen &amp; Study
                </button>
                <button
                  type="button"
                  className={`eml-chip-btn ${paraPhase === 'recall' ? 'is-on' : ''}`}
                  onClick={() => {
                    playSound('click')
                    setParaPhase('recall')
                  }}
                >
                  2. Write From Memory
                </button>
              </div>
            </div>

            {/* Shared Neural Voice Audio Bar */}
            <div className="eml-audio-studio">
              <div className="eml-audio-primary">
                <button
                  type="button"
                  className={`tp-btn-primary eml-play-btn ${speakingTag !== null && speakingTag !== 'vocab' ? 'is-playing' : ''}`}
                  onClick={handleSpeakFullPassage}
                >
                  {speakingTag !== null && speakingTag !== 'vocab'
                    ? '■ Stop Neural Voice'
                    : `▶ Play Full ${paragraphCount === 1 ? 'Paragraph' : '2 Paragraphs'} Aloud`}
                </button>
                <span className="eml-voice-badge">
                  Voice: <strong>{selectedVoiceObj?.name || 'System English'}</strong> &middot; {speechRate}×
                </span>
              </div>

              <div className="eml-sentence-chips">
                <span className="eml-chips-label">Replay sentence:</span>
                {allSentences.map(s => (
                  <button
                    key={s.globalIndex}
                    type="button"
                    className={`eml-sent-chip mono-num ${speakingTag === s.globalIndex ? 'is-speaking' : ''}`}
                    onClick={() => handleSpeakSingleSentence(s)}
                  >
                    ▶ {s.label}
                  </button>
                ))}
              </div>
            </div>

            {paraPhase === 'listen' ? (
              <div className="eml-study-passage-wrap">
                {activeParagraphs.map((para, pIdx) => {
                  const sentences = allSentences.filter(s => s.paraIndex === pIdx)
                  return (
                    <article key={para.id} className="eml-passage-card">
                      <div className="eml-passage-card-head">
                        <strong>{para.heading}</strong>
                        <span className="mono-num">{tokenizeWords(para.text).length} words</span>
                      </div>
                      <p className="eml-passage-prose">
                        {sentences.map(s => (
                          <span
                            key={s.globalIndex}
                            className={`eml-prose-sentence ${speakingTag === s.globalIndex ? 'is-spoken' : ''}`}
                            onClick={() => handleSpeakSingleSentence(s)}
                            title="Click to hear this sentence"
                          >
                            {highlightLessonVocab(s.text, lesson.vocab)}{' '}
                          </span>
                        ))}
                      </p>
                    </article>
                  )
                })}

                <div className="eml-action-row">
                  <button
                    type="button"
                    className="tp-btn-primary"
                    onClick={() => {
                      playSound('click')
                      handleStopAudio()
                      setParaPhase('recall')
                    }}
                  >
                    Hide Text &amp; Write From Memory &rarr;
                  </button>
                </div>
              </div>
            ) : (
              <div className="eml-recall-studio">
                {/* Hint Scaffold Controls */}
                <div className="eml-hint-bar">
                  <div className="eml-pill-group">
                    <span className="eml-chips-label">Hint level:</span>
                    <button
                      type="button"
                      className={`eml-chip-btn ${hintMode === 'first-letter' ? 'is-on' : ''}`}
                      onClick={() => setHintMode('first-letter')}
                    >
                      First Letter of Each Word
                    </button>
                    <button
                      type="button"
                      className={`eml-chip-btn ${hintMode === 'first-word' ? 'is-on' : ''}`}
                      onClick={() => setHintMode('first-word')}
                    >
                      Sentence Starters Only
                    </button>
                    <button
                      type="button"
                      className={`eml-chip-btn ${hintMode === 'audio-only' ? 'is-on' : ''}`}
                      onClick={() => setHintMode('audio-only')}
                    >
                      Audio Only (No Hints)
                    </button>
                  </div>

                  <button
                    type="button"
                    className="tp-btn-secondary"
                    onClick={handleParaPeek}
                  >
                    👁 Peek Text (4s){paraPeekCount > 0 ? ` · Used ${paraPeekCount}` : ''}
                  </button>
                </div>

                {/* Temporary 4-Second Peek Overlay */}
                {paraPeeking && (
                  <div className="eml-peek-banner eml-peek-passage">
                    <strong>Quick Peek (hides automatically):</strong>
                    {activeParagraphs.map(p => (
                      <p key={p.id}>{p.text}</p>
                    ))}
                  </div>
                )}

                {/* First-Letter / Sentence-Starter Scaffold Card */}
                {!paraPeeking && hintMode !== 'audio-only' && (
                  <div className="eml-scaffold-card">
                    {structuredHints.map((pHint, pIdx) => (
                      <div key={pHint.id} className="eml-scaffold-para">
                        <div className="eml-scaffold-para-head">
                          <span>{pHint.heading || `Paragraph ${pIdx + 1}`}</span>
                          <span className="mono-num">{pHint.wordCount} words</span>
                        </div>
                        <div className="eml-scaffold-lines">
                          {pHint.sentences.map(s => (
                            <span key={s.index} className="eml-scaffold-sent">
                              {s.hintWords.map((w, wIdx) => (
                                <span
                                  key={wIdx}
                                  className={`eml-hint-word ${w.isAnchor ? 'is-anchor' : ''}`}
                                >
                                  {w.display}
                                </span>
                              ))}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {hintMode === 'audio-only' && !paraPeeking && (
                  <div className="eml-audio-only-note">
                    <strong>Audio-Only Challenge:</strong> Text hints are hidden. Use the neural voice player above to listen sentence-by-sentence and type the passage from pure memory.
                  </div>
                )}

                {/* Free-Typing Recall Box */}
                <div className="eml-textarea-head">
                  <label htmlFor="eml-para-input">
                    Write the {paragraphCount === 1 ? 'paragraph' : 'two paragraphs'} from memory:
                  </label>
                  <span className="eml-word-counter mono-num">
                    {typedWordCount} / {targetWordCount} words
                  </span>
                </div>

                <textarea
                  id="eml-para-input"
                  className="eml-textarea eml-textarea-lg"
                  rows={paragraphCount === 2 ? 7 : 5}
                  value={paraInput}
                  onChange={e => setParaInput(e.target.value)}
                  onPaste={handleParaPaste}
                  placeholder="Start typing from memory... Don't worry about commas, full stops, or capital letters."
                />

                {pasteNotice && (
                  <div className="eml-paste-alert">{pasteNotice}</div>
                )}

                {/* Admin Quick-Test Buttons */}
                <div className="eml-quicktest-strip">
                  <span>Admin Quick-Test:</span>
                  <button type="button" onClick={() => simulateParagraphTest('near-perfect')}>
                    Simulate ~95% (No Punctuation + 2 Typos)
                  </button>
                  <button type="button" onClick={() => simulateParagraphTest('partial')}>
                    Simulate ~74% (Half Recalled)
                  </button>
                  <button type="button" onClick={() => simulateParagraphTest('spam')}>
                    Simulate Random Spam
                  </button>
                </div>

                <div className="eml-action-row">
                  <button
                    type="button"
                    className="tp-btn-primary"
                    onClick={handleCheckParagraph}
                    disabled={!paraInput.trim()}
                  >
                    Check Closeness (Need ≥ {passThreshold}%)
                  </button>
                  {paraInput.trim() && (
                    <button
                      type="button"
                      className="tp-btn-secondary"
                      onClick={() => {
                        setParaInput('')
                        setParaResult(null)
                      }}
                    >
                      Clear &amp; Retry Fresh
                    </button>
                  )}
                  {paraPassed && (
                    <button
                      type="button"
                      className="tp-btn-success"
                      onClick={() => {
                        playSound('click')
                        handleStopAudio()
                        setActiveStage('essay')
                      }}
                    >
                      Continue to Stage 3: Essay Imitation &rarr;
                    </button>
                  )}
                </div>

                {/* Paragraph Closeness & Diff Report */}
                {paraResult && (
                  <div className={`eml-result-box ${paraResult.passed ? 'is-pass' : 'is-retry'}`}>
                    <div className="eml-result-head">
                      <div className="eml-result-score-pill mono-num">
                        <strong>{paraResult.score}%</strong>
                        <span>{paraResult.passed ? 'PASSED ✓' : `NEED ${paraResult.passThreshold}%`}</span>
                      </div>
                      <div className="eml-result-meta">
                        <p className="eml-result-verdict">
                          {paraResult.passed
                            ? 'Brilliant memory work! Your reconstruction is close enough to lock into long-term English fluency.'
                            : `You reached ${paraResult.score}% closeness (need ${paraResult.passThreshold}%). Check the missed red words below, replay that sentence, and fix the gaps!`}
                        </p>
                        <div className="eml-metric-chips">
                          <span>Exact: <strong className="mono-num">{paraResult.exactCount}</strong></span>
                          <span>Close Spelling: <strong className="mono-num">{paraResult.closeCount}</strong></span>
                          <span>Missed: <strong className="mono-num">{paraResult.missingCount}</strong></span>
                          <span>Extra: <strong className="mono-num">{paraResult.extraCount}</strong></span>
                          <span>Peeks: <strong className="mono-num">{paraPeekCount}</strong></span>
                        </div>
                      </div>
                    </div>

                    {paraResult.spellingNotes.length > 0 && (
                      <div className="eml-spelling-strip">
                        <span>Gentle spelling check (already given credit):</span>
                        {paraResult.spellingNotes.map((note, idx) => (
                          <span key={idx} className="eml-spell-chip">
                            <s>{note.typed}</s> &rarr; <strong>{note.expected}</strong>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="eml-diff-section">
                      <div className="eml-diff-legend">
                        <span className="eml-legend-item is-exact">Green = Matched</span>
                        <span className="eml-legend-item is-close">Amber = Close Spelling</span>
                        <span className="eml-legend-item is-missing">Red Dashed = Missed Word</span>
                        <span className="eml-legend-item is-extra">Strikethrough = Extra Word</span>
                      </div>
                      <div className="eml-diff-flow eml-diff-prose">
                        {paraResult.alignment.map((tok, i) => (
                          <span
                            key={i}
                            className={`eml-diff-tok is-${tok.status}`}
                            title={
                              tok.status === 'close'
                                ? `Typed "${tok.typed}", target "${tok.expected}"`
                                : tok.status === 'missing'
                                  ? `Missed: "${tok.expected}"`
                                  : tok.status === 'extra'
                                    ? `Extra: "${tok.typed}"`
                                    : 'Exact match'
                            }
                          >
                            {tok.status === 'missing' ? tok.expected : tok.typed}
                            {tok.status === 'close' && (
                              <small className="eml-diff-fix">({tok.expected})</small>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ================================================================
            STAGE 3: ESSAY IMITATION BRIDGE
           ================================================================ */}
        {activeStage === 'essay' && (
          <section className="tp-card eml-stage-card">
            <div className="eml-stage-header">
              <div>
                <span className="tp-pill is-teal">Stage 3 &middot; Turning Memory Into Essay Writing</span>
                <h2>{lesson.essayPrompt.title}</h2>
                <p>{lesson.essayPrompt.instruction}</p>
              </div>
              <button
                type="button"
                className="tp-btn-secondary"
                onClick={() => setShowStructureGuide(s => !s)}
              >
                {showStructureGuide ? 'Hide Essay Blueprint' : 'Show Essay Blueprint'}
              </button>
            </div>

            {showStructureGuide && (
              <div className="eml-blueprint-box">
                <strong>Essay Paragraph Blueprint (Borrowed from the Model Passage):</strong>
                <ul>
                  {lesson.essayPrompt.structureTips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="eml-vocab-bank-bar">
              <span className="eml-chips-label">Weave in at least 3 memorized words:</span>
              <div className="eml-vocab-bank-chips">
                {lesson.vocab.map(v => {
                  const used = liveEssayPreview.usedVocab.includes(v.word)
                  return (
                    <span
                      key={v.id}
                      className={`eml-bank-chip ${used ? 'is-used' : ''}`}
                      title={v.simpleDefinition}
                    >
                      {used ? '✓ ' : ''}{v.word}
                    </span>
                  )
                })}
              </div>
            </div>

            <div className="eml-textarea-head">
              <label htmlFor="eml-essay-input">Write your original mini-paragraph:</label>
              <span className="eml-word-counter mono-num">
                {liveEssayPreview.wordCount} words &middot; {liveEssayPreview.sentenceCount} sentences &middot; {liveEssayPreview.usedVocab.length}/3 vocab words
              </span>
            </div>

            <textarea
              id="eml-essay-input"
              className="eml-textarea eml-textarea-lg"
              rows={6}
              value={essayInput}
              onChange={e => setEssayInput(e.target.value)}
              placeholder="Write 3–4 strong sentences borrowing the style you memorized and using at least 3 vocabulary words above..."
            />

            <div className="eml-action-row">
              <button
                type="button"
                className="tp-btn-primary"
                onClick={handleCheckEssay}
                disabled={!essayInput.trim()}
              >
                Check Mini-Essay Readiness
              </button>
            </div>

            {essayResult && (
              <div className={`eml-result-box ${essayResult.passed ? 'is-pass' : 'is-retry'}`}>
                <div className="eml-result-head">
                  <div className="eml-result-score-pill mono-num">
                    <strong>{essayResult.score}%</strong>
                    <span>{essayResult.passed ? 'PASSED ✓' : 'REVISE'}</span>
                  </div>
                  <div className="eml-result-meta">
                    <p className="eml-result-verdict">
                      {essayResult.passed
                        ? 'Strong original paragraph! You applied your memorized vocabulary in real essay writing.'
                        : 'Good start — complete all four essay checks below to finish today’s mastery mission.'}
                    </p>
                    <div className="eml-checklist-grid">
                      <span className={`eml-check-pill ${essayResult.checks.vocab ? 'is-ok' : 'is-no'}`}>
                        {essayResult.checks.vocab ? '✓' : '○'} 3+ Vocab Words ({essayResult.usedVocab.length} used)
                      </span>
                      <span className={`eml-check-pill ${essayResult.checks.sentences ? 'is-ok' : 'is-no'}`}>
                        {essayResult.checks.sentences ? '✓' : '○'} 3+ Complete Sentences ({essayResult.sentenceCount})
                      </span>
                      <span className={`eml-check-pill ${essayResult.checks.words ? 'is-ok' : 'is-no'}`}>
                        {essayResult.checks.words ? '✓' : '○'} 35+ Words ({essayResult.wordCount})
                      </span>
                      <span className={`eml-check-pill ${essayResult.checks.variety ? 'is-ok' : 'is-no'}`}>
                        {essayResult.checks.variety ? '✓' : '○'} Word Variety ({essayResult.uniquePercent}% unique)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}

export default EnglishMemoryLabPage
