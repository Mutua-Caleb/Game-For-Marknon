import { Router } from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { v4 as uuidv4 } from 'uuid'
import { getPool } from '../db.js'
import { authenticateToken } from '../middleware/auth.js'

const router = Router()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const HANDWRITTEN_DIR = path.join(__dirname, '..', 'uploads', 'handwritten')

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

// GET /api/handwritten/settings - Read daily quotas & 80% mastery threshold
router.get('/settings', async (req, res) => {
  try {
    const pool = getPool()
    const result = await pool.query(
      `SELECT maths_daily_quota, english_daily_quota, mastery_threshold_pct, updated_at
       FROM staging_curriculum_settings WHERE id = 1`
    )
    const row = result.rows[0] || {
      maths_daily_quota: 40,
      english_daily_quota: 25,
      mastery_threshold_pct: 80
    }
    res.json({
      mathsDailyQuota: row.maths_daily_quota,
      englishDailyQuota: row.english_daily_quota,
      masteryThresholdPct: row.mastery_threshold_pct
    })
  } catch (err) {
    console.error('Read staging settings error:', err)
    res.status(500).json({ error: 'Failed to load curriculum settings.' })
  }
})

// PUT /api/handwritten/settings - Admin updates daily quotas & mastery threshold
router.put('/settings', authenticateToken, async (req, res) => {
  try {
    const pool = getPool()
    const mathsDailyQuota = Math.max(5, Math.min(100, Number(req.body?.mathsDailyQuota) || 40))
    const englishDailyQuota = Math.max(5, Math.min(60, Number(req.body?.englishDailyQuota) || 25))
    const masteryThresholdPct = Math.max(60, Math.min(100, Number(req.body?.masteryThresholdPct) || 80))

    await pool.query(
      `INSERT INTO staging_curriculum_settings (id, maths_daily_quota, english_daily_quota, mastery_threshold_pct, updated_at)
       VALUES (1, $1, $2, $3, NOW())
       ON CONFLICT (id) DO UPDATE SET
         maths_daily_quota = EXCLUDED.maths_daily_quota,
         english_daily_quota = EXCLUDED.english_daily_quota,
         mastery_threshold_pct = EXCLUDED.mastery_threshold_pct,
         updated_at = NOW()`,
      [mathsDailyQuota, englishDailyQuota, masteryThresholdPct]
    )

    res.json({ mathsDailyQuota, englishDailyQuota, masteryThresholdPct })
  } catch (err) {
    console.error('Update staging settings error:', err)
    res.status(500).json({ error: 'Failed to update curriculum settings.' })
  }
})

