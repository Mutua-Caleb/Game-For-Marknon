import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useGame } from '../context/GameContext'
import { useSound } from '../context/SoundContext'
import { learnerApi } from '../utils/api'
import { getRealmBySubject } from '../data/curriculum'
import {
  DAILY_PAIR_REWARD_KSH,
  FOCUS_BLOCK_REAL_MS,
  FOCUS_DISPLAY_MS,
  FOCUS_DISPLAY_RATE,
  focusStorageKey,
  formatFocusClock,
  localDateKey,
  readLocalFocusMs,
  useDailySubjects
} from '../utils/dailySubjects'
import { useAdminPreviewMode } from '../utils/adminPreview'
import { MasteryRing } from './RealmIcons'
import './FocusRewardTracker.css'

const IDLE_AFTER_MS = 7000
const SYNC_EVERY_MS = 5000

function readLearner() {
  try {
    return JSON.parse(localStorage.getItem('learnerAccount'))
  } catch {
    return null
  }
}

function activitySubject(pathname, selectedSubject) {
  // Maths & English are strictly work-based (25 worked Maths Qs / 1 full English passage) — no timer!
  if (pathname === '/reading' || pathname === '/maths-forge' || pathname === '/math') return null
  if (pathname === '/cat4') return 'CAT4'
  if (pathname === '/french') return 'French'
  if (pathname === '/latin') return 'Latin'
  if (pathname === '/chemistry') return 'Chemistry'
  if (pathname === '/writing') return 'Writing'
  if (pathname === '/play' || pathname === '/play/sequence' || pathname === '/play/diagram') {
    if (selectedSubject === 'Maths' || selectedSubject === 'English') return null
    return selectedSubject || 'Focus Practice'
  }
  return null
}

