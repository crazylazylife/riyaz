import {after, test} from 'node:test'
import {pickVoice, voiceLike} from '../src/voices.mjs'
import assert from 'node:assert/strict'
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Budget} from '../src/budget.mjs'
import {assess, checkReply} from '../src/coach.mjs'
import {services} from '../src/setup.mjs'
import {validCue} from '../src/validate.mjs'
import {createServer} from 'node:http'
import {createHandler} from '../server.mjs'

const examples = JSON.parse(readFileSync(new URL('../../contracts/v1/examples.json', import.meta.url)))
const cleanup = []
after(() => cleanup.forEach(f => f()))
const folder = () => { const d = mkdtempSync(join(tmpdir(), 'riyaz-')); cleanup.push(() => rmSync(d, {recursive: true, force: true})); return d }

// A pretend Sarvam. No test touches the network.
function upstream({reply = () => ({verdict: 'low', action: 'replay', text: 'I heard Sa. Listen to Re once more.'}), status = 200} = {}) {
  const calls = []
  const send = async (url, options) => {
    const body = JSON.parse(options.body)
    calls.push({url, body, headers: options.headers})
    if (status !== 200) return {ok: false, status}
    const json = url.endsWith('/text-to-speech') ? {audios: [Buffer.from('sound').toString('base64')]}
      : {choices: [{message: {content: JSON.stringify(reply(body))}}], usage: {prompt_tokens: 400, completion_tokens: 60}}
    return {ok: true, status, json: async () => json}
  }
  return {calls, send}
}
async function start({key = '', send, data = folder(), rewrite = true, ...options} = {}) {
  const s = services({key, send, data, rewrite})
  const server = createServer(createHandler(s, options))
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  cleanup.push(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port
  const post = (path, body, headers = {'Content-Type': 'application/json'}) =>
    fetch(base + path, {method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body)})
  return {...s, base, post, data}
}

test('the chosen guru voices are the defaults', () => {
  assert.deepEqual(['en-IN', 'hi-IN', 'bn-IN'].map(l => pickVoice(l)), ['aparna_en_edtech', 'shruti_hi_edtech', 'arnab_bn_conversation'])
  assert.equal(voiceLike('bn-IN', 'aparna_en_edtech', 'en-IN'), 'arnab_bn_conversation')
  assert.equal(voiceLike('bn-IN', 'kalpit_en_edtech', 'en-IN'), 'arnab_bn_conversation')
  assert.equal(voiceLike('hi-IN', 'kalpit_en_edtech', 'en-IN'), 'ratan_hi_documentary')
  assert.equal(voiceLike('en-IN', 'roopa_bn_conversational', 'bn-IN'), 'aparna_en_edtech')
})

