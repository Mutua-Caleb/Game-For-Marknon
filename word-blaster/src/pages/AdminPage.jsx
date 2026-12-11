import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion as Motion, AnimatePresence } from 'framer-motion'
import { useGame } from '../context/GameContext'
import { authApi } from '../utils/api'
import { ACTIVE_REALMS, EXTERNAL_COMPANION_APPS } from '../data/curriculum'
import { MATHS_CHAPTERS, CE_MATHS_QUESTIONS } from '../data/ceMathsCurriculum'
import { ENGLISH_PASSAGES, TOTAL_ENGLISH_VOCAB_COUNT } from '../data/englishPassages'
import { disableAdminPreviewMode, enableAdminPreviewMode } from '../utils/adminPreview'
import { getLocalDateString } from '../components/admin/adminFormatters'
import DailyTestLogView from '../components/admin/DailyTestLogView'
import AttemptedQuestionsView from '../components/admin/AttemptedQuestionsView'
import StudentsAnalyticsView from '../components/admin/StudentsAnalyticsView'
import HandwrittenReviewView from '../components/admin/HandwrittenReviewView'
import {
  QuestionsView,
  EarningsView,
  PassagesView,
  DiagramsView,
  WritingView,
  ImportExportView
} from '../components/admin/ContentManagerViews'
import './AdminPage.css'

const NAV_GROUPS = [
  {
    group: 'Staging & Testing',
    items: [
      { id: 'staging', label: 'Test Any Subject', desc: 'Admin staging sandbox — launch Digital-Analog Maths & English guided-curriculum prototypes hidden from learners' },
      { id: 'handwritten-review', label: 'Handwritten Review', desc: 'Fast Parent Review of stitched Maths workings & stylus-written English sheets, plus daily quota & 80% mastery controls' },
      { id: 'english-memory-beta', label: 'English Memory Lab', desc: 'Prototype (Admin-only): Vocab definition closeness recall, neural-voice 2-paragraph memory & essay bridge' }
    ]
  },
  {
    group: 'Student Monitoring',
    items: [
      { id: 'daily-log', label: 'Daily Test Log', desc: 'Tests by day, time, duration & answers (Maths, English, French & CAT4)' },
      { id: 'attempts', label: 'Question Attempts', desc: 'Every question attempted, given answer & outcome' },
      { id: 'students', label: 'Students & Weak Spots', desc: 'Student accounts, goals & missed items' },
      { id: 'earnings', label: 'Focus Earnings', desc: 'Verified focus rewards & payouts' }
    ]
  },
  {
    group: 'Curriculum & Bank',
    items: [
      { id: 'curriculum', label: 'Curriculum & Live Apps', desc: 'Galore Park CE 13+ Maths chapters (240 Qs), English Studio & French companion app' },
      { id: 'questions', label: 'Question Bank', desc: 'Manage CE 13+ Maths, CAT4 & custom quiz questions' },
      { id: 'passages', label: 'Reading Passages', desc: 'Stored comprehension texts & questions' },
      { id: 'diagrams', label: 'Diagrams', desc: 'Labeled image challenges' },
      { id: 'writing', label: 'Writing Review', desc: 'Handwriting submissions & prompts' },
      { id: 'import', label: 'Import / Export', desc: 'Excel, CSV & JSON bulk tools' }
    ]
  }
]

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap(g => g.items)

function EnglishMemoryPrototypeCard({ onLaunchRoute }) {
  return (
    <section className="adm-card adm-prototype-hero">
      <div className="adm-card-head">
        <div>
          <span className="adm-prototype-pill">New Prototype &middot; Admin Staging Only (Hidden From Students)</span>
          <h2>English Mastery Memory Lab — Anti-Gaming Recall Prototype</h2>
          <p className="adm-muted">
            Replaces passive focus-timer farming and blind MCQ clicking with proof-of-understanding tasks:
            rewrite vocabulary meanings (like <strong>impermeable</strong>) from memory with fuzzy closeness + meaning grading,
            listen to 1–2 essay-grade paragraphs in a neural voice and reconstruct them using first-letter hints (punctuation &amp; spacing ignored),
            then apply the memorized words in a short essay imitation.
          </p>
        </div>
        <button
          type="button"
          className="adm-btn-primary"
          onClick={() => onLaunchRoute('/staging/english-memory')}
        >
          Launch English Memory Lab &rarr;
        </button>
      </div>

      <div className="adm-prototype-highlights">
        <div className="adm-proto-chip">
          <strong>1. Vocab Definition Recall</strong>
          <span>Study &rarr; Hide &rarr; Rewrite meaning (~85–90% closeness, ignores full stops/commas/typos)</span>
        </div>
        <div className="adm-proto-chip">
          <strong>2. Neural Voice &amp; 2-Paragraph Recall</strong>
          <span>Listen sentence-by-sentence &rarr; First-letter word hints &rarr; Word-aligned closeness diff</span>
        </div>
        <div className="adm-proto-chip">
          <strong>3. Essay Imitation Bridge</strong>
          <span>Apply 3+ memorized words in an original mini-paragraph with live structure &amp; variety checks</span>
        </div>
        <div className="adm-proto-chip">
          <strong>Live Tuning Controls</strong>
          <span>Test 80%–95% pass bars, 1 vs 2 paragraphs, neural voices &amp; existing passages before going live</span>
        </div>
      </div>
    </section>
  )
}

