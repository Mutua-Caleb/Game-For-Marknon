import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion as Motion } from 'framer-motion'
import { useGame } from '../context/GameContext'
import { useSound } from '../context/SoundContext'
import { learningApi } from '../utils/api'
import {
  ACTIVE_REALMS,
  FEATURE_FLAGS,
  PACE_MODES,
  getMasteryTier,
  getRealmById,
  getRealmBySubject
} from '../data/curriculum'
import { useDailySubjects } from '../utils/dailySubjects'
import { useAdminPreviewMode } from '../utils/adminPreview'
import TopNavBar from '../components/TopNavBar'
import { MasteryRing, ObservatoryIcon, RealmCrest } from '../components/RealmIcons'
import './TopicSelectPage.css'

function getLearnerId() {
  let learnerId = localStorage.getItem('learnerId')
  if (!learnerId) {
    learnerId = 'learner_' + Date.now() + '_' + Math.random().toString(36).slice(2, 11)
    localStorage.setItem('learnerId', learnerId)
  }
  return learnerId
}

function TopicSelectPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { playSound } = useSound()
  const {
    selectedSubject,
    setSelectedSubject,
    setSelectedTopics,
    questions,
    gameSettings,
    setGameSettings
  } = useGame()
  const isAdminStaging = useAdminPreviewMode()
  const dailyMission = useDailySubjects()
  const todayRealms = isAdminStaging ? ACTIVE_REALMS : dailyMission.realms
  const allowedRealmIds = useMemo(
    () => new Set(isAdminStaging ? ACTIVE_REALMS.map(r => r.id) : (dailyMission.realmIds || [])),
    [isAdminStaging, dailyMission.realmIds]
  )

  const requestedRealm = useMemo(() => {
    const fromQuery = getRealmById(searchParams.get('realm'))
    if (fromQuery) return fromQuery
    const fromContext = getRealmBySubject(selectedSubject)
    if (fromContext) return fromContext
    return todayRealms[0]
  }, [searchParams, selectedSubject, todayRealms])

  const isRequestedAllowed = requestedRealm && allowedRealmIds.has(requestedRealm.id)
  const activeRealm = isRequestedAllowed ? requestedRealm : todayRealms[0]

  // Block unassigned subjects (for learners) and directly route English/French into their studios
  useEffect(() => {
    if (!isRequestedAllowed) {
      navigate('/', { replace: true })
      return
    }
    if (activeRealm.id === 'english') {
      navigate('/reading', { replace: true })
    } else if (activeRealm.id === 'french') {
      navigate('/french', { replace: true })
    }
  }, [isRequestedAllowed, activeRealm.id, navigate])

  const [selectedByRealm, setSelectedByRealm] = useState({})
  const [topicMastery, setTopicMastery] = useState({})

  const learnerId = getLearnerId()
  const selectedTopicsLocal = useMemo(
    () => selectedByRealm[activeRealm.id] || [],
    [selectedByRealm, activeRealm.id]
  )

  const setSelectedTopicsLocal = useCallback((updater) => {
    setSelectedByRealm(prev => {
      const current = prev[activeRealm.id] || []
      const next = typeof updater === 'function' ? updater(current) : updater
      return { ...prev, [activeRealm.id]: next }
    })
  }, [activeRealm.id])

  useEffect(() => {
    async function fetchMastery() {
      try {
        const data = await learningApi.getMastery(learnerId)
        const masteryMap = {}
        if (Array.isArray(data?.topics)) {
          data.topics.forEach(t => {
            masteryMap[`${t.subject}:${t.topic}`] = t
          })
        }
        setTopicMastery(masteryMap)
      } catch (err) {
        console.error('Failed to fetch mastery:', err)
      }
    }
    fetchMastery()
  }, [learnerId])

  const getTopicMastery = useCallback((subject, topic) => {
    return topicMastery[`${subject}:${topic}`] || { mastery_percentage: 0, locked: false }
  }, [topicMastery])

  const realmTopics = useMemo(() => {
    const dbTopics = questions
      .filter(q => q.subject === activeRealm.subject)
      .map(q => q.topic)
    const merged = [...activeRealm.topics]
    for (const t of dbTopics) {
      if (t && !merged.includes(t)) merged.push(t)
    }
    return merged
  }, [activeRealm, questions])

  const handleRealmSwitch = (realm) => {
    playSound('click')
    if (realm.id === 'english') {
      navigate('/reading')
      return
    }
    if (realm.id === 'french') {
      navigate('/french')
      return
    }
    setSearchParams({ realm: realm.id }, { replace: true })
  }

  const handleTopicToggle = (topic) => {
    const mastery = getTopicMastery(activeRealm.subject, topic)
    if (mastery.locked) {
      playSound('wrong')
      return
    }
    playSound('click')
    setSelectedTopicsLocal(prev =>
      prev.includes(topic) ? prev.filter(t => t !== topic) : [...prev, topic]
    )
  }

  const handleSelectAll = () => {
    playSound('click')
    const unlocked = realmTopics.filter(t => !getTopicMastery(activeRealm.subject, t).locked)
    setSelectedTopicsLocal(unlocked)
  }

  const handleClearAll = () => {
    playSound('click')
    setSelectedTopicsLocal([])
  }

  const effectiveTopics = selectedTopicsLocal.length > 0 ? selectedTopicsLocal : realmTopics

  const availableQuestionsCount = useMemo(() => {
    return questions.filter(
      q => q.subject === activeRealm.subject && effectiveTopics.includes(q.topic)
    ).length
  }, [questions, activeRealm.subject, effectiveTopics])

  const handleStartGame = () => {
    if (availableQuestionsCount === 0) return
    playSound('gameStart')
    setSelectedSubject(activeRealm.subject)
    setSelectedTopics(effectiveTopics)
    navigate('/play')
  }

  if (!isRequestedAllowed || activeRealm.id === 'english' || activeRealm.id === 'french') {
    return null
  }

  return (
    <div className="topic-select-page" data-realm={activeRealm.id}>
      <TopNavBar />

      <div className="topic-shell">
        {/* Realm Switcher Bar (today's 2 randomly assigned subjects only) */}
        <div className="topic-subnav">
          <button
            type="button"
            className="tp-btn-secondary"
            onClick={() => {
              playSound('click')
              navigate('/')
            }}
          >
            <ObservatoryIcon name="arrow-left" size={15} />
            <span>Back to Home</span>
          </button>

          <div className="topic-realm-pills">
            {todayRealms.map(realm => (
              <button
                key={realm.id}
                type="button"
                className={`topic-realm-pill ${realm.id === activeRealm.id ? 'is-active' : ''}`}
                onClick={() => handleRealmSwitch(realm)}
              >
                <RealmCrest realmId={realm.id} size={16} />
                <span>{realm.shortTitle}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Hero Banner */}
        <Motion.section
          key={activeRealm.id}
          className="topic-hero-banner"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
        >
          <div className="topic-hero-left">
            <div className="topic-hero-icon">
              <RealmCrest realmId={activeRealm.id} size={32} />
            </div>
            <div>
              <span className="topic-hero-kicker">{activeRealm.kicker}</span>
              <h1 className="topic-hero-title">{activeRealm.title}</h1>
              <p className="topic-hero-desc">{activeRealm.description}</p>
            </div>
          </div>

          <div className="topic-hero-actions">
            {activeRealm.id === 'maths' && (
              <>
                <button
                  type="button"
                  className="tp-btn-primary"
                  onClick={() => {
                    playSound('click')
                    navigate('/maths-forge')
                  }}
                >
                  <ObservatoryIcon name="sparkles" size={16} />
                  <span>Chapter-by-Chapter CE 13+</span>
                </button>
                {FEATURE_FLAGS.showSoroMathWarmup && (
                  <button
                    type="button"
                    className="tp-btn-secondary"
                    onClick={() => {
                      playSound('click')
                      navigate('/math')
                    }}
                  >
                    <ObservatoryIcon name="bolt" size={16} />
                    <span>Mental Exam (Ch. 1)</span>
                  </button>
                )}
              </>
            )}

            {FEATURE_FLAGS.showCat4 && activeRealm.id === 'cat4' && (
              <button
                type="button"
                className="tp-btn-primary"
                onClick={() => {
                  playSound('click')
                  navigate('/cat4')
                }}
              >
                <ObservatoryIcon name="target" size={16} />
                <span>Open CAT4 Visual Lab</span>
              </button>
            )}
          </div>
        </Motion.section>

        {/* Topics Grid */}
        <section className="topic-section tp-card">
          <div className="topic-section-head">
            <div>
              <span className="topic-eyebrow">Timed Focus Drill Topics</span>
              <h2>Select Topics to Practise</h2>
              <p>Choose specific topics below, or leave all unselected to practise across the entire subject.</p>
            </div>
            <div className="topic-head-actions">
              <button type="button" className="tp-btn-secondary" onClick={handleSelectAll}>
                Select All
              </button>
              <button type="button" className="tp-btn-secondary" onClick={handleClearAll}>
                Clear
              </button>
            </div>
          </div>

          <div className="topic-nodes-grid">
            {realmTopics.map((topic, idx) => {
              const mastery = getTopicMastery(activeRealm.subject, topic)
              const pct = Math.round(mastery.mastery_percentage || 0)
              const tier = getMasteryTier(pct)
              const isLocked = Boolean(mastery.locked)
              const isSelected = selectedTopicsLocal.includes(topic)
              const topicCount = questions.filter(
                q => q.subject === activeRealm.subject && q.topic === topic
              ).length

              return (
                <button
                  key={topic}
                  type="button"
                  className={`topic-node-card ${isSelected ? 'is-selected' : ''} ${isLocked ? 'is-locked' : ''}`}
                  onClick={() => handleTopicToggle(topic)}
                  title={isLocked ? mastery.lockReason : `Select ${topic}`}
                >
                  <div className="topic-node-top">
                    <span className="topic-node-num mono-num">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="topic-node-tier" style={{ color: tier.color }}>
                      {tier.label}
                    </span>
                  </div>

                  <div className="topic-node-body">
                    <MasteryRing
                      percent={pct}
                      size={50}
                      strokeWidth={4.5}
                      color={isLocked ? '#94a3b8' : activeRealm.accent}
                      trackColor="#e2ecf5"
                    >
                      {isLocked ? (
                        <ObservatoryIcon name="lock" size={16} />
                      ) : (
                        <span className="topic-node-pct mono-num">{pct}%</span>
                      )}
                    </MasteryRing>

                    <div className="topic-node-copy">
                      <span className="topic-node-title">{topic}</span>
                      <span className="topic-node-count mono-num">
                        {topicCount} {topicCount === 1 ? 'question' : 'questions'}
                      </span>
                    </div>
                  </div>

                  {isSelected && !isLocked && (
                    <span className="topic-selected-check" aria-label="Selected">
                      <ObservatoryIcon name="check" size={13} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {/* Pace Selector */}
        <section className="topic-section tp-card">
          <div className="topic-section-head">
            <div>
              <span className="topic-eyebrow">Timer Setting</span>
              <h2>Question Time Limit</h2>
            </div>
          </div>

          <div className="pace-grid">
            {PACE_MODES.map(mode => {
              const isActive = gameSettings.questionTime === mode.seconds
              return (
                <button
                  key={mode.id}
                  type="button"
                  className={`pace-card ${isActive ? 'is-active' : ''}`}
                  onClick={() => {
                    playSound('click')
                    setGameSettings(prev => ({ ...prev, questionTime: mode.seconds }))
                  }}
                >
                  <div className="pace-card-top">
                    <span className="pace-label">{mode.label}</span>
                    <span className="pace-seconds mono-num">{mode.seconds}s</span>
                  </div>
                  <span className="pace-desc">{mode.description}</span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Launch Bar */}
        <div className="topic-launch-bar tp-card">
          <div>
            <strong className="launch-title">
              {selectedTopicsLocal.length > 0
                ? `${selectedTopicsLocal.length} ${selectedTopicsLocal.length === 1 ? 'topic' : 'topics'} selected`
                : `All ${activeRealm.shortTitle} Topics`}
            </strong>
            <p className="launch-meta mono-num">{availableQuestionsCount} exam questions ready</p>
          </div>

          <button
            type="button"
            className="tp-btn-primary launch-cta"
            onClick={handleStartGame}
            disabled={availableQuestionsCount === 0}
          >
            <ObservatoryIcon name="play" size={16} />
            <span>Start Timed Session</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default TopicSelectPage
