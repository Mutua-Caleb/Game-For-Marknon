/**
 * Server-side daily 3-subject assignment and work/focus reward constants.
 *
 * Daily schedule rule:
 * - All 3 subjects are compulsory every day:
 *   1) Maths (25 worked Qs)
 *   2) English (1 full passage: Read + 10 Comprehension + 10 Vocab)
 *   3) French (Guided Curriculum — 10-min displayed / 30-min real focus session)
 * - CAT4 is archived/disabled for now.
 * - Reward: KSh 20 per subject, unlocked together as KSh 60 once all 3 compulsory subjects are complete.
 */

export const FOCUS_BLOCK_REAL_MS = 30 * 60 * 1000
export const FOCUS_DISPLAY_MS = 10 * 60 * 1000
export const FOCUS_DISPLAY_DIVISOR = 3
export const FOCUS_DISPLAY_RATE = 1 / FOCUS_DISPLAY_DIVISOR
export const FOCUS_REWARD_KSH = 20
export const DAILY_SUBJECTS_COUNT = 3
export const DAILY_PAIR_REWARD_KSH = FOCUS_REWARD_KSH * DAILY_SUBJECTS_COUNT

export const DAILY_SUBJECT_POOL = [
  { id: 'maths', subject: 'Maths' },
  { id: 'english', subject: 'English' },
  { id: 'french', subject: 'French' }
]

export const COMPULSORY_REALM_IDS = ['maths', 'english', 'french']
export const ROTATING_ELECTIVE_IDS = []

const SUBJECT_BY_ID = Object.fromEntries(DAILY_SUBJECT_POOL.map(item => [item.id, item.subject]))
const ID_BY_SUBJECT = Object.fromEntries(DAILY_SUBJECT_POOL.map(item => [item.subject.toLowerCase(), item.id]))

export function normalizeSubjectToRealmId(subjectOrId) {
  if (!subjectOrId) return null
  const key = String(subjectOrId).trim().toLowerCase()
  if (SUBJECT_BY_ID[key]) return key
  return ID_BY_SUBJECT[key] || null
}

export function realmIdToSubject(realmId) {
  return SUBJECT_BY_ID[String(realmId || '').toLowerCase()] || null
}

/**
 * Deterministic 3-subject picker shared identically with the frontend offline fallback:
 * Always assigns all 3 compulsory subjects: Maths, English, and French.
 */
export function pickDeterministicDailyPair() {
  const realmIds = [...COMPULSORY_REALM_IDS]
  return {
    realmIds,
    subjects: realmIds.map(id => SUBJECT_BY_ID[id])
  }
}

/**
 * Fetches or creates today's persisted 3 compulsory daily subjects (Maths, English, French) in Postgres.
 * Automatically upgrades any earlier 2-subject or CAT4 row created today to Maths + English + French.
 */
export async function getOrCreateDailySubjects(dbClient, learnerId) {
  const dateRes = await dbClient.query('SELECT CURRENT_DATE::text AS today_date')
  const focusDate = dateRes.rows[0].today_date

  const existing = await dbClient.query(
    `SELECT subject_1, subject_2, subject_3
     FROM learner_daily_subjects
     WHERE learner_id = $1 AND assignment_date = CURRENT_DATE`,
    [learnerId]
  )

  if (existing.rows.length > 0) {
    const row = existing.rows[0]
    const list = [row.subject_1, row.subject_2, row.subject_3].filter(Boolean)
    const ids = list.map(normalizeSubjectToRealmId).filter(Boolean)
    const hasAllCompulsory =
      ids.length === DAILY_SUBJECTS_COUNT &&
      COMPULSORY_REALM_IDS.every(reqId => ids.includes(reqId))
    if (hasAllCompulsory) {
      return {
        focusDate,
        subjects: list,
        realmIds: ids
      }
    }
  }

  const picked = pickDeterministicDailyPair()

  await dbClient.query(
    `INSERT INTO learner_daily_subjects (learner_id, assignment_date, subject_1, subject_2, subject_3)
     VALUES ($1, CURRENT_DATE, $2, $3, $4)
     ON CONFLICT (learner_id, assignment_date)
     DO UPDATE SET
       subject_1 = EXCLUDED.subject_1,
       subject_2 = EXCLUDED.subject_2,
       subject_3 = EXCLUDED.subject_3
     WHERE learner_daily_subjects.subject_1 IS DISTINCT FROM 'Maths'
        OR learner_daily_subjects.subject_2 IS DISTINCT FROM 'English'
        OR learner_daily_subjects.subject_3 IS DISTINCT FROM 'French'`,
    [learnerId, picked.subjects[0], picked.subjects[1], picked.subjects[2]]
  )

  const confirmed = await dbClient.query(
    `SELECT subject_1, subject_2, subject_3
     FROM learner_daily_subjects
     WHERE learner_id = $1 AND assignment_date = CURRENT_DATE`,
    [learnerId]
  )

  const finalRow = confirmed.rows[0]
  const finalSubjects = finalRow && finalRow.subject_3
    ? [finalRow.subject_1, finalRow.subject_2, finalRow.subject_3]
    : picked.subjects

  return {
    focusDate,
    subjects: finalSubjects,
    realmIds: finalSubjects.map(normalizeSubjectToRealmId).filter(Boolean)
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

    const bothComplete = stats.length === DAILY_SUBJECTS_COUNT && stats.every(s => s.blocks >= 1)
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

