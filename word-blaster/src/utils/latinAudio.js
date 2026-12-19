/**
 * Restored Classical Latin Neural Audio Engine for Word Blaster.
 *
 * 1. Plays pre-generated studio neural MP3 clips from /audio/latin/{marcus|livia}/{id}.mp3
 *    (generated via Microsoft Edge Neural Italian voices driven by Restored Classical
 *    Latin phonetic respellings: hard c/g, v -> w, ae -> ai, crisp double consonants,
 *    and Classical penultimate syllable stress).
 * 2. Seamlessly falls back to browser Italian neural speechSynthesis fed through the
 *    exact same Restored Classical phonetic engine for any item whose MP3 hasn't been
 *    batch-generated yet or while offline.
 */

import { latinToItalianPhonetic } from './latinPhonetics'

const LOCAL_AUDIO_BASE = '/audio/latin'

// Track which clip IDs are known to have pre-generated MP3s on disk (avoids 404 console noise for un-generated chapters)
const PREGENERATED_SAMPLE_IDS = new Set([
  'sample_w1_regina',
  'sample_w2_puellae',
  'sample_w3_video',
  'sample_w4_dicere',
  'sample_w5_magnus',
  'sample_s1_puellae',
  'sample_s2_romani'
])

class LatinAudioController {
  constructor() {
    this.cache = new Map()
    this.missingClips = new Set()
    this.activeAudio = null
    this.activeTag = null
    this.listeners = new Set()
  }

  subscribe(listener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  emit(isPlaying, tag = null, source = null) {
    this.activeTag = isPlaying ? tag : null
    for (const fn of this.listeners) {
      try {
        fn({ isPlaying, tag: this.activeTag, source })
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  getClipUrl(itemId, voice = 'marcus') {
    const safeVoice = voice === 'livia' ? 'livia' : 'marcus'
    return `${LOCAL_AUDIO_BASE}/${safeVoice}/${encodeURIComponent(itemId)}.mp3`
  }

  hasStudioMp3(itemId) {
    return Boolean(itemId && PREGENERATED_SAMPLE_IDS.has(itemId))
  }

  preloadSamples(voice = 'marcus') {
    if (typeof Audio === 'undefined') return
    for (const id of PREGENERATED_SAMPLE_IDS) {
      const key = `${voice}:${id}`
      if (!this.cache.has(key)) {
        const audio = new Audio()
        audio.preload = 'auto'
        audio.src = this.getClipUrl(id, voice)
        this.cache.set(key, audio)
      }
    }
  }

  stop() {
    if (this.activeAudio) {
      try {
        this.activeAudio.pause()
        this.activeAudio.currentTime = 0
      } catch {
        // Ignore pause issues
      }
      this.activeAudio = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
      } catch {
        // Ignore cancel issues
      }
    }
    this.emit(false, null, null)
  }

  async play(item, { voice = 'marcus', slow = false, tag = null } = {}) {
    if (!item) return
    const playTag = tag || item.id || 'latin-clip'
    const rawLatin = item.la || item.latin || ''
    const phoneticText = item.phonetic || latinToItalianPhonetic(rawLatin)
    this.stop()

    const safeVoice = voice === 'livia' ? 'livia' : 'marcus'
    const key = `${safeVoice}:${item.id}`
    const shouldTryMp3 = Boolean(
      item.id &&
      typeof Audio !== 'undefined' &&
      !this.missingClips.has(key) &&
      (PREGENERATED_SAMPLE_IDS.has(item.id) || item.hasMp3)
    )

    if (!shouldTryMp3) {
      this.speakClassicalFallback(phoneticText, { voice: safeVoice, slow, tag: playTag })
      return
    }

    let audio = this.cache.get(key)
    if (!audio) {
      audio = new Audio(this.getClipUrl(item.id, safeVoice))
      audio.preload = 'auto'
      this.cache.set(key, audio)
    }

    audio.currentTime = 0
    audio.playbackRate = slow ? 0.75 : 1.0
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true
    }

    this.activeAudio = audio
    this.emit(true, playTag, 'mp3')

    const cleanup = () => {
      if (this.activeAudio === audio) {
        this.activeAudio = null
        this.emit(false, null, null)
      }
    }

    audio.onended = cleanup
    audio.onerror = () => {
      this.missingClips.add(key)
      cleanup()
      this.speakClassicalFallback(phoneticText, { voice: safeVoice, slow, tag: playTag })
    }

    try {
      await audio.play()
    } catch {
      cleanup()
      this.speakClassicalFallback(phoneticText, { voice: safeVoice, slow, tag: playTag })
    }
  }

  speakClassicalFallback(phoneticText, { voice = 'marcus', slow = false, tag = 'fallback' } = {}) {
    if (!phoneticText || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.emit(false, null, null)
      return
    }
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(phoneticText)
      utter.lang = 'it-IT'
      utter.rate = slow ? 0.7 : 0.88
      const voices = window.speechSynthesis.getVoices() || []
      const preferredGender = voice === 'livia'
        ? /isabella|elsa|alice|federica|google italiano/i
        : /diego|giuseppe|luca|cosimo|google italiano/i
      const italian =
        voices.find(v => /it[-_]?IT/i.test(v.lang) && preferredGender.test(v.name) && /natural|neural|online|google/i.test(v.name)) ||
        voices.find(v => /it[-_]?IT/i.test(v.lang) && /natural|neural|online|google/i.test(v.name)) ||
        voices.find(v => /it[-_]?IT/i.test(v.lang)) ||
        voices.find(v => /^it/i.test(v.lang))
      if (italian) utter.voice = italian
      utter.onend = () => this.emit(false, null, null)
      utter.onerror = () => this.emit(false, null, null)
      this.emit(true, tag, 'browser-neural')
      window.speechSynthesis.speak(utter)
    } catch {
      this.emit(false, null, null)
    }
  }
}

export const latinAudio = new LatinAudioController()
