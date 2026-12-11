/**
 * Server-side daily random 2-subject assignment and focus-reward constants.
 *
 * Focus rule:
 * - Displayed to student as a 10-minute focus session (DISPLAY_DIVISOR = 3).
 * - Actual required active focus time = 30 real minutes (FOCUS_BLOCK_REAL_MS).
 * - Each completed full 30-minute session is worth KSh 20,
 *   HOWEVER payout is ALL-OR-NOTHING until BOTH randomly assigned daily subjects
 *   have at least 1 completed full 30-minute focus session (unlocking KSh 40).
 */

export const FOCUS_BLOCK_REAL_MS = 30 * 60 * 1000
export const FOCUS_DISPLAY_MS = 10 * 60 * 1000
export const FOCUS_DISPLAY_DIVISOR = 3
export const FOCUS_REWARD_KSH = 20
export const DAILY_SUBJECTS_COUNT = 2
export const DAILY_PAIR_REWARD_KSH = FOCUS_REWARD_KSH * DAILY_SUBJECTS_COUNT

export const DAILY_SUBJECT_POOL = [
  { id: 'maths', subject: 'Maths' },
  { id: 'english', subject: 'English' },
  { id: 'french', subject: 'French' },
  { id: 'cat4', subject: 'CAT4' }
]

const SUBJECT_BY_ID = Object.fromEntries(DAILY_SUBJECT_POOL.map(item => [item.id, item.subject]))
const ID_BY_SUBJECT = Object.fromEntries(DAILY_SUBJECT_POOL.map(item => [item.subject.toLowerCase(), item.id]))

// All C(4, 2) = 6 unordered pairs of the 4 active subjects
export const SUBJECT_PAIRS = [
  ['maths', 'english'],
  ['maths', 'french'],
  ['maths', 'cat4'],
  ['english', 'french'],
  ['english', 'cat4'],
  ['french', 'cat4']
]

