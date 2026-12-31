// BPM estimation via an energy-envelope autocorrelation: a classic,
// honest DSP technique (no ML, no external service). Accuracy is decent
// for beats with a clear rhythmic pulse, and the UI always lets the user
// correct it (including a quick x2/÷2 toggle for octave errors).
export interface BpmResult {
  bpm: number | null
  confidence: number // 0..1
}

const MIN_BPM = 70
const MAX_BPM = 180
const ENVELOPE_RATE = 200 // Hz, after downsampling

export function detectBpm(mono: Float32Array, sampleRate: number): BpmResult {
  if (mono.length < sampleRate * 2) return { bpm: null, confidence: 0 }

  const blockSize = Math.floor(sampleRate / ENVELOPE_RATE)
  const envelopeLength = Math.floor(mono.length / blockSize)
  if (envelopeLength < ENVELOPE_RATE * 2) return { bpm: null, confidence: 0 }

  // Rectified block-energy envelope.
  const envelope = new Float64Array(envelopeLength)
  for (let i = 0; i < envelopeLength; i++) {
    let sum = 0
    const start = i * blockSize
    for (let j = 0; j < blockSize; j++) {
      const v = mono[start + j] ?? 0
      sum += v * v
    }
    envelope[i] = Math.sqrt(sum / blockSize)
  }

  // Remove DC offset and emphasize onsets via a simple derivative (half-wave rectified).
  let mean = 0
  for (let i = 0; i < envelopeLength; i++) mean += envelope[i]
  mean /= envelopeLength

  const onset = new Float64Array(envelopeLength)
  for (let i = 1; i < envelopeLength; i++) {
    const diff = envelope[i] - mean - (envelope[i - 1] - mean)
    onset[i] = diff > 0 ? diff : 0
  }

  const minLag = Math.floor((60 / MAX_BPM) * ENVELOPE_RATE)
  const maxLag = Math.ceil((60 / MIN_BPM) * ENVELOPE_RATE)

  let bestLag = -1
  let bestScore = -Infinity
  const scores: number[] = []
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0
    for (let i = lag; i < envelopeLength; i++) {
      sum += onset[i] * onset[i - lag]
    }
    scores.push(sum)
    if (sum > bestScore) {
      bestScore = sum
      bestLag = lag
    }
  }

  if (bestLag <= 0 || bestScore <= 0) return { bpm: null, confidence: 0 }

  const bpm = Math.round((60 / bestLag) * ENVELOPE_RATE)

  // Confidence: how dominant the best peak is relative to the average score.
  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length
  const confidence = avgScore > 0 ? Math.max(0, Math.min(1, (bestScore / avgScore - 1) / 4)) : 0

  return { bpm, confidence }
}
