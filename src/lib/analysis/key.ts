import { fft, hannWindow } from './fft'

// Key detection via a 12-bin chroma vector matched against the
// Krumhansl-Kessler major/minor key profiles. Standard, well-documented
// music-information-retrieval technique — not a guess dressed up as one.
export interface KeyResult {
  camelot: string | null
  label: string | null // e.g. "A minor"
  confidence: number // 0..1
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

const MAJOR_CAMELOT = ['8B', '3B', '10B', '5B', '12B', '7B', '2B', '9B', '4B', '11B', '6B', '1B']
const MINOR_CAMELOT = ['5A', '12A', '7A', '2A', '9A', '4A', '11A', '6A', '1A', '8A', '3A', '10A']

const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]

const FFT_SIZE = 4096
const MIN_FREQ = 60
const MAX_FREQ = 5000

export function detectKey(mono: Float32Array, sampleRate: number): KeyResult {
  const size = FFT_SIZE
  const hop = size / 2
  if (mono.length < size) return { camelot: null, label: null, confidence: 0 }

  const window = hannWindow(size)
  const chroma = new Float64Array(12)

  const real = new Float64Array(size)
  const imag = new Float64Array(size)

  // Cap the number of frames analyzed for speed on long files.
  const maxFrames = 400
  const totalFrames = Math.floor((mono.length - size) / hop)
  const frameStep = Math.max(1, Math.floor(totalFrames / maxFrames))

  let framesUsed = 0
  for (let f = 0; f < totalFrames; f += frameStep) {
    const start = f * hop
    for (let i = 0; i < size; i++) {
      real[i] = mono[start + i] * window[i]
      imag[i] = 0
    }
    fft(real, imag)

    const half = size / 2
    for (let bin = 1; bin < half; bin++) {
      const freq = (bin * sampleRate) / size
      if (freq < MIN_FREQ || freq > MAX_FREQ) continue
      const magnitude = Math.hypot(real[bin], imag[bin])
      const midi = 69 + 12 * Math.log2(freq / 440)
      const pitchClass = ((Math.round(midi) % 12) + 12) % 12
      chroma[pitchClass] += magnitude
    }
    framesUsed++
  }

  if (framesUsed === 0) return { camelot: null, label: null, confidence: 0 }

  const total = chroma.reduce((a, b) => a + b, 0)
  if (total <= 0) return { camelot: null, label: null, confidence: 0 }
  for (let i = 0; i < 12; i++) chroma[i] /= total

  let bestScore = -Infinity
  let bestPc = 0
  let bestIsMajor = true

  for (let root = 0; root < 12; root++) {
    const majorScore = correlate(chroma, rotate(MAJOR_PROFILE, root))
    const minorScore = correlate(chroma, rotate(MINOR_PROFILE, root))
    if (majorScore > bestScore) {
      bestScore = majorScore
      bestPc = root
      bestIsMajor = true
    }
    if (minorScore > bestScore) {
      bestScore = minorScore
      bestPc = root
      bestIsMajor = false
    }
  }

  const camelot = bestIsMajor ? MAJOR_CAMELOT[bestPc] : MINOR_CAMELOT[bestPc]
  const label = `${NOTE_NAMES[bestPc]} ${bestIsMajor ? 'major' : 'minor'}`
  // Pearson correlation is in [-1, 1]; map to a 0..1 confidence.
  const confidence = Math.max(0, Math.min(1, (bestScore + 1) / 2))

  return { camelot, label, confidence }
}

function rotate(profile: number[], steps: number): number[] {
  const out = new Array(12)
  for (let i = 0; i < 12; i++) out[(i + steps) % 12] = profile[i]
  return out
}

function correlate(a: Float64Array, b: number[]): number {
  const n = a.length
  const meanA = sum(a) / n
  const meanB = sum(b) / n
  let num = 0
  let denA = 0
  let denB = 0
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA
    const db = b[i] - meanB
    num += da * db
    denA += da * da
    denB += db * db
  }
  const den = Math.sqrt(denA * denB)
  return den === 0 ? 0 : num / den
}

function sum(arr: ArrayLike<number>): number {
  let s = 0
  for (let i = 0; i < arr.length; i++) s += arr[i]
  return s
}
