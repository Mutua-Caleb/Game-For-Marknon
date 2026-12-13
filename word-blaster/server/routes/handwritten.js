import { Router } from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { v4 as uuidv4 } from 'uuid'
import { getPool } from '../db.js'
import { authenticateToken } from '../middleware/auth.js'
import {
  getDailyFocusProgress,
  getTodayWorkProgress,
  settleDailySubjectCompletion
} from '../utils/dailySubjects.js'

const router = Router()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const HANDWRITTEN_DIR = path.join(__dirname, '..', 'uploads', 'handwritten')

const TOTAL_ENGLISH_LEVELS = 10

const VALID_MATHS_WORDS = new Set([
  'rhombus', 'a rhombus', 'square', 'rectangle', 'triangle', 'parallelogram',
  'trapezium', 'kite', 'pentagon', 'hexagon', 'heptagon', 'octagon', 'nonagon',
  'decagon', 'circle', 'isosceles', 'equilateral', 'scalene', 'right',
  'acute', 'obtuse', 'reflex', 'even', 'odd', 'prime', 'true', 'false',
  'yes', 'no', 'north', 'south', 'east', 'west', 'clockwise', 'anticlockwise',
  'impossible', 'unlikely', 'evens', 'likely', 'certain'
])

function ensureDir() {
  if (!fs.existsSync(HANDWRITTEN_DIR)) {
    fs.mkdirSync(HANDWRITTEN_DIR, { recursive: true })
  }
}

function saveBase64Png(dataUrl, submissionId) {
  if (!dataUrl || typeof dataUrl !== 'string') return null
  const match = dataUrl.match(/^data:image\/png;base64,(.+)$/)
  if (!match) return null
  ensureDir()
  const fileName = `${submissionId}.png`
  const filePath = path.join(HANDWRITTEN_DIR, fileName)
  fs.writeFileSync(filePath, Buffer.from(match[1], 'base64'))
  return `/api/uploads/handwritten/${fileName}`
}

function parseNumericLearnerId(raw) {
  if (raw === null || raw === undefined) return null
  const str = String(raw).trim()
  const prefixed = str.match(/^learner_(\d+)$/)
  if (prefixed) return Number(prefixed[1])
  if (/^\d+$/.test(str)) return Number(str)
  return null
}

function canonicalLearnerKey(raw) {
  const num = parseNumericLearnerId(raw)
  if (num !== null) return `learner_${num}`
  return String(raw || 'admin_staging').trim() || 'admin_staging'
}

/**
 * Anti-gibberish check for Maths final answers:
 * Accepts numbers, fractions, decimals, ratios, algebra expressions, coordinates, or valid geometry words.
 * Rejects blank inputs or random keyboard mash like "asdfgh".
 */
function isPlausibleMathsAnswer(raw = '') {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return false
  const lower = trimmed.toLowerCase()
  if (VALID_MATHS_WORDS.has(lower)) return true
  if (/\d/.test(trimmed)) return true
  // Short algebraic expressions like "x+y", "2a-b", "a=b"
  if (/^[a-z0-9\s+\-−×*/^=().,:°%£$€]+$/i.test(trimmed) && /[=+\-*/]/.test(trimmed) && trimmed.length <= 24) {
    return true
  }
  return false
}

/**
 * Local deterministic maths answer checker (zero AI, $0 cost).
 */
function normalizeMathsStr(raw = '') {
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/£|\$|€|°|degrees?|cm2|cm²|m2|m²|mm2|mm²|cm3|cm³|km\/h|m\/s|%|times|hours?|mins?|minutes?|secs?|seconds?/gi, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
    .replace(/−|–/g, '-')
}

function parseNumeric(str) {
  if (!str) return null
  const frac = str.match(/^(-?\d+)\/(-?\d+)$/)
  if (frac) {
    const denom = Number(frac[2])
    if (denom !== 0) return Number(frac[1]) / denom
  }
  const mixed = str.match(/^(-?\d+)\s+(\d+)\/(\d+)$/)
  if (mixed) {
    const denom = Number(mixed[3])
    if (denom !== 0) {
      const whole = Number(mixed[1])
      const sign = whole < 0 ? -1 : 1
      return whole + sign * (Number(mixed[2]) / denom)
    }
  }
  const n = Number(str)
  return Number.isFinite(n) ? n : null
}

