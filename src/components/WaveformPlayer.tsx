import { useEffect, useRef, useState } from 'react'

interface WaveformPlayerProps {
  audioUrl: string
}

// Lightweight canvas waveform + play/pause/seek, built directly on the
// Web Audio API / <audio> element — no extra charting library needed.
export function WaveformPlayer({ audioUrl }: WaveformPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const [peaks, setPeaks] = useState<number[] | null>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setPeaks(null)
    setLoadError(null)

    async function loadPeaks() {
      try {
        const response = await fetch(audioUrl)
        const arrayBuffer = await response.arrayBuffer()
        const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext
        const ctx = new AudioContextCtor()
        const buffer = await ctx.decodeAudioData(arrayBuffer)
        ctx.close()
        if (cancelled) return

        const channel = buffer.getChannelData(0)
        const samples = 120
        const blockSize = Math.floor(channel.length / samples)
        const result: number[] = []
        for (let i = 0; i < samples; i++) {
          let max = 0
          const start = i * blockSize
          for (let j = 0; j < blockSize; j++) {
            const v = Math.abs(channel[start + j] ?? 0)
            if (v > max) max = v
          }
          result.push(max)
        }
        setPeaks(result)
      } catch {
        if (!cancelled) setLoadError('Waveform kon niet geladen worden.')
      }
    }

    loadPeaks()
    return () => {
      cancelled = true
    }
  }, [audioUrl])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !peaks) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = canvas.width
    const height = canvas.height
    ctx.clearRect(0, 0, width, height)

    const barWidth = width / peaks.length
    const playedBars = Math.floor(peaks.length * progress)

    peaks.forEach((peak, i) => {
      const barHeight = Math.max(2, peak * height)
      const x = i * barWidth
      const y = (height - barHeight) / 2
      ctx.fillStyle = i < playedBars ? '#7c5cff' : '#3a3a48'
      ctx.fillRect(x, y, barWidth * 0.7, barHeight)
    })
  }, [peaks, progress])

  function togglePlay() {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
    } else {
      audio.play()
    }
  }

  function handleSeek(e: React.MouseEvent<HTMLCanvasElement>) {
    const audio = audioRef.current
    const canvas = canvasRef.current
    if (!audio || !canvas || !audio.duration) return
    const rect = canvas.getBoundingClientRect()
    const fraction = (e.clientX - rect.left) / rect.width
    audio.currentTime = fraction * audio.duration
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <canvas
        ref={canvasRef}
        width={480}
        height={48}
        style={{ width: '100%', height: 48, cursor: 'pointer' }}
        onClick={handleSeek}
      />
      <div className="row">
        <button type="button" className="btn btn-secondary" onClick={togglePlay}>
          {playing ? '⏸' : '▶'}
        </button>
        <audio
          ref={audioRef}
          src={audioUrl}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(e) => {
            const audio = e.currentTarget
            if (audio.duration) setProgress(audio.currentTime / audio.duration)
          }}
          style={{ display: 'none' }}
        />
        {loadError && <span className="muted">{loadError}</span>}
      </div>
    </div>
  )
}
