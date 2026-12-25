// Progress through one lesson. No timers, audio or DOM, so the teaching rules can be tested alone.
const EASIER_AFTER = 3, REST_AFTER = 6, MIN_HOLD = 400

export class Session {
  constructor(lesson) {
    Object.assign(this, {lesson, step: 0, target: 0, misses: 0, scale: 1, attempts: 0, passed: 0, resting: false, skipped: false, finished: false})
  }
  get current() { return this.lesson.steps[this.step] }
  get playing() { return this.current.kind === 'play' }
  goal() {
    const t = this.lesson.targets[this.target]
    return t && {...t, holdMs: Math.max(Math.min(MIN_HOLD, t.holdMs), Math.round(t.holdMs * this.scale))}
  }
  go(delta) {
    const next = this.step + delta
    if (next >= this.lesson.steps.length) { this.finished = true; return }
    this.step = Math.max(0, next)
    Object.assign(this, {target: 0, misses: 0, scale: 1, resting: false})
  }
  // Returns what the guru should do next: 'again' | 'easier' | 'rest' | 'next-note' | 'step-done'
  record(pass) {
    this.attempts++
    if (pass) {
      this.passed++
      this.misses = 0
      this.scale = 1
      return ++this.target >= this.lesson.targets.length ? 'step-done' : 'next-note'
    }
    this.misses++
    if (this.misses >= REST_AFTER) { this.resting = true; return 'rest' }
    if (this.misses === EASIER_AFTER) { this.scale = 0.5; return 'easier' }
    return 'again'
  }
  resume() { this.resting = false; this.misses = 0 }
  moveOn() { this.skipped = true; this.go(1) }
}
