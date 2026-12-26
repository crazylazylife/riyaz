import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {TTS_MODEL, deliveryOf, ttsCost} from './sarvam.mjs'

const MAX_REGISTERED = 5000

// Speech is bought on first playback, then served from disk. A URL can only be made by the server,
// so nobody can send arbitrary text to be spoken.
export class Speech {
  constructor(dir, sarvam, bundled = null) {
    Object.assign(this, {dir, sarvam, bundled, lines: new Map(), pending: new Map()})
    mkdirSync(dir, {recursive: true})
  }
  // lively: for answers and corrections, which are talk. Fixed English and Hindi lesson lines stay calm.
  id(text, locale, voice, lively = false) {
    const {pace, temperature} = deliveryOf(locale, lively), how = temperature === 0.5 ? [] : [temperature] // lines bought before this setting existed keep their name
    return createHash('sha256').update(JSON.stringify([TTS_MODEL, pace, locale, voice, text, ...how])).digest('hex').slice(0, 32)
  }
  file(id) { return join(this.dir, id + '.mp3') }
  // Bought here, or bought earlier and shipped with the lessons in voices/.
  find(id) { return [this.file(id), this.bundled && join(this.bundled, id + '.mp3')].find(f => f && existsSync(f)) }
  cached(text, locale, voice) { return !!this.find(this.id(text, locale, voice)) }

  register(text, locale, voice, sarvam = this.sarvam, lively = false) {
    const id = this.id(text, locale, voice, lively)
    if (!this.find(id) && !sarvam.ready(ttsCost(text))) return null
    this.lines.delete(id)
    this.lines.set(id, {text, locale, voice, lively})
    if (this.lines.size > MAX_REGISTERED) this.lines.delete(this.lines.keys().next().value)
    return '/api/v1/speech/' + id
  }

  async get(id, sarvam = this.sarvam) {
    if (!/^[a-f0-9]{32}$/.test(id)) return null
    const file = this.find(id)
    if (file) return readFileSync(file)
    const line = this.lines.get(id)
    if (!line) return null
    // Paid for with the visitor's own key: it goes to them and is not kept here.
    if (sarvam.own) return sarvam.speak(line.text, line.locale, line.voice, line.lively)
    if (!this.pending.has(id)) {
      this.pending.set(id, sarvam.speak(line.text, line.locale, line.voice, line.lively).then(audio => {
        writeFileSync(this.file(id) + '.tmp', audio)
        renameSync(this.file(id) + '.tmp', this.file(id))
        return audio
      }).finally(() => this.pending.delete(id)))
    }
    return this.pending.get(id)
  }
}
