// What happened in this session, line by line, sent to our own server while developing. The server says whether it wants it:
// on the public link it does not, and then nothing is kept or sent. Numbers and events only, never sound, pictures or spoken words.
const local = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString() } // the clock on the wall
const id = local().slice(0, 19).replaceAll(':', '-') + '-' + Math.random().toString(36).slice(2, 8).padEnd(4, '0')
let wanted = null, lines = [], timer = null
export function log(event, data) {
  if (wanted === false) return
  lines.push(`${local().slice(11, 23)} +${(performance.now() / 1000).toFixed(2)}s ${event}${data === undefined ? '' : ' ' + JSON.stringify(data)}`)
  if (lines.length > 400) lines.shift()
  if (wanted) timer ??= setTimeout(send, 1000)
}
function send() {
  clearTimeout(timer); timer = null
  if (!wanted || !lines.length) return
  const body = new Blob([JSON.stringify({id, lines: lines.splice(0)})], {type: 'application/json'})
  if (document.visibilityState === 'hidden') navigator.sendBeacon('/api/tutor/log', body)
  else fetch('/api/tutor/log', {method: 'POST', body}).catch(() => {}) // a lost line is no reason to disturb the lesson
}
export function logging(on) {
  wanted = !!on
  if (!on) { lines = []; return }
  log('page', {browser: navigator.userAgent, screen: [innerWidth, innerHeight], cores: navigator.hardwareConcurrency})
  send()
}
const fault = e => e instanceof Error ? `${e.name}: ${e.message}` : String(e)
addEventListener('error', e => log('error', {what: e.message, at: `${e.filename?.split('/').pop()}:${e.lineno}`}))
addEventListener('unhandledrejection', e => log('error', {what: fault(e.reason), at: e.reason?.stack?.split('\n')[1]?.trim().slice(0, 160)}))
addEventListener('visibilitychange', send)
addEventListener('pagehide', send)
// Shown in the console as before, and kept in the log.
export const warn = (text, e) => { console.warn(text, e ?? ''); log('warning', {text, ...(e && {why: fault(e)})}) }