// POST /api/handwritten/maths-submit - 100% local Maths evaluation + save full handwritten working sheet for Admin
router.post('/maths-submit', async (req, res) => {
  try {
    const {
      learnerId = 'admin_staging',
      learnerName = 'Admin Staging',
      chapterId = 'ch1-mental',
      chapterTitle = 'CE 13+ Maths Worksheet',
      pageNumber = 1,
      questions = [],
      sheetImage = null,
      isStaging = true
    } = req.body || {}

    if (!Array.isArray(questions) || questions.length === 0 || questions.length > 10) {
      return res.status(400).json({ error: 'Provide between 1 and 10 maths questions.' })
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

    const pool = getPool()
    await pool.query(
      `INSERT INTO handwritten_submissions
        (id, learner_id, learner_name, subject, stage_type, reference_id, title,
         auto_correct, auto_total, auto_percent, stitched_image_url, items_json, meta_json, is_staging)
       VALUES ($1,$2,$3,'maths','worksheet',$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        id,
        String(learnerId),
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

    res.json({
      submissionId: id,
      autoCorrect,
      autoTotal,
      autoPercent,
      stitchedImageUrl,
      items
    })
  } catch (err) {
    console.error('Handwritten maths submit error:', err)
    res.status(500).json({ error: 'Failed to save maths worksheet.' })
  }
})

// POST /api/handwritten/english-submit - Save stylus-written English vocab or comprehension sheet for Parent Review
router.post('/english-submit', async (req, res) => {
  try {
    const {
      learnerId = 'admin_staging',
      learnerName = 'Admin Staging',
      passageId,
      passageTitle,
      stageType = 'comprehension', // 'vocab' | 'comprehension'
      items = [],
      sheetImage = null,
      selfCheckedCount = null,
      isStaging = true
    } = req.body || {}

    if (!passageId || !passageTitle || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'passageId, passageTitle, and items are required.' })
    }

    const writtenCount = items.filter(i => Boolean(i.hasWorking)).length
    const autoTotal = items.length
    const autoCorrect = selfCheckedCount !== null ? Math.min(autoTotal, Math.max(0, Number(selfCheckedCount) || 0)) : writtenCount
    const autoPercent = autoTotal > 0 ? Math.round((autoCorrect / autoTotal) * 100) : 0

    const id = `hwe_${uuidv4().slice(0, 12)}`
    const stitchedImageUrl = saveBase64Png(sheetImage, id)
    const stageLabel = stageType === 'vocab' ? 'Listen & Write Vocabulary' : 'Handwritten Comprehension'

    const pool = getPool()
    await pool.query(
      `INSERT INTO handwritten_submissions
        (id, learner_id, learner_name, subject, stage_type, reference_id, title,
         auto_correct, auto_total, auto_percent, stitched_image_url, items_json, meta_json, is_staging)
       VALUES ($1,$2,$3,'english',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        id,
        String(learnerId),
        learnerName,
        stageType,
        passageId,
        `${passageTitle} — ${stageLabel}`,
        autoCorrect,
        autoTotal,
        autoPercent,
        stitchedImageUrl,
        JSON.stringify(items),
        JSON.stringify({ passageId, stageType, writtenCount }),
        Boolean(isStaging)
      ]
    )

    res.json({
      submissionId: id,
      stageType,
      writtenCount,
      autoTotal,
      stitchedImageUrl
    })
  } catch (err) {
    console.error('Handwritten english submit error:', err)
    res.status(500).json({ error: 'Failed to save handwritten English sheet.' })
  }
})

// GET /api/handwritten/redo - Fetch items sent back by Parent to Redo + parent-approved level statuses
router.get('/redo', async (req, res) => {
  try {
    const pool = getPool()
    const { subject } = req.query
    const params = []
    let where = `WHERE parent_status IN ('redo', 'approved')`
    if (subject === 'maths' || subject === 'english') {
      params.push(subject)
      where += ` AND subject = $${params.length}`
    }
    const result = await pool.query(
      `SELECT id, subject, stage_type, reference_id, title, parent_status, parent_score, parent_max_score,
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

    const cfg = settingsRes.rows[0] || { maths_daily_quota: 40, english_daily_quota: 25, mastery_threshold_pct: 80 }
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

// PATCH /api/handwritten/submissions/:id/review - Parent 1-click Approve / Reviewed / Send Back to Redo
router.patch('/submissions/:id/review', authenticateToken, async (req, res) => {
  try {
    const pool = getPool()
    const {
      parentStatus = 'approved', // 'approved' | 'reviewed' | 'redo' | 'pending'
      parentScore = null,
      parentMaxScore = null,
      parentNote = '',
      redoIds = []
    } = req.body || {}

    if (!['approved', 'reviewed', 'redo', 'pending'].includes(parentStatus)) {
      return res.status(400).json({ error: 'Invalid parentStatus.' })
    }

    const scoreNum = parentScore !== null && parentScore !== '' ? Number(parentScore) : null
    const maxNum = parentMaxScore !== null && parentMaxScore !== '' ? Number(parentMaxScore) : null
    const pct = scoreNum !== null && maxNum && maxNum > 0
      ? Math.round((scoreNum / maxNum) * 100)
      : (parentStatus === 'approved' ? 100 : null)

    const result = await pool.query(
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
      return res.status(404).json({ error: 'Submission not found.' })
    }

    res.json(result.rows[0])
  } catch (err) {
    console.error('Parent review update error:', err)
    res.status(500).json({ error: 'Failed to save parent review.' })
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
