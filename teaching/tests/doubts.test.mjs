import {after, test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, readdirSync, readFileSync, rmSync, statSync} from 'node:fs'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHandler} from '../server.mjs'
import {spokenIn, isFragment, plainRequest, actionsFor, checkAnswer, clipSeconds, isEcho, isSinging} from '../src/doubts.mjs'
import {LESSONS} from '../lessons/index.mjs'
import {services} from '../src/setup.mjs'
import {Steady} from '../web/posture.mjs'
import {Join, Question, Talk, spectrum, voice, wav} from '../web/talk.mjs'

const good = {face: true, flute: true, level: true, head: true, tilt: 20, below: -.1}
const hold = (s, from, to, make) => { for (let t = from; t < to; t += 120) s.push(t, make(t)); return s }
test('a position counts only after two steady seconds', () => {
  const s = hold(new Steady(['flute', 'level', 'head']), 0, 1900, () => good)
  assert.equal(!!s.finished, false)
  assert.ok(s.held(1900) > .9)
  assert.equal(hold(s, 1900, 2300, () => good).finished, true)
})
test('single bad frames are forgiven, a lasting fault or a moved flute starts the count again', () => {
  assert.equal(hold(new Steady(['level']), 0, 4400, t => t % 960 ? good : {...good, level: 'raise'}).finished, true)
  const fault = hold(new Steady(['level']), 0, 4000, t => t > 1000 && t < 2400 ? {...good, level: 'raise'} : good)
  assert.equal(!!fault.finished, false); assert.equal(fault.restarts, 1); assert.deepEqual(fault.advice(), {key: 'raise'})
  assert.equal(hold(fault, 4000, 5200, () => good).finished, true)
  const moved = hold(new Steady(['level']), 0, 2600, t => t < 1000 ? good : {...good, tilt: 30})
  assert.equal(!!moved.finished, false); assert.equal(moved.advice().key, 'moved')
  const often = hold(new Steady(['level']), 0, 12000, t => t % 360 ? good : {...good, level: 'raise'})
  assert.equal(!!often.finished, false, 'a third of the frames wrong is not a steady hold')
})
test('a hidden far hand does not break the hold, a lost flute does', () => {
  assert.equal(hold(new Steady(['near', 'far']), 0, 4400, () => ({...good, near: true, far: null})).finished, true)
  assert.equal(hold(new Steady(['near', 'far']), 0, 4400, () => ({...good, near: true, far: 'tips'})).finished, undefined)
  assert.equal(hold(new Steady(['near', 'far']), 0, 4400, () => ({...good, near: null, nearSeen: true, far: null})).finished, true, 'hand there, joints unreadable')
  assert.equal(hold(new Steady(['near']), 0, 4400, () => ({...good, near: 'tips', nearSeen: true})).finished, undefined)
  const lost = hold(new Steady(['near']), 0, 4400, () => ({face: true, flute: null, near: null}))
  assert.equal(lost.advice().key, 'flute')
})

