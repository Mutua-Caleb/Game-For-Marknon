/**
 * Native Parisian French Audio Engine for Word Blaster.
 *
 * Plays studio-quality neural French MP3 clips hosted on Clavier Français
 * (fr-FR-DeniseNeural & fr-FR-HenriNeural) with seamless fallback to the
 * browser's fr-FR speechSynthesis voices when offline or if a clip fails.
 */

const REMOTE_AUDIO_BASE = 'https://mutua-caleb.github.io/French-learning-Game/audio'

class FrenchAudioController {
  constructor() {
    this.cache = new Map()
    this.activeAudio = null
    this.activeTag = null
    this.listeners = new Set()
  }

  subscribe(listener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  emit(isPlaying, tag = null) {
    this.activeTag = isPlaying ? tag : null
    for (const fn of this.listeners) {
      try {
        fn({ isPlaying, tag: this.activeTag })
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  getClipUrl(itemId, voice = 'denise') {
    const safeVoice = voice === 'henri' ? 'henri' : 'denise'
    return `${REMOTE_AUDIO_BASE}/${safeVoice}/${encodeURIComponent(itemId)}.mp3`
  }

  preload(items = [], voice = 'denise') {
    if (typeof Audio === 'undefined' || !Array.isArray(items)) return
    items.slice(0, 10).forEach((item) => {
      if (!item?.id) return
      const key = `${voice}:${item.id}`
      if (!this.cache.has(key)) {
        const audio = new Audio()
        audio.preload = 'auto'
        audio.src = this.getClipUrl(item.id, voice)
        this.cache.set(key, audio)
      }
    })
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
    this.emit(false, null)
  }

  async play(item, { voice = 'denise', slow = false, tag = null } = {}) {
    if (!item) return
    const playTag = tag || item.id || 'french-clip'
    this.stop()

    // Fallback directly to browser fr-FR TTS when offline or missing item id
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false
    if (isOffline || !item.id || typeof Audio === 'undefined') {
      this.speakFallback(item.fr || '', { slow, tag: playTag })
      return
    }

    const key = `${voice}:${item.id}`
    let audio = this.cache.get(key)
    if (!audio) {
      audio = new Audio(this.getClipUrl(item.id, voice))
      audio.preload = 'auto'
      this.cache.set(key, audio)
    }

    audio.currentTime = 0
    audio.playbackRate = slow ? 0.75 : 1.0
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true
    }

    this.activeAudio = audio
    this.emit(true, playTag)

    const cleanup = () => {
      if (this.activeAudio === audio) {
        this.activeAudio = null
        this.emit(false, null)
      }
    }

    audio.onended = cleanup
    audio.onerror = () => {
      cleanup()
      this.speakFallback(item.fr || '', { slow, tag: playTag })
    }

    try {
      await audio.play()
    } catch {
      // Autoplay might be blocked before user gesture; fallback quietly if speechSynthesis works
      cleanup()
    }
  }

  speakFallback(text, { slow = false, tag = 'fallback' } = {}) {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.emit(false, null)
      return
    }
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = 'fr-FR'
      utter.rate = slow ? 0.72 : 0.94
      const voices = window.speechSynthesis.getVoices() || []
      const french =
        voices.find(v => /fr[-_]?FR/i.test(v.lang) && /natural|neural|google|denise|henri|amelie|thomas|audrey/i.test(v.name)) ||
        voices.find(v => /fr[-_]?FR/i.test(v.lang)) ||
        voices.find(v => /^fr/i.test(v.lang))
      if (french) utter.voice = french
      utter.onend = () => this.emit(false, null)
      utter.onerror = () => this.emit(false, null)
      this.emit(true, tag)
      window.speechSynthesis.speak(utter)
    } catch {
      this.emit(false, null)
    }
  }
}

export const frenchAudio = new FrenchAudioController()
