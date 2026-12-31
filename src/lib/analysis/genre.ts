// Honest disclaimer: there is no trained genre classifier here — training
// or running one in the browser is out of scope. This gives a rough,
// tempo-based + percussiveness-based suggestion with a capped, modest
// confidence score, and the UI always labels it as a suggestion the user
// should confirm or change.
export interface GenreResult {
  genre: string | null
  confidence: number // 0..1, intentionally capped — this is a heuristic, not a classifier
}

interface GenreRule {
  genre: string
  bpmMin: number
  bpmMax: number
  minPercussiveness?: number
}

const RULES: GenreRule[] = [
  { genre: 'Dubstep', bpmMin: 135, bpmMax: 145, minPercussiveness: 0.5 },
  { genre: 'Drum & Bass', bpmMin: 160, bpmMax: 180 },
  { genre: 'Trap / Hip-Hop', bpmMin: 65, bpmMax: 100 },
  { genre: 'Hip-Hop / Boom Bap', bpmMin: 85, bpmMax: 100 },
  { genre: 'House', bpmMin: 118, bpmMax: 128 },
  { genre: 'Techno', bpmMin: 125, bpmMax: 150 },
  { genre: 'Trance', bpmMin: 128, bpmMax: 140 },
  { genre: 'Pop / R&B', bpmMin: 90, bpmMax: 115 },
  { genre: 'Ambient / Chill', bpmMin: 60, bpmMax: 90 },
]

function percussiveness(mono: Float32Array): number {
  // Rough proxy: how "spiky" the waveform is (crest factor), normalized.
  let peak = 0
  let sumSquares = 0
  for (let i = 0; i < mono.length; i++) {
    const v = Math.abs(mono[i])
    if (v > peak) peak = v
    sumSquares += v * v
  }
  const rms = Math.sqrt(sumSquares / mono.length)
  if (rms === 0) return 0
  const crest = peak / rms
  return Math.max(0, Math.min(1, (crest - 3) / 10))
}

export function suggestGenre(bpm: number | null, mono: Float32Array): GenreResult {
  if (bpm === null) return { genre: null, confidence: 0 }

  const perc = percussiveness(mono)
  const matches = RULES.filter(
    (r) => bpm >= r.bpmMin && bpm <= r.bpmMax && (r.minPercussiveness ?? 0) <= perc,
  )

  if (matches.length === 0) return { genre: null, confidence: 0 }

  // Narrower BPM window = more specific match = slightly higher confidence.
  matches.sort((a, b) => a.bpmMax - a.bpmMin - (b.bpmMax - b.bpmMin))
  const best = matches[0]
  const width = best.bpmMax - best.bpmMin
  const specificity = Math.max(0, Math.min(1, 1 - width / 60))
  // Capped at 0.6: this is a heuristic suggestion, never presented as certain.
  const confidence = Math.min(0.6, 0.25 + specificity * 0.35)

  return { genre: best.genre, confidence }
}
