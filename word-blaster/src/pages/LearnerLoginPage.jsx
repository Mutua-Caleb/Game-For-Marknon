import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion as Motion } from 'framer-motion'
import { learnerApi } from '../utils/api'
import AmbientBackdrop from '../components/AmbientBackdrop'
import { ObservatoryIcon } from '../components/RealmIcons'
import './LearnerLoginPage.css'

function LearnerLoginPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isRegistering, setIsRegistering] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!name.trim() || !pin.trim()) {
      setError('Please enter your name and PIN')
      return
    }

    if (pin.length < 4) {
      setError('PIN must be at least 4 digits')
      return
    }

    setIsLoading(true)

    try {
      let learner
      if (isRegistering) {
        learner = await learnerApi.register(name.trim(), pin.trim())
      } else {
        learner = await learnerApi.login(name.trim(), pin.trim())
      }

      localStorage.setItem('learnerAccount', JSON.stringify(learner))
      localStorage.setItem('learnerId', `learner_${learner.id}`)

      navigate('/')
    } catch (err) {
      if (isRegistering && err.status === 409) {
        setError('That name is already taken. Try logging in instead.')
      } else if (!isRegistering && err.status === 401) {
        setError('Wrong name or PIN. Try again.')
      } else {
        setError(err.message || 'Something went wrong')
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="learner-login-page" data-realm="maths">
      <AmbientBackdrop realm="maths" />

      <Motion.div
        className="login-card obs-panel"
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="login-crest">
          <span style={{ fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.04em' }}>WB</span>
        </div>

        <span className="login-eyebrow">CE 13+ Maths · English · French · CAT4</span>
        <h1 className="login-title">Word <span style={{ color: '#1c88f5' }}>Blaster</span></h1>

        <p className="login-subtitle">
          {isRegistering
            ? 'Create your student profile to track mastery and focus rewards'
            : 'Sign in with your name and PIN to start studying'}
        </p>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="name">Student Name</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              autoComplete="off"
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="pin">Access PIN</label>
            <input
              id="pin"
              type="password"
              className="pin-input mono-num"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••"
              inputMode="numeric"
              autoComplete="off"
            />
          </div>

          {error && (
            <Motion.div
              className="login-error"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <ObservatoryIcon name="alert" size={16} />
              <span>{error}</span>
            </Motion.div>
          )}

          <button type="submit" className="btn-tactile login-button" disabled={isLoading}>
            {isLoading ? 'Signing in...' : (isRegistering ? 'Create Student Profile' : 'Sign In & Start')}
            {!isLoading && <ObservatoryIcon name="arrow-right" size={18} />}
          </button>
        </form>

        <button
          type="button"
          className="toggle-mode"
          onClick={() => {
            setIsRegistering(!isRegistering)
            setError('')
          }}
        >
          {isRegistering ? 'Already registered? Sign in' : 'New scholar? Create an account'}
        </button>
      </Motion.div>
    </div>
  )
}

export default LearnerLoginPage