const RATE = 16000, BLOCK = 512
let seed = 7
const noise = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5
// p stands in for the voice model. High p on a tone is the mistake the model really makes on long low notes and humming.
function trigger(sound, seconds, {p = .95, guru = false, ...options} = {}) {
  const talk = new Talk(options), x = new Float32Array(BLOCK)
  let phase = 0, n = 0
  for (let b = 0; b < seconds * RATE / BLOCK; b++) {
    for (let i = 0; i < BLOCK; i++, n++) { const [hz, mix, hiss = 0] = sound(n / RATE); phase += 2 * Math.PI * hz / RATE; x[i] = mix.reduce((s, a, k) => s + a * Math.sin((k + 1) * phase), 0) + hiss * noise() }
    if (talk.push(b * BLOCK / RATE * 1000, {...voice(x, RATE), p}, guru)) return true
  }
  return false
}
const flute = [.2, .05, .02], speech = [.05, .08, .06, .04, .03]
test('talking is noticed, and long notes, drones and humming are not, even when the voice model is fooled', () => {
  const talking = base => t => t % .4 < .28 ? [base * (1 + .18 * Math.sin(t * 5)), speech] : [base, [0], .05]
  for (const hz of [110, 150, 210]) assert.equal(trigger(talking(hz), 3), true, 'voice at ' + hz)
  for (const hz of [392, 523, 740, 1046]) assert.equal(trigger(t => [hz * (1 + .01 * Math.sin(t * 35)), flute, .03], 3), false, 'flute at ' + hz)
  assert.equal(trigger(() => [131, speech], 3), false, 'a drone')
  assert.equal(trigger(t => [247 * (1 + .004 * Math.sin(t * 32)), flute], 3, {maxHz: 330 * .72}), false, 'bass flute, all holes closed')
  assert.equal(trigger(talking(150), 3, {p: .3}), false, 'the model is not convinced')
  const faint = t => { const [hz, m, h] = talking(150)(t); return [hz, m.map(a => a * .12), h * .12] }
  assert.equal(trigger(faint, 3, {guru: true}), false, 'the guru leaking softly into the microphone')
})
test('a sentence ends after a pause, not at a comma, and silence is not speech', () => {
  const run = (q, loud) => { for (let t = 0; t < 20000; t += 32) { const end = q.push(t, {p: loud(t) ? .9 : .05}); if (end) return [end, t] } }
  const [end, at] = run(new Question(), t => t > 500 && t < 4000 && !(t > 2000 && t < 2700))
  assert.equal(end, 'done'); assert.ok(at > 4650 && at < 4900, String(at))
  assert.equal(run(new Question(), () => false)[0], 'nothing')
  assert.ok(run(new Question(), () => true)[1] < 14200)
})

