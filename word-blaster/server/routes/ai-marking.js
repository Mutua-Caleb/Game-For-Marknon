import { Router } from 'express'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { v4 as uuidv4 } from 'uuid'
import { getPool } from '../db.js'
import { authenticateToken } from '../middleware/auth.js'
import {
  getGeminiConfig,
  isGeminiConfigured,
  markEnglishPassageWithGemini,
  markMathsBatchWithGemini
} from '../utils/geminiClient.js'

const router = Router()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const AI_WORK_DIR = path.join(__dirname, '..', 'uploads', 'ai-work')

function ensureWorkDir() {
  if (!fs.existsSync(AI_WORK_DIR)) {
    fs.mkdirSync(AI_WORK_DIR, { recursive: true })
  }
}

function saveBase64Png(dataUrl, submissionId) {
  if (!dataUrl || typeof dataUrl !== 'string') return null
  const match = dataUrl.match(/^data:image\/png;base64,(.+)$/)
  if (!match) return null
  ensureWorkDir()
  const fileName = `${submissionId}.png`
  const filePath = path.join(AI_WORK_DIR, fileName)
  fs.writeFileSync(filePath, Buffer.from(match[1], 'base64'))
  return `/api/uploads/ai-work/${fileName}`
}

/**
 * Local deterministic maths answer checker (mirrors client isMathsAnswerCorrect)
 * Used for 0-token local grading of 1-mark / mental maths and blank-working answers.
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

function parseSimpleNumeric(str) {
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

function checkLocalMathsAnswer(given, question) {
  const cleanGiven = normalizeMathsStr(given)
  if (!cleanGiven) return false

  const candidates = [question.answer, ...(question.acceptedAnswers || [])].filter(Boolean)
  for (const cand of candidates) {
    const cleanCand = normalizeMathsStr(cand)
    if (cleanGiven === cleanCand) return true

    const numGiven = parseSimpleNumeric(cleanGiven)
    const numCand = parseSimpleNumeric(cleanCand)
    if (numGiven !== null && numCand !== null && Math.abs(numGiven - numCand) <= 1e-4) {
      return true
    }
  }
  return false
}

function buildHash(obj) {
  return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex')
}

// GET /api/ai/status - Public/admin check for Gemini readiness (no secrets leaked)
router.get('/status', async (req, res) => {
  try {
    const pool = getPool()
    const cfg = getGeminiConfig()
    const today = await pool.query(
      `SELECT calls_count, prompt_tokens, output_tokens, maths_pages_marked, english_passages_marked
       FROM ai_usage_daily WHERE usage_date = CURRENT_DATE`
    )
    res.json({
      configured: cfg.configured,
      mathsModel: cfg.mathsModel,
      englishModel: cfg.englishModel,
      dailyMaxCalls: cfg.dailyMaxCalls,
      today: today.rows[0] || {
        calls_count: 0,
        prompt_tokens: 0,
        output_tokens: 0,
        maths_pages_marked: 0,
        english_passages_marked: 0
      }
    })
  } catch (err) {
    console.error('AI status error:', err)
    res.status(500).json({ error: 'Failed to read AI status.' })
  }
})

// POST /api/ai/mark-maths - Hybrid local (0-token mental/1-mark) + batched Gemini Vision (multi-mark)
router.post('/mark-maths', async (req, res) => {
  try {
    const {
      learnerId = 'admin_staging',
      learnerName = 'Admin Staging',
      chapterId = 'curriculum',
      chapterTitle = 'CE 13+ Maths Worksheet',
      pageNumber = 1,
      isStaging = true,
      questions = [],
      adminSheetImage = null,
      aiSheetImage = null
    } = req.body || {}

    if (!Array.isArray(questions) || questions.length === 0 || questions.length > 8) {
      return res.status(400).json({ error: 'Provide between 1 and 8 maths questions per worksheet page.' })
    }

    const pool = getPool()
    const submissionHash = buildHash({
      subject: 'maths',
      learnerId,
      chapterId,
      pageNumber,
      questions: questions.map(q => ({
        id: q.id,
        typedAnswer: (q.typedAnswer || '').trim(),
        strokeDigest: q.strokeDigest || ''
      }))
    })

    // Return cached grading on duplicate submission (0 tokens!)
    const cached = await pool.query(
      `SELECT * FROM ai_marking_submissions WHERE submission_hash = $1 LIMIT 1`,
      [submissionHash]
    )
    if (cached.rows.length > 0) {
      const row = cached.rows[0]
      return res.json({
        submissionId: row.id,
        cached: true,
        modelUsed: row.model_used,
        totalMarksAwarded: row.total_marks_awarded,
        totalMarksPossible: row.total_marks_possible,
        promptTokens: 0,
        outputTokens: 0,
        aiCallsUsed: 0,
        stitchedImageUrl: row.stitched_image_url,
        results: row.results_json
      })
    }

    // Partition questions:
    // 1. Mental / 1-mark questions -> ALWAYS graded locally (0 AI tokens), working still saved in adminSheetImage!
    // 2. Multi-mark questions WITH strokes -> batched into 1 Gemini Vision call
    // 3. Multi-mark questions WITHOUT strokes -> graded locally (0 AI tokens)
    const localResultsById = new Map()
    const aiQueue = []

    for (const q of questions) {
      const maxMarks = Number(q.marks) || 1
      const isMentalOrOneMark = maxMarks <= 1 || q.isMentalLocal === true
      const hasStrokes = Boolean(q.hasStrokes)
      const typedCorrect = checkLocalMathsAnswer(q.typedAnswer, q)

      if (isMentalOrOneMark) {
        localResultsById.set(q.id, {
          questionId: q.id,
          prompt: q.prompt,
          section: q.section || '',
          officialAnswer: q.answer,
          typedAnswer: q.typedAnswer || '',
          gradingSource: 'local-mental',
          isReadable: true,
          methodMarks: 0,
          accuracyMarks: typedCorrect ? maxMarks : 0,
          marksAwarded: typedCorrect ? maxMarks : 0,
          maxMarks,
          status: typedCorrect ? 'full' : 'wrong',
          detectedWorkingSummary: hasStrokes
            ? 'Handwritten working saved for Admin review (mental question marked locally — 0 AI tokens).'
            : 'No written working drawn (marked locally — 0 AI tokens).',
          feedback: typedCorrect
            ? `Correct! Full ${maxMarks}/${maxMarks} mark awarded locally.`
            : `Not quite — the correct answer is ${q.answer}${q.unit ? ` ${q.unit}` : ''}. Review the worked steps below.`
        })
      } else if (!hasStrokes) {
        // Multi-mark question without handwritten working -> 0 tokens
        const awarded = typedCorrect ? 1 : 0
        localResultsById.set(q.id, {
          questionId: q.id,
          prompt: q.prompt,
          section: q.section || '',
          officialAnswer: q.answer,
          typedAnswer: q.typedAnswer || '',
          gradingSource: 'local-no-working',
          isReadable: true,
          methodMarks: 0,
          accuracyMarks: awarded,
          marksAwarded: awarded,
          maxMarks,
          status: typedCorrect ? 'partial' : 'wrong',
          detectedWorkingSummary: 'No handwritten working shown on the pad.',
          feedback: typedCorrect
            ? `Right answer (${q.answer}), so 1 accuracy mark awarded, but 0 method marks — show your steps on the pad for full ${maxMarks}/${maxMarks} marks!`
            : `No working was shown and the answer was incorrect. Use the pad to show each step — the answer is ${q.answer}${q.unit ? ` ${q.unit}` : ''}.`
        })
      } else {
        aiQueue.push(q)
      }
    }

    let modelUsed = 'local'
    let promptTokens = 0
    let outputTokens = 0
    let aiCallsUsed = 0
    let geminiNotice = null

    if (aiQueue.length > 0) {
      if (isGeminiConfigured() && aiSheetImage) {
        const aiResp = await markMathsBatchWithGemini({
          questions: aiQueue,
          aiSheetImage
        })
        modelUsed = aiResp.modelUsed
        promptTokens = aiResp.promptTokens
        outputTokens = aiResp.outputTokens
        aiCallsUsed = 1

        const aiMap = new Map(aiResp.results.map(r => [r.questionId, r]))
        for (const q of aiQueue) {
          const maxMarks = Number(q.marks) || 2
          const aiItem = aiMap.get(q.id)
          if (aiItem) {
            const clampedAwarded = Math.max(0, Math.min(maxMarks, Number(aiItem.marksAwarded) || 0))
            localResultsById.set(q.id, {
              questionId: q.id,
              prompt: q.prompt,
              section: q.section || '',
              officialAnswer: q.answer,
              typedAnswer: q.typedAnswer || '',
              gradingSource: 'gemini',
              isReadable: aiItem.isReadable !== false,
              methodMarks: Math.max(0, Number(aiItem.methodMarks) || 0),
              accuracyMarks: Math.max(0, Number(aiItem.accuracyMarks) || 0),
              marksAwarded: clampedAwarded,
              maxMarks,
              status: aiItem.status || (clampedAwarded >= maxMarks ? 'full' : clampedAwarded > 0 ? 'partial' : 'wrong'),
              detectedWorkingSummary: aiItem.detectedWorkingSummary || '',
              feedback: aiItem.feedback || ''
            })
          } else {
            // Fallback if model omitted an item
            const typedCorrect = checkLocalMathsAnswer(q.typedAnswer, q)
            localResultsById.set(q.id, {
              questionId: q.id,
              prompt: q.prompt,
              section: q.section || '',
              officialAnswer: q.answer,
              typedAnswer: q.typedAnswer || '',
              gradingSource: 'local-fallback',
              isReadable: true,
              methodMarks: typedCorrect ? maxMarks - 1 : 0,
              accuracyMarks: typedCorrect ? 1 : 0,
              marksAwarded: typedCorrect ? maxMarks : 0,
              maxMarks,
              status: typedCorrect ? 'full' : 'wrong',
              detectedWorkingSummary: 'Working saved for Admin review.',
              feedback: typedCorrect
                ? 'Correct final answer — working saved for teacher review.'
                : `Check your steps — expected ${q.answer}.`
            })
          }
        }
      } else {
        // Graceful fallback when GEMINI_API_KEY is not set yet on server
        geminiNotice = 'GEMINI_API_KEY is not set on the server yet. Final answers were checked locally and all handwritten working was saved for Admin review.'
        for (const q of aiQueue) {
          const maxMarks = Number(q.marks) || 2
          const typedCorrect = checkLocalMathsAnswer(q.typedAnswer, q)
          localResultsById.set(q.id, {
            questionId: q.id,
            prompt: q.prompt,
            section: q.section || '',
            officialAnswer: q.answer,
            typedAnswer: q.typedAnswer || '',
            gradingSource: 'local-awaiting-key',
            isReadable: true,
            methodMarks: typedCorrect ? Math.max(0, maxMarks - 1) : 0,
            accuracyMarks: typedCorrect ? 1 : 0,
            marksAwarded: typedCorrect ? maxMarks : 0,
            maxMarks,
            status: typedCorrect ? 'full' : 'wrong',
            detectedWorkingSummary: 'Working saved for Admin review (add GEMINI_API_KEY in server .env to enable AI working review).',
            feedback: typedCorrect
              ? 'Final answer matches! Working saved for Admin review (enable GEMINI_API_KEY for AI step-by-step feedback).'
              : `Final answer did not match (${q.answer}). Working saved for Admin review.`
          })
        }
      }
    }

    // Preserve exact question order
    const orderedResults = questions.map(q => localResultsById.get(q.id))
    const totalMarksAwarded = orderedResults.reduce((s, r) => s + (r?.marksAwarded || 0), 0)
    const totalMarksPossible = orderedResults.reduce((s, r) => s + (r?.maxMarks || 0), 0)

    const submissionId = `aim_${uuidv4().slice(0, 12)}`
    const stitchedImageUrl = saveBase64Png(adminSheetImage, submissionId)

    await pool.query(
      `INSERT INTO ai_marking_submissions
        (id, learner_id, learner_name, subject, reference_id, title, submission_hash,
         model_used, total_marks_awarded, total_marks_possible, prompt_tokens, output_tokens,
         ai_calls_used, stitched_image_url, results_json, meta_json, is_staging)
       VALUES ($1,$2,$3,'maths',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [
        submissionId,
        String(learnerId),
        learnerName,
        `${chapterId}:p${pageNumber}`,
        `${chapterTitle} — Page ${pageNumber}`,
        submissionHash,
        modelUsed,
        totalMarksAwarded,
        totalMarksPossible,
        promptTokens,
        outputTokens,
        aiCallsUsed,
        stitchedImageUrl,
        JSON.stringify(orderedResults),
        JSON.stringify({ chapterId, pageNumber, questionCount: questions.length, aiMarkedCount: aiQueue.length }),
        Boolean(isStaging)
      ]
    )

    res.json({
      submissionId,
      cached: false,
      modelUsed,
      geminiNotice,
      totalMarksAwarded,
      totalMarksPossible,
      promptTokens,
      outputTokens,
      aiCallsUsed,
      stitchedImageUrl,
      results: orderedResults
    })
  } catch (err) {
    console.error('Mark maths error:', err)
    const status = err.code === 'DAILY_QUOTA_EXCEEDED' ? 429 : 500
    res.status(status).json({ error: err.message || 'Failed to mark maths worksheet.' })
  }
})

// POST /api/ai/mark-english - Batched 1-call Gemini marking for all typed comprehension answers
router.post('/mark-english', async (req, res) => {
  try {
    const {
      learnerId = 'admin_staging',
      learnerName = 'Admin Staging',
      passageId,
      passageTitle,
      paragraphs = [],
      answers = [],
      isStaging = true
    } = req.body || {}

    if (!passageId || !passageTitle || !Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ error: 'passageId, passageTitle, and answers are required.' })
    }

    const pool = getPool()
    const submissionHash = buildHash({
      subject: 'english',
      learnerId,
      passageId,
      answers: answers.map(a => ({ id: a.questionId, text: (a.studentAnswer || '').trim() }))
    })

    const cached = await pool.query(
      `SELECT * FROM ai_marking_submissions WHERE submission_hash = $1 LIMIT 1`,
      [submissionHash]
    )
    if (cached.rows.length > 0) {
      const row = cached.rows[0]
      return res.json({
        submissionId: row.id,
        cached: true,
        modelUsed: row.model_used,
        overallComment: row.meta_json?.overallComment || '',
        totalMarksAwarded: row.total_marks_awarded,
        totalMarksPossible: row.total_marks_possible,
        promptTokens: 0,
        outputTokens: 0,
        aiCallsUsed: 0,
        results: row.results_json
      })
    }

    const nonEmpty = answers.filter(a => (a.studentAnswer || '').trim().length >= 3)
    let modelUsed = 'local'
    let promptTokens = 0
    let outputTokens = 0
    let aiCallsUsed = 0
    let overallComment = ''
    let geminiNotice = null
    const aiMap = new Map()

    if (nonEmpty.length > 0) {
      if (isGeminiConfigured()) {
        const aiResp = await markEnglishPassageWithGemini({
          passageTitle,
          paragraphs,
          answers: nonEmpty
        })
        modelUsed = aiResp.modelUsed
        promptTokens = aiResp.promptTokens
        outputTokens = aiResp.outputTokens
        aiCallsUsed = 1
        overallComment = aiResp.overallComment || ''
        for (const r of aiResp.results) {
          aiMap.set(r.questionId, r)
        }
      } else {
        geminiNotice = 'GEMINI_API_KEY is not set on the server yet. Your typed answers were saved for Admin review — add GEMINI_API_KEY to server .env to enable instant AI teacher marking.'
        overallComment = 'Answers saved! Add GEMINI_API_KEY on the server to unlock instant Gemini teacher feedback.'
      }
    } else {
      overallComment = 'No answers were typed yet — try answering each question using evidence from the passage!'
    }

    const finalResults = answers.map(a => {
      const maxMarks = Number(a.maxMarks) || 2
      const typed = (a.studentAnswer || '').trim()
      if (typed.length < 3) {
        return {
          questionId: a.questionId,
          question: a.question,
          skill: a.skill || 'Comprehension',
          studentAnswer: typed,
          modelAnswer: a.modelAnswer || '',
          marksAwarded: 0,
          maxMarks,
          strengths: 'Not attempted yet.',
          missingPoints: 'Write a full sentence answering the question using clues from the passage.',
          feedback: 'Leave no question blank — even one clear point earns marks!'
        }
      }

      const aiItem = aiMap.get(a.questionId)
      if (aiItem) {
        const clamped = Math.max(0, Math.min(maxMarks, Number(aiItem.marksAwarded) || 0))
        return {
          questionId: a.questionId,
          question: a.question,
          skill: a.skill || 'Comprehension',
          studentAnswer: typed,
          modelAnswer: a.modelAnswer || '',
          marksAwarded: clamped,
          maxMarks,
          strengths: aiItem.strengths || '',
          missingPoints: aiItem.missingPoints || '',
          feedback: aiItem.feedback || ''
        }
      }

      return {
        questionId: a.questionId,
        question: a.question,
        skill: a.skill || 'Comprehension',
        studentAnswer: typed,
        modelAnswer: a.modelAnswer || '',
        marksAwarded: 0,
        maxMarks,
        strengths: 'Answer saved for review.',
        missingPoints: 'Awaiting Gemini API key configuration.',
        feedback: 'Compare your answer against the model answer below.'
      }
    })

    const totalMarksAwarded = finalResults.reduce((s, r) => s + r.marksAwarded, 0)
    const totalMarksPossible = finalResults.reduce((s, r) => s + r.maxMarks, 0)
    const submissionId = `aie_${uuidv4().slice(0, 12)}`

    await pool.query(
      `INSERT INTO ai_marking_submissions
        (id, learner_id, learner_name, subject, reference_id, title, submission_hash,
         model_used, total_marks_awarded, total_marks_possible, prompt_tokens, output_tokens,
         ai_calls_used, stitched_image_url, results_json, meta_json, is_staging)
       VALUES ($1,$2,$3,'english',$4,$5,$6,$7,$8,$9,$10,$11,$12,NULL,$13,$14,$15)`,
      [
        submissionId,
        String(learnerId),
        learnerName,
        passageId,
        passageTitle,
        submissionHash,
        modelUsed,
        totalMarksAwarded,
        totalMarksPossible,
        promptTokens,
        outputTokens,
        aiCallsUsed,
        JSON.stringify(finalResults),
        JSON.stringify({ passageId, overallComment, questionCount: answers.length }),
        Boolean(isStaging)
      ]
    )

    res.json({
      submissionId,
      cached: false,
      modelUsed,
      geminiNotice,
      overallComment,
      totalMarksAwarded,
      totalMarksPossible,
      promptTokens,
      outputTokens,
      aiCallsUsed,
      results: finalResults
    })
  } catch (err) {
    console.error('Mark english error:', err)
    const status = err.code === 'DAILY_QUOTA_EXCEEDED' ? 429 : 500
    res.status(status).json({ error: err.message || 'Failed to mark English comprehension.' })
  }
})

// GET /api/ai/submissions - Admin review of handwritten Maths working, English answers & Gemini token usage
router.get('/submissions', authenticateToken, async (req, res) => {
  try {
    const pool = getPool()
    const { subject, limit = 50 } = req.query
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50))

    let query = `SELECT * FROM ai_marking_submissions`
    const params = []
    if (subject === 'maths' || subject === 'english') {
      query += ` WHERE subject = $1`
      params.push(subject)
    }
    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1}`
    params.push(safeLimit)

    const [subsRes, usageRes, totalsRes] = await Promise.all([
      pool.query(query, params),
      pool.query(
        `SELECT usage_date, calls_count, prompt_tokens, output_tokens, maths_pages_marked, english_passages_marked
         FROM ai_usage_daily
         WHERE usage_date >= CURRENT_DATE - INTERVAL '30 days'
         ORDER BY usage_date DESC`
      ),
      pool.query(
        `SELECT
           COALESCE(SUM(calls_count), 0)::int AS total_calls_30d,
           COALESCE(SUM(prompt_tokens), 0)::bigint AS total_prompt_tokens_30d,
           COALESCE(SUM(output_tokens), 0)::bigint AS total_output_tokens_30d,
           COALESCE(SUM(maths_pages_marked), 0)::int AS maths_pages_30d,
           COALESCE(SUM(english_passages_marked), 0)::int AS english_passages_30d
         FROM ai_usage_daily
         WHERE usage_date >= CURRENT_DATE - INTERVAL '30 days'`
      )
    ])

    res.json({
      config: getGeminiConfig(),
      usage30d: totalsRes.rows[0],
      dailyUsage: usageRes.rows,
      submissions: subsRes.rows
    })
  } catch (err) {
    console.error('Fetch AI submissions error:', err)
    res.status(500).json({ error: 'Failed to load AI marked submissions.' })
  }
})

// DELETE /api/ai/submissions/:id - Admin cleanup
router.delete('/submissions/:id', authenticateToken, async (req, res) => {
  try {
    const pool = getPool()
    const existing = await pool.query(
      `DELETE FROM ai_marking_submissions WHERE id = $1 RETURNING stitched_image_url`,
      [req.params.id]
    )
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Submission not found.' })
    }
    const imgUrl = existing.rows[0].stitched_image_url
    if (imgUrl && imgUrl.startsWith('/api/uploads/ai-work/')) {
      const filePath = path.join(AI_WORK_DIR, path.basename(imgUrl))
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    }
    res.json({ deleted: true })
  } catch (err) {
    console.error('Delete AI submission error:', err)
    res.status(500).json({ error: 'Failed to delete submission.' })
  }
})

export default router
