import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion as Motion } from 'framer-motion'
import { useSound } from '../context/SoundContext'
import { useGame } from '../context/GameContext'
import { learnerApi, learningApi } from '../utils/api'
import {
  ACTIVE_REALMS,
  FEATURE_FLAGS,
  getScholarRank
} from '../data/curriculum'
import {
  DAILY_PAIR_REWARD_KSH,
  FOCUS_DISPLAY_MS,
  formatFocusClock,
  useDailySubjects
} from '../utils/dailySubjects'
import { disableAdminPreviewMode, useAdminPreviewMode } from '../utils/adminPreview'
import { CE_MATHS_QUESTIONS, readMathsChapterProgress } from '../data/ceMathsCurriculum'
import { computeEnglishMasterySummary, readEnglishProgress } from '../data/englishPassages'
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
  const [mathsProgress, setMathsProgress] = useState(() => readMathsChapterProgress())
  const [englishProgress, setEnglishProgress] = useState(() => readEnglishProgress())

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
      setMathsProgress(readMathsChapterProgress())
      setEnglishProgress(readEnglishProgress())
    }

    refreshLearnerData()
    window.addEventListener('wordblaster:synced', refreshLearnerData)
    return () => window.removeEventListener('wordblaster:synced', refreshLearnerData)
  }, [learnerAccount?.id, trackingId])

  // Real Maths mastery computed strictly from unique mastered CE 13+ questions out of 240
  const mathsMasterySummary = useMemo(() => {
    const total = CE_MATHS_QUESTIONS.length
    let mastered = 0
    for (const ch of Object.values(mathsProgress || {})) {
      if (Array.isArray(ch?.masteredIds)) {
        mastered += ch.masteredIds.length
      } else if (Number.isFinite(ch?.bestCorrect)) {
        mastered += ch.bestCorrect
      }
    }
    const clamped = Math.min(total, mastered)
    return {
      mastered: clamped,
      total,
      percent: total > 0 ? Math.round((clamped / total) * 100) : 0
    }
  }, [mathsProgress])

  const englishMasterySummary = useMemo(
    () => computeEnglishMasterySummary(englishProgress),
    [englishProgress]
  )

  // Aggregate focus & mastery metrics for visible subjects (2 for learners, all 4 in Admin Staging)
  const realmMetrics = useMemo(() => {
    const progressById = new Map(
      (dailyMission.subjectProgress || []).map(item => [item.realmId, item])
    )
    const metrics = {}
    for (const realm of visibleRealms) {
      const focus = progressById.get(realm.id) || {
        creditedMs: 0,
        completedBlocks: 0,
        isComplete: false,
        progressPercent: 0
      }
      const shownFocusMs = focus.isComplete
        ? FOCUS_DISPLAY_MS
        : Math.min(FOCUS_DISPLAY_MS - 1000, Number(focus.creditedMs) || 0)

      if (realm.id === 'maths') {
        metrics[realm.id] = {
          mastery: mathsMasterySummary.percent,
          questionCount: mathsMasterySummary.total,
          masteredCount: mathsMasterySummary.mastered,
          shownFocusMs,
          focusPercent: focus.progressPercent,
          questDone: focus.isComplete
        }
      } else if (realm.id === 'english') {
        metrics[realm.id] = {
          mastery: englishMasterySummary.percent,
          questionCount: englishMasterySummary.totalVocab,
          masteredCount: englishMasterySummary.vocabMcqMastered,
          passagesRead: englishMasterySummary.passagesRead,
          totalPassages: englishMasterySummary.totalPassages,
          shownFocusMs,
          focusPercent: focus.progressPercent,
          questDone: focus.isComplete
        }
      } else if (realm.externalUrl) {
        metrics[realm.id] = {
          mastery: focus.progressPercent,
          questionCount: 0,
          shownFocusMs,
          focusPercent: focus.progressPercent,
          questDone: focus.isComplete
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
          focusPercent: focus.progressPercent,
          questDone: focus.isComplete
        }
      }
    }
    return metrics
  }, [visibleRealms, dailyMission.subjectProgress, masteryTopics, questions, mathsMasterySummary, englishMasterySummary])

  const overallMastery = useMemo(() => {
    const values = Object.values(realmMetrics).map(m => m.mastery)
    if (!values.length) return 0
    return Math.round(values.reduce((a, b) => a + b, 0) / values.length)
  }, [realmMetrics])

  const scholarRank = getScholarRank(overallMastery, dailyStatus?.sessionsCount || 0)

  // Only surface Mistake Forge questions that belong to today's 2 assigned subjects
  const todaySubjectSet = useMemo(
    () => new Set(todayRealms.map(r => r.subject)),
    [todayRealms]
  )
  const failedQuestions = useMemo(
    () => getActiveFailedQuestions(24).filter(q => todaySubjectSet.has(q.subject)).slice(0, 12),
    [getActiveFailedQuestions, todaySubjectSet]
  )

  const nextRecommendedRealm = useMemo(() => {
    return todayRealms.find(r => !realmMetrics[r.id]?.questDone) || todayRealms[0]
  }, [todayRealms, realmMetrics])

  const secondaryRealm = useMemo(() => {
    return todayRealms.find(r => r.id !== nextRecommendedRealm?.id) || null
  }, [todayRealms, nextRecommendedRealm])

  const completedQuestsCount = dailyMission.completedSubjectsCount
  const bothSubjectsComplete = dailyMission.bothSubjectsComplete
  const totalDisplayedFocusMs = useMemo(() => {
    return todayRealms.reduce((sum, realm) => {
      const stat = realmMetrics[realm.id]
      return sum + (stat ? Math.min(FOCUS_DISPLAY_MS, stat.shownFocusMs) : 0)
    }, 0)
  }, [todayRealms, realmMetrics])

  const totalMissionDisplayMs = FOCUS_DISPLAY_MS * todayRealms.length
  const progressPercent = bothSubjectsComplete
    ? 100
    : totalMissionDisplayMs > 0
      ? Math.min(99, Math.round((totalDisplayedFocusMs / totalMissionDisplayMs) * 100))
      : 0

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
    const primaryMistakeSubject = failedQuestions[0]?.subject || nextRecommendedRealm?.subject || 'Maths'
    setSelectedSubject(primaryMistakeSubject)
    setSelectedTopics([])
    navigate('/play?mode=mistakes')
  }

  const assignedPairLabel = todayRealms.map(r => r.shortTitle).join(' & ')

  return (
    <div className="home-page">
      <TopNavBar />

      <main className="home-shell">
        {/* Typing.com-Style Hero Banner */}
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
                  {scholarRank.title} &middot; Today&apos;s 2 Random Subjects
                </span>
                <h1 className="home-hero-title">
                  {bothSubjectsComplete
                    ? `Great work, ${learnerAccount?.name || 'Scholar'} — both subjects complete!`
                    : `Welcome back, ${learnerAccount?.name || 'Scholar'}`}
                </h1>
                <p className="home-hero-sub">
                  Today&apos;s assigned subjects are <strong>{assignedPairLabel}</strong>. Finish a full <strong>10-minute focus session</strong> in <strong>both</strong> subjects to unlock <strong>KSh {DAILY_PAIR_REWARD_KSH}</strong>.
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

            {/* Daily Focus Progress Bar (Displayed 10:00 per subject = 20:00 total) */}
            <div className="home-quota-bar-wrap">
              <div className="home-quota-meta">
                <span className="mono-num">
                  {formatFocusClock(totalDisplayedFocusMs)} / {formatFocusClock(totalMissionDisplayMs)} focus completed today
                </span>
                <span>{completedQuestsCount} of {todayRealms.length} subjects finished</span>
              </div>
              <div className="tp-progress-track">
                <div className="tp-progress-fill" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>

            {/* Today's 2-Subject Mission Checklist */}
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
                      {stat.questDone ? '10:00 focus session complete!' : realm.dailyGoalLabel}
                    </span>
                    <span className="home-quest-count mono-num">
                      {stat.questDone
                        ? '10:00 / 10:00 ✓'
                        : `${formatFocusClock(stat.shownFocusMs)} / 10:00`}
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
                      ? `Review ${nextRecommendedRealm.shortTitle}`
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

          {/* Right Panel: Focus Reward Vault & CE 13+ Progress */}
          <Motion.aside
            className="home-vault-card tp-card"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.06 }}
          >
            <div className="vault-head">
              <span className="tp-pill is-amber">Focus Reward Vault</span>
              <span className="vault-rate">KSh {DAILY_PAIR_REWARD_KSH} · Both subjects</span>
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
                    ? '2/2 subjects unlocked'
                    : `${completedQuestsCount}/2 done · locked`}
                </small>
              </div>
              <div className="vault-mini-stat">
                <span className="vault-mini-lbl">This Week</span>
                <strong className="mono-num">
                  KSh {earnings ? earnings.weekEarnings.toFixed(0) : '0'}
                </strong>
                <small>Verified sessions</small>
              </div>
            </div>

            <div className={`vault-rule-box ${bothSubjectsComplete ? 'is-unlocked' : ''}`}>
              {bothSubjectsComplete ? (
                <span>
                  Both subjects finished! Today&apos;s <strong>KSh {DAILY_PAIR_REWARD_KSH}</strong> reward is unlocked.
                </span>
              ) : (
                <span>
                  Complete a full <strong>10:00</strong> focus session in <strong>both</strong> subjects to earn <strong>KSh {DAILY_PAIR_REWARD_KSH}</strong>. Stopping early or finishing only 1 subject earns <strong>KSh 0</strong>.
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
          </Motion.aside>
        </section>

        {/* Mistake Forge Rematch Banner (scoped to today's 2 subjects) */}
        {failedQuestions.length > 0 && (
          <section className="home-mistake-banner tp-card">
            <div className="mistake-banner-left">
              <span className="tp-pill is-red">Weak-Spot Rematch</span>
              <div>
                <h2>
                  Mistake Forge &middot; {failedQuestions.length}{' '}
                  {failedQuestions.length === 1 ? 'question' : 'questions'} to fix
                </h2>
                <p>Re-attempt missed questions from today&apos;s subjects until you get them right.</p>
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
              <span className="tp-pill is-amber">Admin Staging &amp; Test Mode</span>
              <div>
                <h2>All 4 Subjects Unlocked for Testing</h2>
                <p>
                  You can freely play and test <strong>Maths, English, French, and CAT4</strong> anytime without affecting learner focus rewards or daily logs. Learners today are assigned <strong>{assignedPairLabel}</strong>.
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
                Exit Staging
              </button>
            </div>
          </section>
        )}

        {/* Subject Cards (Today's 2 for Learners, All 4 in Admin Staging) */}
        <section className="home-subjects-section">
          <div className="home-section-head">
            <div>
              <h2>{isAdminStaging ? 'All 4 Subjects (Admin Staging Sandbox)' : "Today's 2 Assigned Subjects"}</h2>
              <p>
                {isAdminStaging
                  ? `Jump into any subject below to test changes. Today's random learner pair is ${assignedPairLabel}.`
                  : `Two random subjects are picked every day. Complete the full 10-minute focus session in both to earn KSh ${DAILY_PAIR_REWARD_KSH}.`}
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
                        ? (isAssignedToday ? "Today's Pair · Test" : 'Admin Unlocked')
                        : stat.questDone
                          ? '✓ 10:00 Focus Done'
                          : `${formatFocusClock(stat.shownFocusMs)} / 10:00 Focus`}
                    </span>
                  </div>

                  <span className="subject-kicker">{realm.kicker}</span>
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
                      {realm.id === 'maths' && (
                        <>
                          <button
                            type="button"
                            className="subject-mini-btn"
                            onClick={(e) => {
                              e.stopPropagation()
                              playSound('click')
                              navigate('/topics?realm=maths')
                            }}
                          >
                            Timed Drill
                          </button>
                          {FEATURE_FLAGS.showSoroMathWarmup && (
                            <button
                              type="button"
                              className="subject-mini-btn"
                              onClick={(e) => {
                                e.stopPropagation()
                                playSound('click')
                                navigate('/math')
                              }}
                            >
                              Mental Exam
                            </button>
                          )}
                        </>
                      )}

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
                          {stat.masteredCount}/{stat.questionCount} solved
                        </span>
                      )}

                      {realm.id === 'english' && (
                        <span className="subject-count mono-num">
                          {stat.passagesRead || 0}/{stat.totalPassages || 5} read &middot; {stat.masteredCount || 0}/{stat.questionCount || 50} words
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
