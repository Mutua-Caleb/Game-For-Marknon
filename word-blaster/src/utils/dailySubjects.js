import { useEffect, useState } from 'react'
import { ACTIVE_REALMS, getRealmById, getRealmBySubject } from '../data/curriculum'

export const FOCUS_BLOCK_REAL_MS = 30 * 60 * 1000
export const FOCUS_DISPLAY_MS = 10 * 60 * 1000
export const FOCUS_DISPLAY_DIVISOR = 3
export const FOCUS_DISPLAY_RATE = 1 / FOCUS_DISPLAY_DIVISOR
export const FOCUS_REWARD_KSH = 20
export const DAILY_SUBJECTS_COUNT = 3
export const DAILY_PAIR_REWARD_KSH = FOCUS_REWARD_KSH * DAILY_SUBJECTS_COUNT

const DAILY_CACHE_PREFIX = 'wb-daily-subjects-v2:'
export const DAILY_SUBJECTS_EVENT = 'wordblaster:daily-subjects-updated'

const COMPULSORY_REALM_IDS = ['maths', 'english']
const ROTATING_ELECTIVE_IDS = ['french', 'cat4']

export function localDateKey() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function focusStorageKey(learnerId, subject, date = localDateKey()) {
  return `word-blaster-focus-v3:${learnerId}:${date}:${subject}`
}

export function readLocalFocusMs(learnerId, subject, date = localDateKey()) {
  if (!learnerId || !subject) return 0
  try {
    const val = Number(localStorage.getItem(focusStorageKey(learnerId, subject, date)))
    return Number.isFinite(val) && val > 0 ? val : 0
  } catch {
    return 0
  }
}

export function formatFocusClock(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function hashString(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function dayEpochIndex(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number)
  if (!y || !m || !d) return 0
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000)
}

/**
 * Mirrors server/utils/dailySubjects.js pickDeterministicDailyPair identically:
 * Always assigns Maths + English (compulsory) + 1 alternating elective (French or CAT4).
 */
export function pickDeterministicDailyRealmIds(learnerId, dateStr = localDateKey()) {
  const offset = hashString(`wb-elective-offset:${String(learnerId || 'guest')}`) % 2
  const idx = (Math.abs(dayEpochIndex(dateStr)) + offset) % ROTATING_ELECTIVE_IDS.length
  const electiveId = ROTATING_ELECTIVE_IDS[idx]
  return [...COMPULSORY_REALM_IDS, electiveId]
}

export function readLearnerAccountSafe() {
  try {
    return JSON.parse(localStorage.getItem('learnerAccount'))
  } catch {
    return null
  }
}

