import { useCallback, useEffect, useState } from 'react'
import { aiMarkingApi } from '../../utils/api'

function estimateUsdCost(promptTokens = 0, outputTokens = 0) {
  // Gemini 2.5 Flash indicative pricing (~$0.15 / 1M input, ~$0.60 / 1M output)
  const cost = (Number(promptTokens) / 1_000_000) * 0.15 + (Number(outputTokens) / 1_000_000) * 0.60
  return cost < 0.01 ? '< $0.01' : `$${cost.toFixed(3)}`
}

function formatDateTime(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch {
    return String(iso)
  }
}

function AiMarkedWorkView({ showNotification, onLaunchRoute }) {
  const [filter, setFilter] = useState('all') // 'all' | 'maths' | 'english'
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [data, setData] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [lightboxUrl, setLightboxUrl] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await aiMarkingApi.getSubmissions({
        subject: filter === 'all' ? undefined : filter,
        limit: 60
      })
      setData(res)
    } catch (err) {
      setError(err.message || 'Could not load AI marked submissions.')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    load()
  }, [load])

  const handleDelete = async (id) => {
    if (!confirm('Delete this saved worksheet/comprehension submission?')) return
    try {
      await aiMarkingApi.deleteSubmission(id)
      showNotification?.('Submission deleted')
      load()
    } catch (err) {
      showNotification?.(err.message || 'Delete failed', 'error')
    }
  }

  const usage = data?.usage30d || {}
  const config = data?.config || {}
  const submissions = data?.submissions || []

  return (
    <div className="adm-curriculum-wrap">
      {/* Gemini API Status & 30-Day Token Cost Card */}
      <section className="adm-card">
        <div className="adm-card-head">
          <div>
            <span className="adm-staging-pill">
              {config.configured ? 'Gemini Connected' : 'GEMINI_API_KEY Not Set Yet'}
            </span>
            <h2>AI Teacher Marking &amp; Handwritten Working Review</h2>
            <p className="adm-muted">
              Inspect every submitted Maths handwritten working sheet (including 1-mark mental maths graded locally at 0 AI tokens)
              and every English typed comprehension with Gemini&apos;s teacher feedback.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="adm-btn-secondary"
              onClick={() => onLaunchRoute?.('/staging/maths-worksheet')}
            >
              Open Maths Staging &rarr;
            </button>
            <button
              type="button"
              className="adm-btn-secondary"
              onClick={() => onLaunchRoute?.('/staging/english-studio')}
            >
              Open English Staging &rarr;
            </button>
            <button type="button" className="adm-btn-primary" onClick={load}>
              Refresh
            </button>
          </div>
        </div>

        <div className="adm-prototype-highlights" style={{ marginTop: '14px' }}>
          <div className="adm-proto-chip">
            <strong>30-Day Gemini Calls</strong>
            <span>{usage.total_calls_30d || 0} calls (Maths: {usage.maths_pages_30d || 0} pages · English: {usage.english_passages_30d || 0} passages)</span>
          </div>
          <div className="adm-proto-chip">
            <strong>30-Day Tokens Used</strong>
            <span>
              In: {Number(usage.total_prompt_tokens_30d || 0).toLocaleString()} · Out: {Number(usage.total_output_tokens_30d || 0).toLocaleString()}
            </span>
          </div>
          <div className="adm-proto-chip">
            <strong>Est. 30-Day Cost</strong>
            <span>{estimateUsdCost(usage.total_prompt_tokens_30d, usage.total_output_tokens_30d)} (Model: {config.mathsModel || 'gemini-2.5-flash'})</span>
          </div>
          <div className="adm-proto-chip">
            <strong>Daily Call Guardrail</strong>
            <span>Max {config.dailyMaxCalls || 60} Gemini calls/day · 1-mark mental maths = 0 tokens</span>
          </div>
        </div>

        {!config.configured && (
          <div style={{
            marginTop: '14px',
            padding: '12px 14px',
            borderRadius: '10px',
            background: '#fef3c7',
            border: '1px solid #f59e0b',
            color: '#92400e',
            fontSize: '0.86rem'
          }}>
            <strong>Setup note:</strong> Add <code>GEMINI_API_KEY=your_key_here</code> to <code>word-blaster/.env</code> (or your hosting environment variables) and restart the server to activate live Gemini Vision &amp; English grading. Even before adding the key, all handwritten workings and typed answers are still saved here for you to review.
          </div>
        )}
      </section>

      {/* Submissions Filter & List */}
      <section className="adm-card">
        <div className="adm-card-head" style={{ marginBottom: '14px' }}>
          <div>
            <h3>Submitted Worksheets &amp; Comprehensions ({submissions.length})</h3>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {[
              { id: 'all', label: 'All' },
              { id: 'maths', label: 'Maths Working Sheets' },
              { id: 'english', label: 'English Comprehensions' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                className={filter === tab.id ? 'adm-btn-primary' : 'adm-btn-secondary'}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading && <p className="adm-muted">Loading submitted work...</p>}
        {error && <p style={{ color: '#b91c1c', fontWeight: 600 }}>{error}</p>}

        {!loading && !error && submissions.length === 0 && (
          <p className="adm-muted">
            No submitted worksheets or English comprehensions yet. Launch either staging prototype above and submit a page to see handwritten working &amp; AI feedback appear here!
          </p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {submissions.map(sub => {
            const isOpen = expandedId === sub.id
            const results = Array.isArray(sub.results_json) ? sub.results_json : []
            const pct = sub.total_marks_possible > 0
              ? Math.round((sub.total_marks_awarded / sub.total_marks_possible) * 100)
              : 0

            return (
              <article
                key={sub.id}
                style={{
                  border: '1.5px solid #e2e8f0',
                  borderRadius: '14px',
                  padding: '16px 18px',
                  background: '#ffffff'
                }}
              >
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  flexWrap: 'wrap'
                }}>
                  <div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '4px' }}>
                      <span className="adm-staging-subject-pill">
                        {sub.subject === 'maths' ? 'Maths Working' : 'English Comprehension'}
                      </span>
                      <span className="adm-muted" style={{ fontSize: '0.8rem' }}>
                        {sub.learner_name} · {formatDateTime(sub.created_at)}
                      </span>
                      <span className="adm-muted" style={{ fontSize: '0.78rem' }}>
                        Model: <strong>{sub.model_used}</strong> · Tokens: {(sub.prompt_tokens || 0) + (sub.output_tokens || 0)}
                      </span>
                    </div>
                    <h4 style={{ margin: 0, fontSize: '1.02rem' }}>{sub.title}</h4>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <strong style={{
                      padding: '5px 12px',
                      borderRadius: '999px',
                      background: pct >= 80 ? '#dcfce7' : pct >= 50 ? '#fef3c7' : '#fee2e2',
                      color: pct >= 80 ? '#166534' : pct >= 50 ? '#92400e' : '#991b1b',
                      fontSize: '0.86rem'
                    }}>
                      {sub.total_marks_awarded} / {sub.total_marks_possible} ({pct}%)
                    </strong>
                    <button
                      type="button"
                      className="adm-btn-secondary"
                      onClick={() => setExpandedId(isOpen ? null : sub.id)}
                    >
                      {isOpen ? 'Hide Details' : 'Inspect Working & Feedback'}
                    </button>
                    <button
                      type="button"
                      className="adm-btn-secondary"
                      style={{ color: '#b91c1c' }}
                      onClick={() => handleDelete(sub.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {/* Full Handwritten Working Sheet Image (ALL 5 questions, including mental math!) */}
                    {sub.stitched_image_url && (
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <strong style={{ fontSize: '0.88rem' }}>
                            Handwritten Working Sheet (All Questions — Including 1-Mark Mental Maths)
                          </strong>
                          <button
                            type="button"
                            className="adm-btn-secondary"
                            onClick={() => setLightboxUrl(sub.stitched_image_url)}
                          >
                            Zoom Full Size
                          </button>
                        </div>
                        <img
                          src={sub.stitched_image_url}
                          alt={`Handwritten working for ${sub.title}`}
                          onClick={() => setLightboxUrl(sub.stitched_image_url)}
                          style={{
                            width: '100%',
                            maxHeight: '520px',
                            objectFit: 'contain',
                            border: '1.5px solid #cbd5e1',
                            borderRadius: '10px',
                            background: '#ffffff',
                            cursor: 'zoom-in'
                          }}
                        />
                      </div>
                    )}

                    {/* Per-Question Breakdown */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {results.map((r, idx) => (
                        <div
                          key={r.questionId || idx}
                          style={{
                            padding: '12px 14px',
                            borderRadius: '10px',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            fontSize: '0.86rem'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                            <strong>
                              Q{idx + 1}: {r.prompt || r.question}
                            </strong>
                            <span style={{ fontWeight: 700, color: '#0369a1' }}>
                              {r.marksAwarded}/{r.maxMarks} marks
                              {r.gradingSource ? ` · ${r.gradingSource === 'gemini' ? 'Gemini AI' : 'Local 0-token'}` : ''}
                            </span>
                          </div>

                          {sub.subject === 'maths' ? (
                            <>
                              <p style={{ margin: '4px 0' }}>
                                <strong>Typed answer:</strong> {r.typedAnswer || '(blank)'} &nbsp;|&nbsp;
                                <strong>Official answer:</strong> {r.officialAnswer}
                              </p>
                              {r.detectedWorkingSummary && (
                                <p style={{ margin: '4px 0', color: '#475569' }}>
                                  <strong>Working note:</strong> {r.detectedWorkingSummary}
                                </p>
                              )}
                              {r.feedback && <p style={{ margin: '4px 0', color: '#0f172a' }}>{r.feedback}</p>}
                            </>
                          ) : (
                            <>
                              <p style={{ margin: '4px 0', padding: '8px 10px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <strong>Student Answer:</strong> {r.studentAnswer || '(blank)'}
                              </p>
                              {r.strengths && <p style={{ margin: '4px 0', color: '#166534' }}><strong>Strengths:</strong> {r.strengths}</p>}
                              {r.missingPoints && <p style={{ margin: '4px 0', color: '#92400e' }}><strong>Missing / Tip:</strong> {r.missingPoints}</p>}
                              {r.feedback && <p style={{ margin: '4px 0', color: '#0f172a' }}>{r.feedback}</p>}
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </section>

      {/* Full-size Image Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(15, 23, 42, 0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            cursor: 'zoom-out'
          }}
        >
          <img
            src={lightboxUrl}
            alt="Full-size handwritten working"
            style={{
              maxWidth: '95vw',
              maxHeight: '92vh',
              borderRadius: '12px',
              background: '#ffffff',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)'
            }}
          />
        </div>
      )}
    </div>
  )
}

export default AiMarkedWorkView