function FocusRewardTracker() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { selectedSubject } = useGame()
  const { playSound } = useSound()
  const isAdminStaging = useAdminPreviewMode()
  const learner = useMemo(readLearner, [pathname])
  const subject = isAdminStaging ? null : activitySubject(pathname, selectedSubject)
  const realm = getRealmBySubject(subject)
  const dailySnapshot = useDailySubjects(learner)

  const [displayMs, setDisplayMs] = useState(0)
  const [running, setRunning] = useState(false)
  const [todayEarnings, setTodayEarnings] = useState(0)
  const [awardFlash, setAwardFlash] = useState(0)
  const [bothComplete, setBothComplete] = useState(dailySnapshot.bothSubjectsComplete)
  const [remainingSubjects, setRemainingSubjects] = useState(dailySnapshot.remainingSubjects)
  const [serverSubjectBlocks, setServerSubjectBlocks] = useState(0)

  const activeMsRef = useRef(0)
  const verifiedBaseMsRef = useRef(0)
  const reportedAtVerifyRef = useRef(0)
  const hasServerSyncRef = useRef(false)
  const prevSubjectBlocksRef = useRef(0)
  const lastActivityRef = useRef(0)
  const lastReportedRef = useRef(null)
  const syncBusyRef = useRef(false)
  const dateRef = useRef(dailySnapshot.focusDate || localDateKey())
  const keyRef = useRef(null)

  const computeDisplayMs = useCallback(() => {
    if (!hasServerSyncRef.current) return activeMsRef.current
    const liveDelta = Math.max(0, activeMsRef.current - reportedAtVerifyRef.current)
    return verifiedBaseMsRef.current + liveDelta
  }, [])

  // Hydrate earnings + server-verified active time when learner or subject changes
  useEffect(() => {
    const activeDate = dailySnapshot.focusDate || localDateKey()
    dateRef.current = activeDate
    keyRef.current = learner?.id && subject
      ? focusStorageKey(learner.id, subject, activeDate)
      : null

    const savedLocal = keyRef.current ? readLocalFocusMs(learner?.id, subject, activeDate) : 0
    activeMsRef.current = savedLocal
    verifiedBaseMsRef.current = savedLocal
    reportedAtVerifyRef.current = savedLocal
    hasServerSyncRef.current = false
    prevSubjectBlocksRef.current = Math.floor(savedLocal / FOCUS_BLOCK_REAL_MS)
    lastReportedRef.current = null
    lastActivityRef.current = 0
    setDisplayMs(savedLocal)
    setServerSubjectBlocks(Math.floor(savedLocal / FOCUS_BLOCK_REAL_MS))
    setRunning(false)

    if (!learner?.id) return undefined

    let cancelled = false
    learnerApi.getEarnings(learner.id)
      .then(data => {
        if (cancelled || !data) return
        setTodayEarnings(Number(data.todayEarnings) || 0)
        if (typeof data.bothSubjectsComplete === 'boolean') {
          setBothComplete(data.bothSubjectsComplete)
        }
        if (Array.isArray(data.remainingSubjects)) {
          setRemainingSubjects(data.remainingSubjects)
        }
        if (data.focusDate) {
          dateRef.current = data.focusDate
          if (subject) {
            keyRef.current = focusStorageKey(learner.id, subject, data.focusDate)
          }
        }
        if (subject && Array.isArray(data.subjectProgress)) {
          const stat = data.subjectProgress.find(item => item.subject === subject)
          if (stat) {
            const serverVerified = Number(stat.verifiedActiveMs) || 0
            const serverClient = Number(stat.clientActiveMs) || 0
            const mergedClient = Math.max(activeMsRef.current, serverClient, serverVerified)
            activeMsRef.current = mergedClient
            verifiedBaseMsRef.current = serverVerified
            reportedAtVerifyRef.current = mergedClient
            hasServerSyncRef.current = true
            const blocks = Number(stat.completedBlocks) || 0
            prevSubjectBlocksRef.current = blocks
            setServerSubjectBlocks(blocks)
            setDisplayMs(serverVerified)
            if (keyRef.current) {
              localStorage.setItem(keyRef.current, String(Math.floor(mergedClient)))
            }
          }
        }
      })
      .catch(console.error)

    return () => {
      cancelled = true
    }
  }, [learner?.id, subject, dailySnapshot.focusDate])

  const syncFocus = useCallback(async () => {
    if (!learner?.id || !subject || syncBusyRef.current) return
    const reported = Math.floor(activeMsRef.current)
    if (reported === lastReportedRef.current) return

    syncBusyRef.current = true
    try {
      const result = await learnerApi.recordFocus(learner.id, subject, reported)
      lastReportedRef.current = reported
      setTodayEarnings(Number(result.todayEarnings) || 0)

      if (!result.queued) {
        const serverVerified = Number(result.verifiedActiveMs) || 0
        const blocks = Number(result.completedBlocks) || 0
        verifiedBaseMsRef.current = serverVerified
        reportedAtVerifyRef.current = reported
        hasServerSyncRef.current = true
        setServerSubjectBlocks(blocks)
        setDisplayMs(computeDisplayMs())

        if (typeof result.bothSubjectsComplete === 'boolean') {
          setBothComplete(result.bothSubjectsComplete)
        }
        if (Array.isArray(result.remainingSubjects)) {
          setRemainingSubjects(result.remainingSubjects)
        }

        if (result.awardKsh > 0) {
          playSound('focusBlockComplete')
          setAwardFlash(Number(result.awardKsh))
          window.setTimeout(() => setAwardFlash(0), 3400)
        } else if (blocks > prevSubjectBlocksRef.current) {
          // Completed Subject 1 of 2 — chime to signal moving to the 2nd subject
          playSound('streak')
        }
        prevSubjectBlocksRef.current = blocks
      }
    } catch (error) {
      console.error('Focus credit sync failed:', error)
    } finally {
      syncBusyRef.current = false
    }
  }, [learner?.id, subject, playSound, computeDisplayMs])

  useEffect(() => {
    if (!subject) return undefined

    const markActivity = () => {
      lastActivityRef.current = Date.now()
    }
    const events = ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll']
    events.forEach(eventName => window.addEventListener(eventName, markActivity, { passive: true }))

    let lastTick = Date.now()
    const interval = window.setInterval(() => {
      const now = Date.now()
      const delta = Math.min(1000, now - lastTick)
      lastTick = now

      const isEmbeddedCompanion = pathname === '/reading' || pathname === '/french'
      const iframeFocused = document.activeElement?.tagName === 'IFRAME'
      const recentInteraction = lastActivityRef.current > 0
        && now - lastActivityRef.current <= IDLE_AFTER_MS

      const isActive = document.visibilityState === 'visible'
        && document.hasFocus()
        && (recentInteraction || (isEmbeddedCompanion && iframeFocused) || isEmbeddedCompanion)

      setRunning(isActive)
      if (!isActive) return

      activeMsRef.current += delta
      const nextDisplay = computeDisplayMs()
      setDisplayMs(nextDisplay)
      if (keyRef.current) {
        localStorage.setItem(keyRef.current, String(Math.floor(activeMsRef.current)))
      }

      // Immediately sync the moment a full 30-min real block (displayed 10:00) completes
      const nextBlockCount = Math.floor(nextDisplay / FOCUS_BLOCK_REAL_MS)
      if (nextBlockCount > prevSubjectBlocksRef.current) {
        syncFocus()
      }
    }, 1000)

    return () => {
      window.clearInterval(interval)
      events.forEach(eventName => window.removeEventListener(eventName, markActivity))
    }
  }, [learner?.id, subject, pathname, computeDisplayMs, syncFocus])

  useEffect(() => {
    if (!subject) return undefined
    syncFocus()
    const interval = window.setInterval(syncFocus, SYNC_EVERY_MS)
    return () => window.clearInterval(interval)
  }, [subject, syncFocus])

  if (!learner?.id || !subject) return null

  const completedBlocks = hasServerSyncRef.current
    ? serverSubjectBlocks
    : Math.floor(displayMs / FOCUS_BLOCK_REAL_MS)
  const subjectDone = completedBlocks >= 1
  const otherRemainingSubject = remainingSubjects.find(s => s !== subject) || null
  const otherRemainingRealm = otherRemainingSubject ? getRealmBySubject(otherRemainingSubject) : null

  let shownMs
  let percent
  let ringColor

  if (subjectDone && !bothComplete) {
    // Subject 1 is complete, waiting for Subject 2 to unlock KSh 40
    shownMs = FOCUS_DISPLAY_MS
    percent = 100
    ringColor = '#12a16b'
  } else if (!subjectDone) {
    // Working toward completing this subject's 10:00 session (30 real minutes)
    const rawCredited = Math.floor(displayMs * FOCUS_DISPLAY_RATE)
    // Hold at 9:59 until server confirms block completion so UI & payout stay in lockstep
    shownMs = hasServerSyncRef.current
      ? Math.min(FOCUS_DISPLAY_MS - 1000, rawCredited)
      : Math.min(FOCUS_DISPLAY_MS, rawCredited)
    percent = Math.min(100, (shownMs / FOCUS_DISPLAY_MS) * 100)
    ringColor = running ? '#1c88f5' : '#94a3b8'
  } else {
    // Both subjects complete — show bonus focus block progress
    const creditedTotalMs = Math.floor(displayMs * FOCUS_DISPLAY_RATE)
    const blockProgressMs = creditedTotalMs % FOCUS_DISPLAY_MS
    shownMs = blockProgressMs === 0 ? FOCUS_DISPLAY_MS : blockProgressMs
    percent = blockProgressMs === 0 ? 100 : Math.min(100, (blockProgressMs / FOCUS_DISPLAY_MS) * 100)
    ringColor = '#12a16b'
  }

  const handleGoToRemainingSubject = () => {
    if (!otherRemainingRealm) return
    playSound('click')
    navigate(otherRemainingRealm.directRoute)
  }

  return (
    <aside
      className={`focus-reward-tracker ${running ? 'running' : 'paused'} ${subjectDone ? 'is-subject-done' : ''} ${bothComplete ? 'is-day-complete' : ''}`}
      data-realm={realm?.id || undefined}
      aria-live="polite"
    >
      <MasteryRing
        percent={percent}
        size={44}
        strokeWidth={4}
        color={ringColor}
        trackColor="#e2ecf5"
      >
        <span className={`focus-ring-dot ${subjectDone ? 'is-done' : running ? 'is-live' : ''}`} />
      </MasteryRing>

      <div className="focus-reward-meta">
        <div className="focus-reward-heading">
          <span>{subjectDone ? `${subject} ✓` : `${subject} Focus`}</span>
          <strong className={`mono-num ${bothComplete ? 'is-unlocked' : ''}`}>
            KSh {todayEarnings.toFixed(0)}
          </strong>
        </div>

        <div className="focus-reward-time">
          <strong className="mono-num">{formatFocusClock(shownMs)}</strong>
          <span>
            / 10:00 &middot; {subjectDone && !bothComplete ? 'Done!' : running ? 'Active' : 'Paused'}
          </span>
        </div>

        {subjectDone && !bothComplete && otherRemainingRealm && (
          <button
            type="button"
            className="focus-next-subject-btn"
            onClick={handleGoToRemainingSubject}
          >
            Finish {otherRemainingRealm.shortTitle} for KSh {DAILY_PAIR_REWARD_KSH} &rarr;
          </button>
        )}

        {!subjectDone && (
          <div className="focus-reward-hint">
            {remainingSubjects.length === 1 && remainingSubjects[0] === subject
              ? `Final subject · Finish for KSh ${DAILY_PAIR_REWARD_KSH}`
              : `Finish all 3 subjects for KSh ${DAILY_PAIR_REWARD_KSH}`}
          </div>
        )}

        {bothComplete && (
          <div className="focus-reward-hint is-unlocked">
            All 3 subjects complete!
          </div>
        )}
      </div>

      {awardFlash > 0 && (
        <div className="focus-reward-award mono-num">+KSh {awardFlash}</div>
      )}
    </aside>
  )
}

export default FocusRewardTracker
