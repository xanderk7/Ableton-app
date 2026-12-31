// FL Studio (.flp) is a proprietary binary format. We make a best-effort
// attempt to read the tempo event, but FLP's event layout is undocumented
// and varies by FL Studio version, so this can legitimately fail — in that
// case we return null and the UI asks the user to enter BPM manually,
// rather than fabricating a number.
//
// Known (community-documented) layout: after the "FLhd"/"FLdt" header, the
// event stream is a sequence of (id: u8, value) pairs. Event id 156 (0x9C)
// is "FineTempo", a u32 little-endian value equal to BPM * 1000.
const TEMPO_EVENT_ID = 156

export async function parseFlpTempo(file: File): Promise<number | null> {
  try {
    const buffer = await file.arrayBuffer()
    const view = new DataView(buffer)

    // Sanity check the header magic before trusting anything else.
    if (buffer.byteLength < 8) return null
    const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3))
    if (magic !== 'FLhd') return null

    for (let i = 0; i < buffer.byteLength - 4; i++) {
      if (view.getUint8(i) === TEMPO_EVENT_ID) {
        const raw = view.getUint32(i + 1, true)
        const bpm = raw / 1000
        if (bpm >= 40 && bpm <= 999) {
          return Math.round(bpm * 100) / 100
        }
      }
    }
    return null
  } catch {
    return null
  }
}
