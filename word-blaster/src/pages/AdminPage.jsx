import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion as Motion, AnimatePresence } from 'framer-motion'
import { useGame } from '../context/GameContext'
import { authApi } from '../utils/api'
import { ACTIVE_REALMS, EXTERNAL_COMPANION_APPS, FEATURE_FLAGS } from '../data/curriculum'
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
    group: 'Review & Controls',
    items: [
      { id: 'handwritten-review', label: 'Handwritten & Levels', desc: 'Inspect Maths workings & English pen sheets, advance English chapters, and tune daily Maths goals' },
      { id: 'english-annotations-staging', label: 'Passage Annotations (Staging)', desc: 'Experimental (Admin Staging only): Review learner 24h stylus passage annotations before pushing live' },
      { id: 'latin-studio', label: 'Latin Prep Studio', desc: 'Personal Admin-only studio: Galore Park Common Entrance One (Ch. 1–6) + Restored Classical neural voice audition' },
      { id: 'staging', label: 'Preview Any Subject', desc: 'Admin sandbox — preview Live Maths, English & French anytime without recording learner rewards' },
      { id: 'english-memory-beta', label: 'English Memory Lab', desc: 'Prototype (Admin-only): Vocab definition closeness recall, neural-voice 2-paragraph memory & essay bridge' }
    ]
  },
  {
    group: 'Student Monitoring',
    items: [
      { id: 'daily-log', label: 'Daily Test Log', desc: 'Tests by day, time, duration & answers (Maths, English & French)' },
      { id: 'attempts', label: 'Question Attempts', desc: 'Every question attempted, given answer & outcome' },
      { id: 'students', label: 'Students & Weak Spots', desc: 'Student accounts, goals & missed items' },
      { id: 'earnings', label: 'Focus Earnings', desc: 'Verified work rewards & payouts' }
    ]
  },
  {
    group: 'Curriculum & Bank',
    items: [
      { id: 'curriculum', label: 'Curriculum & Live Apps', desc: 'Galore Park CE 13+ Maths chapters (240 Qs), 10 English Classics & Guided French' },
      { id: 'questions', label: 'Question Bank', desc: 'Manage CE 13+ Maths & custom quiz questions' },
      { id: 'passages', label: 'Reading Passages', desc: 'Stored comprehension texts & questions' },
      { id: 'diagrams', label: 'Diagrams', desc: 'Labeled image challenges' },
      { id: 'writing', label: 'Writing Review', desc: 'Handwriting submissions & prompts' },
      { id: 'import', label: 'Import / Export', desc: 'Excel, CSV & JSON bulk tools' }
    ]
  }
]

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap(g => g.items)

function LatinStudioAdminCard({ onLaunchRoute }) {
  return (
    <section className="adm-card adm-prototype-hero">
      <div className="adm-card-head">
        <div>
          <span className="adm-prototype-pill">Admin &amp; Staging Studio &middot; Mobile-Responsive &middot; Restored Classical</span>
          <h2>Galore Park Latin Prep Studio — Words + Sentences &amp; Conjugations</h2>
          <p className="adm-muted">
            Standalone mobile-ready Latin studio (separate from the learner&apos;s 3 compulsory daily subjects: Maths, English &amp; French).
            Split into <strong>Section 1: All Vocabulary Words</strong> (ready for your ~200-word list + paste/import) and <strong>Section 2: Sentences &amp; Conjugations</strong> (1st–4th conjugations, <em>sum</em>, imperfect tense &amp; Ch. 1–6 sentences), plus the 5-word + 2-sentence Restored Classical neural voice audition.
          </p>
        </div>
        <button
          type="button"
          className="adm-btn-primary"
          onClick={() => onLaunchRoute('/staging/latin-studio')}
        >
          Open Latin Prep Studio &rarr;
        </button>
      </div>

      <div className="adm-prototype-highlights">
        <div className="adm-proto-chip">
          <strong>Section 1 · Vocabulary Words Trainer</strong>
          <span>Practice all Galore Park words + paste/import your ~200-word list with POS/chapter filters &amp; SM-2 review</span>
        </div>
        <div className="adm-proto-chip">
          <strong>Section 2 · Sentences &amp; Conjugations</strong>
          <span>Drill 1st–4th conjugations (amō, moneō, regō, audiō) &amp; sum alongside Ch. 1–6 textbook sentences</span>
        </div>
        <div className="adm-proto-chip">
          <strong>Android &amp; Mobile-First UI</strong>
          <span>Thumb-friendly 2-section tabs, 42px Macron keypad, non-zooming inputs, and zero horizontal overflow</span>
        </div>
        <div className="adm-proto-chip">
          <strong>Restored Classical Neural Audio</strong>
          <span>Marcus &amp; Livia voices with 5-word + 2-sentence studio MP3 audition and 0.75× slow playback</span>
        </div>
      </div>
    </section>
  )
}

