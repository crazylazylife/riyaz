// The key printed on a six-hole bansuri is its Sa: three holes closed. Each name comes in a long and a short flute, an octave apart.
const NAMES = ['C', 'C♯ (D♭)', 'D', 'D♯ (E♭)', 'E', 'F', 'F♯ (G♭)', 'G', 'G♯ (A♭)', 'A', 'A♯ (B♭)', 'B']
export const KEYS = Array.from({length: 25}, (_, i) => 55 + i).map(m => ({name: NAMES[m % 12], hz: Number((440 * 2 ** ((m - 69) / 12)).toFixed(2))})) // G3 to G5
export function nearestKey(hz) {
  const m = 69 + 12 * Math.log2(hz / 440), near = Math.round(m)
  return {name: NAMES[(near % 12 + 12) % 12], cents: Math.round((m - near) * 100)}
}