test('without a key both fixtures get a valid prepared cue and nothing is spent', async () => {
  const s = await start()
  for (const attempt of [examples.flute, examples.guitar]) {
    const r = await s.post('/api/v1/coach', attempt), cue = await r.json()
    assert.equal(r.status, 200)
    assert.ok(validCue(cue), JSON.stringify(validCue.errors))
    assert.deepEqual([cue.source, cue.speechUrl, cue.attemptId], ['fallback', null, attempt.attemptId])
    assert.ok(attempt.allowedActions.includes(cue.action))
  }
  assert.equal(s.budget.read().total, 0)
})
test('invalid, oversized, mistyped and over-frequent requests are refused', async () => {
  const s = await start({perMinute: 2})
  assert.equal((await s.post('/api/v1/coach', '{')).status, 400)
  assert.equal((await s.post('/api/v1/coach', {...examples.flute, video: 'x'})).status, 400)
  assert.equal((await s.post('/api/v1/coach', {...examples.flute, locale: 'ta-IN'})).status, 400)
  assert.equal((await s.post('/api/v1/coach', examples.flute, {'Content-Type': 'text/plain'})).status, 415)
  assert.equal((await s.post('/api/v1/coach', JSON.stringify({x: 'a'.repeat(9000)}))).status, 413)
  assert.equal((await fetch(s.base + '/api/v1/coach')).status, 405)
  const codes = []
  for (let i = 0; i < 3; i++) codes.push((await s.post('/api/v1/coach', examples.flute)).status)
  assert.deepEqual(codes, [200, 200, 429])
})
test('a cue and its speech are bought once, and hole estimates never leave', async () => {
  const up = upstream(), s = await start({key: 'secret-key', send: up.send})
  const ask = async () => (await s.post('/api/v1/coach', examples.flute)).json()
  const cue = await ask()
  assert.ok(validCue(cue))
  assert.equal(cue.source, 'sarvam')
  assert.equal(up.calls.length, 1, 'speech waits until it is played')
  const sent = JSON.stringify(up.calls[0].body)
  assert.ok(!sent.includes('11?0??') && !sent.includes('110000') && !sent.includes('261.63'))
  const play = () => fetch(s.base + cue.speechUrl)
  const both = await Promise.all([play(), play()])
  assert.deepEqual(both.map(r => r.status), [200, 200])
  assert.equal(await (await play()).text(), 'sound')
  await ask()
  assert.equal(up.calls.length, 2)
  const {body} = up.calls[1]
  assert.deepEqual([body.model, body.language_code, body.speaker], ['bulbul:v4-flash', 'en-IN', 'aparna_en_edtech'])
  const spent = s.budget.read().total
  assert.ok(Math.abs(spent - (400 * 10e-6 + 60 * 25e-6 + cue.text.length * 0.002)) < 1e-6)
  // A restart keeps what was already bought.
  const again = await start({key: 'secret-key', send: up.send, data: s.data})
  const kept = await (await again.post('/api/v1/coach', examples.flute)).json()
  assert.equal((await fetch(again.base + kept.speechUrl)).status, 200)
  assert.equal(up.calls.length, 2)
})
test('ungrounded replies are replaced by the prepared cue', async () => {
  const facts = {verdict: 'low'}, a = examples.flute, ok = {verdict: 'low', action: 'retry', text: 'That was below Re. Try again.'}
  assert.equal(checkReply(ok, facts, a), null)
  for (const [change, why] of [[{verdict: 'high'}, 'verdict'], [{action: 'advance'}, 'action'], [{text: 'Lift your third finger.'}, 'fingering'],
    [{text: 'You were 200 cents low.'}, 'format'], [{text: 'फिर से बजाइए।'}, 'script'], [{text: ''}, 'length']]) assert.equal(checkReply({...ok, ...change}, facts, a), why)
  const up = upstream({reply: () => ({...ok, action: 'advance'})}), s = await start({key: 'k', send: up.send})
  assert.equal((await (await s.post('/api/v1/coach', a)).json()).source, 'fallback')
})
test('no credits stops all further calls and the lesson carries on', async () => {
  const up = upstream({status: 402}), s = await start({key: 'k', send: up.send})
  for (let i = 0; i < 3; i++) {
    const cue = await (await s.post('/api/v1/coach', examples.flute)).json()
    assert.deepEqual([cue.source, cue.speechUrl], ['fallback', null])
  }
  assert.equal(up.calls.length, 1)
  assert.equal(s.budget.read().total, 0)
})
test('budget holds total and daily limits and fails closed', () => {
  const file = join(folder(), 'ledger.json')
  let day = '2026-12-25T10:00:00Z'
  const b = new Budget(file, {total: 10, daily: 6, now: () => new Date(day)})
  b.reserve(5, 'speech')(4)
  assert.equal(b.left(), 2)
  assert.throws(() => b.reserve(3, 'speech'), /limit/)
  day = '2026-12-25T19:00:00Z' // already 26 December in India
  assert.equal(b.left(), 6)
  b.reserve(6, 'speech')
  day = '2026-12-27T10:00:00Z'
  assert.equal(b.left(), 0)
  writeFileSync(file, 'broken')
  assert.equal(b.canSpend(0), false)
})
test('assessment names what was heard without guessing why', () => {
  const at = (pitchHz, holdMs = 1000, allowedActions = ['retry']) => assess({...examples.flute, allowedActions, observation: {pitchHz, holdMs}})
  assert.deepEqual(at(261.63), {note: 'Re', heard: 'Sa', verdict: 'low'})
  assert.equal(at(587.32).verdict, 'octave_high')
  assert.equal(at(293.66, 400).verdict, 'short')
  assert.equal(at(293.66).verdict, 'unsteady')
  assert.equal(at(293.66, 1000, ['advance']).verdict, 'correct')
  assert.equal(at(null).verdict, 'silence')
})
test('pages are served, private files and unknown speech are not', async () => {
  const s = await start({key: 'secret-key', send: upstream().send})
  for (const p of ['/', '/tutorial/', '/tutorial/tutor.mjs', '/tutorial/art/guru.glb', '/tutorial/art/guru-poster.webp', '/tutorial/three/build/three.module.min.js', '/tutorial/ear/silero_vad_v5.onnx', '/tutorial/ort/ort.wasm.min.mjs', '/tutorial/ort/ort-wasm-simd-threaded.wasm', '/tutorial/fonts/tiro-bangla/files/tiro-bangla-bengali-400-normal.woff2']) assert.equal((await fetch(s.base + p)).status, 200, p)
  for (const p of ['/tutorial/.env', '/tutorial/..%2fpackage.json', '/tutorial/..%2f.env', '/tutorial/fonts/..%2f..%2fpackage.json', '/prototype/index.html', '/app/coach.mjs', '/api/v1/speech/' + 'a'.repeat(32), '/api/v1/speech/..%2fx']) assert.equal((await fetch(s.base + p)).status, 404, p)
  const lesson = await (await fetch(s.base + '/api/tutor/lessons/bansuri-sa-01?locale=hi-IN&saHz=440')).json()
  assert.match(lesson.steps[0].speechUrl, /^\/api\/v1\/speech\//)
  assert.equal((await fetch(s.base + '/api/tutor/lessons/bansuri-sa-01?locale=hi-IN')).status, 400)
  const usage = await (await fetch(s.base + '/api/tutor/usage')).text()
  assert.ok(!usage.includes('secret'))
})

test('corrections use our own lines, so practising calls no chat model', async () => {
  const up = upstream(), s = await start({key: 'k', send: up.send, rewrite: false})
  const cue = await (await s.post('/api/v1/coach', examples.flute)).json()
  assert.equal(cue.source, 'fallback'); assert.ok(cue.speechUrl); assert.equal(up.calls.length, 0)
})
