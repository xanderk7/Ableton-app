import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  classifyFile,
  getFileExtension,
  MAX_AUDIO_SIZE_BYTES,
  MAX_PROJECT_SIZE_BYTES,
  USER_QUOTA_BYTES,
  supabase,
} from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { analyzeAudioFile, analyzeProjectFile, type AudioAnalysis } from '../lib/analysis'
import { uploadFileWithProgress } from '../lib/uploadWithProgress'
import { getStorageUsed, formatBytes } from '../lib/beats'
import { CAMELOT_KEYS, GENRE_OPTIONS } from '../lib/camelot'

type Stage = 'idle' | 'validating' | 'analyzing' | 'ready' | 'uploading' | 'done'

export function Upload() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [stage, setStage] = useState<Stage>('idle')
  const [file, setFile] = useState<File | null>(null)
  const [fileType, setFileType] = useState<'audio' | 'project' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [progress, setProgress] = useState(0)
  const [usedBytes, setUsedBytes] = useState<number | null>(null)

  const [title, setTitle] = useState('')
  const [bpm, setBpm] = useState('')
  const [camelotKey, setCamelotKey] = useState('')
  const [genre, setGenre] = useState('')
  const [duration, setDuration] = useState<number | null>(null)
  const [bpmNote, setBpmNote] = useState<string | null>(null)
  const [keyNote, setKeyNote] = useState<string | null>(null)
  const [genreNote, setGenreNote] = useState<string | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (user) getStorageUsed(user.id).then(setUsedBytes).catch(() => {})
  }, [user])

  const resetForm = useCallback(() => {
    setStage('idle')
    setFile(null)
    setFileType(null)
    setError(null)
    setProgress(0)
    setTitle('')
    setBpm('')
    setCamelotKey('')
    setGenre('')
    setDuration(null)
    setBpmNote(null)
    setKeyNote(null)
    setGenreNote(null)
  }, [])

  async function handleFile(selected: File) {
    setError(null)
    const ext = getFileExtension(selected.name)
    const type = classifyFile(selected.name)

    if (!type) {
      setError(
        `Bestandstype ".${ext}" wordt niet ondersteund. Gebruik wav, mp3, flac, m4a, aiff (audio) of als, flp (DAW-project).`,
      )
      return
    }

    const maxSize = type === 'audio' ? MAX_AUDIO_SIZE_BYTES : MAX_PROJECT_SIZE_BYTES
    if (selected.size > maxSize) {
      setError(
        `Bestand is te groot (${formatBytes(selected.size)}). Maximum voor ${type === 'audio' ? 'audio' : 'projectbestanden'} is ${formatBytes(maxSize)}.`,
      )
      return
    }

    if (usedBytes !== null && usedBytes + selected.size > USER_QUOTA_BYTES) {
      setError(
        `Dit bestand past niet meer binnen je opslaglimiet van ${formatBytes(USER_QUOTA_BYTES)}. Verwijder eerst wat beats of kies een kleiner bestand.`,
      )
      return
    }

    setFile(selected)
    setFileType(type)
    setTitle(selected.name.replace(/\.[^/.]+$/, ''))
    setStage('analyzing')

    try {
      if (type === 'audio') {
        const result: AudioAnalysis = await analyzeAudioFile(selected)
        setBpm(result.bpm ? String(result.bpm) : '')
        setBpmNote(result.bpm ? `gedetecteerd (${Math.round(result.bpmConfidence * 100)}% zekerheid)` : 'kon niet worden gedetecteerd — vul handmatig in')
        setCamelotKey(result.camelotKey ?? '')
        setKeyNote(
          result.camelotKey
            ? `gedetecteerd als ${result.keyLabel} (${Math.round(result.keyConfidence * 100)}% zekerheid)`
            : 'kon niet worden gedetecteerd — kies handmatig',
        )
        setGenre(result.genre ?? '')
        setGenreNote(
          result.genre
            ? `ruwe suggestie op basis van tempo (${Math.round(result.genreConfidence * 100)}% zekerheid) — controleer dit`
            : 'niet te raden op basis van tempo alleen — kies handmatig',
        )
        setDuration(result.duration)
      } else {
        const result = await analyzeProjectFile(selected)
        setBpm(result.bpm ? String(result.bpm) : '')
        setBpmNote(
          result.detectable
            ? 'gedetecteerd uit projectbestand'
            : `tempo kon niet uit dit ${getFileExtension(selected.name).toUpperCase()}-bestand worden gelezen — vul handmatig in`,
        )
        setKeyNote('key kan niet uit projectbestanden worden gelezen — kies handmatig')
        setGenreNote('genre kan niet uit projectbestanden worden afgeleid — kies handmatig')
      }
    } catch (err) {
      setBpmNote('analyse mislukt — vul handmatig in')
      setKeyNote('analyse mislukt — kies handmatig')
      setGenreNote('analyse mislukt — kies handmatig')
      // eslint-disable-next-line no-console
      console.error(err)
    } finally {
      setStage('ready')
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const dropped = e.dataTransfer.files?.[0]
    if (dropped) handleFile(dropped)
  }

  function toggleBpm(factor: 2 | 0.5) {
    setBpm((prev) => {
      const num = parseFloat(prev)
      if (!Number.isFinite(num)) return prev
      return String(Math.round(num * factor * 100) / 100)
    })
  }

  async function handleUpload() {
    if (!file || !fileType || !user) return
    setError(null)
    setStage('uploading')
    setProgress(0)

    try {
      const ext = getFileExtension(file.name)
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`

      await uploadFileWithProgress(path, file, setProgress)

      const { error: insertError } = await supabase.from('beats').insert({
        user_id: user.id,
        title: title.trim() || file.name,
        bpm: bpm ? parseFloat(bpm) : null,
        key: camelotKey || null,
        genre: genre || null,
        file_path: path,
        file_type: fileType,
        duration,
        file_size: file.size,
        is_public: false,
      })

      if (insertError) {
        // Clean up the uploaded file if we couldn't save the record.
        await supabase.storage.from('beats').remove([path])
        throw insertError
      }

      setStage('done')
      setTimeout(() => navigate('/library'), 900)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload mislukt.')
      setStage('ready')
    }
  }

  const quotaUsedLabel = usedBytes !== null ? `${formatBytes(usedBytes)} / ${formatBytes(USER_QUOTA_BYTES)} gebruikt` : null

  return (
    <div className="container stack">
      <h1>Upload een beat</h1>
      {quotaUsedLabel && <p className="muted">{quotaUsedLabel}</p>}

      {stage === 'idle' && (
        <div
          className="card"
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          style={{
            textAlign: 'center',
            padding: 40,
            border: `2px dashed ${dragOver ? 'var(--accent)' : 'var(--border)'}`,
            cursor: 'pointer',
          }}
        >
          <p>Sleep een audio- of DAW-projectbestand hierheen, of tik om te kiezen.</p>
          <p className="muted">wav, mp3, flac, m4a, aiff · als, flp</p>
          <input
            ref={inputRef}
            type="file"
            accept=".wav,.mp3,.flac,.m4a,.aiff,.aif,.als,.flp"
            hidden
            onChange={(e) => {
              const selected = e.target.files?.[0]
              if (selected) handleFile(selected)
            }}
          />
        </div>
      )}

      {stage === 'analyzing' && (
        <div className="card">
          <p>Bestand wordt geanalyseerd (BPM, key, genre)...</p>
        </div>
      )}

      {(stage === 'ready' || stage === 'uploading' || stage === 'done') && file && (
        <div className="card stack">
          <p className="muted">{file.name}</p>

          <div className="field">
            <label htmlFor="title">Titel</label>
            <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor="bpm">BPM</label>
            <div className="row">
              <input
                id="bpm"
                className="input"
                type="number"
                step="0.01"
                value={bpm}
                onChange={(e) => setBpm(e.target.value)}
                placeholder="bv. 140"
              />
              <button type="button" className="btn btn-secondary" onClick={() => toggleBpm(2)}>
                x2
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => toggleBpm(0.5)}>
                ÷2
              </button>
            </div>
            {bpmNote && <p className="muted">{bpmNote}</p>}
          </div>

          <div className="field">
            <label htmlFor="key">Key (Camelot)</label>
            <select id="key" className="input" value={camelotKey} onChange={(e) => setCamelotKey(e.target.value)}>
              <option value="">Geen key</option>
              {CAMELOT_KEYS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
            {keyNote && <p className="muted">{keyNote}</p>}
          </div>

          <div className="field">
            <label htmlFor="genre">Genre</label>
            <select id="genre" className="input" value={genre} onChange={(e) => setGenre(e.target.value)}>
              <option value="">Geen genre</option>
              {GENRE_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            {genreNote && <p className="muted">{genreNote}</p>}
          </div>

          {error && <p className="error-text">{error}</p>}

          {stage === 'uploading' && (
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
                  width: `${Math.round(progress * 100)}%`,
                  background: 'var(--accent)',
                  transition: 'width 0.15s ease',
                }}
              />
            </div>
          )}

          {stage === 'done' ? (
            <p className="success-text">Geüpload! Je gaat terug naar je library...</p>
          ) : (
            <div className="row">
              <button className="btn" style={{ flex: 1 }} onClick={handleUpload} disabled={stage === 'uploading'}>
                {stage === 'uploading' ? `Uploaden... ${Math.round(progress * 100)}%` : 'Uploaden'}
              </button>
              <button className="btn btn-secondary" onClick={resetForm} disabled={stage === 'uploading'}>
                Annuleren
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