function EnglishMemoryPrototypeCard({ onLaunchRoute }) {
  return (
    <section className="adm-card adm-prototype-hero">
      <div className="adm-card-head">
        <div>
          <span className="adm-prototype-pill">Admin Prototype &middot; Optional Lab</span>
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
          <span className="adm-prototype-pill">NOW LIVE · Work-Based Rewards · Zero AI</span>
          <h2>Live Digital-Analog Curriculum: Maths (25 Qs/Day) &amp; English (10 Classics)</h2>
          <p className="adm-muted">
            Timer gaming is retired for Maths &amp; English! Rewards (KSh 20/subject) unlock only after completing real, non-blank stylus work.
            Maths auto-advances at <strong>80% mastery</strong>; English chapters advance when <strong>you unlock them in Handwritten &amp; Levels</strong>.
          </p>
        </div>
        <button
          type="button"
          className="adm-btn-primary"
          onClick={onOpenHandwrittenReview}
        >
          Review Work &amp; Advance English &rarr;
        </button>
      </div>

      <div className="adm-prototype-highlights">
        <div className="adm-proto-chip" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <strong>Live Maths · 9 Levels (25 Qs/Day · 80% Auto-Advance)</strong>
          <span>
            Squared-grid stylus working pad + anti-gibberish answer check on every question · Below 80% stays locked for parent review &amp; redo · All workings saved for Admin inspection.
          </span>
          <div>
            <button
              type="button"
              className="adm-btn-secondary"
              onClick={() => onLaunchRoute('/maths-forge')}
            >
              Preview Live Maths &rarr;
            </button>
          </div>
        </div>

        <div className="adm-proto-chip" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <strong>Live English · 10 Classics (Full Passage/Day · Parent Unlocks)</strong>
          <span>
            10 Project Gutenberg UK Year 7–8 classics (8 paragraphs each) · Illuminated margin vocab · Stylus-written Audio Vocab (all 10) &amp; Comprehension (all 10) · Parent unlocks next chapter after review.
          </span>
          <div>
            <button
              type="button"
              className="adm-btn-secondary"
              onClick={() => onLaunchRoute('/reading')}
            >
              Preview Live English &rarr;
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

function EnglishAnnotationsStagingCard({ onLaunchRoute }) {
  return (
    <section className="adm-card adm-prototype-hero">
      <div className="adm-card-head">
        <div>
          <span className="adm-prototype-pill">Admin Staging Only · Ready for Review (Not Live Yet)</span>
          <h2>Experimental: English Passage Stylus Annotations (24h Local)</h2>
          <p className="adm-muted">
            Staged strictly in <strong>Admin Staging</strong> (<code>/staging/english-studio</code>) — live learners on <code>/reading</code> do not see this yet.
            Open any English passage in Staging to test circling words, underlining points, and highlighting with Black, Red, Blue, Green, Highlighter, Eraser, Palm Rejection, and 24-hour local persistence.
          </p>
        </div>
        <button
          type="button"
          className="adm-btn-primary"
          onClick={() => onLaunchRoute('/staging/english-studio')}
        >
          Review Passage Annotations (Staging) &rarr;
        </button>
      </div>

      <div className="adm-prototype-highlights">
        <div className="adm-proto-chip">
          <strong>Stylus Colors &amp; Highlighter</strong>
          <span>Black, Red, Blue, Green pens + translucent Highlighter + transparent Eraser &amp; Undo</span>
        </div>
        <div className="adm-proto-chip">
          <strong>Read vs. Annotate Mode + Pen Only</strong>
          <span>Switch cleanly between scrolling/vocab taps and stylus drawing with palm rejection</span>
        </div>
        <div className="adm-proto-chip">
          <strong>24-Hour Private Local Persistence</strong>
          <span>Saved in browser localStorage per passage for 24h (never clutters Admin or Postgres)</span>
        </div>
        <div className="adm-proto-chip">
          <strong>Visible in Stage 2 Reference</strong>
          <span>Circled clues &amp; underlines carry over read-only into Stage 2 Comprehension Reference</span>
        </div>
      </div>
    </section>
  )
}

function AdminStagingView({ onLaunchRoute, onOpenHandwrittenReview }) {
  return (
    <div className="adm-curriculum-wrap">
      <EnglishAnnotationsStagingCard onLaunchRoute={onLaunchRoute} />
      <LatinStudioAdminCard onLaunchRoute={onLaunchRoute} />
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
              Learners complete all 3 compulsory daily subjects (Maths, English, and French), while your Admin Preview unlocks all 3 anytime without affecting learner KSh rewards or logs.
            </p>
          </div>
          <button
            type="button"
            className="adm-btn-primary"
            onClick={() => onLaunchRoute('/')}
          >
            Open Full 3-Subject Hub &rarr;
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
                        ? 'Guided Ch. 2–6 · 80% Auto-Advance'
                        : 'Compulsory Daily'}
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

                {FEATURE_FLAGS.showCat4 && realm.id === 'cat4' && (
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

  const [activeTab, setActiveTab] = useState('handwritten-review')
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
            Staging Hub (All 3 Subjects)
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
            <button
              type="button"
              className="adm-btn-primary"
              onClick={() => handleLaunchStaging('/staging/latin-studio')}
            >
              Latin Studio &rarr;
            </button>
            <button type="button" className="adm-btn-secondary" onClick={() => handleLaunchStaging('/')}>
              Staging (All 3) &rarr;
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

          {activeTab === 'english-annotations-staging' && (
            <div className="adm-curriculum-wrap">
              <EnglishAnnotationsStagingCard onLaunchRoute={handleLaunchStaging} />
            </div>
          )}

          {activeTab === 'latin-studio' && (
            <div className="adm-curriculum-wrap">
              <LatinStudioAdminCard onLaunchRoute={handleLaunchStaging} />
            </div>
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
