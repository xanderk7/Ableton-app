import { useEffect, useState } from 'react'
import type { Beat } from '../lib/database.types'
import { getSignedUrl, deleteBeat, updateBeat } from '../lib/beats'
import { WaveformPlayer } from './WaveformPlayer'
import { CAMELOT_KEYS, GENRE_OPTIONS } from '../lib/camelot'

interface BeatCardProps {
  beat: Beat
  producerTag: string | null
  onChanged: () => void
}

export function BeatCard({ beat, producerTag, onChanged }: BeatCardProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [title, setTitle] = useState(beat.title)
  const [bpm, setBpm] = useState(beat.bpm?.toString() ?? '')
  const [key, setKey] = useState(beat.key ?? '')
  const [genre, setGenre] = useState(beat.genre ?? '')
  const [isPublic, setIsPublic] = useState(beat.is_public)

  useEffect(() => {
    if (expanded && !signedUrl) {
      getSignedUrl(beat.file_path).then(setSignedUrl).catch(() => setError('Kon bestand niet laden.'))
    }
  }, [expanded, signedUrl, beat.file_path])

  async function handleDelete() {
    if (!confirm(`"${beat.title}" verwijderen? Dit kan niet ongedaan gemaakt worden.`)) return
    setBusy(true)
    try {
      await deleteBeat(beat)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verwijderen mislukt.')
      setBusy(false)
    }
  }

  async function handleDownload() {
    const url = signedUrl ?? (await getSignedUrl(beat.file_path))
    const a = document.createElement('a')
    a.href = url
    a.download = beat.title
    a.click()
  }

  async function handleSaveEdit() {
    setBusy(true)
    setError(null)
    try {
      await updateBeat(beat.id, {
        title: title.trim() || beat.title,
        bpm: bpm ? parseFloat(bpm) : null,
        key: key || null,
        genre: genre || null,
        is_public: isPublic,
      })
      setEditing(false)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Opslaan mislukt.')
    } finally {
      setBusy(false)
    }
  }

  const shareUrl = `${window.location.origin}${window.location.pathname}#/share/${beat.id}`

  return (
    <div className="card stack">
      <div className="row-between" style={{ cursor: 'pointer' }} onClick={() => setExpanded((v) => !v)}>
        <div>
          <strong>{beat.title}</strong>
          <div className="row" style={{ marginTop: 4 }}>
            {producerTag && <span className="badge">{producerTag}</span>}
            {beat.bpm && <span className="badge">{beat.bpm} BPM</span>}
            {beat.key && <span className="badge">{beat.key}</span>}
            {beat.genre && <span className="badge">{beat.genre}</span>}
          </div>
        </div>
        <span className="muted">{expanded ? '▲' : '▼'}</span>
      </div>

      {expanded && (
        <div className="stack">
          {beat.file_type === 'audio' && signedUrl && <WaveformPlayer audioUrl={signedUrl} />}
          {beat.file_type === 'project' && <p className="muted">DAW-projectbestand — geen preview beschikbaar.</p>}
          {error && <p className="error-text">{error}</p>}

          {editing ? (
            <div className="stack">
              <div className="field">
                <label>Titel</label>
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="field">
                <label>BPM</label>
                <input
                  className="input"
                  type="number"
                  step="0.01"
                  value={bpm}
                  onChange={(e) => setBpm(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Key</label>
                <select className="input" value={key} onChange={(e) => setKey(e.target.value)}>
                  <option value="">Geen key</option>
                  {CAMELOT_KEYS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Genre</label>
                <select className="input" value={genre} onChange={(e) => setGenre(e.target.value)}>
                  <option value="">Geen genre</option>
                  {GENRE_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <label className="row">
                <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
                <span>Openbaar deelbaar (alleen luisteren via link)</span>
              </label>
              <div className="row">
                <button className="btn" style={{ flex: 1 }} onClick={handleSaveEdit} disabled={busy}>
                  Opslaan
                </button>
                <button className="btn btn-secondary" onClick={() => setEditing(false)} disabled={busy}>
                  Annuleren
                </button>
              </div>
            </div>
          ) : (
            <div className="stack">
              {beat.is_public && (
                <div className="field">
                  <label>Deel-link</label>
                  <input className="input" readOnly value={shareUrl} onClick={(e) => e.currentTarget.select()} />
                </div>
              )}
              <div className="row">
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={handleDownload}>
                  Download
                </button>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setEditing(true)}>
                  Bewerken
                </button>
                <button className="btn btn-danger" style={{ flex: 1 }} onClick={handleDelete} disabled={busy}>
                  Verwijderen
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
