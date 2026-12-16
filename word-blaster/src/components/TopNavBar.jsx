import { useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useSound } from '../context/SoundContext'
import { FEATURE_FLAGS } from '../data/curriculum'
import { useDailySubjects } from '../utils/dailySubjects'
import { disableAdminPreviewMode, useAdminPreviewMode } from '../utils/adminPreview'
import { ObservatoryIcon } from './RealmIcons'
import './TopNavBar.css'

function readLearnerAccount() {
  try {
    return JSON.parse(localStorage.getItem('learnerAccount'))
  } catch {
    return null
  }
}

const ALL_NAV_TABS = [
  { id: 'home', label: 'Home', path: '/', match: (p) => p === '/' },
  { id: 'maths', label: 'Maths', path: '/maths-forge', match: (p, s) => p === '/maths-forge' || p === '/math' || (p === '/topics' && s.includes('realm=maths')) },
  { id: 'english', label: 'English', path: '/reading', match: (p) => p === '/reading' },
  { id: 'french', label: 'French', path: '/french', match: (p) => p === '/french' },
  ...(FEATURE_FLAGS.showCat4
    ? [{ id: 'cat4', label: 'CAT4', path: '/topics?realm=cat4', match: (p, s) => p === '/cat4' || (p === '/topics' && s.includes('realm=cat4')) }]
    : [])
]

function TopNavBar({ compact = false, rightSlot = null }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { playSound, isMuted, toggleMute, isMusicPlaying, toggleAmbience } = useSound()
  const isAdminStaging = useAdminPreviewMode()
  const learnerAccount = useMemo(() => readLearnerAccount(), [])
  const learnerInitial = isAdminStaging ? 'A' : (learnerAccount?.name || 'S').trim().charAt(0).toUpperCase()
  const dailyMission = useDailySubjects(learnerAccount)

  const visibleTabs = useMemo(() => {
    if (isAdminStaging) return ALL_NAV_TABS
    const allowedSet = new Set(dailyMission.realmIds || [])
    const homeTab = ALL_NAV_TABS[0]
    const subjectTabs = (dailyMission.realmIds || [])
      .map(id => ALL_NAV_TABS.find(tab => tab.id === id))
      .filter(Boolean)
    return subjectTabs.length > 0
      ? [homeTab, ...subjectTabs]
      : ALL_NAV_TABS.filter(tab => tab.id === 'home' || allowedSet.has(tab.id))
  }, [isAdminStaging, dailyMission.realmIds])

  const completedRealmIds = useMemo(() => {
    return new Set(
      (dailyMission.subjectProgress || [])
        .filter(item => item.isComplete)
        .map(item => item.realmId)
    )
  }, [dailyMission.subjectProgress])

  const handleNav = (path) => {
    playSound('click')
    navigate(path)
  }

  const handleLogout = () => {
    playSound('click')
    if (isAdminStaging) {
      disableAdminPreviewMode()
      navigate('/admin-dashboard')
      return
    }
    localStorage.removeItem('learnerAccount')
    localStorage.removeItem('learnerId')
    navigate('/login')
  }

  return (
    <header className={`tp-topbar ${compact ? 'is-compact' : ''} ${isAdminStaging ? 'is-admin-staging' : ''}`} role="banner">
      <div className="tp-topbar-inner">
        <button
          type="button"
          className="tp-brand"
          onClick={() => handleNav('/')}
          aria-label="Word Blaster Home"
        >
          <span className="tp-brand-keycap" aria-hidden="true">
            <span className="tp-brand-keycap-letter">WB</span>
            <span className="tp-brand-accent-bar" />
          </span>
          <span className="tp-brand-text">
            <span className="tp-brand-title">
              Word <span className="tp-brand-accent">Blaster</span>
            </span>
            <span className="tp-brand-sub">
              {isAdminStaging ? 'Admin Staging · All 3 Subjects' : 'Study & Mastery Hub'}
            </span>
          </span>
        </button>

        <nav className="tp-main-nav" aria-label={isAdminStaging ? 'All Subjects (Admin Staging)' : "Today's Compulsory Subjects"}>
          {visibleTabs.map(tab => {
            const active = tab.match(location.pathname, location.search)
            const done = !isAdminStaging && completedRealmIds.has(tab.id)
            return (
              <button
                key={tab.id}
                type="button"
                className={`tp-nav-tab ${active ? 'is-active' : ''}`}
                onClick={() => handleNav(tab.path)}
              >
                <span>{done ? `${tab.label} ✓` : tab.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="tp-topbar-right">
          {rightSlot}

          {isAdminStaging && (
            <button
              type="button"
              className="tp-admin-back-btn"
              onClick={() => handleNav('/admin-dashboard')}
              title="Return to Admin Dashboard"
            >
              <span>&larr; Admin</span>
            </button>
          )}

          <button
            type="button"
            className={`tp-icon-chip ${isMusicPlaying ? 'is-on' : ''}`}
            onClick={() => {
              toggleAmbience()
              playSound('click')
            }}
            title={isMusicPlaying ? 'Turn off focus rain ambience' : 'Turn on focus rain ambience'}
          >
            <ObservatoryIcon name="ambience" size={16} />
            <span className="tp-chip-label">Rain</span>
          </button>

          <button
            type="button"
            className={`tp-icon-chip ${isMuted ? 'is-muted' : ''}`}
            onClick={toggleMute}
            title={isMuted ? 'Unmute audio' : 'Mute audio'}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
          >
            <ObservatoryIcon name={isMuted ? 'sound-off' : 'sound-on'} size={16} />
          </button>

          {(isAdminStaging || learnerAccount?.name) && (
            <div
              className={`tp-learner-chip ${isAdminStaging ? 'is-staging' : ''}`}
              title={isAdminStaging ? 'Admin Staging Mode (No learner logs recorded)' : `Signed in as ${learnerAccount.name}`}
            >
              <span className="tp-learner-avatar">{learnerInitial}</span>
              <span className="tp-learner-name">{isAdminStaging ? 'Admin Test' : learnerAccount.name}</span>
            </div>
          )}

          <button
            type="button"
            className="tp-logout-btn"
            onClick={handleLogout}
            title={isAdminStaging ? 'Exit Admin Staging Mode' : 'Log out'}
          >
            <ObservatoryIcon name="logout" size={15} />
            <span className="tp-chip-label">{isAdminStaging ? 'Exit Test' : 'Log out'}</span>
          </button>
        </div>
      </div>
    </header>
  )
}

export default TopNavBar
