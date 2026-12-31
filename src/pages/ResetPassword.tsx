import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

export function ResetPassword() {
  const { session } = useAuth()
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // When the user arrives here via the password-reset email link, Supabase
  // creates a recovery session for them — in that case we let them set a
  // new password directly instead of asking for their e-mail again.
  const inRecoverySession = Boolean(session)

  async function handleRequestReset(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setLoading(true)
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname + '#/reset-password',
    })
    setLoading(false)
    if (resetError) {
      setError(resetError.message)
      return
    }
    setInfo('Check je e-mail voor de link om je wachtwoord opnieuw in te stellen.')
  }

  async function handleSetNewPassword(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setLoading(true)
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
    setLoading(false)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setInfo('Wachtwoord bijgewerkt! Je kunt nu verder.')
  }

  return (
    <div className="container">
      <div className="card stack">
        <h1>Wachtwoord resetten</h1>
        {inRecoverySession ? (
          <form onSubmit={handleSetNewPassword} className="stack">
            <div className="field">
              <label htmlFor="newPassword">Nieuw wachtwoord</label>
              <input
                id="newPassword"
                type="password"
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            {error && <p className="error-text">{error}</p>}
            {info && <p className="success-text">{info}</p>}
            <button className="btn btn-block" type="submit" disabled={loading}>
              {loading ? 'Bezig...' : 'Wachtwoord opslaan'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRequestReset} className="stack">
            <div className="field">
              <label htmlFor="email">E-mail</label>
              <input
                id="email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            {error && <p className="error-text">{error}</p>}
            {info && <p className="success-text">{info}</p>}
            <button className="btn btn-block" type="submit" disabled={loading}>
              {loading ? 'Bezig...' : 'Stuur resetlink'}
            </button>
          </form>
        )}
        <p className="muted">
          <Link to="/login">Terug naar inloggen</Link>
        </p>
      </div>
    </div>
  )
}
