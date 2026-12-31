import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { listUserBeats, getSignedUrl } from '../lib/beats'
import type { Beat } from '../lib/database.types'
import { renderFrame, type WaveformStyle } from '../lib/video/waveformRenderer'
import { startRecording, type RecordingHandle } from '../lib/video/recorder'

type Format = '9:16' | '1:1' | '16:9'
type LengthChoice = 15 | 30 | 60 | 'fragment'

const FORMAT_DIMENSIONS: Record<Format, { width: number; height: number }> = {
  '9:16': { width: 720, height: 1280 },
  '1:1': { width: 720, height: 720 },
  '16:9': { width: 1280, height: 720 },
}

export function VideoGenerator() {
  const { user, profile } = useAuth()
  const [beats, setBeats] = useState<Beat[]>([])
  const [selectedBeatId, setSelectedBeatId] = useState('')
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [peaks, setPeaks] = useState<number[] | null>(null)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [loadingBeat, setLoadingBeat] = useState(false)

  const [style, setStyle] = useState<WaveformStyle>('bars')
  const [format, setFormat] = useState<Format>('9:16')
  const [waveColor, setWaveColor] = useState('#3a3a48')
  const [playedColor, setPlayedColor] = useState('#7c5cff')
  const [bgColor, setBgColor] = useState('#0b0b0f')
  const [bgColor2, setBgColor2] = useState('#1b1b24')
  const [lengthChoice, setLengthChoice] = useState<LengthChoice>(15)
  const [fragmentStart, setFragmentStart] = useState(0)

  const [recording, setRecording] = useState(false)
  const [recordProgress, setRecordProgress] = useState(0)
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [downloadExt, setDownloadExt] = useState('webm')

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const rafRef = useRef<number | null>(null)
  const recordingHandleRef = useRef<RecordingHandle | null>(null)

  const selectedBeat = beats.find((b) => b.id === selectedBeatId) ?? null
  const clipLength = lengthChoice === 'fragment' ? Math.min(30, duration) : lengthChoice

  useEffect(() => {
    if (user) listUserBeats(user.id).then((all) => setBeats(all.filter((b) => b.file_type === 'audio')))
  }, [user])

  useEffect(() => {
    if (!selectedBeatId) return
    setLoadingBeat(true)
    setError(null)
    setPeaks(null)
    setDownloadUrl(null)
    ;(async () => {
      try {
        const beat = beats.find((b) => b.id === selectedBeatId)
        if (!beat) return
        const url = await getSignedUrl(beat.file_path)
        setAudioUrl(url)

        const response = await fetch(url)
        const arrayBuffer = await response.arrayBuffer()
        const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext
        const ctx = new AudioContextCtor()
        const buffer = await ctx.decodeAudioData(arrayBuffer)
        ctx.close()

        const channel = buffer.getChannelData(0)
        const sampleCount = 150
        const blockSize = Math.floor(channel.length / sampleCount)
        const result: number[] = []
        for (let i = 0; i < sampleCount; i++) {
          let max = 0
          const start = i * blockSize
          for (let j = 0; j < blockSize; j++) {
            const v = Math.abs(channel[start + j] ?? 0)
            if (v > max) max = v
          }
          result.push(max)
        }
        setPeaks(result)
        setDuration(buffer.duration)
        setFragmentStart(0)
      } catch {
        setError('Kon deze beat niet laden voor de video generator.')
      } finally {
        setLoadingBeat(false)
      }
    })()
  }, [selectedBeatId, beats])

  // Live preview render loop — always redraws the canvas from the audio
  // element's current position, whether it's playing or paused.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !peaks || !selectedBeat) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { width, height } = FORMAT_DIMENSIONS[format]
    canvas.width = width
    canvas.height = height

    function draw() {
      const audio = audioRef.current
      const clipStart = lengthChoice === 'fragment' ? fragmentStart : 0
      const elapsed = audio ? audio.currentTime - clipStart : 0
      const progress = clipLength > 0 ? Math.max(0, Math.min(1, elapsed / clipLength)) : 0

      renderFrame(ctx!, width, height, {
        style,
        peaks: peaks!,
        progress,
        waveColor,
        playedColor,
        backgroundColor: bgColor,
        backgroundColor2: bgColor2,
        title: selectedBeat!.title,
        producerTag: profile?.producer_tag ?? '',
        bpm: selectedBeat!.bpm,
        musicalKey: selectedBeat!.key,
        genre: selectedBeat!.genre,
      })

      rafRef.current = requestAnimationFrame(draw)
    }

    draw()
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [peaks, selectedBeat, style, format, waveColor, playedColor, bgColor, bgColor2, lengthChoice, fragmentStart, clipLength, profile])

  async function handleRecord() {
    const audio = audioRef.current
    const canvas = canvasRef.current
    if (!audio || !canvas || !audioUrl) return

    setError(null)
    setDownloadUrl(null)
    setRecording(true)
    setRecordProgress(0)

    try {
      const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext
      const audioCtx = new AudioContextCtor()
      const source = audioCtx.createMediaElementSource(audio)
      const dest = audioCtx.createMediaStreamDestination()
      source.connect(dest)
      source.connect(audioCtx.destination)

      const clipStart = lengthChoice === 'fragment' ? fragmentStart : 0
      audio.currentTime = clipStart
      await audio.play()

      const handle = startRecording(canvas, dest.stream)
      recordingHandleRef.current = handle
      setDownloadExt(handle.mimeType.includes('mp4') ? 'mp4' : 'webm')

      const start = performance.now()
      await new Promise<void>((resolve) => {
        const interval = setInterval(() => {
          const elapsed = (performance.now() - start) / 1000
          setRecordProgress(Math.min(1, elapsed / clipLength))
          if (elapsed >= clipLength) {
            clearInterval(interval)
            resolve()
          }
        }, 100)
      })

      audio.pause()
      const blob = await handle.stop()
      await audioCtx.close()

      setDownloadUrl(URL.createObjectURL(blob))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Opnemen van video is mislukt.')
    } finally {
      setRecording(false)
      recordingHandleRef.current = null
    }
  }

  return (
    <div className="container stack">
      <h1>Social video maker</h1>

      <div className="card stack">
        <div className="field">
          <label>Kies een beat</label>
          <select className="input" value={selectedBeatId} onChange={(e) => setSelectedBeatId(e.target.value)}>
            <option value="">-- kies een beat --</option>
            {beats.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </div>
        {beats.length === 0 && <p className="muted">Upload eerst een audiobestand in je library.</p>}
      </div>

      {loadingBeat && <p className="muted">Beat wordt geladen...</p>}
      {error && <p className="error-text">{error}</p>}

      {selectedBeat && peaks && (
        <>
          <div className="card stack">
            <canvas
              ref={canvasRef}
              style={{
                width: '100%',
                maxWidth: 320,
                margin: '0 auto',
                aspectRatio: `${FORMAT_DIMENSIONS[format].width} / ${FORMAT_DIMENSIONS[format].height}`,
                borderRadius: 10,
                display: 'block',
              }}
            />
            <audio ref={audioRef} src={audioUrl ?? undefined} style={{ display: 'none' }} />
          </div>

          <div className="card stack">
            <div className="field">
              <label>Waveform-stijl</label>
              <div className="row">
                {(['bars', 'line', 'circle'] as WaveformStyle[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={s === style ? 'btn' : 'btn btn-secondary'}
                    style={{ flex: 1 }}
                    onClick={() => setStyle(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>Formaat</label>
              <div className="row">
                {(['9:16', '1:1', '16:9'] as Format[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={f === format ? 'btn' : 'btn btn-secondary'}
                    style={{ flex: 1 }}
                    onClick={() => setFormat(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="row">
              <div className="field" style={{ flex: 1 }}>
                <label>Waveform-kleur</label>
                <input type="color" className="input" value={waveColor} onChange={(e) => setWaveColor(e.target.value)} />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label>Afspeel-kleur</label>
                <input
                  type="color"
                  className="input"
                  value={playedColor}
                  onChange={(e) => setPlayedColor(e.target.value)}
                />
              </div>
            </div>
            <div className="row">
              <div className="field" style={{ flex: 1 }}>
                <label>Achtergrond (boven)</label>
                <input type="color" className="input" value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label>Achtergrond (onder)</label>
                <input type="color" className="input" value={bgColor2} onChange={(e) => setBgColor2(e.target.value)} />
              </div>
            </div>

            <div className="field">
              <label>Lengte</label>
              <div className="row">
                {[15, 30, 60].map((len) => (
                  <button
                    key={len}
                    type="button"
                    className={lengthChoice === len ? 'btn' : 'btn btn-secondary'}
                    style={{ flex: 1 }}
                    onClick={() => setLengthChoice(len as LengthChoice)}
                    disabled={len > duration}
                  >
                    {len}s
                  </button>
                ))}
                <button
                  type="button"
                  className={lengthChoice === 'fragment' ? 'btn' : 'btn btn-secondary'}
                  style={{ flex: 1 }}
                  onClick={() => setLengthChoice('fragment')}
                >
                  Fragment
                </button>
              </div>
              {lengthChoice === 'fragment' && (
                <div className="stack" style={{ marginTop: 8 }}>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, duration - 1)}
                    step={0.5}
                    value={fragmentStart}
                    onChange={(e) => setFragmentStart(parseFloat(e.target.value))}
                  />
                  <p className="muted">
                    Start bij {fragmentStart.toFixed(1)}s, 30s fragment (max {duration.toFixed(0)}s beschikbaar)
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="card stack">
            {!recording && !downloadUrl && (
              <button className="btn btn-block" onClick={handleRecord}>
                Video opnemen ({clipLength}s)
              </button>
            )}
            {recording && (
              <div className="stack">
                <p className="muted">Opnemen... {Math.round(recordProgress * 100)}%</p>
                <div style={{ height: 8, borderRadius: 999, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${recordProgress * 100}%`,
                      background: 'var(--accent)',
                    }}
                  />
                </div>
              </div>
            )}
            {downloadUrl && (
              <div className="stack">
                <video src={downloadUrl} controls style={{ width: '100%', borderRadius: 10 }} />
                <a className="btn btn-block" href={downloadUrl} download={`${selectedBeat.title}.${downloadExt}`}>
                  Download .{downloadExt}
                </a>
                <button className="btn btn-secondary btn-block" onClick={() => setDownloadUrl(null)}>
                  Opnieuw opnemen
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
