import {BudgetError} from './budget.mjs'

const BASE = 'https://api.sarvam.ai'
// Published pay-as-you-go prices, read 26 Dec 2026. Reasoning tokens bill as output.
export const PRICE = {ttsPerChar: 2 / 1000, sttPerSecond: 0.49 / 60, translatePerChar: 2 / 1000, inputToken: 10 / 1e6, outputToken: 25 / 1e6}
export const TTS_MODEL = 'bulbul:v4-flash'
export const COACH_MODEL = 'sarvam-105b-conversations'
export const WRITER_MODEL = 'sarvam-105b'
// An open-weight model from Sarvam's Token Factory: Gemma 4 31B. It answers without reasoning unless asked to.
export const FACTORY_MODEL = 'gemma4'
const CHAT_PRICE = {[FACTORY_MODEL]: [35 / 1e6, 90 / 1e6]} // read 28 Dec 2026. The Sarvam models cost inputToken and outputToken.
export const EAR_MODEL = 'saaras:v4'
// Bulbul has no emotion setting. Temperature (up to 1) is what makes the delivery livelier.
// Measured on one Bengali line (26 Dec 2026): 0.8 gave Roopa a pitch range of 10 semitones, 0.5 gave 7, and 1.0 gave 9.
const CALM = {pace: 0.9, temperature: 0.5}, LIVELY = {pace: 0.95, temperature: 0.8}
export const deliveryOf = (locale, lively = false) => lively || locale === 'bn-IN' ? LIVELY : CALM
export const ttsCost = text => [...text].length * PRICE.ttsPerChar

export class Sarvam {
  constructor({key, budget, send = fetch}) {
    Object.assign(this, {key, budget, send, stopped: null})
  }
  // The same key under a tighter limit. If Sarvam refuses the key, it is refused for everyone.
  spending(budget) {
    const s = new Sarvam({key: this.key, budget, send: this.send}), shared = this
    return Object.defineProperty(s, 'stopped', {get: () => shared.stopped, set: v => { shared.stopped = v }})
  }
  // An empty request is turned down before anything is billed: 403 for a wrong key, 400 for a working one.
  async checkKey() {
    const r = await this.send(BASE + '/text-to-speech', {method: 'POST', signal: AbortSignal.timeout(8000), headers: {'api-subscription-key': this.key, 'Content-Type': 'application/json'}, body: '{}'})
    if (r.status === 401 || r.status === 403) return false
    if (r.status === 400 || r.status === 422) return true
    throw Error('Sarvam returned ' + r.status)
  }
  ready(cost = 0) { return !!this.key && !this.stopped && this.budget.canSpend(cost) }

  async post(path, body, {estimate, kind, timeout, actual}) {
    if (!this.key || this.stopped) throw Error(this.stopped || 'No Sarvam key')
    const settle = this.budget.reserve(estimate, kind)
    const r = await this.send(BASE + path, {
      method: 'POST', signal: AbortSignal.timeout(timeout),
      headers: {'api-subscription-key': this.key, ...(body instanceof FormData ? {} : {'Content-Type': 'application/json'})}, body: body instanceof FormData ? body : JSON.stringify(body)
    })
    if (!r.ok) {
      settle(0)
      // No credits, or a bad key. Trying again cannot help.
      if (r.status === 402 || r.status === 403) this.stopped = 'Sarvam refused with ' + r.status
      throw Error('Sarvam returned ' + r.status)
    }
    const json = await r.json()
    settle(actual ? actual(json) ?? estimate : estimate)
    return json
  }

  async speak(text, locale, speaker, lively = false) {
    const {audios} = await this.post('/text-to-speech', {
      text, language_code: locale, speaker, model: TTS_MODEL, ...deliveryOf(locale, lively),
      speech_sample_rate: 24000, output_audio_codec: 'mp3'
    }, {estimate: ttsCost(text), kind: 'speech', timeout: 20000})
    const audio = Buffer.from(audios?.[0] || '', 'base64')
    if (!audio.length) throw Error('Sarvam returned no audio')
    return audio
  }

  // A learner may ask in a language other than the lesson's, so the language is left open.
  async transcribe(clip, seconds) {
    const form = new FormData()
    form.append('file', new Blob([clip], {type: 'audio/wav'}), 'doubt.wav')
    for (const [k, v] of Object.entries({model: EAR_MODEL, mode: 'transcribe', language_code: 'unknown', keyterms: JSON.stringify(['bansuri', 'riyaz', 'Sa', 'Re', 'Ga', 'guitar', 'fret'])})) form.append(k, v)
    const {transcript, language_code} = await this.post('/speech-to-text', form, {estimate: Math.ceil(seconds) * PRICE.sttPerSecond, kind: 'listening', timeout: 9000})
    return {text: (transcript || '').trim().slice(0, 500), locale: language_code || null}
  }

  async translate(text, locale) {
    const {translated_text} = await this.post('/translate', {
      input: text, source_language_code: 'en-IN', target_language_code: locale, model: 'mayura:v1', mode: 'modern-colloquial', output_script: 'fully-native'
    }, {estimate: [...text].length * PRICE.translatePerChar, kind: 'translate', timeout: 15000})
    return (translated_text || '').trim()
  }

  async chat(messages, {model, maxTokens, temperature, schema, kind, timeout}) {
    const bytes = Buffer.byteLength(JSON.stringify(messages)), [input, output] = CHAT_PRICE[model] || [PRICE.inputToken, PRICE.outputToken]
    const json = await this.post('/v2/chat/completions', {
      model, messages, temperature, max_tokens: maxTokens,
      response_format: {type: 'json_schema', json_schema: {name: 'reply', strict: true, schema}}
    }, {
      kind, timeout,
      // A token is never shorter than a byte, so this is an upper bound.
      estimate: bytes * input + maxTokens * output,
      actual: j => j.usage && j.usage.prompt_tokens * input + j.usage.completion_tokens * output
    })
    const text = json.choices?.[0]?.message?.content || ''
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  }
}
export {BudgetError}
