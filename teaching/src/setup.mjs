import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {Budget} from './budget.mjs'
import {Coach} from './coach.mjs'
import {Sarvam} from './sarvam.mjs'
import {Speech} from './speech.mjs'

export const DATA = fileURLToPath(new URL('../.data/', import.meta.url))
export function loadEnv() {
  try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))) } catch (e) { if (e.code !== 'ENOENT') throw e }
}
function limit(name, fallback) {
  if (!process.env[name]) return fallback
  const n = Number(process.env[name])
  if (!(n >= 0)) throw Error(name + ' must be a number of credits')
  return n
}
export function services({data = DATA, key = process.env.SARVAM_API_KEY, send, log} = {}) {
  const budget = new Budget(join(data, 'ledger.json'), {total: limit('SARVAM_BUDGET_CREDITS', 800), daily: limit('SARVAM_DAILY_CREDITS', 150)})
  const sarvam = new Sarvam({key, budget, send})
  const speech = new Speech(join(data, 'speech'), sarvam)
  return {budget, sarvam, speech, coach: new Coach({sarvam, speech, file: join(data, 'cues.json'), log})}
}
