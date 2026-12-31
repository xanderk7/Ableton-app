// Decode an audio File into an AudioBuffer we can analyze. Capped at a few
// minutes of audio for performance — we only need enough to estimate
// BPM/key reliably, not the whole track.
export async function decodeAudioFile(file: File): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer()
  const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext
  const ctx = new AudioContextCtor()
  try {
    const buffer = await ctx.decodeAudioData(arrayBuffer.slice(0))
    return buffer
  } finally {
    ctx.close()
  }
}

export function toMonoFloat32(buffer: AudioBuffer): Float32Array {
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0)
  const length = buffer.length
  const mono = new Float32Array(length)
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < length; i++) mono[i] += data[i] / buffer.numberOfChannels
  }
  return mono
}