const clip = seconds => Buffer.from(wav(new Float32Array(Math.round(seconds * 16000)).fill(.1)))
const cleanup = []
after(() => cleanup.forEach(f => f()))
async function start({question = 'Why does my flute only hiss?', answer = 'Make the opening of your lips smaller, and blow gently across the hole.', key = 'k', forGuru = true, action = 'answer', note = '', part = ''} = {}) {
  const data = mkdtempSync(join(tmpdir(), 'riyaz-')), calls = []
  const send = async (url, options) => {
    calls.push({url, body: options.body, headers: options.headers})
    return {ok: true, status: 200, json: async () => url.endsWith('/speech-to-text') ? {transcript: question} : {choices: [{message: {content: JSON.stringify({meaning: '', forGuru, action, note, part, answer})}}], usage: {prompt_tokens: 900, completion_tokens: 60}}}
  }
  const s = services({key, send, data}), server = createServer(createHandler(s))
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  cleanup.push(() => { server.close(); rmSync(data, {recursive: true, force: true}) })
  const base = 'http://127.0.0.1:' + server.address().port
  const ask = (body, {query = 'lesson=bansuri-hello-01&step=5&locale=en-IN', type = 'audio/wav'} = {}) => fetch(`${base}/api/tutor/ask?${query}`, {method: 'POST', headers: {'Content-Type': type}, body})
  return {...s, base, data, calls, ask}
}
test('a doubt is heard, answered from the lesson and paid for, and nothing said is kept', async () => {
  const s = await start(), r = await s.ask(clip(3)), reply = await r.json()
  assert.equal(r.status, 200)
  assert.equal(reply.question, 'Why does my flute only hiss?')
  assert.match(reply.answer.speechUrl, /^\/api\/v1\/speech\/[a-f0-9]{32}$/)
  const [ear, chat] = s.calls
  assert.equal(ear.body.get('model'), 'saaras:v4'); assert.equal(ear.body.get('file').size, 44 + 96000); assert.equal(ear.headers['Content-Type'], undefined)
  assert.equal(reply.action, 'answer'); assert.match(chat.body, /as if cooling hot tea/)
  const spent = s.budget.read()
  assert.ok(Math.abs(spent.kinds.listening - 3 * .49 / 60) < 1e-6); assert.ok(spent.kinds.doubt < .02)
  const files = readdirSync(s.data, {recursive: true}).map(f => join(s.data, f)).filter(f => statSync(f).isFile())
  assert.ok(files.length && files.every(f => !readFileSync(f, 'utf8').includes('hiss')))
})
test('clips that are not ours, too long or unanswerable are refused before anything is spent', async () => {
  const s = await start()
  assert.equal((await s.ask('hello')).status, 400)
  assert.equal((await s.ask(clip(.1))).status, 400)
  assert.equal((await s.ask(clip(21)).catch(() => ({status: 413}))).status, 413)
  assert.equal((await s.ask('{}', {type: 'application/json'})).status, 415)
  assert.equal((await s.ask(clip(1), {query: 'lesson=nope&step=0&locale=en-IN'})).status, 404)
  assert.equal(s.calls.length, 0); assert.equal(s.budget.read().total, 0)
  const off = await start({key: ''})
  assert.equal((await off.ask(clip(1))).status, 503)
  assert.equal((await (await fetch(off.base + '/api/tutor/lessons/bansuri-hello-01?locale=en-IN')).json()).doubts, false)
})
test('the guru does not answer an echo of itself, and a bad answer is not spoken', async () => {
  const line = 'Take a fuller breath and let it go slowly across the hole.'
  assert.equal(isEcho('a fuller breath and let it go slowly', [line]), true)
  assert.equal(isEcho('How do I take a fuller breath without getting dizzy?', [line]), false)
  const s = await start({question: 'Send a thin stream of air across the hole, to its far edge'})
  assert.deepEqual(await (await s.ask(clip(2))).json(), {action: 'ignore', question: '', echo: true}); assert.equal(s.calls.length, 1)
  assert.equal(checkAnswer({answer: 'See https://x.y'}, 'en-IN'), 'format'); assert.equal(checkAnswer({answer: 'Blow softly.'}, 'hi-IN'), 'script'); assert.equal(checkAnswer({}, 'en-IN'), 'length')
  assert.equal((await (await start({answer: '# no'})).ask(clip(1))).status, 503)
})
test('clip length is read from the clip', () => { assert.equal(clipSeconds(clip(2)), 2); assert.equal(clipSeconds(Buffer.from('RIFF')), null) })
test('talk that is not for the guru is left alone, unless the button was pressed', async () => {
  const s = await start({question: 'I will come for dinner in ten minutes', forGuru: false})
  assert.deepEqual(await (await s.ask(clip(1))).json(), {action: 'ignore', question: ''})
  assert.equal((await (await s.ask(clip(1), {query: 'lesson=bansuri-hello-01&step=5&locale=en-IN&called=1'})).json()).action, 'answer')
})
test('a request comes back as something the page can do, with nothing to say instead', async () => {
  const s = await start({question: 'Can you play Re again?', action: 'play_note', note: 'Re', answer: 'Just listen.'})
  assert.deepEqual(await (await s.ask(clip(1), {query: 'lesson=bansuri-srg-01&step=2&locale=en-IN&doing=playing'})).json(), {action: 'play_note', question: 'Can you play Re again?', note: 'Re'})
  assert.match(s.calls[1].body, /playing the example note/)
})
test('only what this step can do is offered', () => {
  const l = id => LESSONS.find(x => x.id === id), has = (id, step) => actionsFor(l(id), step)
  assert.ok(!has('bansuri-hello-01', 2).includes('play_note')); assert.ok(has('bansuri-hello-01', 5).includes('play_note'))
  assert.ok(has('bansuri-re-01', 1).includes('check_again') && has('bansuri-re-01', 1).includes('previous_lesson')); assert.ok(!has('guitar-e-01', 1).includes('check_again'))
})
test('singing the notes costs one transcription and no answer', async () => {
  for (const sung of ['Sa, Re, Ga.', 'सा सा सा', 'সা রে গা', 'Saa... aah']) assert.equal(isSinging(sung), true, sung)
  for (const said of ['Play Sa again', 'सा फिर से बजाइए', 'Again']) assert.equal(isSinging(said), false, said)
  const s = await start({question: 'Sa. Sa. Sa.'})
  assert.equal((await (await s.ask(clip(1))).json()).action, 'ignore'); assert.equal(s.calls.length, 1)
})
test('the guru never just promises to play', async () => {
  const s = await start({question: 'Can you play this on the game?', answer: 'I can play the note Sa for you right now. Let me do that.'})
  assert.equal((await (await s.ask(clip(1), {query: 'lesson=bansuri-sa-01&step=2&locale=en-IN'})).json()).action, 'play_note')
  const t = await start({question: 'Is this right?', answer: 'Breathe slowly while you play one long note.'})
  assert.equal((await (await t.ask(clip(1), {query: 'lesson=bansuri-sa-01&step=2&locale=en-IN'})).json()).action, 'answer')
})
test('everyday requests need no model, and anything longer still goes to it', async () => {
  const able = actionsFor(LESSONS.find(l => l.id === 'bansuri-sa-01'), 4)
  for (const [said, action] of [['Play that again, please.', 'play_note'], ['Next!', 'next_step'], ['Check my stance again', 'check_again'], ['एक बार फिर से बजाइए।', 'play_note'], ['আগের পাঠ', 'previous_lesson'], ['Hold on', 'pause'], ['Every other note. Can you play the song, A Guy?', 'play_note']]) assert.equal(plainRequest(said, able), action, said)
  for (const said of ['Go to the next section, please.', 'Can you move to the next section?', 'Skip this part', "Let's move on to the next step", 'अगला भाग', 'পরের অংশে চলুন']) assert.equal(plainRequest(said, able), 'next_step', said)
  for (const said of ['What is in the next section?', 'Skip the rope']) assert.equal(plainRequest(said, able), null, said)
  for (const said of ['Play Re again', 'Can you play it slower?', 'Can you play Re?', 'What comes next?', 'Wait for me at the station', 'Stop it, Rahul']) assert.equal(plainRequest(said, able), null, said)
  const s = await start({question: 'Next step please'})
  assert.equal((await (await s.ask(clip(1))).json()).action, 'next_step'); assert.equal(s.calls.length, 1)
})