function isLocalMathsCorrect(given, question) {
  const cleanGiven = normalizeMathsStr(given)
  if (!cleanGiven) return false

  const candidates = [question.answer, ...(question.acceptedAnswers || [])].filter(Boolean)
  for (const cand of candidates) {
    const cleanCand = normalizeMathsStr(cand)
    if (cleanGiven === cleanCand) return true

    const numGiven = parseNumeric(cleanGiven)
    const numCand = parseNumeric(cleanCand)
    if (numGiven !== null && numCand !== null && Math.abs(numGiven - numCand) <= 1e-4) {
      return true
    }
  }
  return false
}

async function getOrCreateCurriculumState(dbClient, learnerKey) {
  await dbClient.query(
    `INSERT INTO learner_curriculum_state (learner_id, english_current_level)
     VALUES ($1, 1)
     ON CONFLICT (learner_id) DO NOTHING`,
    [learnerKey]
  )
  const res = await dbClient.query(
    `SELECT learner_id, english_current_level, maths_chapter_progress_json, english_passage_progress_json, french_progress_json, updated_at
     FROM learner_curriculum_state
     WHERE learner_id = $1`,
    [learnerKey]
  )
  return res.rows[0] || {
    learner_id: learnerKey,
    english_current_level: 1,
    maths_chapter_progress_json: {},
    english_passage_progress_json: {},
    french_progress_json: {}
  }
}

// GET /api/handwritten/settings - Read daily quotas & 80% mastery threshold
router.get('/settings', async (req, res) => {
  try {
    const pool = getPool()
    const result = await pool.query(
      `SELECT maths_daily_quota, english_daily_quota, mastery_threshold_pct, updated_at
       FROM staging_curriculum_settings WHERE id = 1`
    )
    const row = result.rows[0] || {
      maths_daily_quota: 25,
      english_daily_quota: 20,
      mastery_threshold_pct: 80
    }
    res.json({
      mathsDailyQuota: row.maths_daily_quota,
      englishDailyQuota: row.english_daily_quota,
      masteryThresholdPct: row.mastery_threshold_pct
    })
  } catch (err) {
    console.error('Read curriculum settings error:', err)
    res.status(500).json({ error: 'Failed to load curriculum settings.' })
  }
})

// PUT /api/handwritten/settings - Admin updates daily quotas & mastery threshold
router.put('/settings', authenticateToken, async (req, res) => {
  try {
    const pool = getPool()
    const mathsDailyQuota = Math.max(5, Math.min(100, Number(req.body?.mathsDailyQuota) || 25))
    const englishDailyQuota = Math.max(5, Math.min(60, Number(req.body?.englishDailyQuota) || 20))
    const masteryThresholdPct = Math.max(60, Math.min(100, Number(req.body?.masteryThresholdPct) || 80))

    await pool.query(
      `INSERT INTO staging_curriculum_settings (id, maths_daily_quota, english_daily_quota, mastery_threshold_pct, quota_v2_migrated, updated_at)
       VALUES (1, $1, $2, $3, TRUE, NOW())
       ON CONFLICT (id) DO UPDATE SET
         maths_daily_quota = EXCLUDED.maths_daily_quota,
         english_daily_quota = EXCLUDED.english_daily_quota,
         mastery_threshold_pct = EXCLUDED.mastery_threshold_pct,
         quota_v2_migrated = TRUE,
         updated_at = NOW()`,
      [mathsDailyQuota, englishDailyQuota, masteryThresholdPct]
    )

    res.json({ mathsDailyQuota, englishDailyQuota, masteryThresholdPct })
  } catch (err) {
    console.error('Update curriculum settings error:', err)
    res.status(500).json({ error: 'Failed to update curriculum settings.' })
  }
})

// GET /api/handwritten/curriculum-state - Learner's persistent Maths, French & English curriculum state + today's work
router.get('/curriculum-state', async (req, res) => {
  try {
    const pool = getPool()
    const learnerKey = canonicalLearnerKey(req.query.learnerId || 'admin_staging')
    const numericId = parseNumericLearnerId(learnerKey)

    const [stateRow, cfgRes, todayWork] = await Promise.all([
      getOrCreateCurriculumState(pool, learnerKey),
      pool.query(`SELECT maths_daily_quota, english_daily_quota, mastery_threshold_pct FROM staging_curriculum_settings WHERE id = 1`),
      numericId !== null ? getTodayWorkProgress(pool, numericId) : Promise.resolve(null)
    ])

    const cfg = cfgRes.rows[0] || { maths_daily_quota: 25, english_daily_quota: 20, mastery_threshold_pct: 80 }
    res.json({
      learnerId: learnerKey,
      englishCurrentLevel: Math.max(1, Number(stateRow.english_current_level) || 1),
      mathsChapterProgress: stateRow.maths_chapter_progress_json || {},
      englishPassageProgress: stateRow.english_passage_progress_json || {},
      frenchProgress: stateRow.french_progress_json || {},
      settings: {
        mathsDailyQuota: cfg.maths_daily_quota,
        englishDailyQuota: cfg.english_daily_quota,
        masteryThresholdPct: cfg.mastery_threshold_pct
      },
      todayWork: todayWork || {
        mathsDone: 0,
        mathsTarget: cfg.maths_daily_quota,
        mathsComplete: false,
        englishVocabDone: false,
        englishCompDone: false,
        englishComplete: false
      }
    })
  } catch (err) {
    console.error('Fetch curriculum state error:', err)
    res.status(500).json({ error: 'Failed to load curriculum state.' })
  }
})

