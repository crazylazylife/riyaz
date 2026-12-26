import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {Budget} from './budget.mjs'
import {Coach} from './coach.mjs'
import {Doubts} from './doubts.mjs'
import {Sarvam} from './sarvam.mjs'
import {Speech} from './speech.mjs'

// This folder is checked out twice on the development machine (teaching branch and main). Both must share one
// ledger and one set of bought audio, so they live in the common Git directory, which can never be committed.
function dataDir() {
  if (process.env.RIYAZ_DATA) return process.env.RIYAZ_DATA
  const here = fileURLToPath(new URL('..', import.meta.url))
  try {
    const git = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {cwd: here, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim()
    return join(git, 'riyaz-teaching')
  } catch { return join(here, '.data') } // deployed without Git
}
export function loadEnv() {
  try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))) } catch (e) { if (e.code !== 'ENOENT') throw e }
}
function limit(name, fallback) {
  if (!process.env[name]) return fallback
  const n = Number(process.env[name])
  if (!(n >= 0)) throw Error(name + ' must be a number of credits')
  return n
}
export function services({data = dataDir(), key = process.env.SARVAM_API_KEY, rewrite = process.env.SARVAM_REWRITE_TIPS === '1', send, log} = {}) {
  const budget = new Budget(join(data, 'ledger.json'), {total: limit('SARVAM_BUDGET_CREDITS', 800), daily: limit('SARVAM_DAILY_CREDITS', 150)})
  const sarvam = new Sarvam({key, budget, send})
  const speech = new Speech(join(data, 'speech'), sarvam)
  return {budget, sarvam, speech, doubts: new Doubts({sarvam, speech}), coach: new Coach({sarvam, speech, file: join(data, 'cues.json'), rewrite, log})}
}
