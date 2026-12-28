import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {Budget} from './budget.mjs'
import {Coach} from './coach.mjs'
import {Doubts} from './doubts.mjs'
import {Review} from './review.mjs'
import {Sarvam} from './sarvam.mjs'
import {Logs} from './logs.mjs'
import {Speech} from './speech.mjs'
import {Visitors} from './visitors.mjs'

// This folder is checked out twice on the development machine (teaching branch and main). Both must share one
// ledger and one set of bought audio, so they live in the common Git directory, which can never be committed.
function dataDir() {
  if (process.env.RIYAZ_DATA) return process.env.RIYAZ_DATA
  if (process.env.RAILWAY_VOLUME_MOUNT_PATH) return process.env.RAILWAY_VOLUME_MOUNT_PATH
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
// On the public link strangers use our credits, so the limits are low. Without a disk that lasts, every restart would
// forget what was spent, so there our key stays unused and only visitors' own keys work.
export function services({open = process.env.RIYAZ_PUBLIC === '1', lasting = !!(process.env.RIYAZ_DATA || process.env.RAILWAY_VOLUME_MOUNT_PATH), data = dataDir(), key = process.env.SARVAM_API_KEY, rewrite = process.env.SARVAM_REWRITE_TIPS === '1', send, log = () => {}, logs = null} = {}) {
  if (open && key && !lasting) { log('No lasting disk, so the shared Sarvam key is not used. Attach a volume.'); key = undefined }
  const budget = new Budget(join(data, 'ledger.json'), {total: limit('SARVAM_BUDGET_CREDITS', open ? 200 : 800), daily: limit('SARVAM_DAILY_CREDITS', open ? 40 : 150)})
  const sarvam = new Sarvam({key, budget, send})
  const speech = new Speech(join(data, 'speech'), sarvam, fileURLToPath(new URL('../voices', import.meta.url)))
  const visitors = new Visitors({sarvam, budget, daily: limit('SARVAM_VISITOR_CREDITS', open ? 8 : Infinity), proxied: open})
  // logs: a folder for session logs. On the public link there are none, whatever was asked for.
  return {open, logs: logs && !open ? new Logs(logs) : null, visitors, budget, sarvam, speech, doubts: new Doubts({sarvam, speech}), review: new Review({speech, log}), coach: new Coach({sarvam, speech, file: join(data, 'cues.json'), rewrite, log})}
}
