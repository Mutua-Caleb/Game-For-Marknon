import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion as Motion } from 'framer-motion'
import { useSound } from '../context/SoundContext'
import { useGame } from '../context/GameContext'
import { handwrittenApi, learnerApi, learningApi } from '../utils/api'
import {
  ACTIVE_REALMS,
  getScholarRank
} from '../data/curriculum'
import {
  DAILY_PAIR_REWARD_KSH,
  DAILY_SUBJECTS_COUNT,
  FOCUS_DISPLAY_MS,
  FOCUS_REWARD_KSH,
  formatFocusClock,
  useDailySubjects
} from '../utils/dailySubjects'
import { disableAdminPreviewMode, useAdminPreviewMode } from '../utils/adminPreview'
import { CE_MATHS_QUESTIONS } from '../data/ceMathsCurriculum'
import { STAGING_ENGLISH_PASSAGES } from '../data/stagingEnglishPassages'
import { computeFrenchChapterSummaries, getOverallFrenchMastery } from '../utils/frenchEngine'
import TopNavBar from '../components/TopNavBar'
import { MasteryRing, ObservatoryIcon, RealmCrest } from '../components/RealmIcons'
import './HomePage.css'

function readLearnerAccount() {
  try {
    return JSON.parse(localStorage.getItem('learnerAccount'))
  } catch {
    return null
  }
}

function getLearnerTrackingId(account) {
  if (account?.id) return `learner_${account.id}`
  return localStorage.getItem('learnerId') || 'guest'
}

function formatSubjectStatusBadge(realmId, stat) {
  if (realmId === 'maths') {
    const done = stat.workDone || 0
    const target = stat.workTarget || 25
    return stat.questDone ? `✓ ${Math.max(done, target)}/${target} Worked Qs` : `${done} / ${target} Worked Qs`
  }
  if (realmId === 'english') {
    if (stat.questDone) return '✓ Full Passage Done'
    const parts = []
    if (stat.englishCompDone) parts.push('Comp ✓')
    if (stat.englishVocabDone) parts.push('Vocab ✓')
    return parts.length > 0 ? `${parts.join(' · ')} (1/2)` : '0 / 2 Parts Written'
  }
  return stat.questDone
    ? '✓ 10:00 Focus Done'
    : `${formatFocusClock(stat.shownFocusMs)} / 10:00 Focus`
}

function formatSubjectChecklistCount(realmId, stat) {
  if (realmId === 'maths') {
    const done = stat.workDone || 0
    const target = stat.workTarget || 25
    return stat.questDone ? `${Math.max(done, target)}/${target} Qs ✓` : `${done} / ${target} Qs`
  }
  if (realmId === 'english') {
    if (stat.questDone) return 'Passage Done ✓'
    return `${stat.workDone || 0} / 2 parts`
  }
  return stat.questDone
    ? '10:00 / 10:00 ✓'
    : `${formatFocusClock(stat.shownFocusMs)} / 10:00`
}

function formatSubjectChecklistDesc(realm, stat) {
  if (realm.id === 'maths') {
    const target = stat.workTarget || 25
    return stat.questDone
      ? `${target} worked Maths questions complete!`
      : `Show working + answer ${target} Maths questions (no timer)`
  }
  if (realm.id === 'english') {
    if (stat.questDone) return 'Full passage (Read + 10 Comprehension + 10 Vocab) complete!'
    if (stat.englishCompDone && !stat.englishVocabDone) return 'Comprehension done! Finish all 10 Audio Vocab words'
    if (!stat.englishCompDone && stat.englishVocabDone) return 'Vocab done! Finish all 10 handwritten Comprehension Qs'
    return 'Read passage → answer 10 Comprehension Qs → write 10 Audio Vocab'
  }
  return stat.questDone ? '10:00 focus session complete!' : realm.dailyGoalLabel
}

