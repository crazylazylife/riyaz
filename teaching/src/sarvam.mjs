import {BudgetError} from './budget.mjs'

const BASE = 'https://api.sarvam.ai'
// Published pay-as-you-go prices, read 25 Dec 2026. Reasoning tokens bill as output.
export const PRICE = {ttsPerChar: 2 / 1000, inputToken: 10 / 1e6, outputToken: 25 / 1e6}
export const TTS_MODEL = 'bulbul:v4-flash'
export const COACH_MODEL = 'sarvam-105b-conversations'
export const WRITER_MODEL = 'sarvam-105b'
export const PACE = 0.9
export const ttsCost = text => [...text].length * PRICE.ttsPerChar

export class Sarvam {
  constructor({key, budget, send = fetch}) {
    Object.assign(this, {key, budget, send, stopped: null})
  }
  ready(cost = 0) { return !!this.key && !this.stopped && this.budget.canSpend(cost) }

  async post(path, body, {estimate, kind, timeout, actual}) {
    if (!this.key || this.stopped) throw Error(this.stopped || 'No Sarvam key')
    const settle = this.budget.reserve(estimate, kind)
    const r = await this.send(BASE + path, {
      method: 'POST', signal: AbortSignal.timeout(timeout),
      headers: {'api-subscription-key': this.key, 'Content-Type': 'application/json'}, body: JSON.stringify(body)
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

  async speak(text, locale, speaker) {
    const {audios} = await this.post('/text-to-speech', {
      text, language_code: locale, speaker, model: TTS_MODEL, pace: PACE, temperature: 0.5,
      speech_sample_rate: 24000, output_audio_codec: 'mp3'
    }, {estimate: ttsCost(text), kind: 'speech', timeout: 20000})
    const audio = Buffer.from(audios?.[0] || '', 'base64')
    if (!audio.length) throw Error('Sarvam returned no audio')
    return audio
  }

  async chat(messages, {model, maxTokens, temperature, schema, kind, timeout}) {
    const bytes = Buffer.byteLength(JSON.stringify(messages))
    const json = await this.post('/v2/chat/completions', {
      model, messages, temperature, max_tokens: maxTokens,
      response_format: {type: 'json_schema', json_schema: {name: 'reply', strict: true, schema}}
    }, {
      kind, timeout,
      // A token is never shorter than a byte, so this is an upper bound.
      estimate: bytes * PRICE.inputToken + maxTokens * PRICE.outputToken,
      actual: j => j.usage && j.usage.prompt_tokens * PRICE.inputToken + j.usage.completion_tokens * PRICE.outputToken
    })
    const text = json.choices?.[0]?.message?.content || ''
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  }
}
export {BudgetError}
