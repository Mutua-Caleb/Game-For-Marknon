import { GoogleGenAI, Type } from '@google/genai'
import { getPool } from '../db.js'

let cachedClient = null

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim())
}

export function getGeminiConfig() {
  return {
    configured: isGeminiConfigured(),
    mathsModel: process.env.GEMINI_MATHS_MODEL || 'gemini-2.5-flash',
    englishModel: process.env.GEMINI_ENGLISH_MODEL || 'gemini-2.5-flash',
    dailyMaxCalls: Math.max(5, Number(process.env.GEMINI_DAILY_MAX_CALLS) || 60),
    thinkingBudget: process.env.GEMINI_THINKING_BUDGET !== undefined
      ? Number(process.env.GEMINI_THINKING_BUDGET)
      : 0
  }
}

function getClient() {
  if (!isGeminiConfigured()) {
    const err = new Error('GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your server .env file.')
    err.code = 'GEMINI_NOT_CONFIGURED'
    throw err
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() })
  }
  return cachedClient
}

export async function checkDailyCallQuota() {
  const pool = getPool()
  const { dailyMaxCalls } = getGeminiConfig()
  const res = await pool.query(
    `SELECT calls_count FROM ai_usage_daily WHERE usage_date = CURRENT_DATE`
  )
  const used = res.rows[0]?.calls_count || 0
  if (used >= dailyMaxCalls) {
    const err = new Error(`Daily Gemini marking quota reached (${used}/${dailyMaxCalls} calls today).`)
    err.code = 'DAILY_QUOTA_EXCEEDED'
    throw err
  }
  return { used, dailyMaxCalls }
}

export async function recordGeminiUsage({ promptTokens = 0, outputTokens = 0, subject = 'maths' }) {
  try {
    const pool = getPool()
    const mathsInc = subject === 'maths' ? 1 : 0
    const englishInc = subject === 'english' ? 1 : 0
    await pool.query(
      `INSERT INTO ai_usage_daily (usage_date, calls_count, prompt_tokens, output_tokens, maths_pages_marked, english_passages_marked, updated_at)
       VALUES (CURRENT_DATE, 1, $1, $2, $3, $4, NOW())
       ON CONFLICT (usage_date) DO UPDATE SET
         calls_count = ai_usage_daily.calls_count + 1,
         prompt_tokens = ai_usage_daily.prompt_tokens + EXCLUDED.prompt_tokens,
         output_tokens = ai_usage_daily.output_tokens + EXCLUDED.output_tokens,
         maths_pages_marked = ai_usage_daily.maths_pages_marked + EXCLUDED.maths_pages_marked,
         english_passages_marked = ai_usage_daily.english_passages_marked + EXCLUDED.english_passages_marked,
         updated_at = NOW()`,
      [promptTokens, outputTokens, mathsInc, englishInc]
    )
  } catch (err) {
    console.error('Failed to record Gemini daily usage:', err.message)
  }
}

function extractBase64FromDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/)
  if (!match) return null
  return { mimeType: match[1], data: match[2] }
}

const MATHS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    results: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          questionId: { type: Type.STRING },
          isReadable: { type: Type.BOOLEAN },
          methodMarks: { type: Type.NUMBER },
          accuracyMarks: { type: Type.NUMBER },
          marksAwarded: { type: Type.NUMBER },
          maxMarks: { type: Type.NUMBER },
          status: { type: Type.STRING },
          detectedWorkingSummary: { type: Type.STRING },
          feedback: { type: Type.STRING }
        },
        required: [
          'questionId',
          'isReadable',
          'methodMarks',
          'accuracyMarks',
          'marksAwarded',
          'maxMarks',
          'status',
          'detectedWorkingSummary',
          'feedback'
        ]
      }
    }
  },
  required: ['results']
}

const ENGLISH_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    overallComment: { type: Type.STRING },
    results: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          questionId: { type: Type.STRING },
          marksAwarded: { type: Type.NUMBER },
          maxMarks: { type: Type.NUMBER },
          strengths: { type: Type.STRING },
          missingPoints: { type: Type.STRING },
          feedback: { type: Type.STRING }
        },
        required: [
          'questionId',
          'marksAwarded',
          'maxMarks',
          'strengths',
          'missingPoints',
          'feedback'
        ]
      }
    }
  },
  required: ['overallComment', 'results']
}

/**
 * Mark a batch of multi-mark handwritten Maths questions in 1 Gemini Vision call.
 */