function readCachedDailyPayload(learnerId) {
  if (!learnerId) return null
  try {
    const raw = localStorage.getItem(`${DAILY_CACHE_PREFIX}${learnerId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.dailyRealmIds) || parsed.dailyRealmIds.length !== DAILY_SUBJECTS_COUNT) {
      return null
    }
    const today = localDateKey()
    const savedAt = Number(parsed.savedAt) || 0
    const ageMs = Date.now() - savedAt
    if (parsed.localDate === today || (parsed.focusDate === today && ageMs < 24 * 60 * 60 * 1000)) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

export function saveDailySubjectsFromServer(learnerId, serverPayload) {
  if (!learnerId || !serverPayload) return
  const rawRealmIds = Array.isArray(serverPayload.dailyRealmIds)
    ? serverPayload.dailyRealmIds
    : Array.isArray(serverPayload.dailySubjects)
      ? serverPayload.dailySubjects.map(s => getRealmBySubject(s)?.id).filter(Boolean)
      : []

  if (rawRealmIds.length !== DAILY_SUBJECTS_COUNT) return

  const record = {
    learnerId,
    focusDate: serverPayload.focusDate || localDateKey(),
    localDate: localDateKey(),
    dailySubjects: Array.isArray(serverPayload.dailySubjects)
      ? serverPayload.dailySubjects
      : rawRealmIds.map(id => getRealmById(id)?.subject).filter(Boolean),
    dailyRealmIds: rawRealmIds,
    subjectProgress: Array.isArray(serverPayload.subjectProgress) ? serverPayload.subjectProgress : [],
    completedSubjectsCount: Number(serverPayload.completedSubjectsCount) || 0,
    bothSubjectsComplete: Boolean(serverPayload.bothSubjectsComplete),
    remainingSubjects: Array.isArray(serverPayload.remainingSubjects) ? serverPayload.remainingSubjects : [],
    pendingLockedKsh: Number(serverPayload.pendingLockedKsh) || 0,
    todayEarnings: typeof serverPayload.todayEarnings === 'number' ? serverPayload.todayEarnings : undefined,
    savedAt: Date.now()
  }

  try {
    localStorage.setItem(`${DAILY_CACHE_PREFIX}${learnerId}`, JSON.stringify(record))
  } catch {
    // ignore storage quota errors
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DAILY_SUBJECTS_EVENT, { detail: record }))
  }
}

export function getDailyAssignmentSnapshot(learnerAccount = readLearnerAccountSafe()) {
  const learnerId = learnerAccount?.id || null
  const cached = readCachedDailyPayload(learnerId)
  const focusDate = cached?.focusDate || localDateKey()
  const realmIds = cached?.dailyRealmIds || pickDeterministicDailyRealmIds(learnerId, focusDate)

  const realms = realmIds
    .map(id => getRealmById(id))
    .filter(Boolean)

  // Guarantee exactly 3 realms (Maths + English + French/CAT4)
  const safeRealms = realms.length === DAILY_SUBJECTS_COUNT ? realms : ACTIVE_REALMS.slice(0, DAILY_SUBJECTS_COUNT)
  const progressBySubject = new Map(
    (cached?.subjectProgress || []).map(item => [item.subject, item])
  )

  const subjectProgress = safeRealms.map(realm => {
    const serverStat = progressBySubject.get(realm.subject)
    const localMs = readLocalFocusMs(learnerId, realm.subject, focusDate)
      || readLocalFocusMs(learnerId, realm.subject, localDateKey())

    if (realm.id === 'maths') {
      const workDone = Number(serverStat?.workDone) || 0
      const workTarget = Number(serverStat?.workTarget) || 25
      const isComplete = Boolean(serverStat?.isComplete) || workDone >= workTarget
      const progressPercent = isComplete
        ? 100
        : Math.min(99, Math.round((workDone / Math.max(1, workTarget)) * 100))
      return {
        realmId: realm.id,
        subject: realm.subject,
        completionMode: 'questions',
        workDone,
        workTarget,
        verifiedActiveMs: isComplete ? FOCUS_BLOCK_REAL_MS : 0,
        clientActiveMs: 0,
        creditedMs: isComplete ? FOCUS_DISPLAY_MS : 0,
        completedBlocks: isComplete ? 1 : 0,
        isComplete,
        progressPercent
      }
    }

    if (realm.id === 'english') {
      const englishVocabDone = Boolean(serverStat?.englishVocabDone)
      const englishCompDone = Boolean(serverStat?.englishCompDone)
      const workDone = Number(serverStat?.workDone) || ((englishVocabDone ? 1 : 0) + (englishCompDone ? 1 : 0))
      const isComplete = Boolean(serverStat?.isComplete) || (englishVocabDone && englishCompDone)
      const progressPercent = isComplete ? 100 : Math.min(100, workDone * 50)
      return {
        realmId: realm.id,
        subject: realm.subject,
        completionMode: 'passage',
        workDone: isComplete ? 2 : workDone,
        workTarget: 2,
        englishVocabDone: englishVocabDone || isComplete,
        englishCompDone: englishCompDone || isComplete,
        verifiedActiveMs: isComplete ? FOCUS_BLOCK_REAL_MS : 0,
        clientActiveMs: 0,
        creditedMs: isComplete ? FOCUS_DISPLAY_MS : 0,
        completedBlocks: isComplete ? 1 : 0,
        isComplete,
        progressPercent
      }
    }

    // Prefer server-verified ms once synced; fall back to local ms when offline/unsynced
    const verifiedActiveMs = serverStat
      ? Number(serverStat.verifiedActiveMs) || 0
      : localMs
    const completedBlocks = serverStat
      ? Number(serverStat.completedBlocks) || 0
      : Math.floor(verifiedActiveMs / FOCUS_BLOCK_REAL_MS)
    const isComplete = completedBlocks >= 1

    return {
      realmId: realm.id,
      subject: realm.subject,
      completionMode: 'focus',
      verifiedActiveMs,
      clientActiveMs: Math.max(Number(serverStat?.clientActiveMs) || 0, localMs),
      creditedMs: Math.floor(verifiedActiveMs * FOCUS_DISPLAY_RATE),
      completedBlocks,
      isComplete,
      progressPercent: Math.min(100, Math.round((verifiedActiveMs / FOCUS_BLOCK_REAL_MS) * 100))
    }
  })

  const completedSubjectsCount = subjectProgress.filter(s => s.isComplete).length
  const bothSubjectsComplete = completedSubjectsCount === safeRealms.length && safeRealms.length === DAILY_SUBJECTS_COUNT
  const remainingSubjects = subjectProgress.filter(s => !s.isComplete).map(s => s.subject)

  return {
    focusDate,
    realms: safeRealms,
    realmIds: safeRealms.map(r => r.id),
    subjects: safeRealms.map(r => r.subject),
    subjectProgress,
    completedSubjectsCount,
    bothSubjectsComplete,
    remainingSubjects,
    hasServerData: Boolean(cached)
  }
}

export function isRealmAssignedToday(realmIdOrSubject, learnerAccount = readLearnerAccountSafe()) {
  const realm = getRealmById(realmIdOrSubject) || getRealmBySubject(realmIdOrSubject)
  if (!realm) return false
  const snapshot = getDailyAssignmentSnapshot(learnerAccount)
  return snapshot.realmIds.includes(realm.id)
}

export function useDailySubjects(learnerAccount = null) {
  const effectiveLearner = learnerAccount || readLearnerAccountSafe()
  const learnerId = effectiveLearner?.id || null

  const [snapshot, setSnapshot] = useState(() => getDailyAssignmentSnapshot(effectiveLearner))

  useEffect(() => {
    const refresh = () => {
      setSnapshot(getDailyAssignmentSnapshot(readLearnerAccountSafe()))
    }
    refresh()
    window.addEventListener(DAILY_SUBJECTS_EVENT, refresh)
    window.addEventListener('wordblaster:synced', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(DAILY_SUBJECTS_EVENT, refresh)
      window.removeEventListener('wordblaster:synced', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [learnerId])

  return snapshot
}