function HomePage() {
  const navigate = useNavigate()
  const { playSound } = useSound()
  const { questions, getActiveFailedQuestions, setSelectedSubject, setSelectedTopics } = useGame()

  const isAdminStaging = useAdminPreviewMode()
  const learnerAccount = useMemo(() => readLearnerAccount(), [])
  const trackingId = getLearnerTrackingId(learnerAccount)
  const dailyMission = useDailySubjects(learnerAccount)
  const todayRealms = dailyMission.realms
  const todayRealmIdSet = useMemo(() => new Set(todayRealms.map(r => r.id)), [todayRealms])
  const visibleRealms = isAdminStaging ? ACTIVE_REALMS : todayRealms

  const [dailyStatus, setDailyStatus] = useState(null)
  const [earnings, setEarnings] = useState(null)
  const [masteryTopics, setMasteryTopics] = useState([])
  const [curriculumState, setCurriculumState] = useState(null)

  useEffect(() => {
    if (!learnerAccount?.id) return undefined

    const refreshLearnerData = () => {
      learnerApi.getDailyStatus(learnerAccount.id)
        .then(setDailyStatus)
        .catch(console.error)
      learnerApi.getEarnings(learnerAccount.id)
        .then(setEarnings)
        .catch(console.error)
      learningApi.getMastery(trackingId)
        .then(data => setMasteryTopics(Array.isArray(data?.topics) ? data.topics : []))
        .catch(console.error)
      handwrittenApi.getCurriculumState(trackingId)
        .then(setCurriculumState)
        .catch(() => {})
    }

    refreshLearnerData()
    window.addEventListener('wordblaster:synced', refreshLearnerData)
    return () => window.removeEventListener('wordblaster:synced', refreshLearnerData)
  }, [learnerAccount?.id, trackingId])

  // Real Maths mastery computed strictly from unique mastered CE 13+ questions out of 240
  const mathsMasterySummary = useMemo(() => {
    const total = CE_MATHS_QUESTIONS.length
    const mathsMap = curriculumState?.mathsChapterProgress || {}
    let mastered = 0
    for (const ch of Object.values(mathsMap)) {
      if (Array.isArray(ch?.masteredIds)) {
        mastered += ch.masteredIds.length
      }
    }
    const clamped = Math.min(total, mastered)
    return {
      mastered: clamped,
      total,
      percent: total > 0 ? Math.round((clamped / total) * 100) : 0
    }
  }, [curriculumState])

  const englishCurrentLevel = Math.max(1, Number(curriculumState?.englishCurrentLevel) || 1)
  const englishCompletedLevels = Math.min(STAGING_ENGLISH_PASSAGES.length, Math.max(0, englishCurrentLevel - 1))
  const englishMasteryPct = Math.round((englishCompletedLevels / STAGING_ENGLISH_PASSAGES.length) * 100)

  const frenchMasterySummary = useMemo(() => {
    const progress = curriculumState?.frenchProgress || {}
    const overall = getOverallFrenchMastery(progress)
    const chapters = computeFrenchChapterSummaries(progress)
    const activeChapter = chapters.find(c => c.status === 'active') || chapters[chapters.length - 1]
    return {
      ...overall,
      activeChapterNumber: activeChapter?.number || 2,
      activeChapterPct: activeChapter?.pct || 0
    }
  }, [curriculumState])

  // Aggregate work & focus metrics for visible subjects
  const realmMetrics = useMemo(() => {
    const progressById = new Map(
      (dailyMission.subjectProgress || []).map(item => [item.realmId, item])
    )
    const todayWork = curriculumState?.todayWork || null
    const metrics = {}

    for (const realm of visibleRealms) {
      const sp = progressById.get(realm.id) || {
        creditedMs: 0,
        completedBlocks: 0,
        isComplete: false,
        progressPercent: 0
      }
      const shownFocusMs = sp.isComplete
        ? FOCUS_DISPLAY_MS
        : Math.min(FOCUS_DISPLAY_MS - 1000, Number(sp.creditedMs) || 0)

      if (realm.id === 'maths') {
        const workDone = Math.max(Number(sp.workDone) || 0, Number(todayWork?.mathsDone) || 0)
        const workTarget = Number(sp.workTarget) || Number(todayWork?.mathsTarget) || 25
        const questDone = Boolean(sp.isComplete) || workDone >= workTarget
        const focusPercent = questDone ? 100 : Math.min(99, Math.round((workDone / Math.max(1, workTarget)) * 100))
        metrics[realm.id] = {
          mastery: mathsMasterySummary.percent,
          questionCount: mathsMasterySummary.total,
          masteredCount: mathsMasterySummary.mastered,
          workDone,
          workTarget,
          shownFocusMs,
          focusPercent,
          questDone
        }
      } else if (realm.id === 'english') {
        const englishVocabDone = Boolean(sp.englishVocabDone) || Boolean(todayWork?.englishVocabDone)
        const englishCompDone = Boolean(sp.englishCompDone) || Boolean(todayWork?.englishCompDone)
        const questDone = Boolean(sp.isComplete) || (englishVocabDone && englishCompDone)
        const workDone = questDone ? 2 : ((englishVocabDone ? 1 : 0) + (englishCompDone ? 1 : 0))
        const focusPercent = questDone ? 100 : workDone * 50
        metrics[realm.id] = {
          mastery: englishMasteryPct,
          currentLevel: Math.min(STAGING_ENGLISH_PASSAGES.length, englishCurrentLevel),
          completedLevels: englishCompletedLevels,
          totalPassages: STAGING_ENGLISH_PASSAGES.length,
          workDone,
          workTarget: 2,
          englishVocabDone,
          englishCompDone,
          shownFocusMs,
          focusPercent,
          questDone
        }
      } else if (realm.id === 'french') {
        metrics[realm.id] = {
          mastery: frenchMasterySummary.percent,
          questionCount: frenchMasterySummary.total,
          masteredCount: frenchMasterySummary.mastered,
          activeChapterNumber: frenchMasterySummary.activeChapterNumber,
          activeChapterPct: frenchMasterySummary.activeChapterPct,
          shownFocusMs,
          focusPercent: sp.progressPercent,
          questDone: sp.isComplete
        }
      } else if (realm.externalUrl) {
        metrics[realm.id] = {
          mastery: sp.progressPercent,
          questionCount: 0,
          shownFocusMs,
          focusPercent: sp.progressPercent,
          questDone: sp.isComplete
        }
      } else {
        const realmMasteries = masteryTopics.filter(t => t.subject === realm.subject)
        const avgMastery = realmMasteries.length > 0
          ? Math.round(realmMasteries.reduce((sum, t) => sum + (Number(t.mastery_percentage) || 0), 0) / realmMasteries.length)
          : 0
        const qCount = questions.filter(q => q.subject === realm.subject).length
        metrics[realm.id] = {
          mastery: avgMastery,
          questionCount: qCount,
          shownFocusMs,
          focusPercent: sp.progressPercent,
          questDone: sp.isComplete
        }
      }
    }
    return metrics
  }, [
    visibleRealms,
    dailyMission.subjectProgress,
    curriculumState,
    masteryTopics,
    questions,
    mathsMasterySummary,
    englishMasteryPct,
    englishCurrentLevel,
    englishCompletedLevels,
    frenchMasterySummary
  ])

  const overallMastery = useMemo(() => {
    const values = Object.values(realmMetrics).map(m => m.mastery)
    if (!values.length) return 0
    return Math.round(values.reduce((a, b) => a + b, 0) / values.length)
  }, [realmMetrics])

  const scholarRank = getScholarRank(overallMastery, dailyStatus?.sessionsCount || 0)

  const todaySubjectSet = useMemo(
    () => new Set(todayRealms.map(r => r.subject)),
    [todayRealms]
  )
  // Scope Mistake Forge only to legacy quiz subjects (CAT4) — Maths & English have built-in Redo banners
  const failedQuestions = useMemo(
    () => getActiveFailedQuestions(24).filter(q => todaySubjectSet.has(q.subject) && q.subject !== 'Maths' && q.subject !== 'English').slice(0, 12),
    [getActiveFailedQuestions, todaySubjectSet]
  )

  const nextRecommendedRealm = useMemo(() => {
    return todayRealms.find(r => !realmMetrics[r.id]?.questDone) || todayRealms[0]
  }, [todayRealms, realmMetrics])

  const secondaryRealm = useMemo(() => {
    return todayRealms.find(r => r.id !== nextRecommendedRealm?.id) || null
  }, [todayRealms, nextRecommendedRealm])

  const completedQuestsCount = useMemo(
    () => todayRealms.filter(r => realmMetrics[r.id]?.questDone).length,
    [todayRealms, realmMetrics]
  )
  const bothSubjectsComplete = completedQuestsCount === todayRealms.length && todayRealms.length === DAILY_SUBJECTS_COUNT

  const progressPercent = useMemo(() => {
    if (bothSubjectsComplete) return 100
    if (!todayRealms.length) return 0
    const sum = todayRealms.reduce((acc, r) => acc + (realmMetrics[r.id]?.focusPercent || 0), 0)
    return Math.min(99, Math.round(sum / todayRealms.length))
  }, [bothSubjectsComplete, todayRealms, realmMetrics])

  const handleEnterRealm = (realm) => {
    if (!realm) return
    playSound('click')
    if (realm.id === 'english') {
      navigate('/reading')
      return
    }
    if (realm.id === 'french') {
      navigate('/french')
      return
    }
    if (realm.id === 'maths') {
      navigate('/maths-forge')
      return
    }
    navigate(`/topics?realm=${realm.id}`)
  }

  const handleLaunchMistakeForge = () => {
    playSound('gameStart')
    const primaryMistakeSubject = failedQuestions[0]?.subject || 'CAT4'
    setSelectedSubject(primaryMistakeSubject)
    setSelectedTopics([])
    navigate('/play?mode=mistakes')
  }

  const rotatingRealm = todayRealms.find(r => r.id === 'french' || r.id === 'cat4') || null
  const assignedPairLabel = todayRealms.map(r => r.shortTitle).join(', ')

  return (
    <div className="home-page">
      <TopNavBar />

      <main className="home-shell">
        {/* Hero Mission Banner */}
        <section className="home-hero-grid">
          <Motion.div
            className="home-hero-banner"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="home-hero-top">
              <div>
                <span className="home-eyebrow">
                  {scholarRank.title} &middot; Today&apos;s 3 Subjects (Maths &amp; English + {rotatingRealm?.shortTitle || 'French/CAT4'})
                </span>
                <h1 className="home-hero-title">
                  {bothSubjectsComplete
                    ? `Great work, ${learnerAccount?.name || 'Scholar'} — all 3 subjects complete!`
                    : `Welcome back, ${learnerAccount?.name || 'Scholar'}`}
                </h1>
                <p className="home-hero-sub">
                  <strong>Maths</strong> &amp; <strong>English</strong> are compulsory every day, plus <strong>{rotatingRealm?.shortTitle || 'French/CAT4'}</strong> today. Finish all <strong>3 subjects</strong> (KSh {FOCUS_REWARD_KSH} each) to unlock <strong>KSh {DAILY_PAIR_REWARD_KSH}</strong>.
                </p>
              </div>

              <MasteryRing
                percent={progressPercent}
                size={76}
                strokeWidth={6}
                color={bothSubjectsComplete ? '#12a16b' : '#1c88f5'}
                trackColor="#dce7f3"
              >
                <div className="home-quota-ring">
                  <strong className="mono-num">{progressPercent}%</strong>
                  <span>mission</span>
                </div>
              </MasteryRing>
            </div>

            {/* Daily Mission Progress Bar */}
            <div className="home-quota-bar-wrap">
              <div className="home-quota-meta">
                <span>
                  Work-based daily mission · Maths &amp; English compulsory + {rotatingRealm?.shortTitle || 'French/CAT4'}
                </span>
                <span>{completedQuestsCount} of {todayRealms.length} subjects finished</span>
              </div>
              <div className="tp-progress-track">
                <div className="tp-progress-fill" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>

            {/* Today's 3-Subject Mission Checklist */}
            <div className="home-quest-list">
              {todayRealms.map(realm => {
                const stat = realmMetrics[realm.id] || { shownFocusMs: 0, questDone: false }
                return (
                  <button
                    key={realm.id}
                    type="button"
                    className={`home-quest-row ${stat.questDone ? 'is-complete' : ''}`}
                    onClick={() => handleEnterRealm(realm)}
                  >
                    <span className="home-quest-check">
                      {stat.questDone
                        ? <ObservatoryIcon name="check" size={13} />
                        : <span className="home-quest-dot" style={{ background: realm.accent }} />}
                    </span>
                    <span className="home-quest-name">{realm.shortTitle}</span>
                    <span className="home-quest-desc">
                      {formatSubjectChecklistDesc(realm, stat)}
                    </span>
                    <span className="home-quest-count mono-num">
                      {formatSubjectChecklistCount(realm.id, stat)}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="home-hero-actions">
              {nextRecommendedRealm && (
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={() => handleEnterRealm(nextRecommendedRealm)}
                >
                  <span>
                    {realmMetrics[nextRecommendedRealm.id]?.questDone
                      ? `Open ${nextRecommendedRealm.shortTitle}`
                      : `Start ${nextRecommendedRealm.shortTitle}`}
                  </span>
                  <ObservatoryIcon name="arrow-right" size={17} />
                </button>
              )}
              {secondaryRealm && (
                <button
                  type="button"
                  className="tp-btn-secondary"
                  onClick={() => handleEnterRealm(secondaryRealm)}
                >
                  <span>Open {secondaryRealm.shortTitle}</span>
                </button>
              )}
            </div>
          </Motion.div>

          {/* Right Panel: Work Reward Vault & Curriculum Progress */}
          <Motion.aside
            className="home-vault-card tp-card"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.06 }}
          >
            <div className="vault-head">
              <span className="tp-pill is-amber">Work Reward Vault</span>
              <span className="vault-rate">KSh {FOCUS_REWARD_KSH}/subject · KSh {DAILY_PAIR_REWARD_KSH} daily</span>
            </div>

            <div className="vault-balance-box">
              <span className="vault-balance-label">Unpaid Balance</span>
              <div className="vault-balance-amount mono-num">
                KSh {earnings ? earnings.unpaidTotal.toFixed(2) : '0.00'}
              </div>
            </div>

            <div className="vault-mini-grid">
              <div className="vault-mini-stat">
                <span className="vault-mini-lbl">Today</span>
                <strong className="mono-num">
                  KSh {earnings ? earnings.todayEarnings.toFixed(0) : '0'}
                </strong>
                <small>
                  {bothSubjectsComplete
                    ? '3/3 subjects unlocked'
                    : `${completedQuestsCount}/3 done · locked`}
                </small>
              </div>
              <div className="vault-mini-stat">
                <span className="vault-mini-lbl">This Week</span>
                <strong className="mono-num">
                  KSh {earnings ? earnings.weekEarnings.toFixed(0) : '0'}
                </strong>
                <small>Verified work</small>
              </div>
            </div>

            <div className={`vault-rule-box ${bothSubjectsComplete ? 'is-unlocked' : ''}`}>
              {bothSubjectsComplete ? (
                <span>
                  All 3 subjects finished! Today&apos;s <strong>KSh {DAILY_PAIR_REWARD_KSH}</strong> reward is unlocked.
                </span>
              ) : (
                <span>
                  Finish <strong>all 3 daily subjects</strong> — Maths (25 worked Qs), English (full passage with pen), and today&apos;s {rotatingRealm?.shortTitle || 'French/CAT4'} — to unlock <strong>KSh {DAILY_PAIR_REWARD_KSH}</strong>.
                </span>
              )}
            </div>

            {todaySubjectSet.has('Maths') && (
              <div className="vault-maths-progress">
                <div className="vault-progress-row">
                  <span>CE 13+ Maths Mastered</span>
                  <strong className="mono-num">
                    {mathsMasterySummary.mastered} / {mathsMasterySummary.total}
                  </strong>
                </div>
                <div className="tp-progress-track">
                  <div
                    className="tp-progress-fill"
                    style={{ width: `${mathsMasterySummary.percent}%` }}
                  />
                </div>
              </div>
            )}

            {todaySubjectSet.has('English') && (
              <div className="vault-maths-progress">
                <div className="vault-progress-row">
                  <span>English Classics Progress</span>
                  <strong className="mono-num">
                    Level {Math.min(STAGING_ENGLISH_PASSAGES.length, englishCurrentLevel)} / {STAGING_ENGLISH_PASSAGES.length}
                  </strong>
                </div>
                <div className="tp-progress-track">
                  <div
                    className="tp-progress-fill"
                    style={{ width: `${englishMasteryPct}%`, background: '#12a16b' }}
                  />
                </div>
              </div>
            )}

            {todaySubjectSet.has('French') && (
              <div className="vault-maths-progress">
                <div className="vault-progress-row">
                  <span>French Ch. {frenchMasterySummary.activeChapterNumber} Mastered</span>
                  <strong className="mono-num">
                    {frenchMasterySummary.mastered} / {frenchMasterySummary.total}
                  </strong>
                </div>
                <div className="tp-progress-track">
                  <div
                    className="tp-progress-fill"
                    style={{ width: `${frenchMasterySummary.percent}%`, background: '#0ea5a4' }}
                  />
                </div>
              </div>
            )}
          </Motion.aside>
        </section>

        {/* Mistake Forge Rematch Banner (for CAT4 legacy quiz questions) */}
        {failedQuestions.length > 0 && (
          <section className="home-mistake-banner tp-card">
            <div className="mistake-banner-left">
              <span className="tp-pill is-red">Weak-Spot Rematch</span>
              <div>
                <h2>
                  Mistake Forge &middot; {failedQuestions.length}{' '}
                  {failedQuestions.length === 1 ? 'question' : 'questions'} to fix
                </h2>
                <p>Re-attempt missed questions from today&apos;s reasoning practice until you get them right.</p>
              </div>
            </div>
            <button
              type="button"
              className="tp-btn-primary mistake-btn"
              onClick={handleLaunchMistakeForge}
            >
              <ObservatoryIcon name="bolt" size={16} />
              <span>Practice Missed Questions</span>
            </button>
          </section>
        )}

        {/* Admin Staging Banner (only visible when launched from Admin Dashboard) */}
        {isAdminStaging && (
          <section className="home-admin-staging-banner tp-card">
            <div className="staging-banner-copy">
              <span className="tp-pill is-amber">Admin Preview Mode</span>
              <div>
                <h2>All 4 Subjects Unlocked for Testing</h2>
                <p>
                  You can freely open <strong>Maths, English, French, and CAT4</strong> anytime without affecting learner rewards or daily logs. Today&apos;s learner schedule is <strong>{assignedPairLabel}</strong>.
                </p>
              </div>
            </div>
            <div className="staging-banner-actions">
              <button
                type="button"
                className="tp-btn-primary"
                onClick={() => navigate('/admin-dashboard')}
              >
                &larr; Admin Dashboard
              </button>
              <button
                type="button"
                className="tp-btn-secondary"
                onClick={() => {
                  disableAdminPreviewMode()
                  navigate('/admin-dashboard')
                }}
              >
                Exit Preview
              </button>
            </div>
          </section>
        )}

        {/* Subject Cards */}
        <section className="home-subjects-section">
          <div className="home-section-head">
            <div>
              <h2>{isAdminStaging ? 'All 4 Subjects (Admin Preview)' : "Today's 3 Daily Subjects"}</h2>
              <p>
                {isAdminStaging
                  ? `Jump into any subject below to inspect the live experience. Today's learner lineup is ${assignedPairLabel}.`
                  : `Maths & English every day + ${rotatingRealm?.shortTitle || 'French/CAT4'} today. Finish all 3 to earn KSh ${DAILY_PAIR_REWARD_KSH}.`}
              </p>
            </div>
          </div>

          <div className="home-subjects-grid">
            {visibleRealms.map((realm) => {
              const stat = realmMetrics[realm.id] || {
                mastery: 0,
                questionCount: 0,
                masteredCount: 0,
                shownFocusMs: 0,
                questDone: false
              }
              const isAssignedToday = todayRealmIdSet.has(realm.id)
              const isCompulsory = realm.id === 'maths' || realm.id === 'english'
              return (
                <article
                  key={realm.id}
                  className={`subject-card tp-card ${stat.questDone ? 'is-complete' : ''}`}
                  style={{ '--card-accent': realm.accent, '--card-soft': realm.accentSoft }}
                  onClick={() => handleEnterRealm(realm)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleEnterRealm(realm)
                    }
                  }}
                >
                  <div className="subject-card-top">
                    <div className="subject-icon-box">
                      <RealmCrest realmId={realm.id} size={26} />
                    </div>
                    <span className={`subject-badge mono-num ${stat.questDone ? 'is-complete' : ''}`}>
                      {isAdminStaging
                        ? (isAssignedToday ? "Today's Schedule · Preview" : 'Admin Unlocked')
                        : formatSubjectStatusBadge(realm.id, stat)}
                    </span>
                  </div>

                  <span className="subject-kicker">
                    {isCompulsory ? 'Compulsory Daily' : "Today's Rotating Subject"} · {realm.kicker}
                  </span>
                  <h3 className="subject-title">{realm.title}</h3>
                  <p className="subject-desc">{realm.description}</p>

                  <div className="subject-pills">
                    {realm.topics.slice(0, 4).map(topic => (
                      <span key={topic} className="subject-topic-pill">{topic}</span>
                    ))}
                    {realm.topics.length > 4 && (
                      <span className="subject-topic-pill">+{realm.topics.length - 4} more</span>
                    )}
                  </div>

                  <div className="subject-card-footer">
                    <div className="subject-sub-actions">
                      {realm.id === 'cat4' && (
                        <button
                          type="button"
                          className="subject-mini-btn"
                          onClick={(e) => {
                            e.stopPropagation()
                            playSound('click')
                            navigate('/cat4')
                          }}
                        >
                          Visual Matrices Lab
                        </button>
                      )}

                      {realm.id === 'maths' && (
                        <span className="subject-count mono-num">
                          {stat.masteredCount}/{stat.questionCount} mastered · 80% pass bar
                        </span>
                      )}

                      {realm.id === 'english' && (
                        <span className="subject-count mono-num">
                          Level {stat.currentLevel || 1}/{stat.totalPassages || 10} · 10 Comp + 10 Vocab
                        </span>
                      )}

                      {realm.id === 'french' && (
                        <span className="subject-count mono-num">
                          Ch. {stat.activeChapterNumber || 2}/6 · {stat.masteredCount || 0}/{stat.questionCount || 326} mastered · 80% pass bar
                        </span>
                      )}

                      {realm.externalUrl && (
                        <span className="subject-count">
                          Opens directly inside Word Blaster
                        </span>
                      )}
                    </div>

                    <span className="subject-enter-cta">
                      {stat.questDone ? 'Completed' : realm.externalUrl ? 'Launch App' : 'Open'}
                      <ObservatoryIcon name="arrow-right" size={15} />
                    </span>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}

export default HomePage
