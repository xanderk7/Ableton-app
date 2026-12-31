import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export function Register() {
  const navigate = useNavigate()
  const [producerTag, setProducerTag] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)

    if (!agreed) {
      setError('Je moet akkoord gaan met de voorwaarden om een account te maken.')
      return
    }
    if (producerTag.trim().length < 2) {
      setError('Producer tag moet minstens 2 tekens zijn.')
      return
    }

    setLoading(true)
    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { producer_tag: producerTag.trim() },
      },
    })
    setLoading(false)

    if (signUpError) {
      setError(signUpError.message)
      return
    }

    setInfo('Account aangemaakt! Check je e-mail om je account te bevestigen, log daarna in.')
    setTimeout(() => navigate('/login'), 2500)
  }

  async function handleGoogle() {
    setError(null)
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname },
    })
    if (oauthError) setError(oauthError.message)
  }

  return (
    <div className="container">
      <div className="card stack">
        <h1>Account aanmaken</h1>
        <form onSubmit={handleSubmit} className="stack">
          <div className="field">
            <label htmlFor="producerTag">Producer tag</label>
            <input
              id="producerTag"
              className="input"
              placeholder="bv. DJKX"
              value={producerTag}
              onChange={(e) => setProducerTag(e.target.value)}
              required
              minLength={2}
              maxLength={32}
            />
          </div>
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
          <div className="field">
            <label htmlFor="password">Wachtwoord</label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <label className="row" style={{ fontSize: 13, alignItems: 'flex-start' }}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              style={{ marginTop: 3 }}
            />
            <span>
              Ik ga akkoord met de voorwaarden en het privacybeleid. Deze app volgt geen
              tracking; je kunt je account en data op elk moment verwijderen.
            </span>
          </label>
          {error && <p className="error-text">{error}</p>}
          {info && <p className="success-text">{info}</p>}
          <button className="btn btn-block" type="submit" disabled={loading}>
            {loading ? 'Bezig...' : 'Account aanmaken'}
          </button>
        </form>
        <button className="btn btn-secondary btn-block" onClick={handleGoogle} type="button">
          Doorgaan met Google
        </button>
        <p className="muted">
          Al een account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  )
}