export async function markMathsBatchWithGemini({ questions, aiSheetImage }) {
  await checkDailyCallQuota()
  const client = getClient()
  const { mathsModel, thinkingBudget } = getGeminiConfig()

  const imagePart = extractBase64FromDataUrl(aiSheetImage)
  if (!imagePart) {
    throw new Error('Missing valid PNG image for Gemini Maths marking.')
  }

  const questionSpecs = questions.map((q, idx) => ({
    label: `Q${idx + 1}`,
    questionId: q.id,
    marks: q.marks,
    prompt: q.prompt,
    equation: q.equation || '',
    officialAnswer: q.answer,
    acceptedAnswers: q.acceptedAnswers || [q.answer],
    unit: q.unit || '',
    workedSteps: q.workedSteps || [],
    studentTypedFinalAnswer: q.typedAnswer || ''
  }))

  const systemInstruction = [
    'You are a warm, strict UK Common Entrance 13+ Mathematics teacher marking handwritten working.',
    'The attached image is a vertical strip containing labelled sections (Q1, Q2, ...) matching the JSON list.',
    'Award UK CE 13+ style method marks (methodMarks) and accuracy marks (accuracyMarks) so methodMarks + accuracyMarks = marksAwarded <= maxMarks.',
    'Rules:',
    '1. If valid mathematical method is clearly shown AND final answer is correct (either in handwriting or studentTypedFinalAnswer), award full marks (status: "full").',
    '2. Accept any mathematically valid alternative method even if it differs from workedSteps.',
    '3. If the method is sound but there is an arithmetic slip, award partial method marks (status: "partial") and pinpoint the exact step.',
    '4. If working is illegible/scribbled so steps cannot be verified, set isReadable: false, status: "unreadable", and kindly ask them to rewrite neatly.',
    '5. Keep detectedWorkingSummary to <= 15 words and feedback to 1–2 encouraging, specific sentences.'
  ].join('\n')

  const contents = [
    {
      role: 'user',
      parts: [
        {
          inlineData: {
            mimeType: imagePart.mimeType,
            data: imagePart.data
          }
        },
        {
          text: `Mark each question in this batch using the image above and mark schemes below:\n${JSON.stringify(questionSpecs)}`
        }
      ]
    }
  ]

  const config = {
    systemInstruction,
    temperature: 0.1,
    responseMimeType: 'application/json',
    responseSchema: MATHS_RESPONSE_SCHEMA
  }

  if (Number.isFinite(thinkingBudget) && thinkingBudget >= 0) {
    config.thinkingConfig = { thinkingBudget }
  }

  const response = await client.models.generateContent({
    model: mathsModel,
    contents,
    config
  })

  const rawText = response.text || '{}'
  const parsed = JSON.parse(rawText)
  const promptTokens = response.usageMetadata?.promptTokenCount || 0
  const outputTokens = response.usageMetadata?.candidatesTokenCount || 0

  await recordGeminiUsage({ promptTokens, outputTokens, subject: 'maths' })

  return {
    modelUsed: mathsModel,
    promptTokens,
    outputTokens,
    results: Array.isArray(parsed.results) ? parsed.results : []
  }
}

/**
 * Mark all typed comprehension answers for an English passage in 1 Gemini call.
 */
export async function markEnglishPassageWithGemini({ passageTitle, paragraphs, answers }) {
  await checkDailyCallQuota()
  const client = getClient()
  const { englishModel, thinkingBudget } = getGeminiConfig()

  const passageText = paragraphs
    .map((p, i) => `[P${i + 1}] ${p.heading}: ${p.text}`)
    .join('\n\n')

  const qaPayload = answers.map(a => ({
    questionId: a.questionId,
    skill: a.skill || 'Comprehension',
    question: a.question,
    maxMarks: a.maxMarks,
    markScheme: a.markScheme || [],
    studentAnswer: a.studentAnswer || ''
  }))

  const systemInstruction = [
    'You are a warm, encouraging UK Year 7–8 (age 12–13) English teacher marking typed reading comprehension answers on classic public-domain literature.',
    'Grade fairly against the passage and each question markScheme at an age 12–13 standard.',
    'Rules:',
    '1. Award whole or half marks (0 to maxMarks) based on clear understanding and textual clues — reward accurate own-words answers even if phrased differently from the markScheme.',
    '2. Do not penalise minor spelling or punctuation slips unless they obscure meaning.',
    '3. Keep strengths (<= 18 words), missingPoints (<= 22 words, or "None — full marks!" if full), and feedback (1–2 crisp, encouraging teacher sentences for a 12–13-year-old) concise to save tokens.',
    '4. Provide overallComment in 1–2 encouraging sentences summarising how the student did across the passage.'
  ].join('\n')

  const prompt = `PASSAGE: "${passageTitle}"\n\n${passageText}\n\nQUESTIONS & STUDENT ANSWERS:\n${JSON.stringify(qaPayload)}`

  const config = {
    systemInstruction,
    temperature: 0.15,
    responseMimeType: 'application/json',
    responseSchema: ENGLISH_RESPONSE_SCHEMA
  }

  if (Number.isFinite(thinkingBudget) && thinkingBudget >= 0) {
    config.thinkingConfig = { thinkingBudget }
  }

  const response = await client.models.generateContent({
    model: englishModel,
    contents: prompt,
    config
  })

  const rawText = response.text || '{}'
  const parsed = JSON.parse(rawText)
  const promptTokens = response.usageMetadata?.promptTokenCount || 0
  const outputTokens = response.usageMetadata?.candidatesTokenCount || 0

  await recordGeminiUsage({ promptTokens, outputTokens, subject: 'english' })

  return {
    modelUsed: englishModel,
    promptTokens,
    outputTokens,
    overallComment: parsed.overallComment || '',
    results: Array.isArray(parsed.results) ? parsed.results : []
  }
}
