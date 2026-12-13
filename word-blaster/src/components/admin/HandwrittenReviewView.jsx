import { useCallback, useEffect, useState } from 'react'
import { handwrittenApi } from '../../utils/api'
import { STAGING_ENGLISH_PASSAGES } from '../../data/stagingEnglishPassages'
import { CE_MATHS_QUESTIONS } from '../../data/ceMathsCurriculum'
import { computeFrenchChapterSummaries, getOverallFrenchMastery } from '../../utils/frenchEngine'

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

function countMathsMastered(progressObj) {
  if (!progressObj || typeof progressObj !== 'object') return 0
  let total = 0
  for (const rec of Object.values(progressObj)) {
    if (Array.isArray(rec?.masteredIds)) total += rec.masteredIds.length
  }
  return total
}

function HandwrittenReviewView({ showNotification, onLaunchRoute }) {
  const [filterMode, setFilterMode] = useState('pending') // 'pending' | 'all' | 'maths' | 'english' | 'redo'
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [data, setData] = useState(null)
  const [learners, setLearners] = useState([])
  const [busyLearnerKey, setBusyLearnerKey] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [lightboxUrl, setLightboxUrl] = useState(null)

  // Curriculum settings editor state
  const [mathsQuota, setMathsQuota] = useState(25)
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

      const [res, learnersRes] = await Promise.all([
        handwrittenApi.getSubmissions(params),
        handwrittenApi.getLearnersProgress().catch(() => ({ learners: [] }))
      ])

      setData(res)
      if (Array.isArray(learnersRes?.learners)) {
        setLearners(learnersRes.learners)
      }
      if (res?.settings) {
        setMathsQuota(res.settings.mathsDailyQuota ?? 25)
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
        englishDailyQuota: 20,
        masteryThresholdPct: Number(masteryPct)
      })
      setMathsQuota(updated.mathsDailyQuota)
      setMasteryPct(updated.masteryThresholdPct)
      showNotification?.(`Saved! Maths quota: ${updated.mathsDailyQuota} Qs/day · Maths & French auto-advance bar: ${updated.masteryThresholdPct}%`)
    } catch (err) {
      showNotification?.(err.message || 'Failed to save settings', 'error')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleSetEnglishLevel = async (learnerKey, learnerName, targetLevel) => {
    const safeLevel = Math.max(1, Math.min(STAGING_ENGLISH_PASSAGES.length + 1, Number(targetLevel)))
    setBusyLearnerKey(learnerKey)
    try {
      await handwrittenApi.setLearnerEnglishLevel(learnerKey, safeLevel)
      const label = safeLevel > STAGING_ENGLISH_PASSAGES.length
        ? 'All 10 Classic Levels Completed'
        : `Level ${safeLevel}: ${STAGING_ENGLISH_PASSAGES[safeLevel - 1]?.title}`
      showNotification?.(`${learnerName} unlocked → ${label}`)
      load()
    } catch (err) {
      showNotification?.(err.message || 'Could not update English level', 'error')
    } finally {
      setBusyLearnerKey(null)
    }
  }

  const handleReviewAction = async (sub, parentStatus, advanceEnglishLevel = false) => {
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

      const updated = await handwrittenApi.reviewSubmission(sub.id, {
        parentStatus,
        parentScore: parsedScore,
        parentMaxScore: defaultMax,
        parentNote: note,
        redoIds: selectedRedoIds,
        advanceEnglishLevel
      })

      if (advanceEnglishLevel && updated?.newEnglishLevel) {
        const nextTitle = STAGING_ENGLISH_PASSAGES[updated.newEnglishLevel - 1]?.title || 'All 10 Levels Complete'
        showNotification?.(`Approved & unlocked Level ${updated.newEnglishLevel}: ${nextTitle}!`)
      } else {
        const labelMap = {
          approved: 'Approved',
          reviewed: 'Marked as Reviewed (Needs Practice)',
          redo: 'Sent Back to Redo on learner page'
        }
        showNotification?.(labelMap[parentStatus] || 'Review saved')
      }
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
      {/* Header + Daily Quotas & 80% Mastery Controls */}
      <section className="adm-card">
        <div className="adm-card-head">
          <div>
            <span className="adm-staging-pill">Live Digital-Analog Hub · Zero AI · Work-Based Rewards</span>
            <h2>Handwritten Work Review &amp; Chapter Advancement</h2>
            <p className="adm-muted">
              Review stitched Maths working sheets and stylus-written English Comprehension (10 Qs) &amp; Vocabulary (10 words) sheets.
              Maths &amp; French chapters advance automatically at <strong>{masteryPct}%</strong>; English chapters advance when <strong>you unlock the next chapter below</strong>.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="adm-btn-secondary"
              onClick={() => onLaunchRoute?.('/maths-forge')}
            >
              Preview Live Maths &rarr;
            </button>
            <button
              type="button"
              className="adm-btn-secondary"
              onClick={() => onLaunchRoute?.('/reading')}
            >
              Preview Live English &rarr;
            </button>
            <button
              type="button"
              className="adm-btn-secondary"
              onClick={() => onLaunchRoute?.('/french')}
            >
              Preview Live French &rarr;
            </button>
            <button type="button" className="adm-btn-primary" onClick={load}>
              Refresh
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
            <strong>Approved / Redo</strong>
            <span>{counts.approved_count || 0} approved · {counts.redo_count || 0} sent back to Redo</span>
          </div>
          <div className="adm-proto-chip">
            <strong>Submitted Today</strong>
            <span>Maths: {counts.maths_sheets_today || 0} sheets · English: {counts.english_sheets_today || 0} sheets</span>
          </div>
          <div className="adm-proto-chip">
            <strong>Reward Rule (No Timer)</strong>
            <span>Maths: {mathsQuota} worked Qs/day · English: 10 Comp + 10 Vocab/day · KSh 20 each</span>
          </div>
        </div>

        {/* Editable Daily Quota & Maths/French Auto-Advance Threshold */}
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
            Maths Daily Goal (Qs/day)
            <input
              type="number"
              min={5}
              max={100}
              value={mathsQuota}
              onChange={(e) => setMathsQuota(e.target.value)}
              style={{ width: '130px', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
            Chapter Auto-Advance Bar (%)
            <input
              type="number"
              min={60}
              max={100}
              value={masteryPct}
              onChange={(e) => setMasteryPct(e.target.value)}
              style={{ width: '130px', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 700 }}
            />
          </label>

          <button type="submit" className="adm-btn-primary" disabled={savingSettings}>
            {savingSettings ? 'Saving...' : 'Save Rules'}
          </button>
        </form>
      </section>

      {/* Parent Control: English Chapter Advancement & Learner Overview */}
      <section className="adm-card">
        <div className="adm-card-head" style={{ marginBottom: '12px' }}>
          <div>
            <h3>English Chapter Advancement &amp; Curriculum Progress</h3>
            <p className="adm-muted" style={{ marginTop: '4px' }}>
              Because English comprehension is open-ended reasoning, learners stay on their active classic until you unlock the next chapter here (or click &ldquo;Approve &amp; Advance&rdquo; on a submitted sheet below).
            </p>
          </div>
        </div>

        {learners.length === 0 ? (
          <p className="adm-muted">No learner accounts registered yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {learners.map((learner) => {
              const curLvl = learner.englishCurrentLevel || 1
              const isAllDone = curLvl > STAGING_ENGLISH_PASSAGES.length
              const activePassage = !isAllDone ? STAGING_ENGLISH_PASSAGES[curLvl - 1] : null
              const passageRec = activePassage ? (learner.englishPassageProgress?.[activePassage.id] || {}) : {}
              const mathsMastered = countMathsMastered(learner.mathsChapterProgress)
              const frenchOverall = getOverallFrenchMastery(learner.frenchProgress || {})
              const frenchChapters = computeFrenchChapterSummaries(learner.frenchProgress || {}, { masteryThreshold: masteryPct })
              const activeFrenchCh = frenchChapters.find(c => c.status === 'active') || frenchChapters[frenchChapters.length - 1]
              const busy = busyLearnerKey === learner.learnerKey

              return (
                <div
                  key={learner.learnerKey}
                  style={{
                    padding: '14px 16px',
                    borderRadius: '12px',
                    border: '1.5px solid #cbd5e1',
                    background: '#f8fafc',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '14px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1.02rem', color: '#0f172a' }}>{learner.name}</strong>
                      <span style={{ padding: '2px 9px', borderRadius: '999px', background: '#dbeafe', color: '#1d4ed8', fontSize: '0.75rem', fontWeight: 800 }}>
                        {isAllDone ? 'English: All 10 Completed' : `English Level ${curLvl} / 10`}
                      </span>
                      <span style={{ padding: '2px 9px', borderRadius: '999px', background: '#dcfce7', color: '#15803d', fontSize: '0.75rem', fontWeight: 800 }}>
                        Maths Today: {learner.todayWork?.mathsDone || 0}/{learner.todayWork?.mathsTarget || mathsQuota} Qs
                      </span>
                      <span style={{ padding: '2px 9px', borderRadius: '999px', background: '#f1f5f9', color: '#334155', fontSize: '0.75rem', fontWeight: 700 }}>
                        Maths Mastered: {mathsMastered}/{CE_MATHS_QUESTIONS.length}
                      </span>
                      <span style={{ padding: '2px 9px', borderRadius: '999px', background: '#ccfbf1', color: '#0f766e', fontSize: '0.75rem', fontWeight: 800 }}>
                        French Ch. {activeFrenchCh?.number || 2}: {frenchOverall.mastered}/{frenchOverall.total} ({frenchOverall.percent}%)
                      </span>
                    </div>

                    {activePassage && (
                      <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                        Current Story: <strong>{activePassage.title}</strong> ({activePassage.author}) ·{' '}
                        <span>{passageRec.compHandwrittenSubmitted ? '✓ Comprehension (10 Qs) submitted' : '○ Comprehension pending'}</span> ·{' '}
                        <span>{passageRec.vocabHandwrittenSubmitted ? '✓ Vocab (10 words) submitted' : '○ Vocab pending'}</span>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <select
                      value={curLvl}
                      disabled={busy}
                      onChange={(e) => handleSetEnglishLevel(learner.learnerKey, learner.name, Number(e.target.value))}
                      aria-label={`Set English chapter for ${learner.name}`}
                      style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', fontWeight: 600, fontSize: '0.84rem' }}
                    >
                      {STAGING_ENGLISH_PASSAGES.map((p, i) => (
                        <option key={p.id} value={i + 1}>
                          Level {i + 1}: {p.title.slice(0, 32)}
                        </option>
                      ))}
                      <option value={STAGING_ENGLISH_PASSAGES.length + 1}>
                        All 10 Levels Completed ✓
                      </option>
                    </select>

                    {!isAllDone && (
                      <button
                        type="button"
                        className="adm-btn-primary"
                        disabled={busy}
                        onClick={() => handleSetEnglishLevel(learner.learnerKey, learner.name, curLvl + 1)}
                        style={{ background: '#16a34a', borderColor: '#16a34a' }}
                      >
                        {curLvl < STAGING_ENGLISH_PASSAGES.length
                          ? `Unlock Level ${curLvl + 1} →`
                          : 'Mark All 10 Complete ✓'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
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
            No handwritten sheets in this view yet. Submitted Maths workings and English pen sheets will appear right here.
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
              const isEnglishSub = sub.subject === 'english'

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
                          ? `Score: ${sub.auto_correct}/${sub.auto_total} (${sub.auto_percent}%)`
                          : `Written: ${sub.auto_correct}/${sub.auto_total}`}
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
                                      Q{idx + 1}: {item.isCorrect ? '✓ Correct' : '✕ Wrong'} · Answer: &ldquo;{item.typedAnswer || 'blank'}&rdquo;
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
                                    <strong>Key Points:</strong>{' '}
                                    {Array.isArray(item.markScheme) ? item.markScheme.join(' · ') : item.markScheme}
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
                          {isEnglishSub ? (
                            <>
                              <button
                                type="button"
                                className="adm-btn-primary"
                                disabled={busyReviewId === sub.id}
                                onClick={() => handleReviewAction(sub, 'approved', true)}
                                style={{ background: '#16a34a', borderColor: '#16a34a' }}
                              >
                                ✓ Approve &amp; Unlock Next English Chapter &rarr;
                              </button>
                              <button
                                type="button"
                                className="adm-btn-secondary"
                                disabled={busyReviewId === sub.id}
                                onClick={() => handleReviewAction(sub, 'approved', false)}
                              >
                                ✓ Approve Only (Keep Current Chapter)
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="adm-btn-primary"
                                disabled={busyReviewId === sub.id}
                                onClick={() => handleReviewAction(sub, 'approved', false)}
                                style={{ background: '#16a34a', borderColor: '#16a34a' }}
                              >
                                ✓ Approve Sheet
                              </button>
                              <button
                                type="button"
                                className="adm-btn-secondary"
                                disabled={busyReviewId === sub.id}
                                onClick={() => handleReviewAction(sub, 'reviewed', false)}
                              >
                                ◐ Reviewed (Needs Practice)
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            className="adm-btn-secondary"
                            disabled={busyReviewId === sub.id}
                            onClick={() => handleReviewAction(sub, 'redo', false)}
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
