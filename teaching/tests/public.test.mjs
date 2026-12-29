import {after, test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs'
import {createServer, request} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {brotliDecompressSync, gunzipSync} from 'node:zlib'
import {createHandler} from '../server.mjs'
import {encodingFor} from '../src/files.mjs'
import {services} from '../src/setup.mjs'

const cleanup = [], OWN = 'sk_visitors_own_key'
after(() => cleanup.forEach(f => f()))
const folder = () => { const d = mkdtempSync(join(tmpdir(), 'riyaz-')); cleanup.push(() => rmSync(d, {recursive: true, force: true})); return d }
// A pretend Sarvam that knows two keys: ours and the visitor's.
function upstream({broke = []} = {}) {
  const calls = []
  return {calls, send: async (url, {headers, body}) => {
    const key = headers['api-subscription-key']
    if (!['ours', OWN].includes(key)) return {ok: false, status: 403}
    if (body === '{}') return {ok: false, status: 400}
    calls.push({url, key})
    if (broke.includes(key)) return {ok: false, status: 402}
    const json = url.endsWith('/text-to-speech') ? {audios: [Buffer.from('sound').toString('base64')]}
      : url.endsWith('/speech-to-text') ? {transcript: 'why is it only air'}
      : {choices: [{message: {content: JSON.stringify({meaning: '', forGuru: true, action: 'answer', note: '', part: '', answer: 'Blow softly across the hole, not into it.'})}}], usage: {prompt_tokens: 1000, completion_tokens: 100}}
    return {ok: true, status: 200, json: async () => json}
  }}
}
async function start(options = {}) {
  const up = upstream(options), data = folder(), s = services({open: true, lasting: true, key: 'ours', data, send: up.send, ...options})
  const server = createServer(createHandler(s, options))
  await new Promise(r => server.listen(0, '127.0.0.1', r)); cleanup.push(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port
  const call = (path, {from = '1.1.1.1', cookie, ...o} = {}) => fetch(base + path, {...o, headers: {'x-real-ip': from, ...(cookie && {cookie}), ...o.headers}})
  const lesson = async o => (await call('/api/tutor/lessons/guitar-e-01?locale=en-IN&voice=kalpit_en_edtech', o)).json()
  const save = (key, o = {}) => call('/api/tutor/key', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({key}), ...o})
  return {...s, up, base, call, lesson, save, data, port: server.address().port}
}
const wav = seconds => {
  const b = Buffer.alloc(44 + seconds * 32000)
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(b.length - 44, 40)
  return b
}
const askPath = '/api/tutor/ask?lesson=bansuri-hello-01&step=0&locale=en-IN&voice=kalpit_en_edtech&called=1'
const ask = {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: wav(1)}

test('the public link has low limits, and does not use our key without a lasting disk', async () => {
  const s = await start()
  assert.deepEqual([s.budget.total, s.budget.daily, s.visitors.daily], [200, 40, 8])
  const logs = [], off = services({open: true, lasting: false, key: 'ours', data: folder(), log: m => logs.push(m)})
  assert.equal(off.sarvam.ready(), false); assert.match(logs[0], /volume/)
  const local = services({open: false, key: 'ours', data: folder()})
  assert.deepEqual([local.budget.total, local.budget.daily, local.visitors.daily], [800, 150, Infinity])
})
test('one visitor cannot use up the credits of the others', async () => {
  const s = await start()
  s.visitors.daily = .3
  const {steps} = await s.lesson(), urls = steps.map(x => x.speechUrl).filter(Boolean)
  const got = []
  for (const u of urls) got.push((await s.call(u)).status)
  assert.ok(got.includes(200) && got.includes(503), String(got))
  assert.ok(s.budget.read().total <= .3 + 1e-9)
  const next = urls[got.indexOf(503)]
  assert.equal((await s.call(next, {from: '2.2.2.2'})).status, 200)
  assert.equal((await s.call(next)).status, 200, 'bought by someone else, so it is free now')
})
test('the shared limit still holds when many visitors come', async () => {
  const s = await start()
  s.budget.daily = 1
  for (let i = 0; i < 12; i++) await s.call(askPath, {...ask, from: '9.9.9.' + i})
  assert.ok(s.budget.read().total <= 1)
  const list = await (await s.call('/api/tutor/lessons?instrument=guitar&locale=en-IN')).json()
  assert.deepEqual([list.doubts, list.limit, list.own], [false, true, false])
})
test('one busy visitor does not slow down the others, and an address is believed only behind a proxy', async () => {
  const s = await start({perMinute: 2}), codes = []
  for (const from of ['1.1.1.1', '1.1.1.1', '1.1.1.1', '3.3.3.3']) codes.push((await s.call(askPath, {...ask, from})).status)
  assert.deepEqual(codes, [200, 200, 429, 200])
  const v = s.visitors, req = {headers: {'x-real-ip': '5.5.5.5'}, socket: {remoteAddress: '::ffff:7.7.7.7'}}
  assert.equal(v.address(req), '5.5.5.5'); v.proxied = false; assert.equal(v.address(req), '::ffff:7.7.7.7')
  assert.equal(v.address({headers: {}, socket: {remoteAddress: '2001:db8:1:2:aaaa::1'}}), v.address({headers: {}, socket: {remoteAddress: '2001:db8:1:2:bbbb::9'}}))
})
test('a visitor’s own key is checked for free, used for them alone and never saved', async () => {
  const s = await start()
  assert.equal((await s.save('wrong_key_here')).status, 403); assert.equal((await s.save('a b')).status, 400)
  const saved = await s.save(OWN), set = saved.headers.get('set-cookie')
  assert.deepEqual(await saved.json(), {own: true}); assert.equal(s.up.calls.length, 0, 'checking costs nothing')
  for (const part of ['HttpOnly', 'SameSite=Strict', 'Secure', 'Path=/api', 'Max-Age=43200']) assert.ok(set.includes(part), part)
  const cookie = set.split(';')[0], {steps, own} = await s.lesson({cookie}), url = steps.find(x => x.speechUrl).speechUrl
  assert.equal(own, true)
  const heard = await s.call(url, {cookie})
  assert.equal(heard.status, 200); assert.match(heard.headers.get('cache-control'), /^private/)
  assert.equal((await s.call(askPath, {...ask, cookie})).status, 200)
  assert.ok(s.up.calls.length >= 3 && s.up.calls.every(c => c.key === OWN))
  assert.equal(s.budget.read().total, 0, 'our credits are untouched')
  const files = readdirSync(s.data, {recursive: true, withFileTypes: true}).filter(f => f.isFile())
  assert.deepEqual(files.map(f => f.name), [], 'nothing is kept')
  await s.call(url); assert.equal(s.up.calls.at(-1).key, 'ours', 'the next visitor does not get it')
  const gone = await s.call('/api/tutor/key', {method: 'DELETE', cookie})
  assert.match(gone.headers.get('set-cookie'), /^riyaz_key=;.*Max-Age=0/)
})
test('own key still works when the shared credits are gone, and a spent one is explained', async () => {
  const s = await start({broke: [OWN]}), cookie = 'riyaz_key=' + OWN
  s.budget.daily = 0
  assert.equal((await s.call(askPath, ask)).status, 503)
  const r = await s.call(askPath, {...ask, cookie})
  assert.equal(r.status, 402); assert.ok(!JSON.stringify(await r.json()).includes(OWN))
  assert.equal(s.sarvam.stopped, null, 'their key does not stop ours')
})
test('keys cannot be tried out in bulk, and the balance is not public', async () => {
  const s = await start(), codes = []
  for (let i = 0; i < 10; i++) codes.push((await s.save('guess_number_' + i)).status)
  assert.deepEqual([codes[0], codes.at(-1)], [403, 429])
  assert.deepEqual(Object.keys(await (await s.call('/api/tutor/usage')).json()).sort(), ['own', 'sarvam'])
})
// fetch unpacks by itself, so this looks at what is really sent.
const raw = (port, path, headers) => new Promise(done => request({port, path, headers, host: '127.0.0.1'}, r => { const c = []; r.on('data', d => c.push(d)); r.on('end', () => done({status: r.statusCode, headers: r.headers, body: Buffer.concat(c)})) }).end())
test('files are sent small and only once', async () => {
  const s = await start(), path = '/tutorial/tutor.mjs', plain = readFileSync(new URL('../web/tutor.mjs', import.meta.url))
  const br = await raw(s.port, path, {'accept-encoding': 'gzip, br'}), gz = await raw(s.port, path, {'accept-encoding': 'gzip'}), none = await raw(s.port, path, {})
  assert.deepEqual([br.headers['content-encoding'], gz.headers['content-encoding'], none.headers['content-encoding']], ['br', 'gzip', undefined])
  assert.ok(brotliDecompressSync(br.body).equals(plain) && gunzipSync(gz.body).equals(plain) && none.body.equals(plain))
  assert.ok(br.body.length < plain.length / 2); assert.equal(Number(br.headers['content-length']), br.body.length)
  const again = await raw(s.port, path, {'accept-encoding': 'gzip, br', 'if-none-match': br.headers.etag})
  assert.deepEqual([again.status, again.body.length], [304, 0])
  assert.equal(br.headers['cache-control'], 'no-cache')
  assert.match((await raw(s.port, '/tutorial/three/build/three.module.min.js', {})).headers['cache-control'], /max-age=604800/)
  assert.equal((await raw(s.port, '/tutorial/../.env', {})).status, 404)
  assert.deepEqual([encodingFor('br;q=0, gzip'), encodingFor('identity'), encodingFor(undefined)], ['gzip', null, null])
})
test('lesson lines shipped in voices/ cost nothing', async () => {
  const s = await start({key: ''}), {steps} = await (await s.call('/api/tutor/lessons/bansuri-hello-01?locale=en-IN&voice=aparna_en_edtech&saHz=523.25')).json()
  assert.ok(steps.every(x => x.speechUrl))
  const r = await s.call(steps[0].speechUrl); assert.equal(r.status, 200); assert.ok((await r.arrayBuffer()).byteLength > 10000)
})
test('sample prices: three instruments share one price, and the page says nothing is charged', async () => {
  const s = await start(), page = await s.call('/pricing'), {priceOf, rupees} = await import('../web/pricing.mjs')
  assert.equal(page.status, 200); assert.match(await page.text(), /Nothing is charged today/)
  assert.match(await (await s.call('/')).text(), /href="\/pricing"/)
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(n => priceOf(n)), [199, 199, 199, 249, 299, 349])
  assert.equal(rupees(priceOf(3, true)), '₹1,990')
})
test('the first page leads to the lessons, and its greetings are free', async () => {
  const s = await start(), page = await s.call('/')
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type'), /text\/html/)
  assert.match(await page.text(), /href="\/tutorial\/\?instrument=guitar"/)
  assert.match(await (await s.call('/tutorial/')).text(), /id="keyForm"/)
  const {GREETINGS} = await import('../web/greetings.mjs'), {VOICES} = await import('../src/voices.mjs')
  assert.deepEqual(Object.keys(GREETINGS).sort(), Object.keys(VOICES).sort())
  for (const [locale, [id, voice]] of Object.entries(GREETINGS)) {
    const {steps: [first]} = await (await s.call(`/api/tutor/lessons/${id}?${new URLSearchParams({locale, voice, saHz: 440})}`)).json()
    assert.equal((await s.call(first.speechUrl)).status, 200, locale)
  }
  assert.equal(s.up.calls.length, 0)
})
