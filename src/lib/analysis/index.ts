import { decodeAudioFile, toMonoFloat32 } from './audioBuffer'
import { detectBpm } from './bpm'
import { detectKey } from './key'
import { suggestGenre } from './genre'
import { parseAlsTempo } from './als'
import { parseFlpTempo } from './flp'
import { getFileExtension } from '../supabase'

export interface AudioAnalysis {
  bpm: number | null
  bpmConfidence: number
  camelotKey: string | null
  keyLabel: string | null
  keyConfidence: number
  genre: string | null
  genreConfidence: number
  duration: number | null
}

export async function analyzeAudioFile(file: File): Promise<AudioAnalysis> {
  const buffer = await decodeAudioFile(file)
  const mono = toMonoFloat32(buffer)

  const bpmResult = detectBpm(mono, buffer.sampleRate)
  const keyResult = detectKey(mono, buffer.sampleRate)
  const genreResult = suggestGenre(bpmResult.bpm, mono)

  return {
    bpm: bpmResult.bpm,
    bpmConfidence: bpmResult.confidence,
    camelotKey: keyResult.camelot,
    keyLabel: keyResult.label,
    keyConfidence: keyResult.confidence,
    genre: genreResult.genre,
    genreConfidence: genreResult.confidence,
    duration: buffer.duration,
  }
}

export interface ProjectAnalysis {
  bpm: number | null
  detectable: boolean
}

export async function analyzeProjectFile(file: File): Promise<ProjectAnalysis> {
  const ext = getFileExtension(file.name)
  let bpm: number | null = null

  if (ext === 'als') {
    bpm = await parseAlsTempo(file)
  } else if (ext === 'flp') {
    bpm = await parseFlpTempo(file)
  }

  return { bpm, detectable: bpm !== null }
}