test('the guru learns its own echo, and a learner louder than it still gets through', () => {
  const run = (talk, seconds, learner, leak = .15) => { // 16 kHz blocks: the guru talks all the time, the learner in between
    let hits = 0
    for (let b = 0; b < seconds * 31; b++, run.t = (run.t || 0) + 32) {
      const guru = .12 * (1 + .5 * Math.sin(b)), own = learner ? .05 : 0
      if (talk.push(run.t, {p: .95, rms: Math.hypot(guru * leak, own), hz: b % 3 ? 150 + 60 * Math.sin(b / 3) : null}, guru)) { hits++; talk.clear() }
    }
    return hits
  }
  const t = new Talk()
  assert.equal(run(t, 12, false), 0, 'never interrupts itself')
  assert.ok(run(t, .6, true) > 0, 'the learner is heard within 0.6 s')
  const phones = new Talk(); run(phones, 2, false, 0)
  assert.ok(run(phones, .6, true, 0) > 0)
})
test('an echo the browser has nearly removed does not stop the learner from being heard', () => {
  // This is what happened on a real laptop: the leftover echo never sounded like speech, so its loudness was never measured.
  const t = new Talk()
  for (let ms = 0; ms < 10000; ms += 32) assert.equal(t.push(ms, {p: .1, rms: .004, hz: null}, .15), false)
  let at = null
  for (let ms = 10000; ms < 11000 && !at; ms += 32) if (t.push(ms, {p: .95, rms: .05, hz: 180 * (1 + .15 * Math.sin(ms / 90))}, .15)) at = ms
  assert.ok(at && at < 10600)
})
test('a note over the guru is noticed, and the guru alone is not', () => {
  const R = 48000, tone = (hz, amp, from = 0, to = 9) => t => t >= from && t < to ? amp * Math.sin(2 * Math.PI * hz * t) : 0
  // A voice: many harmonics of a pitch that keeps moving.
  let phase = 0
  const talk = t => { phase += 2 * Math.PI * (210 + 45 * Math.sin(t * 9)) / R; return .06 * [1, .8, .6, .5, .3].reduce((s, a, k) => s + a * Math.sin((k + 1) * phase), 0) }
  const run = (guru, learner, {leak = .3, note = null, seconds = 3} = {}) => {
    const j = new Join({low: 388, high: 1163, rate: R}), out = new Float32Array(seconds * R).map((_, i) => guru(i / R)), mic = out.map((v, i) => (out[i - 900] || 0) * leak + learner(i / R))
    for (let i = 0; i + 4096 <= out.length; i += 2048) { j.out(i / 48, spectrum(out.subarray(i, i + 4096))); const hit = j.push(i / 48, spectrum(mic.subarray(i, i + 4096)), note); if (hit) return {at: i / R, hz: hit.hz} }
    return null
  }
  const none = () => 0, silent = () => 0
  assert.equal(run(talk, none), null); assert.equal(run(talk, none, {leak: 1}), null)
  const over = run(talk, tone(554, .08, 1.5)); assert.ok(over.at > 1.4 && over.at < 2.1); assert.ok(Math.abs(over.hz - 554) < 3)
  assert.equal(run(tone(554, .3), none, {note: 554}), null, 'its own note')
  assert.ok(run(tone(554, .3), tone(556, .25, 1.5), {note: 554}).at > 1.4, 'the learner joins in on the same note')
  assert.ok(run(silent, tone(554, .05, .5)).at < 1.1, 'also when nobody is speaking')
  assert.equal(run(silent, talk), null, 'talking is not a note')
})
test('the answer is in the language that was spoken', async () => {
  for (const [text, code, locale] of [['मेरी आवाज़ नहीं आ रही', 'mr-IN', 'hi-IN'], ['আমার আওয়াজ আসছে না', 'bn-IN', 'bn-IN'], ['why is it only air', 'en-IN', 'en-IN'], ['why is it only air', null, 'en-IN'], ['ஏன்', 'ta-IN', 'ta-IN'], ['ಯಾಕೆ', null, 'kn-IN']]) assert.equal(spokenIn(text, code, 'en-IN'), locale, text)
  assert.equal(spokenIn('आवाज येत नाही', 'mr-IN', 'mr-IN'), 'mr-IN', 'Marathi counts in a Marathi lesson')
  const s = await start({question: 'सिर्फ़ हवा क्यों आ रही है', answer: 'होंठ थोड़े और पास लाइए।'})
  const query = 'lesson=bansuri-hello-01&step=0&locale=en-IN&voice=kalpit_en_edtech&follow='
  const r = await (await s.ask(clip(1), {query: query + 1})).json()
  assert.equal(r.locale, 'hi-IN'); assert.ok(r.answer.speechUrl)
  assert.equal((await s.ask(clip(1), {query: query + 0})).status, 503, 'with the setting off a Hindi answer in an English lesson is refused')
})
test('a fragment of the line being spoken is the guru, other words are not', async () => {
  assert.equal(isFragment('Close the.', 'Close the three holes nearest your mouth.'), true)
  for (const said of ['Stop', 'Can you play the sound again', 'Previous lesson']) assert.equal(isFragment(said, 'Close the three holes nearest your mouth.'), false, said)
})
test('the end of a note that was judged is not taken for a new one', () => {
  const j = new Join({low: 388, high: 1163, rate: 48000}), at = (t, amp, hz = 554) => j.push(t, spectrum(new Float32Array(4096).map((_, i) => amp * Math.sin(2 * Math.PI * hz * i / 48000))))
  let t = 0
  const hold = (ms, ...a) => { let hit = null; for (const end = t + ms; t < end; t += 43) hit ||= at(t, ...a); return hit }
  assert.ok(hold(400, .05)); j.judged(554); j.clear()
  assert.equal(hold(1500, .05), null, 'still the same note')
  assert.ok(hold(400, .12), 'played again, louder'); j.judged(554); j.clear()
  hold(200, .1); hold(200, 0); assert.ok(hold(400, .05), 'again after a gap'); j.judged(554); j.clear()
  hold(100, .1); assert.ok(hold(500, .05, 659), 'another note')
})
test('asking for the tune again plays the whole part, and a note alone only when it is named', async () => {
  const able = actionsFor(LESSONS.find(l => l.id === 'guitar-tune-evening'), 1), query = 'lesson=guitar-tune-evening&step=1&locale=en-IN'
  for (const said of ['Can you can you repeat the tune once more?', 'Play the tune again', 'Please repeat this part', 'धुन फिर से सुनाइए', 'সুরটা আবার বাজান']) assert.equal(plainRequest(said, able), 'play_note', said)
  const first = await start({question: 'Can you can you repeat the tune once more?'})
  assert.deepEqual(await (await first.ask(clip(2), {query})).json(), {action: 'play_note', question: 'Can you can you repeat the tune once more?', note: null})
  assert.equal(first.calls.length, 1, 'no model')
  for (const [question, note] of [['I did not catch the melody, let me hear that', null], ['Let me hear the F once more', 'F4'], ['मुझे एफ सुनाइए ना', 'F4']]) {
    const s = await start({question, action: 'play_note', note: 'F4'})
    assert.equal((await (await s.ask(clip(2), {query})).json()).note, note, question)
  }
})
