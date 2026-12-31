export type WaveformStyle = 'bars' | 'line' | 'circle'

export interface RenderOptions {
  style: WaveformStyle
  peaks: number[]
  progress: number // 0..1, current playhead fraction
  waveColor: string
  playedColor: string
  backgroundColor: string
  backgroundColor2: string // used for a subtle gradient
  title: string
  producerTag: string
  bpm: number | null
  musicalKey: string | null
  genre: string | null
}

export function renderFrame(ctx: CanvasRenderingContext2D, width: number, height: number, opts: RenderOptions) {
  // Background gradient.
  const gradient = ctx.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, opts.backgroundColor)
  gradient.addColorStop(1, opts.backgroundColor2)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)

  switch (opts.style) {
    case 'bars':
      drawBars(ctx, width, height, opts)
      break
    case 'line':
      drawLine(ctx, width, height, opts)
      break
    case 'circle':
      drawCircle(ctx, width, height, opts)
      break
  }

  drawOverlay(ctx, width, height, opts)
}

function drawBars(ctx: CanvasRenderingContext2D, width: number, height: number, opts: RenderOptions) {
  const { peaks, progress, waveColor, playedColor } = opts
  const centerY = height * 0.58
  const maxBarHeight = height * 0.28
  const barGap = 3
  const barWidth = width / peaks.length - barGap

  const playedCount = Math.floor(peaks.length * progress)

  peaks.forEach((peak, i) => {
    const barHeight = Math.max(4, peak * maxBarHeight)
    const x = i * (barWidth + barGap)
    ctx.fillStyle = i < playedCount ? playedColor : waveColor
    ctx.fillRect(x, centerY - barHeight, barWidth, barHeight * 2)
  })
}

function drawLine(ctx: CanvasRenderingContext2D, width: number, height: number, opts: RenderOptions) {
  const { peaks, progress, waveColor, playedColor } = opts
  const centerY = height * 0.58
  const maxAmp = height * 0.24
  const step = width / (peaks.length - 1)
  const playedCount = Math.floor(peaks.length * progress)

  for (const [segColor, range] of [
    [waveColor, [0, peaks.length]],
    [playedColor, [0, playedCount]],
  ] as const) {
    ctx.beginPath()
    ctx.strokeStyle = segColor
    ctx.lineWidth = 4
    let started = false
    for (let i = range[0]; i < range[1]; i++) {
      const x = i * step
      const y = centerY - peaks[i] * maxAmp
      if (!started) {
        ctx.moveTo(x, y)
        started = true
      } else {
        ctx.lineTo(x, y)
      }
    }
    ctx.stroke()
  }
}

function drawCircle(ctx: CanvasRenderingContext2D, width: number, height: number, opts: RenderOptions) {
  const { peaks, progress, waveColor, playedColor } = opts
  const cx = width / 2
  const cy = height * 0.42
  const baseRadius = Math.min(width, height) * 0.22
  const maxExtra = Math.min(width, height) * 0.1
  const playedCount = Math.floor(peaks.length * progress)

  peaks.forEach((peak, i) => {
    const angle = (i / peaks.length) * Math.PI * 2 - Math.PI / 2
    const r1 = baseRadius
    const r2 = baseRadius + 6 + peak * maxExtra
    const x1 = cx + Math.cos(angle) * r1
    const y1 = cy + Math.sin(angle) * r1
    const x2 = cx + Math.cos(angle) * r2
    const y2 = cy + Math.sin(angle) * r2
    ctx.strokeStyle = i < playedCount ? playedColor : waveColor
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  })
}

function drawOverlay(ctx: CanvasRenderingContext2D, width: number, height: number, opts: RenderOptions) {
  const padding = width * 0.06
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.font = `700 ${Math.round(width * 0.055)}px sans-serif`
  wrapText(ctx, opts.title, padding, height * 0.86, width - padding * 2, width * 0.065)

  const badgeParts = [
    opts.bpm ? `${opts.bpm} BPM` : null,
    opts.musicalKey,
    opts.genre,
  ].filter(Boolean) as string[]

  ctx.font = `600 ${Math.round(width * 0.038)}px sans-serif`
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.fillText(badgeParts.join('  ·  '), padding, height * 0.92)

  ctx.font = `700 ${Math.round(width * 0.04)}px sans-serif`
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.fillText(opts.producerTag, padding, height * 0.1)
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(' ')
  let line = ''
  let currentY = y
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY)
      line = word
      currentY += lineHeight
    } else {
      line = testLine
    }
  }
  ctx.fillText(line, x, currentY)
}
