// Today's practice: how each note went, and how long each part took. Numbers only, kept in this browser and forgotten the next day.
const KEPT = 'riyaz.diary', LONGEST = 600, MOST = 60
const read = (key, store) => { try { return JSON.parse(store.getItem(key)) || {} } catch { return {} } }
const write = (key, value, store) => { try { store.setItem(key, JSON.stringify(value)) } catch { } }
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// What went wrong with a note, in one word. hz null: nothing was heard. undefined: the learner judged it by ear.
export function kindOf(pass, hz, want) {
  if (pass) return 'right'
  if (hz === undefined) return 'missed'
  if (!hz) return 'silent'
  const cents = 1200 * Math.log2(hz / want)
  if (Math.abs(cents) <= 35) return 'short'
  return Math.abs(Math.abs(cents) - 1200) <= 60 ? 'octave' : cents < 0 ? 'low' : 'high'
}

export class Diary {
  constructor({store = localStorage, now = () => performance.now(), day = dayOf} = {}) { Object.assign(this, {store, now, day, at: null, running: false}) }
  of(instrument) {
    const all = read(KEPT, this.store), today = all.day === this.day() ? all : {day: this.day()}
    return {all: today, mine: today[instrument] ??= {notes: {}, parts: {}, hold: {}}}
  }
  change(instrument, fn) { const {all, mine} = this.of(instrument); fn(mine); write(KEPT, all, this.store) }
  // The learner is at this step now. Time runs until the next one, or until stop. Ten minutes at most, in case nobody is there.
  visit(instrument, lesson, step) { this.stop(); this.at = {instrument, part: lesson + '/' + step}; this.resume() }
  resume() { if (this.at && !this.running) { this.running = true; this.from = this.now() } }
  pause() {
    if (!this.running) return
    this.running = false
    const seconds = Math.min(LONGEST, (this.now() - this.from) / 1000), {instrument, part} = this.at
    if (seconds >= 1) this.change(instrument, d => { d.parts[part] = Math.round(((d.parts[part] || 0) + seconds) * 10) / 10 })
  }
  stop() { this.pause(); this.at = null }
  note(instrument, note, {pass, hz, want, ms = 0}) {
    const kind = kindOf(pass, hz, want), cents = hz && ['right', 'low', 'high', 'short'].includes(kind) ? Math.round(1200 * Math.log2(hz / want)) : null
    this.change(instrument, d => { const n = d.notes[note] ??= {tries: [], seconds: 0}; n.tries = [...n.tries, [kind, cents]].slice(-MOST); n.seconds = Math.round(n.seconds + Math.min(ms, 60000) / 1000) })
  }
  corrected(instrument, key) { this.change(instrument, d => { d.hold[key] = (d.hold[key] || 0) + 1 }) }
  // For the server: counts and seconds, nothing else.
  summary(instrument) {
    if (this.running) { this.pause(); this.resume() }
    const {mine} = this.of(instrument)
    return {instrument, hold: mine.hold,
      notes: Object.fromEntries(Object.entries(mine.notes).map(([n, {tries, seconds}]) => { const c = {seconds}; for (const [k] of tries) c[k] = (c[k] || 0) + 1; return [n, c] })),
      parts: Object.entries(mine.parts).map(([p, s]) => ({lesson: p.split('/')[0], step: Number(p.split('/')[1]), seconds: Math.round(s)})).sort((a, b) => b.seconds - a.seconds).slice(0, 60)}
  }
  tries(instrument) { return Object.entries(this.of(instrument).mine.notes).map(([note, {tries}]) => ({note, tries})) }
  // Worth looking back at: a note was tried, or a minute went by.
  hasSomething(instrument) { const {notes, parts} = this.of(instrument).mine; return Object.keys(notes).length > 0 || Object.values(parts).reduce((a, b) => a + b, 0) >= 60 }
}
// The last review is kept until the next, so tomorrow opens with its plan.
export const savePlan = (instrument, plan, store = localStorage) => write('riyaz.plan', {...read('riyaz.plan', store), [instrument]: plan}, store)
export const lastPlan = (instrument, store = localStorage) => read('riyaz.plan', store)[instrument] || null