function DigitalAnalogStagingShowcase({ onLaunchRoute, onOpenHandwrittenReview }) {
  return (
    <section className="adm-card adm-prototype-hero">
      <div className="adm-card-head">
        <div>
          <span className="adm-prototype-pill">New Staging Prototypes &middot; Zero AI · Hidden From Students</span>
          <h2>Digital-Analog Curriculum: Stylus Pen + 80% Mastery Lock-Out</h2>
          <p className="adm-muted">
            Paper-and-pen learning on screen with zero AI costs and no timers. Every handwritten Maths working sheet (including mental maths)
            and every stylus-written English sheet lands in <strong>Handwritten Review</strong> for fast 2-minute Parent approval or 1-click Redo.
            Once a level hits <strong>80% mastery</strong>, it closes automatically and unlocks the next chapter so he cannot memorize old questions.
          </p>
        </div>
        <button
          type="button"
          className="adm-btn-secondary"
          onClick={onOpenHandwrittenReview}
        >
          Open Handwritten Review &rarr;
        </button>
      </div>

      <div className="adm-prototype-highlights">
        <div className="adm-proto-chip" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <strong>Maths 9-Level Curriculum (40 Qs/Day · 80% Lock-Out · Zero AI)</strong>
          <span>
            Exact Galore Park CE 13+ PDF chapter order · Squared-grid stylus working pad on every question · Instant local answer engine · Mastered chapters lock at 80% and unlock the next chapter · All workings saved for Parent Review.
          </span>
          <div>
            <button
              type="button"
              className="adm-btn-primary"
              onClick={() => onLaunchRoute('/staging/maths-worksheet')}
            >
              Launch Maths Curriculum (Staging) &rarr;
            </button>
          </div>
        </div>

        <div className="adm-proto-chip" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <strong>English 10-Level Classics (25 Items/Day · 80% Lock-Out · Stylus Pen)</strong>
          <span>
            10 funny Project Gutenberg public-domain classics (UK Year 7–8, 8 paragraphs each) · Illuminated margin vocabulary · Stylus-written Audio Vocab (both directions) &amp; wide ruled-paper Comprehension · Saved for Parent Review + Model Answer Key.
          </span>
          <div>
            <button
              type="button"
              className="adm-btn-primary"
              onClick={() => onLaunchRoute('/staging/english-studio')}
            >
              Launch English Curriculum (Staging) &rarr;
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

function AdminStagingView({ onLaunchRoute, onOpenHandwrittenReview }) {
  return (
    <div className="adm-curriculum-wrap">
      <DigitalAnalogStagingShowcase
        onLaunchRoute={onLaunchRoute}
        onOpenHandwrittenReview={onOpenHandwrittenReview}
      />
      <EnglishMemoryPrototypeCard onLaunchRoute={onLaunchRoute} />

      <section className="adm-card adm-staging-hero">
        <div className="adm-card-head">
          <div>
            <span className="adm-staging-pill">Admin Staging Sandbox</span>
            <h2>Pick Any Subject to Play &amp; Test Immediately</h2>
            <p className="adm-muted">
              Learners stay strictly locked to their 2 randomly assigned daily subjects, while your Admin Staging session unlocks all 4 subjects right inside Word Blaster. Testing here never credits learner KSh rewards or clutters student logs.
            </p>
          </div>
          <button
            type="button"
            className="adm-btn-primary"
            onClick={() => onLaunchRoute('/')}
          >
            Open Full 4-Subject Hub &rarr;
          </button>
        </div>

        <div className="adm-staging-grid">
          {ACTIVE_REALMS.map(realm => (
            <div
              key={realm.id}
              className="adm-staging-card"
              style={{ '--stg-accent': realm.accent, '--stg-soft': realm.accentSoft }}
            >
              <div className="adm-staging-card-top">
                <span className="adm-staging-subject-pill">{realm.shortTitle}</span>
                <span className="adm-staging-kicker">
                  {realm.id === 'english'
                    ? `${ENGLISH_PASSAGES.length} Live · 10 Staging Passages`
                    : realm.id === 'maths'
                      ? `${CE_MATHS_QUESTIONS.length} Questions`
                      : realm.id === 'french'
                        ? 'Live Companion App'
                        : '4 Reasoning Batteries'}
                </span>
              </div>

              <h3>{realm.title}</h3>
              <p className="adm-muted">{realm.description}</p>

              <div className="adm-staging-actions">
                <button
                  type="button"
                  className="adm-btn-primary"
                  onClick={() => onLaunchRoute(realm.directRoute)}
                >
                  Test Live {realm.shortTitle} &rarr;
                </button>

                {realm.id === 'english' && (
                  <>
                    <button
                      type="button"
                      className="adm-btn-secondary"
                      onClick={() => onLaunchRoute('/staging/english-studio')}
                    >
                      English v2 (Staging)
                    </button>
                    <button
                      type="button"
                      className="adm-btn-secondary"
                      onClick={() => onLaunchRoute('/staging/english-memory')}
                    >
                      Memory Lab (Beta)
                    </button>
                  </>
                )}

                {realm.id === 'maths' && (
                  <>
                    <button
                      type="button"
                      className="adm-btn-secondary"
                      onClick={() => onLaunchRoute('/staging/maths-worksheet')}
                    >
                      Maths Curriculum (Staging)
                    </button>
                    <button
                      type="button"
                      className="adm-btn-secondary"
                      onClick={() => onLaunchRoute('/math')}
                    >
                      Mental Exam
                    </button>
                  </>
                )}

                {realm.id === 'cat4' && (
                  <button
                    type="button"
                    className="adm-btn-secondary"
                    onClick={() => onLaunchRoute('/cat4')}
                  >
                    Visual Matrices Lab
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function CurriculumOverviewView({ onOpenBank, onLaunchRoute }) {
  const companionList = Object.values(EXTERNAL_COMPANION_APPS)
  const coreCount = CE_MATHS_QUESTIONS.filter(q => q.difficulty === 'Core').length
  const stretchCount = CE_MATHS_QUESTIONS.filter(q => q.difficulty === 'Stretch').length
  const scholarCount = CE_MATHS_QUESTIONS.filter(q => q.difficulty === 'Scholarship').length

  return (
    <div className="adm-curriculum-wrap">
      {/* Native English Studio & Connected Companion Apps */}
      <section className="adm-card">
        <div className="adm-card-head">
          <div>
            <h2>English Studio &amp; Connected Companion Apps</h2>
            <p className="adm-muted">
              English runs natively inside Word Blaster (Read-First 7–8 paragraph UK Year 9–10 passages, illuminated margin vocabulary, touch typing &amp; unrelated-sentence MCQs). French loads Clavier Français directly inside Word Blaster.
            </p>
          </div>
          <button
            type="button"
            className="adm-btn-primary"
            onClick={() => onLaunchRoute('/reading')}
          >
            Test English Studio &rarr;
          </button>
        </div>

        <div className="adm-companion-grid">
          {companionList.map(app => (
            <div key={app.id} className="adm-companion-card">
              <div className="adm-companion-top">
                <span className="adm-companion-badge">{app.badge}</span>
                <span className="adm-companion-subject">{app.subject}</span>
              </div>
              <h3>{app.appName}</h3>
              <p className="adm-muted">{app.subtitle}</p>
              <div className="adm-companion-meta">
                <code>{app.url}</code>
                <span className="adm-companion-repo">Repo: {app.repo}</span>
              </div>
              <div className="adm-companion-actions">
                <button
                  type="button"
                  className="adm-btn-primary"
                  onClick={() => onLaunchRoute(app.route)}
                >
                  Test in Staging &rarr;
                </button>
                <a
                  href={app.url}
                  target="_blank"
                  rel="noreferrer"
                  className="adm-btn-secondary"
                >
                  Open Live Site ↗
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Galore Park CE 13+ Maths Breakdown */}
      <section className="adm-card">
        <div className="adm-card-head">
          <div>
            <h2>Galore Park CE 13+ Mathematics Curriculum ({CE_MATHS_QUESTIONS.length} Exam Questions)</h2>
            <p className="adm-muted">
              Sourced from David E. Hanson&apos;s Common Entrance 13+ Mathematics Exam Practice book — {coreCount} Core, {stretchCount} Stretch, and {scholarCount} Scholarship questions.
            </p>
          </div>
          <button type="button" className="adm-btn-primary" onClick={onOpenBank}>
            Browse All {CE_MATHS_QUESTIONS.length} in Bank
          </button>
        </div>

        <div className="adm-chapter-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Chapter</th>
                <th>Title &amp; Coverage</th>
                <th>Questions</th>
                <th>Core</th>
                <th>Stretch</th>
                <th>Scholarship</th>
              </tr>
            </thead>
            <tbody>
              {MATHS_CHAPTERS.map(ch => {
                const qs = CE_MATHS_QUESTIONS.filter(q => q.chapterId === ch.id)
                return (
                  <tr key={ch.id}>
                    <td><strong className="mono-num">Ch. {ch.number}</strong></td>
                    <td>
                      <strong>{ch.shortTitle}</strong>
                      <div className="adm-muted" style={{ fontSize: '0.78rem' }}>{ch.subtitle}</div>
                    </td>
                    <td><strong className="mono-num">{qs.length}</strong></td>
                    <td className="mono-num">{qs.filter(q => q.difficulty === 'Core').length}</td>
                    <td className="mono-num">{qs.filter(q => q.difficulty === 'Stretch').length}</td>
                    <td className="mono-num">{qs.filter(q => q.difficulty === 'Scholarship').length}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function AdminPage() {
  const navigate = useNavigate()
  const {
    questions,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    getMostFailedQuestions,
    questionStats,
    resetStats,
    refreshQuestions
  } = useGame()

  const [activeTab, setActiveTab] = useState('daily-log')
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateString())
  const [range, setRange] = useState('day') // 'day' | '7d' | '30d' | 'all'
  const [attemptsJumpFilters, setAttemptsJumpFilters] = useState(null)
  const [notification, setNotification] = useState(null)

  // Check admin authentication
  useEffect(() => {
    const token = sessionStorage.getItem('adminToken')
    if (!token) {
      navigate('/admin-portal-x7k9')
      return
    }
    authApi.verify().catch(() => {
      sessionStorage.removeItem('adminToken')
      navigate('/admin-portal-x7k9')
    })
  }, [navigate])

  const showNotification = useCallback((message, type = 'success') => {
    setNotification({ message, type })
    window.setTimeout(() => setNotification(null), 3200)
  }, [])

  const handleLaunchStaging = useCallback((route = '/') => {
    enableAdminPreviewMode()
    navigate(route)
  }, [navigate])

  const handleLogout = () => {
    disableAdminPreviewMode()
    sessionStorage.removeItem('adminToken')
    navigate('/')
  }

  const handleJumpToAttempts = (filters) => {
    setAttemptsJumpFilters({ ...filters, _ts: Date.now() })
    setActiveTab('attempts')
  }

  const handleInspectStudent = (studentName) => {
    setRange('30d')
    setAttemptsJumpFilters({ player: studentName, subject: '', topic: '', _ts: Date.now() })
    setActiveTab('attempts')
  }

  const failedQuestions = getMostFailedQuestions(20)
  const activeMeta = ALL_NAV_ITEMS.find(item => item.id === activeTab) || ALL_NAV_ITEMS[0]

  return (
    <div className="adm-shell">
      {/* Toast Notification */}
      <AnimatePresence>
        {notification && (
          <Motion.div
            className={`adm-toast is-${notification.type}`}
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
          >
            <span>{notification.type === 'success' ? '✓' : '!'}</span>
            <span>{notification.message}</span>
          </Motion.div>
        )}
      </AnimatePresence>

      {/* Left Sidebar Navigation */}
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <div className="adm-brand-mark">WB</div>
          <div>
            <strong>Word Blaster Admin</strong>
            <span>Parent &amp; Teacher Console</span>
          </div>
        </div>

        <nav className="adm-nav" aria-label="Admin navigation">
          {NAV_GROUPS.map(section => (
            <div key={section.group} className="adm-nav-group">
              <div className="adm-nav-group-label">{section.group}</div>
              {section.items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`adm-nav-item ${activeTab === item.id ? 'is-active' : ''}`}
                  onClick={() => setActiveTab(item.id)}
                >
                  <span className="adm-nav-item-label">{item.label}</span>
                  {item.id === 'staging' && (
                    <span className="adm-nav-count mono-num">4</span>
                  )}
                  {item.id === 'english-memory-beta' && (
                    <span className="adm-nav-count adm-nav-beta">BETA</span>
                  )}
                  {item.id === 'questions' && (
                    <span className="adm-nav-count mono-num">{questions.length}</span>
                  )}
                  {item.id === 'curriculum' && (
                    <span className="adm-nav-count mono-num">{CE_MATHS_QUESTIONS.length}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="adm-sidebar-footer">
          <button type="button" className="adm-side-btn is-staging" onClick={() => handleLaunchStaging('/')}>
            Staging Hub (All 4 Subjects)
          </button>
          <button type="button" className="adm-side-btn is-logout" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="adm-main-wrap">
        <header className="adm-topbar">
          <div>
            <h1>{activeMeta.label}</h1>
            <p>{activeMeta.desc}</p>
          </div>
          <div className="adm-topbar-actions">
            <button type="button" className="adm-btn-primary" onClick={() => handleLaunchStaging('/')}>
              Staging Mode (All 4) &rarr;
            </button>
            <button type="button" className="adm-btn-danger-outline" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </header>

        {/* Mobile Horizontal Tab Strip */}
        <nav className="adm-mobile-tabs" aria-label="Admin sections">
          {ALL_NAV_ITEMS.map(item => (
            <button
              key={item.id}
              type="button"
              className={`adm-mobile-tab ${activeTab === item.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <main className="adm-content">
          {activeTab === 'staging' && (
            <AdminStagingView
              onLaunchRoute={handleLaunchStaging}
              onOpenHandwrittenReview={() => setActiveTab('handwritten-review')}
            />
          )}

          {activeTab === 'handwritten-review' && (
            <HandwrittenReviewView
              showNotification={showNotification}
              onLaunchRoute={handleLaunchStaging}
            />
          )}

          {activeTab === 'english-memory-beta' && (
            <div className="adm-curriculum-wrap">
              <EnglishMemoryPrototypeCard onLaunchRoute={handleLaunchStaging} />
            </div>
          )}

          {activeTab === 'daily-log' && (
            <DailyTestLogView
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              range={range}
              onRangeChange={setRange}
              onJumpToAttempts={handleJumpToAttempts}
            />
          )}

          {activeTab === 'attempts' && (
            <AttemptedQuestionsView
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              range={range}
              onRangeChange={setRange}
              initialFilters={attemptsJumpFilters}
            />
          )}

          {activeTab === 'students' && (
            <StudentsAnalyticsView
              failedQuestions={failedQuestions}
              showNotification={showNotification}
              onInspectStudent={handleInspectStudent}
              onResetStats={async () => {
                if (confirm('Reset all question bank statistics? (Submitted test history will be preserved.)')) {
                  await resetStats()
                  showNotification('Question statistics reset')
                }
              }}
            />
          )}

          {activeTab === 'earnings' && (
            <EarningsView showNotification={showNotification} />
          )}

          {activeTab === 'curriculum' && (
            <CurriculumOverviewView
              onOpenBank={() => setActiveTab('questions')}
              onLaunchRoute={handleLaunchStaging}
            />
          )}

          {activeTab === 'questions' && (
            <QuestionsView
              questions={questions}
              questionStats={questionStats}
              onAddQuestion={addQuestion}
              onUpdateQuestion={updateQuestion}
              onDeleteQuestion={deleteQuestion}
              showNotification={showNotification}
            />
          )}

          {activeTab === 'passages' && (
            <PassagesView showNotification={showNotification} />
          )}

          {activeTab === 'diagrams' && (
            <DiagramsView showNotification={showNotification} />
          )}

          {activeTab === 'writing' && (
            <WritingView showNotification={showNotification} />
          )}

          {activeTab === 'import' && (
            <ImportExportView
              showNotification={showNotification}
              onImported={refreshQuestions}
            />
          )}
        </main>
      </div>
    </div>
  )
}

export default AdminPage
