import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion as Motion } from 'framer-motion'
import { useSound } from '../context/SoundContext'
import { useGame } from '../context/GameContext'
import { learnerApi, learningApi } from '../utils/api'
import {
  ACTIVE_REALMS,
  FEATURE_FLAGS,
  getScholarRank,
  readDailyQuestProgress
} from '../data/curriculum'
import { CE_MATHS_QUESTIONS, readMathsChapterProgress } from '../data/ceMathsCurriculum'
import TopNavBar from '../components/TopNavBar'
import { MasteryRing, ObservatoryIcon, RealmCrest } from '../components/RealmIcons'
import './HomePage.css'

const DAILY_QUEST_TARGET = 10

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

  const learnerAccount = useMemo(() => readLearnerAccount(), [])
  const trackingId = getLearnerTrackingId(learnerAccount)

  const [dailyStatus, setDailyStatus] = useState(null)
  const [earnings, setEarnings] = useState(null)
  const [masteryTopics, setMasteryTopics] = useState([])
  const [dailyQuests, setDailyQuests] = useState(() => readDailyQuestProgress(trackingId))
  const [mathsProgress, setMathsProgress] = useState(() => readMathsChapterProgress())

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
      setDailyQuests(readDailyQuestProgress(trackingId))
      setMathsProgress(readMathsChapterProgress())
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

  // Aggregate metrics per active realm
  const realmMetrics = useMemo(() => {
    const metrics = {}
    for (const realm of ACTIVE_REALMS) {
      const todayCount = Number(dailyQuests[realm.id]) || 0
      if (realm.id === 'maths') {
        metrics[realm.id] = {
          mastery: mathsMasterySummary.percent,
          questionCount: mathsMasterySummary.total,
          masteredCount: mathsMasterySummary.mastered,
          todayCount,
          questDone: todayCount >= DAILY_QUEST_TARGET
        }
      } else if (realm.externalUrl) {
        const todayPct = Math.min(100, Math.round((todayCount / DAILY_QUEST_TARGET) * 100))
        metrics[realm.id] = {
          mastery: todayPct,
          questionCount: 0,
          todayCount,
          questDone: todayCount >= DAILY_QUEST_TARGET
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
          todayCount,
          questDone: todayCount >= DAILY_QUEST_TARGET
        }
      }
    }
    return metrics
  }, [masteryTopics, questions, dailyQuests, mathsMasterySummary])

  const overallMastery = useMemo(() => {
    const values = Object.values(realmMetrics).map(m => m.mastery)
    if (!values.length) return 0
    return Math.round(values.reduce((a, b) => a + b, 0) / values.length)
  }, [realmMetrics])

  const scholarRank = getScholarRank(overallMastery, dailyStatus?.sessionsCount || 0)
  const failedQuestions = useMemo(() => getActiveFailedQuestions(12), [getActiveFailedQuestions])

  const nextRecommendedRealm = useMemo(() => {
    return ACTIVE_REALMS.find(r => !realmMetrics[r.id]?.questDone) || ACTIVE_REALMS[0]
  }, [realmMetrics])

  const completedQuestsCount = ACTIVE_REALMS.filter(r => realmMetrics[r.id]?.questDone).length

  const progressPercent = dailyStatus && dailyStatus.minutesRequired > 0
    ? Math.min(100, Math.round((dailyStatus.minutesCompleted / dailyStatus.minutesRequired) * 100))
    : 0

  const handleEnterRealm = (realm) => {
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
    setSelectedSubject('Mistake Forge')
    setSelectedTopics([])
    navigate('/play?mode=mistakes')
  }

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
                  {scholarRank.title} &middot; Daily Study Mission
                </span>
                <h1 className="home-hero-title">
                  {dailyStatus?.quotaMet
                    ? `Great work, ${learnerAccount?.name || 'Scholar'} — daily goal complete!`
                    : `Welcome back, ${learnerAccount?.name || 'Scholar'}`}
                </h1>
                <p className="home-hero-sub">
                  Work through real Galore Park CE 13+ Maths chapters, practise English in LexiType Quest, build French fluency in Clavier Français, and sharpen CAT4 reasoning.
                </p>
              </div>

              <MasteryRing
                percent={progressPercent}
                size={76}
                strokeWidth={6}
                color={dailyStatus?.quotaMet ? '#12a16b' : '#1c88f5'}
                trackColor="#dce7f3"
              >
                <div className="home-quota-ring">
                  <strong className="mono-num">{progressPercent}%</strong>
                  <span>quota</span>
                </div>
              </MasteryRing>
            </div>

            {/* Daily Quota Bar */}
            <div className="home-quota-bar-wrap">
              <div className="home-quota-meta">
                <span className="mono-num">
                  {dailyStatus
                    ? `${Math.round(dailyStatus.minutesCompleted)} / ${dailyStatus.minutesRequired} min completed today`
                    : 'Active focus tracking ready'}
                </span>
                <span>{completedQuestsCount} of {ACTIVE_REALMS.length} subjects trained today</span>
              </div>
              <div className="tp-progress-track">
                <div className="tp-progress-fill" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>

            {/* Mission Checklist */}
            <div className="home-quest-list">
              {ACTIVE_REALMS.map(realm => {
                const stat = realmMetrics[realm.id] || { todayCount: 0, questDone: false }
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
                    <span className="home-quest-desc">{realm.dailyGoalLabel}</span>
                    <span className="home-quest-count mono-num">
                      {realm.externalUrl
                        ? `${Math.min(stat.todayCount, DAILY_QUEST_TARGET)}/${DAILY_QUEST_TARGET}m`
                        : `${Math.min(stat.todayCount, DAILY_QUEST_TARGET)}/${DAILY_QUEST_TARGET}`}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="home-hero-actions">
              <button
                type="button"
                className="tp-btn-primary"
                onClick={() => handleEnterRealm(nextRecommendedRealm)}
              >
                <span>Continue {nextRecommendedRealm.shortTitle}</span>
                <ObservatoryIcon name="arrow-right" size={17} />
              </button>
              <button
                type="button"
                className="tp-btn-secondary"
                onClick={() => {
                  playSound('click')
                  navigate('/topics?realm=maths')
                }}
              >
                <span>Timed Maths Drill</span>
              </button>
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
              <span className="vault-rate">KSh 20 / 10-min block</span>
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
                <small>{earnings?.todayFocusBlocks || 0} blocks</small>
              </div>
              <div className="vault-mini-stat">
                <span className="vault-mini-lbl">This Week</span>
                <strong className="mono-num">
                  KSh {earnings ? earnings.weekEarnings.toFixed(0) : '0'}
                </strong>
                <small>Verified time</small>
              </div>
            </div>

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
              <p className="vault-progress-note">
                Real mastery requires answering unique Galore Park exam questions accurately.
              </p>
            </div>
          </Motion.aside>
        </section>

        {/* Mistake Forge Rematch Banner */}
        {failedQuestions.length > 0 && (
          <section className="home-mistake-banner tp-card">
            <div className="mistake-banner-left">
              <span className="tp-pill is-red">Weak-Spot Rematch</span>
              <div>
                <h2>
                  Mistake Forge &middot; {failedQuestions.length}{' '}
                  {failedQuestions.length === 1 ? 'question' : 'questions'} to fix
                </h2>
                <p>Re-attempt missed questions until you get them right consistently.</p>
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

        {/* 4 Active Subject Cards (Typing.com Curriculum Grid) */}
        <section className="home-subjects-section">
          <div className="home-section-head">
            <div>
              <h2>Choose Your Subject</h2>
              <p>Maths runs full CE 13+ chapters; English &amp; French launch directly into your live typing apps.</p>
            </div>
          </div>

          <div className="home-subjects-grid">
            {ACTIVE_REALMS.map((realm) => {
              const stat = realmMetrics[realm.id] || { mastery: 0, questionCount: 0, masteredCount: 0 }
              return (
                <article
                  key={realm.id}
                  className="subject-card tp-card"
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
                    <span className="subject-badge">
                      {realm.externalUrl ? 'Direct Live App' : `${stat.mastery}% Mastered`}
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

                      {realm.externalUrl && (
                        <span className="subject-count">
                          Opens directly inside Word Blaster
                        </span>
                      )}
                    </div>

                    <span className="subject-enter-cta">
                      {realm.externalUrl ? 'Launch App' : 'Open'}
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
