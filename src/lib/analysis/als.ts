// Ableton Live Set (.als) files are gzip-compressed XML. We decompress with
// the browser's native DecompressionStream and read the tempo from the XML.
export async function parseAlsTempo(file: File): Promise<number | null> {
  if (typeof DecompressionStream === 'undefined') {
    // Older browser without native gzip support — tell the caller honestly
    // rather than guessing.
    return null
  }

  try {
    const stream = file.stream().pipeThrough(new DecompressionStream('gzip'))
    const xmlText = await new Response(stream).text()
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml')

    if (doc.querySelector('parsererror')) return null

    // Different Live versions nest tempo differently. Look for any
    // <Tempo> element with a <Manual Value="..."/> child, which is stable
    // across the versions we've seen.
    const tempoElements = Array.from(doc.getElementsByTagName('Tempo'))
    for (const el of tempoElements) {
      const manual = el.getElementsByTagName('Manual')[0]
      const value = manual?.getAttribute('Value')
      if (value) {
        const bpm = parseFloat(value)
        if (Number.isFinite(bpm) && bpm > 0) return Math.round(bpm * 100) / 100
      }
    }
    return null
  } catch {
    return null
  }
}
