/**
 * Neural Voice Selection & Sentence-Sequenced Speech Engine.
 *
 * Prioritizes modern browser neural / natural voices (Microsoft Edge Online Natural voices,
 * Google UK/US voices, Apple Enhanced/Siri voices) and speaks sentence-by-sentence so
 * long paragraphs never hit Chrome's 15-second SpeechSynthesis timeout and the UI can
 * highlight the active sentence in real time.
 */

function scoreVoice(voice) {
  const name = (voice.name || '').toLowerCase()
  const lang = (voice.lang || '').toLowerCase()
  if (!lang.startsWith('en')) return -1

  let score = 10

  // Prefer natural / neural / online voices (Edge Neural, Chrome Neural, Apple Premium)
  if (name.includes('natural') || name.includes('neural')) score += 60
  if (name.includes('online')) score += 25
  if (name.includes('premium') || name.includes('enhanced')) score += 45

  // Top-tier British English neural voices (great fit for UK Year 9–10 passages)
  if (name.includes('sonia') || name.includes('libby') || name.includes('ryan')) score += 35
  if (name.includes('google uk english')) score += 42
  if (name.includes('google us english')) score += 34
  if (name.includes('aria') || name.includes('jenny') || name.includes('guy')) score += 28
  if (name.includes('daniel') || name.includes('serena') || name.includes('samantha')) score += 24

  // Prefer en-GB slightly for British spelling/curriculum
  if (lang === 'en-gb') score += 12
  else if (lang === 'en-us') score += 6

  // Deprioritize robotic/novelty voices
  if (name.includes('espeak') || name.includes('compact') || name.includes('whisper')) score -= 30

  return score
}

export function getRankedEnglishVoices() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return []
  const voices = window.speechSynthesis.getVoices() || []
  return voices
    .map(v => ({ voice: v, score: scoreVoice(v) }))
    .filter(item => item.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map(item => ({
      voice: item.voice,
      voiceURI: item.voice.voiceURI,
      name: item.voice.name,
      lang: item.voice.lang,
      isNeural: /natural|neural|online|google|enhanced|premium/i.test(item.voice.name)
    }))
}

export function pickBestVoice(preferredURI = '') {
  const ranked = getRankedEnglishVoices()
  if (!ranked.length) return null
  if (preferredURI) {
    const match = ranked.find(v => v.voiceURI === preferredURI)
    if (match) return match.voice
  }
  return ranked[0].voice
}

let activeRunId = 0

export function stopNeuralSpeech() {
  activeRunId += 1
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel()
  }
}

/**
 * Speaks a single short phrase or word (e.g., vocabulary pronunciation or single sentence).
 */
export function speakTextNeural(text, { voiceURI = '', rate = 0.92, onStart, onEnd } = {}) {
  if (typeof window === 'undefined' || !window.speechSynthesis || !text) {
    onEnd?.()
    return
  }

  stopNeuralSpeech()
  const runId = activeRunId

  const utter = new SpeechSynthesisUtterance(text)
  const voice = pickBestVoice(voiceURI)
  if (voice) {
    utter.voice = voice
    utter.lang = voice.lang
  } else {
    utter.lang = 'en-GB'
  }
  utter.rate = rate
  utter.pitch = 1

  utter.onstart = () => {
    if (runId === activeRunId) onStart?.()
  }
  utter.onend = () => {
    if (runId === activeRunId) onEnd?.()
  }
  utter.onerror = () => {
    if (runId === activeRunId) onEnd?.()
  }

  window.speechSynthesis.speak(utter)
}

/**
 * Speaks an array of sentences sequentially with natural pauses and progress callbacks.
 */
export function speakSentenceSequence(
  sentences = [],
  { voiceURI = '', rate = 0.92, onSentenceStart, onComplete } = {}
) {
  if (typeof window === 'undefined' || !window.speechSynthesis || !sentences.length) {
    onComplete?.()
    return
  }

  stopNeuralSpeech()
  const runId = activeRunId
  const voice = pickBestVoice(voiceURI)

  const playNext = (idx) => {
    if (runId !== activeRunId) return
    if (idx >= sentences.length) {
      onComplete?.()
      return
    }

    const utter = new SpeechSynthesisUtterance(sentences[idx])
    if (voice) {
      utter.voice = voice
      utter.lang = voice.lang
    } else {
      utter.lang = 'en-GB'
    }
    utter.rate = rate
    utter.pitch = 1

    utter.onstart = () => {
      if (runId === activeRunId) onSentenceStart?.(idx)
    }
    utter.onend = () => {
      if (runId !== activeRunId) return
      window.setTimeout(() => playNext(idx + 1), 220)
    }
    utter.onerror = () => {
      if (runId === activeRunId) onComplete?.()
    }

    window.speechSynthesis.speak(utter)
  }

  playNext(0)
}
