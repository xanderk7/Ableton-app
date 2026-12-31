import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getPublicBeat, getSignedUrl, getProducerTag } from '../lib/beats'
import type { Beat } from '../lib/database.types'
import { WaveformPlayer } from '../components/WaveformPlayer'

export function SharedBeat() {
  const { beatId } = useParams<{ beatId: string }>()
  const [beat, setBeat] = useState<Beat | null>(null)
  const [producerTag, setProducerTag] = useState<string | null>(null)
  const [signedUrl, setSignedUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!beatId) return
    ;(async () => {
      try {
        const found = await getPublicBeat(beatId)
        if (!found) {
          setError('Deze beat is niet (meer) openbaar gedeeld.')
          return
        }
        setBeat(found)
        const [tag, url] = await Promise.all([getProducerTag(found.user_id), getSignedUrl(found.file_path)])
        setProducerTag(tag)
        setSignedUrl(url)
      } catch {
        setError('Kon deze beat niet laden.')
      } finally {
        setLoading(false)
      }
    })()
  }, [beatId])

  return (
    <div className="container stack">
      {loading && <p className="muted">Laden...</p>}
      {error && <p className="error-text">{error}</p>}
      {beat && (
        <div className="card stack">
          <h1>{beat.title}</h1>
          <div className="row">
            {producerTag && <span className="badge">{producerTag}</span>}
            {beat.bpm && <span className="badge">{beat.bpm} BPM</span>}
            {beat.key && <span className="badge">{beat.key}</span>}
            {beat.genre && <span className="badge">{beat.genre}</span>}
          </div>
          {beat.file_type === 'audio' && signedUrl ? (
            <WaveformPlayer audioUrl={signedUrl} />
          ) : (
            <p className="muted">Dit projectbestand heeft geen audiopreview.</p>
          )}
          <p className="muted">Gedeeld via BeatVault — alleen luisteren.</p>
        </div>
      )}
    </div>
  )
}
