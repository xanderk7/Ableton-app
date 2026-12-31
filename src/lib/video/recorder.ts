export interface RecordingHandle {
  stop: () => Promise<Blob>
  mimeType: string
}

const CANDIDATE_MIME_TYPES = [
  'video/mp4;codecs=h264,aac',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
]

export function pickSupportedMimeType(): string {
  for (const type of CANDIDATE_MIME_TYPES) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) return type
  }
  return ''
}

export function startRecording(canvas: HTMLCanvasElement, audioStream: MediaStream, fps = 30): RecordingHandle {
  const canvasStream = canvas.captureStream(fps)
  const combined = new MediaStream([...canvasStream.getVideoTracks(), ...audioStream.getAudioTracks()])

  const mimeType = pickSupportedMimeType()
  const recorder = new MediaRecorder(combined, mimeType ? { mimeType } : undefined)
  const chunks: BlobPart[] = []

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }

  const stopped = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType || 'video/webm' }))
    }
  })

  recorder.start(200)

  return {
    mimeType: mimeType || 'video/webm',
    stop: async () => {
      if (recorder.state !== 'inactive') recorder.stop()
      return stopped
    },
  }
}
