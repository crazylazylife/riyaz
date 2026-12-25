import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {PACE, TTS_MODEL, ttsCost} from './sarvam.mjs'

const MAX_REGISTERED = 5000

// Speech is bought on first playback, then served from disk. A URL can only be made by the server,
// so nobody can send arbitrary text to be spoken.
export class Speech {
  constructor(dir, sarvam) {
    Object.assign(this, {dir, sarvam, lines: new Map(), pending: new Map()})
    mkdirSync(dir, {recursive: true})
  }
  id(text, locale, voice) {
    return createHash('sha256').update(JSON.stringify([TTS_MODEL, PACE, locale, voice, text])).digest('hex').slice(0, 32)
  }
  file(id) { return join(this.dir, id + '.mp3') }
  cached(text, locale, voice) { return existsSync(this.file(this.id(text, locale, voice))) }

  register(text, locale, voice) {
    const id = this.id(text, locale, voice)
    if (!existsSync(this.file(id)) && !this.sarvam.ready(ttsCost(text))) return null
    this.lines.delete(id)
    this.lines.set(id, {text, locale, voice})
    if (this.lines.size > MAX_REGISTERED) this.lines.delete(this.lines.keys().next().value)
    return '/api/v1/speech/' + id
  }

  async get(id) {
    if (!/^[a-f0-9]{32}$/.test(id)) return null
    if (existsSync(this.file(id))) return readFileSync(this.file(id))
    const line = this.lines.get(id)
    if (!line) return null
    if (!this.pending.has(id)) {
      this.pending.set(id, this.sarvam.speak(line.text, line.locale, line.voice).then(audio => {
        writeFileSync(this.file(id) + '.tmp', audio)
        renameSync(this.file(id) + '.tmp', this.file(id))
        return audio
      }).finally(() => this.pending.delete(id)))
    }
    return this.pending.get(id)
  }
}
