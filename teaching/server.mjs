import {createServer} from 'node:http'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {extname, join, normalize} from 'node:path'
import {LESSONS, buildLesson, catalog, content, hasContent} from './lessons/index.mjs'
import {MAX_SECONDS, clipSeconds} from './src/doubts.mjs'
import {fileReply} from './src/files.mjs'
import {validDay} from './src/review.mjs'
import {loadEnv, services} from './src/setup.mjs'
import {validAttempt, validTutorAttempt} from './src/validate.mjs'
import {keyCookie, validKey} from './src/visitors.mjs'
import {VOICES, isBeta, pickVoice} from './src/voices.mjs'

const path = p => fileURLToPath(new URL(p, import.meta.url))
const TYPES = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2',
  '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.onnx': 'application/octet-stream', '.tflite': 'application/octet-stream'}
// This module's own files, plus the vision module and its models, read only. vision.mjs finds its models relative to the page.
const MOUNTS = [['/tutorial/vision/', path('../prototype/')], ['/tutorial/app/', path('../app/')], ['/tutorial/vendor/', path('../prototype/vendor/')],
  ['/tutorial/ear/', path('./node_modules/@ricky0123/vad-web/dist/')], ['/tutorial/ort/', path('./node_modules/onnxruntime-web/dist/')],
  ['/tutorial/three/', path('./node_modules/three/')], ['/tutorial/fonts/', path('./node_modules/@fontsource/')], ['/tutorial/', path('./web/')]]
const LASTING = /^\/tutorial\/(vendor|ear|ort|three|fonts)\//
const MAX_BODY = 8192
class HttpError extends Error { constructor(status, message) { super(message); this.status = status } }

async function bytes(req, type, most) {
  if (!(req.headers['content-type'] || '').startsWith(type)) throw new HttpError(415, 'Send ' + type)
  const chunks = []
  let size = 0
  for await (const c of req) {
    if ((size += c.length) > most) throw new HttpError(413, 'Request too large')
    chunks.push(c)
  }
  return Buffer.concat(chunks)
}
async function body(req) {
  const sent = await bytes(req, 'application/json', MAX_BODY)
  try { return JSON.parse(sent.toString('utf8')) } catch { throw new HttpError(400, 'Invalid JSON') }
}

