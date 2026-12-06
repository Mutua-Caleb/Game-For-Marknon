import { useEffect, useRef, useState } from 'react'
import { quizSessionApi, learnerApi } from '../utils/api'
import { recordDailyQuestAnswer } from '../data/curriculum'
import { isAdminPreviewMode } from '../utils/adminPreview'
import TopNavBar from './TopNavBar'
import './ExternalAppStage.css'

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

function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Full-viewport embedded Typing.com stage that loads the live English (LexiType Quest)
 * or French (Clavier Français) companion web app directly inside Word Blaster while
 * tracking active session time, tab switches, and daily quest progress for the Admin panel.
 */
function ExternalAppStage({ appConfig }) {
  const { subject, appName, subtitle, url, badge, accent } = appConfig
  const [iframeKey, setIframeKey] = useState(0)
  const [isLoaded, setIsLoaded] = useState(false)
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
  const [elapsedSec, setElapsedSec] = useState(0)

  const sessionIdRef = useRef(null)
  const sessionStartRef = useRef(0)
  const activeSecRef = useRef(0)
  const lastQuestMinuteRef = useRef(0)
  const flushedRef = useRef(false)

  // Track online/offline state
  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Start backend quiz session so Admin Daily Test Log records learner companion sessions (skipped in Admin Staging)
  useEffect(() => {
    if (isAdminPreviewMode()) return undefined
    const learner = readLearnerAccount()
    const now = Date.now()
    sessionStartRef.current = now
    activeSecRef.current = 0
    lastQuestMinuteRef.current = 0
    flushedRef.current = false
    sessionIdRef.current = null

    let cancelled = false
    quizSessionApi.start({
      learnerId: learner?.id || null,
      playerName: learner?.name || 'Anonymous',
      subject,
      topics: [appName],
      gameMode: 'embedded-app',
      minTimeRequired: 30 * 60
    }).then(res => {
      if (!cancelled) {
        sessionIdRef.current = res?.sessionId || null
      }
    }).catch(err => {
      console.error(`Failed to start ${appName} session:`, err)
    })

    const flushSession = () => {
      if (flushedRef.current) return
      flushedRef.current = true
      const durationSeconds = Math.max(1, activeSecRef.current || Math.floor((Date.now() - sessionStartRef.current) / 1000))
      if (sessionIdRef.current) {
        quizSessionApi.sendActivityBeacon(sessionIdRef.current, {
          score: Math.floor(durationSeconds / 15) * 10,
          bestStreak: Math.floor(durationSeconds / 60),
          durationSeconds
        })
      }
      if (learner?.id && durationSeconds >= 15) {
        learnerApi.recordTimeBeacon(learner.id, durationSeconds / 60)
      }
    }

    const handleVisibility = () => {
      const sid = sessionIdRef.current
      if (!sid) return
      quizSessionApi.recordTabEvent(sid, document.hidden ? 'left' : 'returned').catch(console.error)
    }

    window.addEventListener('beforeunload', flushSession)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      cancelled = true
      window.removeEventListener('beforeunload', flushSession)
      document.removeEventListener('visibilitychange', handleVisibility)
      flushSession()
    }
  }, [subject, appName])

  // Active study timer & daily quest minute ticker (displayed 10:00 = 30:00 real active time)
  useEffect(() => {
    const trackingId = getTrackingId()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && document.hasFocus()) {
        activeSecRef.current += 1
        setElapsedSec(activeSecRef.current)
        const displayedMinutes = Math.floor(activeSecRef.current / 180)
        if (displayedMinutes > lastQuestMinuteRef.current && displayedMinutes <= 10) {
          lastQuestMinuteRef.current = displayedMinutes
          recordDailyQuestAnswer(trackingId, subject, 1)
        }
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [subject])

  const handleReload = () => {
    setIsLoaded(false)
    setIframeKey(k => k + 1)
  }

  return (
    <div className="ext-stage-page">
      <TopNavBar
        compact
        rightSlot={
          <div className="ext-nav-status">
            <span className="ext-live-pill" style={{ '--ext-accent': accent }}>
              <span className="ext-live-dot" />
              <span>{badge}</span>
            </span>
            <span className="ext-timer-pill mono-num" title="Active focus session timer">
              {formatClock(Math.floor(elapsedSec / 3))}
            </span>
            <button
              type="button"
              className="ext-reload-btn"
              onClick={handleReload}
              title={`Reload ${appName}`}
            >
              Reload
            </button>
          </div>
        }
      />

      <main className="ext-frame-shell" aria-label={`${appName} embedded application`}>
        {!isOnline ? (
          <div className="ext-offline-card tp-card">
            <span className="tp-pill is-amber">Offline Mode</span>
            <h1>{appName} requires an internet connection</h1>
            <p>
              {subject} loads directly from <strong>{url}</strong> ({subtitle}). Reconnect to the internet and click Retry to continue your {subject} lessons.
            </p>
            <button type="button" className="tp-btn-primary" onClick={handleReload}>
              Retry Connection
            </button>
          </div>
        ) : (
          <>
            {!isLoaded && (
              <div className="ext-loading-overlay" aria-live="polite">
                <div className="ext-loading-card tp-card">
                  <div className="ext-spinner" style={{ borderTopColor: accent }} />
                  <h2>Loading {appName}…</h2>
                  <p>{subtitle}</p>
                </div>
              </div>
            )}

            <iframe
              key={iframeKey}
              src={url}
              title={`${appName} — ${subject}`}
              className={`ext-iframe ${isLoaded ? 'is-ready' : ''}`}
              onLoad={() => setIsLoaded(true)}
              allow="autoplay; microphone; clipboard-read; clipboard-write; fullscreen"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </>
        )}
      </main>
    </div>
  )
}

export default ExternalAppStage
