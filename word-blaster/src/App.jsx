import { Routes, Route, Navigate } from 'react-router-dom'
import HomePage from './pages/HomePage'
import GamePage from './pages/GamePage'
import SequenceGamePage from './pages/SequenceGamePage'
import DiagramGamePage from './pages/DiagramGamePage'
import TopicSelectPage from './pages/TopicSelectPage'
import ResultsPage from './pages/ResultsPage'
import AdminPage from './pages/AdminPage'
import AdminLogin from './pages/AdminLogin'
import LearnerLoginPage from './pages/LearnerLoginPage'
import WritingPage from './pages/WritingPage'
import LatinWorldPage from './pages/LatinWorldPage'
import SpeedMathPage from './pages/SpeedMathPage'
import ChemistryPage from './pages/ChemistryPage'
import EnglishMemoryLabPage from './pages/EnglishMemoryLabPage'
import StagingEnglishStudioPage from './pages/StagingEnglishStudioPage'
import StagingMathsWorksheetPage from './pages/StagingMathsWorksheetPage'
import LatinStudioPage from './pages/LatinStudioPage'
import Cat4LabPage from './pages/Cat4LabPage'
import FrenchAtelierPage from './pages/FrenchAtelierPage'
import FocusRewardTracker from './components/FocusRewardTracker'
import OfflineSyncBanner from './components/OfflineSyncBanner'
import { FEATURE_FLAGS } from './data/curriculum'
import { useDailySubjects } from './utils/dailySubjects'
import { hasAdminToken, useAdminPreviewMode } from './utils/adminPreview'
import './App.css'

// Check if learner is logged in (or admin is in Staging/Test mode)
function RequireLearner({ children }) {
  const isAdminStaging = useAdminPreviewMode()
  const learnerAccount = localStorage.getItem('learnerAccount')
  if (!learnerAccount && !isAdminStaging) {
    return <Navigate to="/login" replace />
  }
  return children
}

// Strict Admin-Only guard for experimental staging prototypes (never accessible to learners)
function RequireAdminStaging({ children }) {
  if (!hasAdminToken()) {
    return <Navigate to="/" replace />
  }
  return children
}

// Enforce today's 3 compulsory subjects (Maths, English, French) for learners; Admin Staging unlocks preview mode
function RequireTodaySubject({ realmId, children }) {
  const isAdminStaging = useAdminPreviewMode()
  const dailyMission = useDailySubjects()
  if (!isAdminStaging && !dailyMission.realmIds.includes(realmId)) {
    return <Navigate to="/" replace />
  }
  return children
}

function FeatureGate({ enabled, children }) {
  if (!enabled) {
    return <Navigate to="/" replace />
  }
  return children
}

function App() {
  return (
    <div className="app">
      <FocusRewardTracker />
      <OfflineSyncBanner />
      <Routes>
        <Route path="/login" element={<LearnerLoginPage />} />
        <Route path="/" element={<RequireLearner><HomePage /></RequireLearner>} />
        <Route path="/topics" element={<RequireLearner><TopicSelectPage /></RequireLearner>} />
        <Route
          path="/reading"
          element={
            <RequireLearner>
              <RequireTodaySubject realmId="english">
                <StagingEnglishStudioPage mode="live" />
              </RequireTodaySubject>
            </RequireLearner>
          }
        />
        <Route
          path="/cat4"
          element={
            <RequireLearner>
              <FeatureGate enabled={FEATURE_FLAGS.showCat4}>
                <RequireTodaySubject realmId="cat4">
                  <Cat4LabPage />
                </RequireTodaySubject>
              </FeatureGate>
            </RequireLearner>
          }
        />
        <Route
          path="/french"
          element={
            <RequireLearner>
              <RequireTodaySubject realmId="french">
                <FrenchAtelierPage />
              </RequireTodaySubject>
            </RequireLearner>
          }
        />
        <Route
          path="/maths-forge"
          element={
            <RequireLearner>
              <RequireTodaySubject realmId="maths">
                <StagingMathsWorksheetPage mode="live" />
              </RequireTodaySubject>
            </RequireLearner>
          }
        />
        <Route path="/play" element={<RequireLearner><GamePage /></RequireLearner>} />
        <Route
          path="/play/sequence"
          element={
            <RequireLearner>
              <FeatureGate enabled={FEATURE_FLAGS.showSequenceAndDiagramModes}>
                <SequenceGamePage />
              </FeatureGate>
            </RequireLearner>
          }
        />
        <Route
          path="/play/diagram"
          element={
            <RequireLearner>
              <FeatureGate enabled={FEATURE_FLAGS.showSequenceAndDiagramModes}>
                <DiagramGamePage />
              </FeatureGate>
            </RequireLearner>
          }
        />
        <Route
          path="/writing"
          element={
            <RequireLearner>
              <FeatureGate enabled={FEATURE_FLAGS.showDrawingWriting}>
                <WritingPage />
              </FeatureGate>
            </RequireLearner>
          }
        />
        <Route
          path="/latin"
          element={
            <RequireLearner>
              <FeatureGate enabled={FEATURE_FLAGS.showLatin}>
                <LatinWorldPage />
              </FeatureGate>
            </RequireLearner>
          }
        />
        <Route
          path="/math"
          element={
            <RequireLearner>
              <FeatureGate enabled={FEATURE_FLAGS.showSoroMathWarmup}>
                <RequireTodaySubject realmId="maths">
                  <SpeedMathPage />
                </RequireTodaySubject>
              </FeatureGate>
            </RequireLearner>
          }
        />
        <Route
          path="/chemistry"
          element={
            <RequireLearner>
              <FeatureGate enabled={FEATURE_FLAGS.showChemistry}>
                <ChemistryPage />
              </FeatureGate>
            </RequireLearner>
          }
        />
        <Route path="/results" element={<RequireLearner><ResultsPage /></RequireLearner>} />
        <Route
          path="/staging/english-memory"
          element={
            <RequireAdminStaging>
              <EnglishMemoryLabPage />
            </RequireAdminStaging>
          }
        />
        <Route
          path="/staging/english-studio"
          element={
            <RequireAdminStaging>
              <StagingEnglishStudioPage mode="staging" />
            </RequireAdminStaging>
          }
        />
        <Route
          path="/staging/maths-worksheet"
          element={
            <RequireAdminStaging>
              <StagingMathsWorksheetPage mode="staging" />
            </RequireAdminStaging>
          }
        />
        <Route
          path="/staging/latin-studio"
          element={
            <RequireAdminStaging>
              <LatinStudioPage />
            </RequireAdminStaging>
          }
        />
        <Route path="/admin-portal-x7k9" element={<AdminLogin />} />
        <Route path="/admin-dashboard" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default App