// A plain (req, res) handler, so the main app can mount /tutorial/ and /api/ on its own origin.
export function createHandler({speech, coach, doubts, review, budget, sarvam, visitors, logs = null, open = false}, {perMinute = visitors.perMinute, now = Date.now} = {}) {
  Object.assign(visitors, {perMinute, now})
  const limitRate = (req, cost) => { if (!visitors.allow(req, cost)) throw new HttpError(429, 'Too many attempts, wait a moment') }
  const locale = q => {
    const l = q.get('locale') || 'en-IN'
    if (!VOICES[l] || !hasContent(l)) throw new HttpError(404, 'No lessons in this language')
    return l
  }
  async function route(req, res, url) {
    const q = url.searchParams, json = (value, status = 200) => {
      res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'})
      res.end(JSON.stringify(value))
    }
    const mine = url.pathname.startsWith('/api/') ? visitors.sarvamFor(req) : null // the visitor's own key, or ours within limits
    const refused = () => { if (mine.own && mine.stopped) throw new HttpError(402, 'Your Sarvam key was refused or has no credits left') }
    // /api/v1/coach is the shared contract. /api/tutor/coach takes the same message in every tutorial language.
    if (url.pathname === '/api/v1/coach' || url.pathname === '/api/tutor/coach') {
      if (req.method !== 'POST') throw new HttpError(405, 'Use POST')
      const attempt = await body(req)
      const valid = url.pathname.includes('tutor') ? validTutorAttempt : validAttempt
      if (!valid(attempt)) throw new HttpError(400, 'Attempt does not match the v1 contract')
      limitRate(req)
      return json(await coach.cue(attempt, q.get('voice'), mine))
    }
    // A spoken doubt, as one WAV clip. It goes to Sarvam to be understood and is not stored here.
    if (url.pathname === '/api/tutor/ask') {
      if (req.method !== 'POST') throw new HttpError(405, 'Use POST')
      const l = locale(q), step = Number(q.get('step')), lesson = LESSONS.find(x => x.id === q.get('lesson'))
      if (!lesson?.steps[step]) throw new HttpError(404, 'Unknown lesson step')
      const clip = await bytes(req, 'audio/wav', 44 + MAX_SECONDS * 32000)
      if (!clipSeconds(clip)) throw new HttpError(400, 'Send up to 20 seconds of 16 kHz mono WAV')
      limitRate(req)
      if (!doubts.ready(mine)) throw new HttpError(503, 'Doubts are unavailable')
      try { return json(await doubts.ask(clip, {lessonId: lesson.id, step, locale: l, voice: q.get('voice'), doing: q.get('doing'), called: q.get('called') === '1', own: q.get('own') === '1', follow: q.get('follow') === '1', same: q.get('same') === '1', sarvam: mine})) } catch (e) { console.warn('doubt: ' + e.message); logs?.server('doubt: ' + e.message); refused(); throw new HttpError(503, 'Doubts are unavailable') }
    }
    // A look back at today's practice, from counts and seconds.
    if (url.pathname === '/api/tutor/review') {
      if (req.method !== 'POST') throw new HttpError(405, 'Use POST')
      const l = locale(q), day = validDay(await body(req))
      if (!day) throw new HttpError(400, 'Not a day of practice')
      limitRate(req, 4)
      try { return json(await review.write(day, {locale: l, voice: q.get('voice'), sarvam: mine})) } catch (e) { console.warn('review: ' + e.message); logs?.server('review: ' + e.message); refused(); throw new HttpError(503, 'The review is unavailable') }
    }
    // Session logs, only while developing on our own machine. On the public link this does not exist.
    if (url.pathname === '/api/tutor/log' && logs) {
      if (req.method !== 'POST') throw new HttpError(405, 'Use POST')
      let sent
      try { sent = JSON.parse((await bytes(req, 'application/json', 400_000)).toString('utf8')) } catch (e) { throw e.status ? e : new HttpError(400, 'Invalid JSON') }
      if (!logs.session(sent ?? {})) throw new HttpError(400, 'Not a session log')
      res.writeHead(204); return res.end()
    }
    // A visitor's own Sarvam key. It is checked without spending anything, then kept only in their browser.
    if (url.pathname === '/api/tutor/key' && req.method !== 'GET') {
      if (!['POST', 'DELETE'].includes(req.method)) throw new HttpError(405, 'Use POST or DELETE')
      const secure = open || req.headers['x-forwarded-proto'] === 'https'
      if (req.method === 'POST') {
        const {key} = await body(req) || {}
        if (!validKey(key)) throw new HttpError(400, 'That does not look like a Sarvam key')
        limitRate(req, 5) // nobody should try out a list of keys here
        let works
        try { works = await visitors.sarvamFor({headers: {cookie: keyCookie(key, {})}}).checkKey() } catch { throw new HttpError(503, 'Sarvam could not be reached. Try again in a moment.') }
        if (!works) throw new HttpError(403, 'Sarvam did not accept this key')
        res.setHeader('Set-Cookie', keyCookie(key, {secure}))
        return json({own: true})
      }
      res.setHeader('Set-Cookie', keyCookie(null, {secure}))
      return json({own: false})
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Use GET')
    if (url.pathname.startsWith('/api/v1/speech/')) {
      let audio
      try { audio = await speech.get(url.pathname.slice(15), mine) } catch (e) { console.warn('speech: ' + e.message); logs?.server('speech: ' + e.message); refused(); throw new HttpError(503, 'Speech unavailable') }
      if (!audio) throw new HttpError(404, 'Unknown speech')
      res.writeHead(200, {'Content-Type': 'audio/mpeg', 'Content-Length': audio.length, 'Cache-Control': (mine.own ? 'private' : 'public') + ', max-age=31536000, immutable'})
      return res.end(audio)
    }
    if (url.pathname === '/api/tutor/languages') {
      return json(Object.entries(VOICES).filter(([l]) => hasContent(l)).map(([l, v]) => ({locale: l, label: v.label, voices: v.voices, beta: isBeta(l)})))
    }
    if (url.pathname === '/api/tutor/lessons') {
      const instrument = q.get('instrument')
      if (!['bansuri', 'guitar'].includes(instrument)) throw new HttpError(400, 'Choose bansuri or guitar')
      const l = locale(q), t = content(l)
      return json({limit: !mine.own && !!sarvam.key && !doubts.ready(mine), lessons: catalog(instrument, l), doubts: doubts.ready(mine), own: !!mine.own, ui: Object.fromEntries(Object.entries(t).filter(([k]) => k.startsWith('ui.')).map(([k, v]) => [k.slice(3), v]))})
    }
    const lessonId = url.pathname.match(/^\/api\/tutor\/lessons\/([a-z0-9-]{1,80})$/)?.[1]
    if (lessonId) {
      const l = locale(q), voice = pickVoice(l, q.get('voice')), say = text => ({text, speechUrl: speech.register(text, l, voice, mine)})
      let lesson
      try { lesson = buildLesson(lessonId, {locale: l, saHz: Number(q.get('saHz'))}) } catch (e) { throw new HttpError(400, e.message) }
      if (!lesson) throw new HttpError(404, 'Unknown lesson')
      const t = content(l)
      return json({...lesson, doubts: doubts.ready(mine), own: !!mine.own, tuned: lesson.tuned && say(lesson.tuned), tips: lesson.tips && Object.fromEntries(Object.entries(lesson.tips).map(([k, v]) => [k, say(v)])), hints: lesson.hints && Object.fromEntries(Object.entries(lesson.hints).map(([k, v]) => [k, say(v)])), checks: lesson.checks && Object.fromEntries(Object.entries(lesson.checks).map(([k, v]) => [k, say(v)])), steps: lesson.steps.map(s => ({...s, ...say(s.text)})), tuneGood: lesson.tune ? say(t['common.tuneGood']) : null, tuneAgain: lesson.tune ? say(t['common.tuneAgain']) : null, easier: say(t['common.easier']), rest: say(t['common.rest'])})
    }
    if (url.pathname === '/api/tutor/usage') {
      if (open) return json({sarvam: mine.ready() ? 'on' : 'off', own: !!mine.own}) // how much is left is nobody else's business
      const s = budget.read()
      return json({logging: !!logs, own: !!mine.own, sarvam: sarvam.ready() ? 'on' : 'off', spent: s.total, kinds: s.kinds, leftToday: budget.left()})
    }
    if (url.pathname.startsWith('/api/')) throw new HttpError(404, 'Not found')

    if (url.pathname === '/tutorial') { res.writeHead(302, {Location: '/tutorial/'}); return res.end() }
    const asked = {'/': '/tutorial/welcome.html', '/pricing': '/tutorial/pricing.html'}[url.pathname] || url.pathname // the first page leads to the lessons, and the sample prices
    const [prefix, root] = MOUNTS.find(([p]) => asked.startsWith(p)) || []
    if (!prefix) throw new HttpError(404, 'Not found')
    const rest = decodeURIComponent(asked.slice(prefix.length)) || 'index.html'
    const file = normalize(join(root, rest.endsWith('/') ? rest + 'index.html' : rest))
    if (!file.startsWith(normalize(root)) || rest.split(/[\\/]/).some(p => p.startsWith('.')) || !TYPES[extname(file)]) throw new HttpError(404, 'Not found')
    let reply
    try { reply = await fileReply(file, {accept: req.headers['accept-encoding'], match: req.headers['if-none-match'], lasting: LASTING.test(url.pathname)}) } catch { throw new HttpError(404, 'Not found') }
    res.writeHead(reply.status, {...reply.headers, 'Content-Type': TYPES[extname(file)], 'X-Content-Type-Options': 'nosniff', ...(reply.data && {'Content-Length': reply.data.length})})
    res.end(req.method === 'HEAD' ? undefined : reply.data)
  }
  return async (req, res) => {
    if (logs && req.url.startsWith('/api/') && !req.url.startsWith('/api/tutor/log')) { // the path only: no query, no body
      const from = performance.now()
      res.on('finish', () => logs.server(`${req.method} ${req.url.split('?')[0]} ${res.statusCode} ${Math.round(performance.now() - from)}ms`))
    }
    try { await route(req, res, new URL(req.url, 'http://localhost')) } catch (e) {
      const status = e.status || (e instanceof URIError || e instanceof TypeError ? 400 : 500)
      if (status === 500) { console.error(e); logs?.server('error: ' + e.stack) }
      if (res.headersSent) return res.destroy()
      res.writeHead(status, {'Content-Type': 'application/json', Connection: status === 413 ? 'close' : 'keep-alive'})
      res.end(JSON.stringify({error: status === 500 ? 'Internal error' : e.message}))
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  loadEnv()
  const s = services({log: m => console.warn(m), logs: path('./.data/logs/')})
  const port = Number(process.env.PORT) || 8787, host = process.env.HOST || (s.open ? '0.0.0.0' : '127.0.0.1')
  createServer(createHandler(s)).listen(port, host, () => {
    console.log(`Riyaz on http://${host}:${port}/`)
    console.log(s.sarvam.ready() ? `Sarvam on. ${s.budget.left()} credits left today.` : 'Sarvam off. Lessons run with on-screen text and prepared corrections.')
    console.log(s.logs ? `Session logs in ${s.logs.dir}` : 'Session logs off.')
  })
}