function hashString(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function normalizeSubjectToRealmId(subjectOrId) {
  if (!subjectOrId) return null
  const key = String(subjectOrId).trim().toLowerCase()
  if (SUBJECT_BY_ID[key]) return key
  return ID_BY_SUBJECT[key] || null
}

export function realmIdToSubject(realmId) {
  return SUBJECT_BY_ID[String(realmId || '').toLowerCase()] || null
}

function pairCanonicalKey(idA, idB) {
  return [String(idA).toLowerCase(), String(idB).toLowerCase()].sort().join('|')
}

function previousDateString(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number)
  if (!y || !m || !d) return null
  const dt = new Date(Date.UTC(y, m - 1, d - 1))
  const yyyy = dt.getUTCFullYear()
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(dt.getUTCDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

/**
 * Deterministic daily pair picker shared identically with the frontend offline fallback.
 * Avoids repeating the previous day's pair when possible.
 */
export function pickDeterministicDailyPair(learnerId, dateStr, avoidCanonicalKey = null) {
  const seedBase = `${dateStr}:${String(learnerId || 'guest')}:wb-daily-pair-v1`
  let pairIndex = hashString(seedBase) % SUBJECT_PAIRS.length

  let forbiddenKey = avoidCanonicalKey
  if (!forbiddenKey) {
    const prevDate = previousDateString(dateStr)
    if (prevDate) {
      const prevIdx = hashString(`${prevDate}:${String(learnerId || 'guest')}:wb-daily-pair-v1`) % SUBJECT_PAIRS.length
      const prevPair = SUBJECT_PAIRS[prevIdx]
      forbiddenKey = pairCanonicalKey(prevPair[0], prevPair[1])
    }
  }

  let pair = [...SUBJECT_PAIRS[pairIndex]]
  if (forbiddenKey && pairCanonicalKey(pair[0], pair[1]) === forbiddenKey) {
    const shift = 1 + (hashString(`${seedBase}:shift`) % (SUBJECT_PAIRS.length - 1))
    pairIndex = (pairIndex + shift) % SUBJECT_PAIRS.length
    pair = [...SUBJECT_PAIRS[pairIndex]]
  }

  // Deterministically randomize display order of the 2 subjects
  if ((hashString(`${seedBase}:order`) & 1) === 1) {
    pair.reverse()
  }

  return {
    realmIds: pair,
    subjects: pair.map(id => SUBJECT_BY_ID[id])
  }
}

/**
 * Fetches or creates today's persisted 2 random subjects for a learner in Postgres.
 */
export async function getOrCreateDailySubjects(dbClient, learnerId) {
  const dateRes = await dbClient.query('SELECT CURRENT_DATE::text AS today_date')
  const focusDate = dateRes.rows[0].today_date

  const existing = await dbClient.query(
    `SELECT subject_1, subject_2
     FROM learner_daily_subjects
     WHERE learner_id = $1 AND assignment_date = CURRENT_DATE`,
    [learnerId]
  )

  if (existing.rows.length > 0) {
    const s1 = existing.rows[0].subject_1
    const s2 = existing.rows[0].subject_2
    return {
      focusDate,
      subjects: [s1, s2],
      realmIds: [normalizeSubjectToRealmId(s1), normalizeSubjectToRealmId(s2)].filter(Boolean)
    }
  }

  // Check yesterday's persisted assignment so we never repeat the exact same pair two days in a row
  const yesterday = await dbClient.query(
    `SELECT subject_1, subject_2
     FROM learner_daily_subjects
     WHERE learner_id = $1 AND assignment_date = CURRENT_DATE - INTERVAL '1 day'`,
    [learnerId]
  )

  let avoidKey = null
  if (yesterday.rows.length > 0) {
    const yId1 = normalizeSubjectToRealmId(yesterday.rows[0].subject_1)
    const yId2 = normalizeSubjectToRealmId(yesterday.rows[0].subject_2)
    if (yId1 && yId2) {
      avoidKey = pairCanonicalKey(yId1, yId2)
    }
  }

  const picked = pickDeterministicDailyPair(learnerId, focusDate, avoidKey)

  await dbClient.query(
    `INSERT INTO learner_daily_subjects (learner_id, assignment_date, subject_1, subject_2)
     VALUES ($1, CURRENT_DATE, $2, $3)
     ON CONFLICT (learner_id, assignment_date) DO NOTHING`,
    [learnerId, picked.subjects[0], picked.subjects[1]]
  )

  // Re-read to handle concurrent first requests cleanly
  const confirmed = await dbClient.query(
    `SELECT subject_1, subject_2
     FROM learner_daily_subjects
     WHERE learner_id = $1 AND assignment_date = CURRENT_DATE`,
    [learnerId]
  )

  const finalS1 = confirmed.rows[0]?.subject_1 || picked.subjects[0]
  const finalS2 = confirmed.rows[0]?.subject_2 || picked.subjects[1]

  return {
    focusDate,
    subjects: [finalS1, finalS2],
    realmIds: [normalizeSubjectToRealmId(finalS1), normalizeSubjectToRealmId(finalS2)].filter(Boolean)
  }
}

/**
 * Reads today's non-staging handwritten work progress for Maths (worked Qs) & English (vocab + comp).
 */
export async function getTodayWorkProgress(dbClient, learnerId) {
  const numericId = Number(learnerId)
  const trackingKey = Number.isInteger(numericId) ? `learner_${numericId}` : String(learnerId || '')
  const candidateIds = Number.isInteger(numericId) ? [trackingKey, String(numericId)] : [trackingKey]

  const [cfgRes, workRes] = await Promise.all([
    dbClient.query(
      `SELECT maths_daily_quota, english_daily_quota, mastery_threshold_pct
       FROM staging_curriculum_settings WHERE id = 1`
    ).catch(() => ({ rows: [] })),
    dbClient.query(
      `SELECT subject, stage_type, auto_total, reference_id
       FROM handwritten_submissions
       WHERE learner_id = ANY($1::text[])
         AND created_at::date = CURRENT_DATE
         AND is_staging = FALSE`,
      [candidateIds]
    ).catch(() => ({ rows: [] }))
  ])

  const cfg = cfgRes.rows[0] || { maths_daily_quota: 25, english_daily_quota: 16, mastery_threshold_pct: 80 }
  const mathsTarget = Math.max(5, Number(cfg.maths_daily_quota) || 25)

  let mathsDone = 0
  let englishVocabDone = false
  let englishCompDone = false

  for (const row of workRes.rows) {
    if (row.subject === 'maths') {
      mathsDone += Number(row.auto_total) || 0
    } else if (row.subject === 'english') {
      if (row.stage_type === 'vocab') englishVocabDone = true
      if (row.stage_type === 'comprehension') englishCompDone = true
    }
  }

  return {
    mathsDone,
    mathsTarget,
    mathsComplete: mathsDone >= mathsTarget,
    englishVocabDone,
    englishCompDone,
    englishComplete: englishVocabDone && englishCompDone,
    masteryThresholdPct: Number(cfg.mastery_threshold_pct) || 80
  }
}

/**
 * Computes per-subject completion progress (work-based for Maths & English, focus-based for French & CAT4)
 * and all-or-nothing KSh 20/subject (KSh 40 pair) reward status for today's 2 assigned subjects.
 */
export async function getDailyFocusProgress(dbClient, learnerId, assigned = null) {
  const daily = assigned || await getOrCreateDailySubjects(dbClient, learnerId)
  const [focusRes, todayWork] = await Promise.all([
    dbClient.query(
      `SELECT subject, client_active_ms, verified_active_ms, rewarded_blocks
       FROM learner_focus_daily
       WHERE learner_id = $1 AND focus_date = CURRENT_DATE AND subject = ANY($2::text[])`,
      [learnerId, daily.subjects]
    ),
    getTodayWorkProgress(dbClient, learnerId)
  ])

  const rowBySubject = new Map(focusRes.rows.map(r => [r.subject, r]))

  const subjectProgress = daily.subjects.map((subject, index) => {
    const row = rowBySubject.get(subject)
    const verifiedActiveMs = Number(row?.verified_active_ms) || 0
    const clientActiveMs = Number(row?.client_active_ms) || 0
    const completedBlocks = Math.floor(verifiedActiveMs / FOCUS_BLOCK_REAL_MS)
    const rewardedBlocks = Number(row?.rewarded_blocks) || 0
    const realmId = daily.realmIds[index] || normalizeSubjectToRealmId(subject)

    if (realmId === 'maths') {
      const isComplete = completedBlocks >= 1 || todayWork.mathsComplete
      const progressPercent = isComplete
        ? 100
        : Math.min(99, Math.round((todayWork.mathsDone / Math.max(1, todayWork.mathsTarget)) * 100))
      return {
        subject,
        realmId,
        completionMode: 'questions',
        workDone: todayWork.mathsDone,
        workTarget: todayWork.mathsTarget,
        verifiedActiveMs: isComplete ? Math.max(verifiedActiveMs, FOCUS_BLOCK_REAL_MS) : 0,
        clientActiveMs: 0,
        creditedMs: isComplete ? FOCUS_DISPLAY_MS : 0,
        completedBlocks: isComplete ? Math.max(1, completedBlocks) : 0,
        rewardedBlocks,
        isComplete,
        progressPercent
      }
    }

    if (realmId === 'english') {
      const stepsDone = (todayWork.englishVocabDone ? 1 : 0) + (todayWork.englishCompDone ? 1 : 0)
      const isComplete = completedBlocks >= 1 || todayWork.englishComplete
      const progressPercent = isComplete ? 100 : stepsDone * 50
      return {
        subject,
        realmId,
        completionMode: 'passage',
        workDone: isComplete ? 2 : stepsDone,
        workTarget: 2,
        englishVocabDone: todayWork.englishVocabDone || isComplete,
        englishCompDone: todayWork.englishCompDone || isComplete,
        verifiedActiveMs: isComplete ? Math.max(verifiedActiveMs, FOCUS_BLOCK_REAL_MS) : 0,
        clientActiveMs: 0,
        creditedMs: isComplete ? FOCUS_DISPLAY_MS : 0,
        completedBlocks: isComplete ? Math.max(1, completedBlocks) : 0,
        rewardedBlocks,
        isComplete,
        progressPercent
      }
    }

    const isComplete = completedBlocks >= 1
    return {
      subject,
      realmId,
      completionMode: 'focus',
      verifiedActiveMs,
      clientActiveMs,
      creditedMs: Math.floor(verifiedActiveMs / FOCUS_DISPLAY_DIVISOR),
      completedBlocks,
      rewardedBlocks,
      isComplete,
      progressPercent: Math.min(100, Math.round((verifiedActiveMs / FOCUS_BLOCK_REAL_MS) * 100))
    }
  })

  const completedSubjectsCount = subjectProgress.filter(item => item.isComplete).length
  const bothSubjectsComplete = completedSubjectsCount === daily.subjects.length && daily.subjects.length === DAILY_SUBJECTS_COUNT
  const remainingSubjects = subjectProgress.filter(item => !item.isComplete).map(item => item.subject)
  const pendingLockedKsh = bothSubjectsComplete
    ? 0
    : subjectProgress.reduce((sum, item) => sum + (item.isComplete ? FOCUS_REWARD_KSH : 0), 0)

  return {
    focusDate: daily.focusDate,
    dailySubjects: daily.subjects,
    dailyRealmIds: daily.realmIds,
    subjectProgress,
    completedSubjectsCount,
    bothSubjectsComplete,
    remainingSubjects,
    pendingLockedKsh,
    focusBlockRealMs: FOCUS_BLOCK_REAL_MS,
    focusDisplayMs: FOCUS_DISPLAY_MS,
    focusRewardKsh: FOCUS_REWARD_KSH,
    dailyUnlockRewardKsh: DAILY_PAIR_REWARD_KSH
  }
}

/**
 * Marks a work-based subject (Maths or English) complete for today inside an open transaction
 * and settles the KSh 20/subject (KSh 40 paired) reward if both daily subjects are now complete.
 */
export async function settleDailySubjectCompletion(client, learnerId, subject) {
  const numericId = Number(learnerId)
  if (!Number.isInteger(numericId) || !subject) {
    return { awardKsh: 0, dailyFocus: null }
  }

  const learnerCheck = await client.query('SELECT id FROM learner_accounts WHERE id = $1', [numericId])
  if (learnerCheck.rows.length === 0) {
    return { awardKsh: 0, dailyFocus: null }
  }

  const assigned = await getOrCreateDailySubjects(client, numericId)

  // Upsert subject completion row in learner_focus_daily (1 completed work block)
  await client.query(
    `INSERT INTO learner_focus_daily
      (learner_id, focus_date, subject, client_active_ms, verified_active_ms, rewarded_blocks, last_heartbeat_at, last_updated)
     VALUES ($1, CURRENT_DATE, $2, $3, $3, 0, NOW(), NOW())
     ON CONFLICT (learner_id, focus_date, subject)
     DO UPDATE SET
       verified_active_ms = GREATEST(learner_focus_daily.verified_active_ms, $3),
       last_updated = NOW()`,
    [numericId, subject, FOCUS_BLOCK_REAL_MS]
  )

  let newlyEarnedBlocks = 0
  if (assigned.subjects.includes(subject)) {
    const assignedRowsRes = await client.query(
      `SELECT subject, verified_active_ms, rewarded_blocks
       FROM learner_focus_daily
       WHERE learner_id = $1 AND focus_date = CURRENT_DATE AND subject = ANY($2::text[])
       ORDER BY subject ASC
       FOR UPDATE`,
      [numericId, assigned.subjects]
    )

    const bySubject = new Map(assignedRowsRes.rows.map(r => [r.subject, r]))
    const stats = assigned.subjects.map(subj => {
      const row = bySubject.get(subj)
      const blocks = Math.floor((Number(row?.verified_active_ms) || 0) / FOCUS_BLOCK_REAL_MS)
      const prevRewarded = Number(row?.rewarded_blocks) || 0
      return { subject: subj, blocks, prevRewarded }
    })

    const bothComplete = stats.length === 2 && stats.every(s => s.blocks >= 1)
    if (bothComplete) {
      for (const stat of stats) {
        // Award exactly 1 daily block (KSh 20) per completed work-based subject
        const targetBlocks = Math.max(stat.prevRewarded, Math.min(stat.blocks, 1))
        const deltaBlocks = Math.max(0, targetBlocks - stat.prevRewarded)
        if (deltaBlocks > 0) {
          await client.query(
            `UPDATE learner_focus_daily
             SET rewarded_blocks = $3, last_updated = NOW()
             WHERE learner_id = $1 AND focus_date = CURRENT_DATE AND subject = $2`,
            [numericId, stat.subject, targetBlocks]
          )
          newlyEarnedBlocks += deltaBlocks
        }
      }
    }
  }

  let awardKsh = 0
  if (newlyEarnedBlocks > 0) {
    awardKsh = newlyEarnedBlocks * FOCUS_REWARD_KSH
    const rewardedMinutes = newlyEarnedBlocks * (FOCUS_BLOCK_REAL_MS / 60000)
    await client.query(
      `INSERT INTO learner_earnings
        (learner_id, earning_date, amount_ksh, focus_minutes, focus_blocks, last_updated)
       VALUES ($1, CURRENT_DATE, $2, $3, $4, NOW())
       ON CONFLICT (learner_id, earning_date)
       DO UPDATE SET
         amount_ksh = learner_earnings.amount_ksh + $2,
         focus_minutes = learner_earnings.focus_minutes + $3,
         focus_blocks = learner_earnings.focus_blocks + $4,
         paid = FALSE,
         paid_at = NULL,
         last_updated = NOW()`,
      [numericId, awardKsh, rewardedMinutes, newlyEarnedBlocks]
    )
  }

  const dailyFocus = await getDailyFocusProgress(client, numericId, assigned)
  return { awardKsh, dailyFocus }
}

