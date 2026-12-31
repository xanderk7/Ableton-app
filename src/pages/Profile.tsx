import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase, BEATS_BUCKET } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { getStorageUsed, quotaInfo } from '../lib/beats'

export function Profile() {
  const { user, profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [producerTag, setProducerTag] = useState(profile?.producer_tag ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [usedBytes, setUsedBytes] = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setProducerTag(profile?.producer_tag ?? '')
  }, [profile])

  useEffect(() => {
    if (user) getStorageUsed(user.id).then(setUsedBytes).catch(() => setUsedBytes(null))
  }, [user])

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setError(null)
    setInfo(null)
    if (producerTag.trim().length < 2) {
      setError('Producer tag moet minstens 2 tekens zijn.')
      return
    }
    setSaving(true)
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ producer_tag: producerTag.trim() })
      .eq('id', user.id)
    setSaving(false)
    if (updateError) {
      setError(updateError.message)
      return
    }
    await refreshProfile()
    setInfo('Profiel bijgewerkt.')
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  async function handleDeleteAccount() {
    if (!user) return
    setDeleting(true)
    setError(null)
    try {
      // Remove every file this user stored, then their rows, then the auth
      // user itself via the delete_own_account RPC (beats/profile cascade).
      const { data: files, error: listError } = await supabase.storage
        .from(BEATS_BUCKET)
        .list(user.id, { limit: 1000 })
      if (listError) throw listError
      if (files && files.length > 0) {
        const paths = files.map((f) => `${user.id}/${f.name}`)
        const { error: removeError } = await supabase.storage.from(BEATS_BUCKET).remove(paths)
        if (removeError) throw removeError
      }
      const { error: rpcError } = await supabase.rpc('delete_own_account')
      if (rpcError) throw rpcError
      await supabase.auth.signOut()
      navigate('/register')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verwijderen van account is mislukt.')
      setDeleting(false)
    }
  }

  const quota = usedBytes !== null ? quotaInfo(usedBytes) : null

  return (
    <div className="container stack">
      <div className="card stack">
        <h1>Profiel</h1>
        <p className="muted">{user?.email}</p>
        <form onSubmit={handleSave} className="stack">
          <div className="field">
            <label htmlFor="producerTag">Producer tag</label>
            <input
              id="producerTag"
              className="input"
              value={producerTag}
              onChange={(e) => setProducerTag(e.target.value)}
              minLength={2}
              maxLength={32}
              required
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          {info && <p className="success-text">{info}</p>}
          <button className="btn btn-block" type="submit" disabled={saving}>
            {saving ? 'Opslaan...' : 'Opslaan'}
          </button>
        </form>
      </div>

      <div className="card stack">
        <h2>Opslag</h2>
        {quota ? (
          <div className="stack" style={{ gap: 6 }}>
            <div
              style={{
                height: 8,
                borderRadius: 999,
                background: 'var(--bg-elevated)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${quota.percent}%`,
                  background: quota.percent > 90 ? 'var(--danger)' : 'var(--accent)',
                }}
              />
            </div>
            <p className="muted">{quota.label} gebruikt</p>
          </div>
        ) : (
          <p className="muted">Laden...</p>
        )}
      </div>

      <div className="card stack">
        <button className="btn btn-secondary btn-block" onClick={handleLogout} type="button">
          Uitloggen
        </button>
      </div>

      <div className="card stack">
        <h2>Gevarenzone</h2>
        <p className="muted">
          Dit verwijdert je account, profiel, alle beats en geüploade bestanden permanent. Dit
          kan niet ongedaan gemaakt worden.
        </p>
        {!confirmDelete ? (
          <button className="btn btn-danger btn-block" onClick={() => setConfirmDelete(true)} type="button">
            Verwijder mijn account en alle data
          </button>
        ) : (
          <div className="stack">
            <p className="error-text">Weet je het zeker? Dit is onomkeerbaar.</p>
            <div className="row">
              <button
                className="btn btn-danger"
                style={{ flex: 1 }}
                onClick={handleDeleteAccount}
                disabled={deleting}
                type="button"
              >
                {deleting ? 'Bezig...' : 'Ja, verwijder alles'}
              </button>
              <button
                className="btn btn-secondary"
                style={{ flex: 1 }}
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                type="button"
              >
                Annuleren
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