// POST /api/handwritten/maths-submit - Local Maths evaluation + anti-gibberish/working enforcement + KSh reward settlement
router.post('/maths-submit', async (req, res) => {
  const pool = getPool()
  const client = await pool.connect()
  try {
    const {
      learnerId = 'admin_staging',
      learnerName = 'Admin Staging',
      chapterId = 'ch1-mental',
      chapterTitle = 'CE 13+ Maths Worksheet',
      pageNumber = 1,
      questions = [],
      sheetImage = null,
      isStaging = false
    } = req.body || {}

    if (!Array.isArray(questions) || questions.length === 0 || questions.length > 10) {
      return res.status(400).json({ error: 'Provide between 1 and 10 maths questions.' })
    }

    // Enforce anti-gibberish + required stylus working on live submissions
    if (!isStaging) {
      const missingWorking = []
      const invalidAnswers = []
      questions.forEach((q, idx) => {
        if (!q.hasWorking || (Number(q.strokeCount) || 0) < 1) {
          missingWorking.push(`Q${idx + 1}`)
        }
        if (!isPlausibleMathsAnswer(q.typedAnswer)) {
          invalidAnswers.push(`Q${idx + 1}`)
        }
      })

      if (missingWorking.length > 0 || invalidAnswers.length > 0) {
        const parts = []
        if (missingWorking.length > 0) parts.push(`show your working on the squared pad for ${missingWorking.join(', ')}`)
        if (invalidAnswers.length > 0) parts.push(`enter a real maths answer for ${invalidAnswers.join(', ')}`)
        return res.status(400).json({ error: `Please ${parts.join(' and ')} before submitting.` })
      }
    }

    const items = questions.map(q => {
      const correct = isLocalMathsCorrect(q.typedAnswer, q)
      return {
        questionId: q.id,
        section: q.section || '',
        prompt: q.prompt,
        equation: q.equation || '',
        marks: Number(q.marks) || 1,
        officialAnswer: q.answer,
        unit: q.unit || '',
        workedSteps: q.workedSteps || [],
        typedAnswer: (q.typedAnswer || '').trim(),
        hasWorking: Boolean(q.hasWorking),
        strokeCount: Number(q.strokeCount) || 0,
        isCorrect: correct
      }
    })

    const autoCorrect = items.filter(i => i.isCorrect).length
    const autoTotal = items.length
    const autoPercent = autoTotal > 0 ? Math.round((autoCorrect / autoTotal) * 100) : 0

    const id = `hwm_${uuidv4().slice(0, 12)}`
    const stitchedImageUrl = saveBase64Png(sheetImage, id)
    const learnerKey = canonicalLearnerKey(learnerId)
    const numericLearnerId = parseNumericLearnerId(learnerId)

    await client.query('BEGIN')

    await client.query(
      `INSERT INTO handwritten_submissions
        (id, learner_id, learner_name, subject, stage_type, reference_id, title,
         auto_correct, auto_total, auto_percent, stitched_image_url, items_json, meta_json, is_staging)
       VALUES ($1,$2,$3,'maths','worksheet',$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        id,
        learnerKey,
        learnerName,
        chapterId,
        `${chapterTitle} — Page ${pageNumber}`,
        autoCorrect,
        autoTotal,
        autoPercent,
        stitchedImageUrl,
        JSON.stringify(items),
        JSON.stringify({ chapterId, pageNumber, withWorkingCount: items.filter(i => i.hasWorking).length }),
        Boolean(isStaging)
      ]
    )

    // Persist Maths chapter progress (mastered & attempted IDs) in PostgreSQL
    const stateRow = await getOrCreateCurriculumState(client, learnerKey)
    const mathsMap = { ...(stateRow.maths_chapter_progress_json || {}) }
    const prevChapter = mathsMap[chapterId] || { masteredIds: [], attemptedIds: [] }
    const nextMastered = Array.from(new Set([
      ...(prevChapter.masteredIds || []),
      ...items.filter(i => i.isCorrect).map(i => i.questionId)
    ]))
    const nextAttempted = Array.from(new Set([
      ...(prevChapter.attemptedIds || []),
      ...items.map(i => i.questionId)
    ]))
    mathsMap[chapterId] = {
      masteredIds: nextMastered,
      attemptedIds: nextAttempted,
      updatedAt: Date.now()
    }

    await client.query(
      `UPDATE learner_curriculum_state
       SET maths_chapter_progress_json = $2, updated_at = NOW()
       WHERE learner_id = $1`,
      [learnerKey, JSON.stringify(mathsMap)]
    )

    // Settle daily 25-question completion & KSh reward for real learners
    let todayWork = null
    let awardKsh = 0
    let dailyFocus = null

    if (!isStaging && numericLearnerId !== null) {
      todayWork = await getTodayWorkProgress(client, numericLearnerId)
      if (todayWork.mathsComplete) {
        const settled = await settleDailySubjectCompletion(client, numericLearnerId, 'Maths')
        awardKsh = settled.awardKsh
        dailyFocus = settled.dailyFocus
      } else {
        dailyFocus = await getDailyFocusProgress(client, numericLearnerId)
      }
    }

    await client.query('COMMIT')

    res.json({
      submissionId: id,
      autoCorrect,
      autoTotal,
      autoPercent,
      stitchedImageUrl,
      items,
      mathsChapterProgress: mathsMap,
      todayWork,
      awardKsh,
      dailyFocus
    })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Handwritten maths submit error:', err)
    res.status(500).json({ error: 'Failed to save maths worksheet.' })
  } finally {
    client.release()
  }
})

// POST /api/handwritten/english-submit - Save stylus-written English vocab or comprehension sheet + settle daily completion
router.post('/english-submit', async (req, res) => {
  const pool = getPool()
  const client = await pool.connect()
  try {
    const {
      learnerId = 'admin_staging',
      learnerName = 'Admin Staging',
      passageId,
      passageTitle,
      levelNumber = null,
      stageType = 'comprehension', // 'vocab' | 'comprehension'
      items = [],
      sheetImage = null,
      selfCheckedCount = null,
      isStaging = false
    } = req.body || {}

    if (!passageId || !passageTitle || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'passageId, passageTitle, and items are required.' })
    }

    // Anti-blank enforcement on live submissions: every item must have real stylus handwriting
    if (!isStaging) {
      const minStrokes = stageType === 'comprehension' ? 2 : 1
      const blankLabels = []
      items.forEach((item, idx) => {
        if (!item.hasWorking || (Number(item.strokeCount) || 0) < minStrokes) {
          blankLabels.push(stageType === 'vocab' ? `Word ${idx + 1}` : `Question ${idx + 1}`)
        }
      })
      if (blankLabels.length > 0) {
        return res.status(400).json({
          error: `Please write your handwritten answer for ${blankLabels.join(', ')} before submitting (blank answers don't count).`
        })
      }
    }

    const writtenCount = items.filter(i => Boolean(i.hasWorking)).length
    const autoTotal = items.length
    const autoCorrect = selfCheckedCount !== null ? Math.min(autoTotal, Math.max(0, Number(selfCheckedCount) || 0)) : writtenCount
    const autoPercent = autoTotal > 0 ? Math.round((autoCorrect / autoTotal) * 100) : 0

    const id = `hwe_${uuidv4().slice(0, 12)}`
    const stitchedImageUrl = saveBase64Png(sheetImage, id)
    const stageLabel = stageType === 'vocab' ? 'Listen & Write Vocabulary' : 'Handwritten Comprehension'
    const learnerKey = canonicalLearnerKey(learnerId)
    const numericLearnerId = parseNumericLearnerId(learnerId)

    await client.query('BEGIN')

    await client.query(
      `INSERT INTO handwritten_submissions
        (id, learner_id, learner_name, subject, stage_type, reference_id, title,
         auto_correct, auto_total, auto_percent, stitched_image_url, items_json, meta_json, is_staging)
       VALUES ($1,$2,$3,'english',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        id,
        learnerKey,
        learnerName,
        stageType,
        passageId,
        `${passageTitle} — ${stageLabel}`,
        autoCorrect,
        autoTotal,
        autoPercent,
        stitchedImageUrl,
        JSON.stringify(items),
        JSON.stringify({ passageId, levelNumber, stageType, writtenCount }),
        Boolean(isStaging)
      ]
    )

    // Persist English submission progress in learner_curriculum_state
    const stateRow = await getOrCreateCurriculumState(client, learnerKey)
    const engMap = { ...(stateRow.english_passage_progress_json || {}) }
    const prevPassage = engMap[passageId] || {}
    engMap[passageId] = {
      ...prevPassage,
      hasReadPassage: true,
      vocabHandwrittenSubmitted: prevPassage.vocabHandwrittenSubmitted || stageType === 'vocab',
      compHandwrittenSubmitted: prevPassage.compHandwrittenSubmitted || stageType === 'comprehension',
      comprehensionSubmitted: prevPassage.comprehensionSubmitted || stageType === 'comprehension',
      updatedAt: Date.now()
    }

    await client.query(
      `UPDATE learner_curriculum_state
       SET english_passage_progress_json = $2, updated_at = NOW()
       WHERE learner_id = $1`,
      [learnerKey, JSON.stringify(engMap)]
    )

    // Settle daily full-passage completion (BOTH vocab + comprehension submitted today!) for real learners
    let todayWork = null
    let awardKsh = 0
    let dailyFocus = null

    if (!isStaging && numericLearnerId !== null) {
      todayWork = await getTodayWorkProgress(client, numericLearnerId)
      if (todayWork.englishComplete) {
        const settled = await settleDailySubjectCompletion(client, numericLearnerId, 'English')
        awardKsh = settled.awardKsh
        dailyFocus = settled.dailyFocus
      } else {
        dailyFocus = await getDailyFocusProgress(client, numericLearnerId)
      }
    }

    await client.query('COMMIT')

    res.json({
      submissionId: id,
      stageType,
      writtenCount,
      autoTotal,
      stitchedImageUrl,
      englishPassageProgress: engMap,
      todayWork,
      awardKsh,
      dailyFocus
    })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Handwritten english submit error:', err)
    res.status(500).json({ error: 'Failed to save handwritten English sheet.' })
  } finally {
    client.release()
  }
})

function mergeFrenchProgressServer(existingRaw, incomingRaw) {
  const existing = existingRaw && typeof existingRaw === 'object' ? existingRaw : {}
  const incoming = incomingRaw && typeof incomingRaw === 'object' ? incomingRaw : {}
  const existingItems = existing.items && typeof existing.items === 'object' ? existing.items : {}
  const incomingItems = incoming.items && typeof incoming.items === 'object' ? incoming.items : {}
  const mergedItems = { ...existingItems }

  for (const [itemId, inc] of Object.entries(incomingItems)) {
    if (!inc || typeof inc !== 'object') continue
    const prev = mergedItems[itemId]
    if (!prev) {
      mergedItems[itemId] = inc
      continue
    }
    const prevUpdated = Number(prev.lastReviewedAt) || 0
    const incUpdated = Number(inc.lastReviewedAt) || 0
    const primary = incUpdated >= prevUpdated ? inc : prev
    const secondary = incUpdated >= prevUpdated ? prev : inc
    mergedItems[itemId] = {
      ...secondary,
      ...primary,
      seenCount: Math.max(Number(prev.seenCount) || 0, Number(inc.seenCount) || 0),
      correctCount: Math.max(Number(prev.correctCount) || 0, Number(inc.correctCount) || 0),
      wrongCount: Math.max(Number(prev.wrongCount) || 0, Number(inc.wrongCount) || 0),
      modesPassed: Array.from(new Set([...(secondary.modesPassed || []), ...(primary.modesPassed || [])])),
      mastered: Boolean(primary.mastered)
    }
  }

  return {
    items: mergedItems,
    roundsCompleted: Math.max(Number(existing.roundsCompleted) || 0, Number(incoming.roundsCompleted) || 0),
    totalCorrect: Math.max(Number(existing.totalCorrect) || 0, Number(incoming.totalCorrect) || 0),
    totalAttempted: Math.max(Number(existing.totalAttempted) || 0, Number(incoming.totalAttempted) || 0),
    lastPracticedAt: Math.max(Number(existing.lastPracticedAt) || 0, Number(incoming.lastPracticedAt) || 0)
  }
}

// POST /api/handwritten/french-submit - Persist French mixed-mode round & spaced-repetition schedule
router.post('/french-submit', async (req, res) => {
  const pool = getPool()
  const client = await pool.connect()
  try {
    const {
      learnerId = 'admin_staging',
      learnerName = 'Admin Staging',
      chapterId = 'ch2',
      chapterTitle = 'French Curriculum',
      roundAnswers = [],
      frenchProgress = null,
      durationSeconds = 60,
      isStaging = false
    } = req.body || {}

    const learnerKey = canonicalLearnerKey(learnerId)
    const numericLearnerId = parseNumericLearnerId(learnerId)

    await client.query('BEGIN')

    const stateRow = await getOrCreateCurriculumState(client, learnerKey)
    const mergedFrench = mergeFrenchProgressServer(stateRow.french_progress_json, frenchProgress)

    if (!isStaging) {
      await client.query(
        `UPDATE learner_curriculum_state
         SET french_progress_json = $2, updated_at = NOW()
         WHERE learner_id = $1`,
        [learnerKey, JSON.stringify(mergedFrench)]
      )

      // Log into quiz_sessions & quiz_session_answers so Admin Daily Test Log shows every French mixed round
      if (Array.isArray(roundAnswers) && roundAnswers.length > 0) {
        const correctCount = roundAnswers.filter(a => a.isCorrect).length
        const wrongCount = roundAnswers.length - correctCount
        const sessionRes = await client.query(
          `INSERT INTO quiz_sessions
            (learner_id, player_name, subject, topics, game_mode, score, correct_answers, wrong_answers,
             best_streak, duration_seconds, finished_at, completed)
           VALUES ($1, $2, 'French', $3, 'french-mixed', $4, $5, $6, $7, $8, NOW(), TRUE)
           RETURNING id`,
          [
            numericLearnerId,
            learnerName,
            JSON.stringify([chapterTitle]),
            correctCount * 10,
            correctCount,
            wrongCount,
            correctCount,
            Math.max(10, Number(durationSeconds) || 60)
          ]
        )

        const sessionId = sessionRes.rows[0]?.id
        if (sessionId) {
          for (const ans of roundAnswers) {
            const modeLabel = ans.mode === 'dictation'
              ? '[Dictation] Listen & Type French'
              : ans.mode === 'translation'
                ? '[Translation] English → French'
                : '[Typing] Copy & Learn'
            await client.query(
              `INSERT INTO quiz_session_answers
                (session_id, question_id, subject, topic, question_text, correct_answer, given_answer, is_correct, outcome, time_taken_ms)
               VALUES ($1, $2, 'French', $3, $4, $5, $6, $7, $8, $9)`,
              [
                sessionId,
                String(ans.itemId || `${chapterId}_item`),
                chapterTitle,
                `${modeLabel}: ${ans.promptText || ''}`,
                String(ans.expectedFrench || ''),
                String(ans.givenAnswer || ''),
                Boolean(ans.isCorrect),
                ans.isCorrect ? 'correct' : 'wrong',
                Math.max(0, Number(ans.timeTakenMs) || 0)
              ]
            )
          }
        }
      }
    }

    await client.query('COMMIT')
    res.json({
      saved: !isStaging,
      frenchProgress: mergedFrench
    })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('French curriculum submit error:', err)
    res.status(500).json({ error: 'Failed to save French curriculum progress.' })
  } finally {
    client.release()
  }
})

// GET /api/handwritten/redo - Fetch items sent back by Parent to Redo + parent-approved statuses
router.get('/redo', async (req, res) => {
  try {
    const pool = getPool()
    const { subject, learnerId } = req.query
    const params = []
    let where = `WHERE parent_status IN ('redo', 'approved')`
    if (subject === 'maths' || subject === 'english') {
      params.push(subject)
      where += ` AND subject = $${params.length}`
    }
    if (learnerId) {
      params.push(canonicalLearnerKey(learnerId))
      where += ` AND learner_id = $${params.length}`
    }
    const result = await pool.query(
      `SELECT id, learner_id, subject, stage_type, reference_id, title, parent_status, parent_score, parent_max_score,
              parent_percent, parent_note, redo_ids_json, reviewed_at, created_at
       FROM handwritten_submissions
       ${where}
       ORDER BY reviewed_at DESC NULLS LAST, created_at DESC
       LIMIT 60`,
      params
    )

    const redoItems = result.rows.filter(r => r.parent_status === 'redo')
    const approvedItems = result.rows.filter(r => r.parent_status === 'approved')
    res.json({ redoItems, approvedItems })
  } catch (err) {
    console.error('Fetch redo items error:', err)
    res.status(500).json({ error: 'Failed to load redo queue.' })
  }
})

// GET /api/handwritten/learners-progress - Admin overview of each learner's English level, Maths & French mastery & today's work
router.get('/learners-progress', authenticateToken, async (req, res) => {
  try {
    const pool = getPool()
    const learnersRes = await pool.query(
      `SELECT id, name FROM learner_accounts ORDER BY id ASC`
    )

    const results = []
    for (const learner of learnersRes.rows) {
      const learnerKey = `learner_${learner.id}`
      const [stateRow, todayWork, pendingRes] = await Promise.all([
        getOrCreateCurriculumState(pool, learnerKey),
        getTodayWorkProgress(pool, learner.id),
        pool.query(
          `SELECT
             COUNT(*) FILTER (WHERE parent_status = 'pending' AND subject = 'english')::int AS pending_english,
             COUNT(*) FILTER (WHERE parent_status = 'pending' AND subject = 'maths')::int AS pending_maths
           FROM handwritten_submissions
           WHERE learner_id = $1`,
          [learnerKey]
        )
      ])

      results.push({
        id: learner.id,
        learnerKey,
        name: learner.name,
        englishCurrentLevel: Math.max(1, Number(stateRow.english_current_level) || 1),
        mathsChapterProgress: stateRow.maths_chapter_progress_json || {},
        englishPassageProgress: stateRow.english_passage_progress_json || {},
        frenchProgress: stateRow.french_progress_json || {},
        todayWork,
        pendingEnglish: pendingRes.rows[0]?.pending_english || 0,
        pendingMaths: pendingRes.rows[0]?.pending_maths || 0
      })
    }

    res.json({ learners: results })
  } catch (err) {
    console.error('Fetch learners progress error:', err)
    res.status(500).json({ error: 'Failed to load learner progression.' })
  }
})

// PUT /api/handwritten/learners/:learnerId/english-level - Admin advances or sets a learner's unlocked English chapter
router.put('/learners/:learnerId/english-level', authenticateToken, async (req, res) => {
  try {
    const pool = getPool()
    const learnerKey = canonicalLearnerKey(req.params.learnerId)
    const rawLevel = Number(req.body?.level)
    if (!Number.isInteger(rawLevel) || rawLevel < 1 || rawLevel > TOTAL_ENGLISH_LEVELS + 1) {
      return res.status(400).json({ error: `Level must be an integer between 1 and ${TOTAL_ENGLISH_LEVELS + 1}.` })
    }

    await pool.query(
      `INSERT INTO learner_curriculum_state (learner_id, english_current_level, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (learner_id) DO UPDATE SET
         english_current_level = EXCLUDED.english_current_level,
         updated_at = NOW()`,
      [learnerKey, rawLevel]
    )

    res.json({ learnerId: learnerKey, englishCurrentLevel: rawLevel })
  } catch (err) {
    console.error('Update english level error:', err)
    res.status(500).json({ error: 'Failed to update English level.' })
  }
})

// GET /api/handwritten/submissions - Admin fast review queue
router.get('/submissions', authenticateToken, async (req, res) => {
  try {
    const pool = getPool()
    const { subject, status, limit = 80 } = req.query
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 80))

    const conditions = []
    const params = []
    if (subject === 'maths' || subject === 'english') {
      params.push(subject)
      conditions.push(`subject = $${params.length}`)
    }
    if (status && ['pending', 'approved', 'reviewed', 'redo'].includes(status)) {
      params.push(status)
      conditions.push(`parent_status = $${params.length}`)
    }

    let query = `SELECT * FROM handwritten_submissions`
    if (conditions.length > 0) {
      query += ` WHERE ` + conditions.join(' AND ')
    }
    params.push(safeLimit)
    query += ` ORDER BY created_at DESC LIMIT $${params.length}`

    const [subsRes, countsRes, settingsRes] = await Promise.all([
      pool.query(query, params),
      pool.query(
        `SELECT
           COUNT(*) FILTER (WHERE parent_status = 'pending')::int AS pending_count,
           COUNT(*) FILTER (WHERE parent_status = 'approved')::int AS approved_count,
           COUNT(*) FILTER (WHERE parent_status = 'redo')::int AS redo_count,
           COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE AND subject = 'maths')::int AS maths_sheets_today,
           COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE AND subject = 'english')::int AS english_sheets_today
         FROM handwritten_submissions`
      ),
      pool.query(`SELECT maths_daily_quota, english_daily_quota, mastery_threshold_pct FROM staging_curriculum_settings WHERE id = 1`)
    ])

    const cfg = settingsRes.rows[0] || { maths_daily_quota: 25, english_daily_quota: 16, mastery_threshold_pct: 80 }
    res.json({
      settings: {
        mathsDailyQuota: cfg.maths_daily_quota,
        englishDailyQuota: cfg.english_daily_quota,
        masteryThresholdPct: cfg.mastery_threshold_pct
      },
      counts: countsRes.rows[0],
      submissions: subsRes.rows
    })
  } catch (err) {
    console.error('Fetch handwritten submissions error:', err)
    res.status(500).json({ error: 'Failed to load handwritten submissions.' })
  }
})

// PATCH /api/handwritten/submissions/:id/review - Parent 1-click Approve (with optional English level advance) / Reviewed / Redo
router.patch('/submissions/:id/review', authenticateToken, async (req, res) => {
  const pool = getPool()
  const client = await pool.connect()
  try {
    const {
      parentStatus = 'approved', // 'approved' | 'reviewed' | 'redo' | 'pending'
      parentScore = null,
      parentMaxScore = null,
      parentNote = '',
      redoIds = [],
      advanceEnglishLevel = false
    } = req.body || {}

    if (!['approved', 'reviewed', 'redo', 'pending'].includes(parentStatus)) {
      return res.status(400).json({ error: 'Invalid parentStatus.' })
    }

    const scoreNum = parentScore !== null && parentScore !== '' ? Number(parentScore) : null
    const maxNum = parentMaxScore !== null && parentMaxScore !== '' ? Number(parentMaxScore) : null
    const pct = scoreNum !== null && maxNum && maxNum > 0
      ? Math.round((scoreNum / maxNum) * 100)
      : (parentStatus === 'approved' ? 100 : null)

    await client.query('BEGIN')

    const result = await client.query(
      `UPDATE handwritten_submissions
       SET parent_status = $1,
           parent_score = $2,
           parent_max_score = $3,
           parent_percent = $4,
           parent_note = $5,
           redo_ids_json = $6,
           reviewed_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        parentStatus,
        scoreNum,
        maxNum,
        pct,
        String(parentNote || '').trim(),
        JSON.stringify(Array.isArray(redoIds) ? redoIds : []),
        req.params.id
      ]
    )

    if (result.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Submission not found.' })
    }

    const updatedSub = result.rows[0]
    let newEnglishLevel = null

    // If Admin clicked "Approve & Advance to Next English Chapter", advance learner's unlocked level
    if (advanceEnglishLevel && updatedSub.subject === 'english' && parentStatus === 'approved') {
      const learnerKey = canonicalLearnerKey(updatedSub.learner_id)
      const stateRow = await getOrCreateCurriculumState(client, learnerKey)
      const currentLevel = Math.max(1, Number(stateRow.english_current_level) || 1)
      const subLevel = Number(updatedSub.meta_json?.levelNumber) || currentLevel
      // Advance by 1 from max(currentLevel, subLevel), capped at TOTAL_ENGLISH_LEVELS + 1
      const targetLevel = Math.min(TOTAL_ENGLISH_LEVELS + 1, Math.max(currentLevel + 1, subLevel + 1))

      await client.query(
        `UPDATE learner_curriculum_state
         SET english_current_level = $2, updated_at = NOW()
         WHERE learner_id = $1`,
        [learnerKey, targetLevel]
      )
      newEnglishLevel = targetLevel
    }

    await client.query('COMMIT')
    res.json({ ...updatedSub, newEnglishLevel })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Parent review update error:', err)
    res.status(500).json({ error: 'Failed to save parent review.' })
  } finally {
    client.release()
  }
})

// DELETE /api/handwritten/submissions/:id - Admin cleanup
router.delete('/submissions/:id', authenticateToken, async (req, res) => {
  try {
    const pool = getPool()
    const existing = await pool.query(
      `DELETE FROM handwritten_submissions WHERE id = $1 RETURNING stitched_image_url`,
      [req.params.id]
    )
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Submission not found.' })
    }
    const imgUrl = existing.rows[0].stitched_image_url
    if (imgUrl && imgUrl.startsWith('/api/uploads/handwritten/')) {
      const filePath = path.join(HANDWRITTEN_DIR, path.basename(imgUrl))
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    }
    res.json({ deleted: true })
  } catch (err) {
    console.error('Delete handwritten submission error:', err)
    res.status(500).json({ error: 'Failed to delete submission.' })
  }
})

export default router
