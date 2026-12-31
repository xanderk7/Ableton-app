import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { listUserBeats } from '../lib/beats'
import type { Beat } from '../lib/database.types'
import { BeatCard } from '../components/BeatCard'

type SortKey = 'created_at' | 'title' | 'bpm' | 'key'

export function Library() {
  const { user, profile } = useAuth()
  const [beats, setBeats] = useState<Beat[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [bpmFilter, setBpmFilter] = useState('')
  const [keyFilter, setKeyFilter] = useState('')
  const [genreFilter, setGenreFilter] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('created_at')

  async function load() {
    if (!user) return
    setLoading(true)
    setError(null)
    try {
      const data = await listUserBeats(user.id)
      setBeats(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Laden mislukt.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const genres = useMemo(() => Array.from(new Set(beats.map((b) => b.genre).filter(Boolean))) as string[], [beats])
  const keys = useMemo(() => Array.from(new Set(beats.map((b) => b.key).filter(Boolean))) as string[], [beats])

  const filtered = useMemo(() => {
    let result = beats

    if (search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter((b) => b.title.toLowerCase().includes(q))
    }
    if (bpmFilter) {
      const target = parseFloat(bpmFilter)
      result = result.filter((b) => b.bpm && Math.abs(b.bpm - target) <= 2)
    }
    if (keyFilter) {
      result = result.filter((b) => b.key === keyFilter)
    }
    if (genreFilter) {
      result = result.filter((b) => b.genre === genreFilter)
    }

    const sorted = [...result].sort((a, b) => {
      switch (sortKey) {
        case 'title':
          return a.title.localeCompare(b.title)
        case 'bpm':
          return (a.bpm ?? 0) - (b.bpm ?? 0)
        case 'key':
          return (a.key ?? '').localeCompare(b.key ?? '')
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      }
    })

    return sorted
  }, [beats, search, bpmFilter, keyFilter, genreFilter, sortKey])

  return (
    <div className="container stack">
      <div className="row-between">
        <h1>Mijn beats</h1>
        <Link to="/upload" className="btn">
          + Upload
        </Link>
      </div>

      <div className="card stack">
        <input
          className="input"
          placeholder="Zoek op titel..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="row">
          <input
            className="input"
            placeholder="BPM (±2)"
            type="number"
            value={bpmFilter}
            onChange={(e) => setBpmFilter(e.target.value)}
            style={{ flex: 1 }}
          />
          <select className="input" value={keyFilter} onChange={(e) => setKeyFilter(e.target.value)} style={{ flex: 1 }}>
            <option value="">Alle keys</option>
            {keys.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <select
            className="input"
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            style={{ flex: 1 }}
          >
            <option value="">Alle genres</option>
            {genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select className="input" value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} style={{ flex: 1 }}>
            <option value="created_at">Nieuwste eerst</option>
            <option value="title">Titel A-Z</option>
            <option value="bpm">BPM</option>
            <option value="key">Key</option>
          </select>
        </div>
      </div>

      {loading && <p className="muted">Laden...</p>}
      {error && <p className="error-text">{error}</p>}
      {!loading && filtered.length === 0 && (
        <div className="card">
          <p className="muted">
            {beats.length === 0 ? 'Nog geen beats geüpload.' : 'Geen beats gevonden met deze filters.'}
          </p>
        </div>
      )}

      {filtered.map((beat) => (
        <BeatCard key={beat.id} beat={beat} producerTag={profile?.producer_tag ?? null} onChanged={load} />
      ))}
    </div>
  )
}
