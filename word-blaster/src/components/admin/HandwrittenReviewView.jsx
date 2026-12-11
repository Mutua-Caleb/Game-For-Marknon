import { useCallback, useEffect, useState } from 'react'
import { handwrittenApi } from '../../utils/api'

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

function getStatusBadge(status) {
  if (status === 'approved') return { label: '✓ Approved', bg: '#dcfce7', color: '#15803d' }
  if (status === 'redo') return { label: '↺ Sent to Redo', bg: '#fef3c7', color: '#b45309' }
  if (status === 'reviewed') return { label: '◐ Needs Practice', bg: '#e0f2fe', color: '#0369a1' }
  return { label: '● Pending Review', bg: '#fee2e2', color: '#b91c1c' }
}

function getSubjectBadge(sub) {
  if (sub.subject === 'maths') return { label: 'Maths Working', bg: '#dbeafe', color: '#1d4ed8' }
  if (sub.stage_type === 'vocab') return { label: 'English · Audio Vocab', bg: '#f3e8ff', color: '#7e22ce' }
  return { label: 'English · Comprehension', bg: '#dcfce7', color: '#15803d' }
}

function HandwrittenReviewView({ showNotification, onLaunchRoute }) {
  const [filterMode, setFilterMode] = useState('pending') // 'pending' | 'all' | 'maths' | 'english' | 'redo'
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [data, setData] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [lightboxUrl, setLightboxUrl] = useState(null)

  // Curriculum settings editor state
  const [mathsQuota, setMathsQuota] = useState(40)
  const [englishQuota, setEnglishQuota] = useState(25)
  const [masteryPct, setMasteryPct] = useState(80)
  const [savingSettings, setSavingSettings] = useState(false)

  // Per-submission review draft state
  const [draftNotes, setDraftNotes] = useState({})
  const [draftScores, setDraftScores] = useState({})
  const [draftRedoIds, setDraftRedoIds] = useState({})
  const [busyReviewId, setBusyReviewId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { limit: 80 }
      if (filterMode === 'pending') params.status = 'pending'
      else if (filterMode === 'redo') params.status = 'redo'
      else if (filterMode === 'maths' || filterMode === 'english') params.subject = filterMode

      const res = await handwrittenApi.getSubmissions(params)
      setData(res)
      if (res?.settings) {
        setMathsQuota(res.settings.mathsDailyQuota ?? 40)
        setEnglishQuota(res.settings.englishDailyQuota ?? 25)
        setMasteryPct(res.settings.masteryThresholdPct ?? 80)
      }
      if (res?.submissions?.length > 0 && !expandedId) {
        setExpandedId(res.submissions[0].id)
      }
    } catch (err) {
      setError(err.message || 'Could not load handwritten submissions.')
    } finally {
      setLoading(false)
    }
  }, [filterMode, expandedId])

  useEffect(() => {
    load()
  }, [load])

  const handleSaveSettings = async (e) => {
    e.preventDefault()
    setSavingSettings(true)
    try {
      const updated = await handwrittenApi.updateSettings({
        mathsDailyQuota: Number(mathsQuota),
        englishDailyQuota: Number(englishQuota),
        masteryThresholdPct: Number(masteryPct)
      })
      setMathsQuota(updated.mathsDailyQuota)
      setEnglishQuota(updated.englishDailyQuota)
      setMasteryPct(updated.masteryThresholdPct)
      showNotification?.(`Saved! Quotas: ${updated.mathsDailyQuota} Maths / ${updated.englishDailyQuota} English · Mastery lock-out: ${updated.masteryThresholdPct}%`)
    } catch (err) {
      showNotification?.(err.message || 'Failed to save settings', 'error')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleReviewAction = async (sub, parentStatus) => {
    setBusyReviewId(sub.id)
    try {
      const items = Array.isArray(sub.items_json) ? sub.items_json : []
      const defaultMax = sub.auto_total || items.length || 5
      const rawScore = draftScores[sub.id]
      const parsedScore = rawScore !== undefined && rawScore !== ''
        ? Number(rawScore)
        : (parentStatus === 'approved' ? defaultMax : sub.auto_correct)

      const note = draftNotes[sub.id] !== undefined ? draftNotes[sub.id] : (sub.parent_note || '')
      const selectedRedoIds = parentStatus === 'redo'
        ? (draftRedoIds[sub.id] || items.filter(i => i.isCorrect === false).map(i => i.questionId || i.id).filter(Boolean))
        : []

      await handwrittenApi.reviewSubmission(sub.id, {
        parentStatus,
        parentScore: parsedScore,
        parentMaxScore: defaultMax,
        parentNote: note,
        redoIds: selectedRedoIds
      })

      const labelMap = {
        approved: 'Approved — level progress credited',
        reviewed: 'Marked as Reviewed (Needs Practice)',
        redo: 'Sent Back to Redo on staging page'
      }
      showNotification?.(labelMap[parentStatus] || 'Review saved')
      load()
    } catch (err) {
      showNotification?.(err.message || 'Could not save review', 'error')
    } finally {
      setBusyReviewId(null)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this handwritten submission and its saved image?')) return
    try {
      await handwrittenApi.deleteSubmission(id)
      showNotification?.('Submission deleted')
      if (expandedId === id) setExpandedId(null)
      load()
    } catch (err) {
      showNotification?.(err.message || 'Delete failed', 'error')
    }
  }

  const toggleRedoQuestionId = (subId, qId) => {
    setDraftRedoIds(prev => {
      const current = new Set(prev[subId] || [])
      if (current.has(qId)) current.delete(qId)
      else current.add(qId)
      return { ...prev, [subId]: Array.from(current) }
    })
  }

  const counts = data?.counts || {}
  const submissions = data?.submissions || []

  return (
    <div className="adm-curriculum-wrap">
      {/* Header + Daily Quotas & 80% Mastery Lock-Out Controls */}
      <section className="adm-card">
        <div className="adm-card-head">
          <div>
            <span className="adm-staging-pill">Digital-Analog Review Hub · Zero AI · $0/Month</span>
            <h2>Handwritten Work Review &amp; Curriculum Controls</h2>
            <p className="adm-muted">
              Inspect every stitched Maths working sheet (including mental maths) and every stylus-written English Vocab &amp; Comprehension sheet.
              Approve completed work or send items back to Redo in 1 click.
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
              Refresh Queue
            </button>
          </div>
        </div>

        {/* Summary KPI Chips */}
        <div className="adm-prototype-highlights" style={{ marginTop: '14px' }}>
          <div className="adm-proto-chip">
            <strong>Needs Parent Review</strong>
            <span>{counts.pending_count || 0} pending handwritten sheet{Number(counts.pending_count) === 1 ? '' : 's'}</span>
          </div>
          <div className="adm-proto-chip">
            <strong>Approved Sheets</strong>
            <span>{counts.approved_count || 0} approved · {counts.redo_count || 0} sent back to Redo</span>
          </div>
          <div className="adm-proto-chip">
            <strong>Submitted Today</strong>
            <span>Maths: {counts.maths_sheets_today || 0} sheets · English: {counts.english_sheets_today || 0} sheets</span>
          </div>
          <div className="adm-proto-chip">
            <strong>Active Curriculum Rule</strong>
            <span>Close &amp; lock mastered chapters at {masteryPct}% → auto-unlock next level</span>
          </div>
        </div>

        {/* Editable Daily Quotas & Mastery Lock-Out Bar */}
        <form
          onSubmit={handleSaveSettings}
          style={{
            marginTop: '16px',
            padding: '14px 16px',
            borderRadius: '12px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'flex-end',
            gap: '14px',
            flexWrap: 'wrap'
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
            Maths Daily Quota (Qs/day)
            <input
              type="number"
              min={5}
              max={100}
              value={mathsQuota}
              onChange={(e) => setMathsQuota(e.target.value)}
              style={{ width: '120px', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
            English Daily Quota (Items/day)
            <input
              type="number"
              min={5}
              max={60}
              value={englishQuota}
              onChange={(e) => setEnglishQuota(e.target.value)}
              style={{ width: '120px', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
            Mastery Lock-Out Bar (%)
            <input
              type="number"
              min={60}
              max={100}
              value={masteryPct}
              onChange={(e) => setMasteryPct(e.target.value)}
              style={{ width: '120px', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }}
            />
          </label>

          <button type="submit" className="adm-btn-primary" disabled={savingSettings}>
            {savingSettings ? 'Saving...' : 'Save Quotas & Mastery Rule'}
          </button>
        </form>
      </section>

      {/* Filter Bar & Review Queue */}
      <section className="adm-card">
        <div className="adm-card-head" style={{ marginBottom: '14px' }}>
          <h3>Handwritten Sheets ({submissions.length})</h3>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'pending', label: `Needs Review (${counts.pending_count || 0})` },
              { id: 'all', label: 'All Sheets' },
              { id: 'maths', label: 'Maths Working' },
              { id: 'english', label: 'English Stylus Work' },
              { id: 'redo', label: `Sent to Redo (${counts.redo_count || 0})` }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                className={filterMode === tab.id ? 'adm-btn-primary' : 'adm-btn-secondary'}
                onClick={() => {
                  setExpandedId(null)
                  setFilterMode(tab.id)
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div style={{ padding: '12px', borderRadius: '10px', background: '#fef2f2', color: '#991b1b', fontWeight: 600 }}>
            {error}
          </div>
        )}

        {loading ? (
          <p className="adm-muted">Loading handwritten sheets...</p>
        ) : submissions.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
            No handwritten sheets in this view yet. Launch <strong>Maths Staging</strong> or <strong>English Staging</strong> to test writing with your stylus pad!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {submissions.map((sub) => {
              const isOpen = expandedId === sub.id
              const items = Array.isArray(sub.items_json) ? sub.items_json : []
              const statusBadge = getStatusBadge(sub.parent_status)
              const subjBadge = getSubjectBadge(sub)
              const noteVal = draftNotes[sub.id] !== undefined ? draftNotes[sub.id] : (sub.parent_note || '')
              const scoreVal = draftScores[sub.id] !== undefined
                ? draftScores[sub.id]
                : (sub.parent_score !== null && sub.parent_score !== undefined ? sub.parent_score : sub.auto_correct)
              const selectedRedoSet = new Set(draftRedoIds[sub.id] || sub.redo_ids_json || [])

              return (
                <article
                  key={sub.id}
                  style={{
                    border: '1.5px solid #e2e8f0',
                    borderRadius: '14px',
                    background: '#ffffff',
                    overflow: 'hidden'
                  }}
                >
                  {/* Summary Row */}
                  <div
                    style={{
                      padding: '14px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      flexWrap: 'wrap',
                      background: isOpen ? '#f8fafc' : '#ffffff',
                      cursor: 'pointer'
                    }}
                    onClick={() => setExpandedId(isOpen ? null : sub.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '0.74rem', fontWeight: 800, background: subjBadge.bg, color: subjBadge.color }}>
                        {subjBadge.label}
                      </span>
                      <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '0.74rem', fontWeight: 800, background: statusBadge.bg, color: statusBadge.color }}>
                        {statusBadge.label}
                      </span>
                      <strong style={{ color: '#0f172a' }}>{sub.title}</strong>
                      <span className="adm-muted" style={{ fontSize: '0.8rem' }}>
                        · {sub.learner_name} · {formatDateTime(sub.created_at)}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <strong style={{ color: '#0f172a', fontSize: '0.9rem' }}>
                        {sub.subject === 'maths'
                          ? `Local: ${sub.auto_correct}/${sub.auto_total} (${sub.auto_percent}%)`
                          : `Self/Written: ${sub.auto_correct}/${sub.auto_total}`}
                      </strong>
                      <button type="button" className="adm-btn-secondary">
                        {isOpen ? 'Hide Sheet ▲' : 'Inspect Sheet ▼'}
                      </button>
                    </div>
                  </div>

                  {/* Expanded 2-Column Side-by-Side Parent Review Panel */}
                  {isOpen && (
                    <div style={{ padding: '16px', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px', alignItems: 'start' }}>
                        {/* Left: Stitched Handwritten Sheet Image */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <strong style={{ fontSize: '0.88rem', color: '#0f172a' }}>✍️ Learner&apos;s Handwritten Sheet</strong>
                            {sub.stitched_image_url && (
                              <button
                                type="button"
                                className="adm-btn-secondary"
                                onClick={() => setLightboxUrl(sub.stitched_image_url)}
                              >
                                🔍 Zoom Full Size
                              </button>
                            )}
                          </div>
                          {sub.stitched_image_url ? (
                            <img
                              src={sub.stitched_image_url}
                              alt={`Handwritten sheet for ${sub.title}`}
                              onClick={() => setLightboxUrl(sub.stitched_image_url)}
                              style={{
                                width: '100%',
                                maxHeight: '640px',
                                objectFit: 'contain',
                                borderRadius: '10px',
                                border: '1.5px solid #cbd5e1',
                                background: '#ffffff',
                                cursor: 'zoom-in'
                              }}
                            />
                          ) : (
                            <div style={{ padding: '18px', borderRadius: '10px', background: '#f8fafc', border: '1px dashed #cbd5e1', color: '#64748b', fontSize: '0.86rem' }}>
                              No stitched handwriting image attached for this submission.
                            </div>
                          )}
                        </div>

                        {/* Right: Official Answer Key / Worked Steps / Model Answers */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '680px', overflowY: 'auto', paddingRight: '4px' }}>
                          <strong style={{ fontSize: '0.88rem', color: '#0f172a' }}>
                            📋 {sub.subject === 'maths' ? 'Official Answers & Worked Steps (Tick any to Redo)' : sub.stage_type === 'vocab' ? 'Vocabulary Answer Key (10 Words)' : 'Official Model Answers & Mark Schemes'}
                          </strong>

                          {items.map((item, idx) => {
                            const itemId = item.questionId || item.id || String(idx)
                            if (sub.subject === 'maths') {
                              return (
                                <div
                                  key={itemId}
                                  style={{
                                    padding: '10px 12px',
                                    borderRadius: '10px',
                                    border: '1px solid #cbd5e1',
                                    background: item.isCorrect ? '#f0fdf4' : '#fef2f2',
                                    fontSize: '0.84rem'
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <strong>
                                      Q{idx + 1}: {item.isCorrect ? '✓ Correct' : '✕ Wrong'} · Typed: &ldquo;{item.typedAnswer || 'blank'}&rdquo;
                                    </strong>
                                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', cursor: 'pointer' }}>
                                      <input
                                        type="checkbox"
                                        checked={selectedRedoSet.has(itemId)}
                                        onChange={() => toggleRedoQuestionId(sub.id, itemId)}
                                      />
                                      Flag Q{idx + 1} for Redo
                                    </label>
                                  </div>
                                  <p style={{ margin: '4px 0', color: '#334155' }}>{item.prompt}</p>
                                  <div style={{ color: '#0f172a' }}>
                                    <strong>Official Answer:</strong> {item.officialAnswer}{item.unit ? ` ${item.unit}` : ''} ·{' '}
                                    <span>{item.hasWorking ? `✍️ ${item.strokeCount} strokes` : '⚠ No working drawn'}</span>
                                  </div>
                                </div>
                              )
                            }

                            if (sub.stage_type === 'vocab') {
                              return (
                                <div
                                  key={itemId}
                                  style={{
                                    padding: '9px 12px',
                                    borderRadius: '10px',
                                    border: '1px solid #e2e8f0',
                                    background: '#f8fafc',
                                    fontSize: '0.83rem'
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                                    <strong>V{idx + 1}. {item.word} ({item.pos})</strong>
                                    <span style={{ color: '#6366f1', fontWeight: 700, fontSize: '0.74rem' }}>{item.directionLabel}</span>
                                  </div>
                                  <p style={{ margin: '4px 0 0', color: '#334155' }}>{item.simpleDefinition}</p>
                                </div>
                              )
                            }

                            return (
                              <div
                                key={itemId}
                                style={{
                                  padding: '10px 12px',
                                  borderRadius: '10px',
                                  border: '1px solid #e2e8f0',
                                  background: '#f8fafc',
                                  fontSize: '0.83rem'
                                }}
                              >
                                <strong>Q{idx + 1} [{item.maxMarks}m · {item.skill}]: {item.question}</strong>
                                <p style={{ margin: '6px 0 4px', color: '#0f172a' }}>
                                  <strong>Model Answer:</strong> {item.modelAnswer}
                                </p>
                                {item.markScheme && (
                                  <p style={{ margin: 0, color: '#475569' }}>
                                    <strong>Key Points:</strong> {item.markScheme}
                                  </p>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>

                      {/* Fast 1-Click Parent Action Bar */}
                      <div
                        style={{
                          padding: '14px',
                          borderRadius: '12px',
                          background: '#f1f5f9',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px'
                        }}
                      >
                        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem', fontWeight: 700 }}>
                            Parent Score:
                            <input
                              type="number"
                              min={0}
                              max={sub.auto_total || 20}
                              value={scoreVal ?? ''}
                              onChange={(e) => setDraftScores(prev => ({ ...prev, [sub.id]: e.target.value }))}
                              style={{ width: '68px', padding: '6px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }}
                            />
                            / {sub.auto_total}
                          </label>

                          <input
                            type="text"
                            placeholder="Optional note to learner (shown if sent back to Redo)..."
                            value={noteVal}
                            onChange={(e) => setDraftNotes(prev => ({ ...prev, [sub.id]: e.target.value }))}
                            style={{ flex: 1, minWidth: '240px', padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
                          />
                        </div>

                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <button
                            type="button"
                            className="adm-btn-primary"
                            disabled={busyReviewId === sub.id}
                            onClick={() => handleReviewAction(sub, 'approved')}
                            style={{ background: '#16a34a', borderColor: '#16a34a' }}
                          >
                            ✓ Approve (Credit Mastery)
                          </button>

                          <button
                            type="button"
                            className="adm-btn-secondary"
                            disabled={busyReviewId === sub.id}
                            onClick={() => handleReviewAction(sub, 'reviewed')}
                          >
                            ◐ Reviewed (Needs Practice)
                          </button>

                          <button
                            type="button"
                            className="adm-btn-secondary"
                            disabled={busyReviewId === sub.id}
                            onClick={() => handleReviewAction(sub, 'redo')}
                            style={{ background: '#fef3c7', borderColor: '#f59e0b', color: '#92400e', fontWeight: 700 }}
                          >
                            ↺ Send Back to Redo
                          </button>

                          <button
                            type="button"
                            className="adm-btn-secondary"
                            onClick={() => handleDelete(sub.id)}
                            style={{ marginLeft: 'auto', color: '#b91c1c' }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Full-Size Handwriting Lightbox */}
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
            padding: '24px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '96vw',
              maxHeight: '92vh',
              background: '#ffffff',
              borderRadius: '14px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Full-Size Handwritten Sheet</strong>
              <button type="button" className="adm-btn-secondary" onClick={() => setLightboxUrl(null)}>
                Close ✕
              </button>
            </div>
            <img
              src={lightboxUrl}
              alt="Zoomed handwritten sheet"
              style={{ maxWidth: '90vw', maxHeight: '82vh', objectFit: 'contain' }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default HandwrittenReviewView
