import {fields, flute, groundOf, guitar} from './diagrams.mjs'
import * as camera from './camera.mjs'
import * as ears from './ears.mjs'
import {practise as listenHere} from './practice.mjs'
import {CHECKS, Gate, Steady} from './posture.mjs'
import {fingers, lips, player} from './postures.mjs'
import {Session} from './session.mjs'
import {hush, isSpeaking, playNotes, speak, unlock} from './sound.mjs'
import {Breaths} from './tone.mjs'

const $ = id => document.getElementById(id)
const get = async url => { const r = await fetch(url); if (!r.ok) throw Error((await r.json()).error); return r.json() }
const choice = {instrument: 'bansuri', locale: 'en-IN', voice: null, saHz: null}
const completed = new Map() // lesson id → 'done' | 'visited', this tab only
let languages = [], ui = {}, lesson, session
let turn = 0 // raised whenever the learner moves, so late audio and results are ignored
let abort, practise = listenHere
let asking = false // a doubt is being asked, understood or thought about
let told = false // the learner has heard this step's line to its end
let leaks = false // the guru's own voice reached the microphone, so only listen for doubts between lines

// How an attempt is heard and graded. practice.mjs does it here. connectPractice can replace it.
//   practise({lessonId, instrument, locale, voice, target, previousHz, phrase}, {signal, onPitch})
//     → {pass, heard, cue} with a v1 cue or null. Return null if nothing can listen right now.
// Without a microphone the learner judges each note by ear.
export function connectPractice(fn) { practise = fn }

/* ---------- choosing ---------- */
$('artBansuri').append(flute()); $('artGuitar').append(guitar())
function radios(field, name, options, picked, change) {
  const box = document.createElement('div')
  box.className = 'options'
  for (const [value, text] of options) {
    const label = document.createElement('label'), input = document.createElement('input'), span = document.createElement('span')
    Object.assign(input, {type: 'radio', name, value, checked: value === picked}); span.textContent = text
    input.onchange = () => change(value)
    label.append(input, span); box.append(label)
  }
  field.querySelector('.options')?.remove()
  field.append(box)
}
function chooseLanguage(locale) {
  const {voices} = languages.find(l => l.locale === locale)
  Object.assign(choice, {locale, voice: voices[0]})
  radios($('voices'), 'voice', voices.map(v => [v, v[0].toUpperCase() + v.slice(1, v.indexOf('_'))]), voices[0], v => { choice.voice = v })
}
$('choices').onchange = e => {
  if (e.target.name === 'instrument') { choice.instrument = e.target.value; $('tonic').hidden = choice.instrument === 'guitar' }
  if (e.target.id === 'sa') { $('ownSa').hidden = $('hearSa').hidden = e.target.value !== 'own'; if (e.target.value === 'own') $('ownSa').focus() }
}
// A real flute is rarely exactly on its printed key, so Sa can be taken from the learner's own note.
$('hearSa').onclick = async () => {
  const mine = turn, notes = [], say = text => { $('problem').textContent = text }
  const until = performance.now() + 12000
  try { await camera.open({sight: false}) } catch { return say('The microphone could not open. Enter Sa in Hz instead.') }
  say('Close the three holes nearest your mouth and hold one steady note.')
  while (performance.now() < until && mine === turn && notes.length < 20) {
    const {hz} = camera.listen()
    if (!hz || hz < 150 || hz > 1000 || (notes.length && Math.abs(1200 * Math.log2(hz / notes[0])) > 40)) notes.length = 0
    else notes.push(hz)
    await new Promise(r => setTimeout(r, 50))
  }
  if (mine !== turn) return
  camera.close()
  if (notes.length < 20) return say('I did not hear a steady note. Try again, or enter Sa in Hz.')
  $('ownSa').value = notes.sort((a, b) => a - b)[10].toFixed(1); $('ownSa').setCustomValidity('')
  say(`Your Sa is ${$('ownSa').value} Hz.`)
}
$('choices').onsubmit = async e => {
  e.preventDefault()
  unlock()
  if (choice.instrument === 'bansuri') {
    const field = $('sa').value === 'own' ? $('ownSa') : $('sa'), hz = Number(field.value)
    field.setCustomValidity(hz >= 150 && hz <= 1000 ? '' : 'Choose your flute’s key, or enter its Sa between 150 and 1000 Hz')
    field.oninput = () => field.setCustomValidity('')
    if (!field.reportValidity()) return
    choice.saHz = hz
  } else choice.saHz = null
  await showPath()
}
function screen(id) {
  for (const s of ['setup', 'path', 'lesson']) $(s).hidden = s !== id
  $('where').hidden = id !== 'lesson'
  $('problem').textContent = ''
  scrollTo(0, 0)
}
const shut = () => { camera.close(); ears.close() }
function leave() { turn++; asking = false; ears.cancel(); abort?.abort(); hush(); $('sky').hidden = true; $('lesson').classList.remove('hearing', 'seeing'); $('checks').hidden = true; camera.canvas.remove() }
$('home').onclick = () => { leave(); shut(); screen('setup') }
$('where').onclick = () => showPath()

async function showPath() {
  leave(); shut()
  let lessons
  try { ({lessons, ui} = await get(`/api/tutor/lessons?instrument=${choice.instrument}&locale=${choice.locale}`)) } catch (e) { $('problem').textContent = e.message; return }
  document.documentElement.lang = choice.locale
  $('where').textContent = $('pathTitle').textContent = ui.lessons
  $('lessons').replaceChildren(...lessons.map((l, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), art = document.createElement('div'), words = document.createElement('div')
    art.className = 'painting ground-0'
    if (l.notes.length) art.append(...fields(l.notes, l.noteNames))
    else {
      const plain = document.createElement('div')
      plain.className = 'plain'; plain.append(choice.instrument === 'guitar' ? guitar() : flute()); art.append(plain)
    }
    const title = document.createElement('strong'), state = document.createElement('small')
    title.textContent = `${i + 1}. ${l.title}`
    state.textContent = {done: '✓', visited: '…'}[completed.get(l.lessonId)] || ''
    words.append(title, state); b.append(art, words)
    b.onclick = () => openLesson(l.lessonId)
    li.append(b)
    return li
  }))
  screen('path')
}

/* ---------- lesson ---------- */
async function openLesson(id) {
  const q = new URLSearchParams({locale: choice.locale, voice: choice.voice})
  if (choice.saHz) q.set('saHz', choice.saHz)
  try { lesson = await get(`/api/tutor/lessons/${id}?${q}`) } catch (e) { $('problem').textContent = e.message; return }
  session = new Session(lesson)
  screen('lesson')
  showStep()
}
function ground(place) {
  $('painting').className = 'painting ground-' + place + (place === 3 ? ' on-night' : '')
}
function draw(note) {
  const {diagram, kind} = session.current, scene = $('scene')
  scene.className = ''
  ground(groundOf(note))
  const body = {player, fingers, lips, blow: ui => lips(ui, true)}[diagram]
  if (body) return scene.replaceChildren(body(ui))
  if (note && !['show', 'play'].includes(kind)) {
    scene.className = 'big'
    return scene.replaceChildren(...fields(lesson.phrase ? lesson.targets.map(t => t.note) : [note], lesson.noteNames))
  }
  if (lesson.instrument === 'guitar') return scene.replaceChildren(guitar(note ? lesson.frets[note] : diagram === 'open' ? 0 : null, ui))
  const holes = note ? lesson.targets.find(t => t.note === note).holes : diagram === 'open' ? '000000' : null
  scene.replaceChildren(flute(holes, diagram, ui))
}
function controls(...buttons) {
  const all = buttons.filter(Boolean), main = all.findIndex(b => b[2])
  if (lesson.doubts && !asking) all.splice(main < 0 ? all.length : main, 0, [ui.ask, () => doubt()])
  $('controls').replaceChildren(...all.map(([text, act, primary]) => {
    const b = document.createElement('button')
    b.textContent = text; b.onclick = act
    if (primary) b.className = 'primary'
    return b
  }))
}
async function say(line) {
  $('say').textContent = line.text
  return speak(line.speechUrl)
}
// A correction must stay up long enough to read when there is no voice.
async function tell(line) {
  if (!await say(line)) await new Promise(r => setTimeout(r, 1200 + line.text.length * 45))
}
function reference(notes = lesson.targets) {
  const list = lesson.phrase ? notes : notes.slice(0, 1), seconds = lesson.phrase ? 0.9 : 1.8
  return playNotes(lesson.instrument, list.map(t => ({hz: t.hz, seconds})), i => { if (session.playing) draw(list[i].note) })
}
const move = delta => {
  session.go(delta)
  if (session.finished) { completed.set(lesson.lessonId, session.skipped ? 'visited' : 'done'); return showPath() }
  showStep()
}
const backButton = () => session.step > 0 && [ui.back, () => move(-1)]

// again: the learner has already heard this step's line, for example before asking a doubt.
async function showStep(again = false) {
  leave(); told = again
  const mine = turn, step = session.current, last = session.step === lesson.steps.length - 1
  $('steps').replaceChildren(...lesson.steps.map((s, i) => {
    const li = document.createElement('li')
    li.textContent = ui[s.check] || ui[s.kind]
    if (i === session.step) li.setAttribute('aria-current', 'step')
    return li
  }))
  $('garland').hidden = !session.playing
  $('note').textContent = step.speechUrl ? '' : ui.noVoice
  draw(lesson.targets[0]?.note)
  if (step.check) return showCheck(step, mine, again)
  if (session.playing) { showGarland(); ready() } else {
    controls(backButton(), [ui.repeat, () => showStep()],
      ['listen', 'sing'].includes(step.kind) && [ui.hearNote, () => { leave(); reference() }],
      [last ? ui.finish : ui.continue, () => move(1), true])
  }
  if (again) $('say').textContent = step.text
  else { await say(step); if (mine === turn) told = true }
  if (mine === turn && !again && ['listen', 'sing'].includes(step.kind)) reference()
  // While the guru is watching, nobody should have to put the flute down to tap Continue.
  if (mine === turn && camera.isOpen() && !last) { if (!step.speechUrl && !again) await wait(step.text.length * 60); else await wait(again ? 2500 : 900); if (mine === turn) move(1) }
}

/* ---------- checking the body by camera, and the breath by ear ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms))
const GAP = 7000, TRIES = 3
function checklist(items, done, current, skipped = () => false) {
  $('checks').hidden = false
  $('checks').replaceChildren(...items.map((text, i) => {
    const li = document.createElement('li')
    li.textContent = text
    if (done(i)) { li.className = 'done'; li.setAttribute('aria-label', `${text}: ${ui.confirmed}`) } else if (skipped(i)) { li.className = 'skipped'; li.title = ui.unchecked; li.setAttribute('aria-label', `${text}: ${ui.unchecked}`) } else if (i === current) li.className = 'now'
    return li
  }))
}
async function openCamera(mine) {
  $('note').textContent = ui.loading
  controls(backButton(), [ui.noCamera, () => move(1)])
  let failed = false
  try { await camera.open() } catch { failed = true }
  if (mine !== turn) return
  if (failed) { $('note').textContent = ui.noAccess; return controls([ui.openCamera, () => openCamera(mine)], [ui.continue, () => move(1), true]) }
  await listenForDoubts()
  if (mine === turn) move(1)
}
async function showCheck(step, mine, again) {
  if (step.check === 'camera') {
    $('note').textContent = ui.privacy
    if (camera.isOpen()) shut()
    controls([ui.repeat, () => showStep()], [ui.noCamera, () => move(1)], [ui.openCamera, () => { hush(); openCamera(mine) }, true])
    return again ? ($('say').textContent = step.text) : say(step)
  }
  const last = session.step === lesson.steps.length - 1, sound = step.check === 'blow' || step.check === 'breaths'
  const onward = primary => controls(backButton(), [ui.repeat, () => showStep()],
    camera.isOpen() ? [ui.closeCamera, () => { shut(); showStep() }] : [ui.openCamera, () => reopen(mine)], [last ? ui.finish : ui.continue, () => move(1), primary])
  const able = sound ? camera.isOpen() : camera.canSee()
  onward(!able)
  if (!able) { $('note').textContent = camera.isOpen() ? ui.unsure : ''; return again ? ($('say').textContent = step.text) : say(step) }

  $('lesson').classList.add('seeing')
  $('scene').append(camera.canvas)
  $('note').textContent = sound ? '' : ui.watching
  const items = sound ? null : CHECKS[step.check], gate = sound ? null : new Gate(items)
  const breaths = sound ? new Breaths({count: step.check === 'breaths' ? 5 : 1, saHz: choice.saHz}) : null
  let speaking = true, spokenAt = 0, tries = 0, asked = null, steady = null, left = 0
  const show = () => sound
    ? checklist(step.check === 'breaths' ? ['1', '2', '3', '4', '5'] : [ui['item.tone']], i => i < breaths.done, breaths.done)
    : checklist([...items.map(i => ui['item.' + i]), left ? `${ui.holdStill} · ${left}` : ui.holdStill], i => i < items.length ? gate.done.has(items[i]) : !!steady?.finished,
      steady ? items.length : items.findIndex(i => !gate.done.has(i) && !gate.skipped.has(i)), i => gate.skipped.has(items[i]))
  show()
  // The mirror runs from the start. Judging waits until the guru has finished, so the learner can listen first.
  if (again) { $('say').textContent = step.text; speaking = false; spokenAt = performance.now() }
  else say(step).then(async heard => { if (!heard) await wait(step.text.length * 45); if (mine === turn) told = true; speaking = false; spokenAt = performance.now() })
  while (mine === turn) {
    const now = performance.now(), values = camera.look({marks: !sound, // Turning the flute to scan its holes would break the steady hold, so no scan is asked for then.
      check: speaking || (steady && step.check === 'fingers') ? undefined : step.check})
    if (values?.roll?.request || values?.roll?.saved) {
      $('note').textContent = values.roll.saved ? ui.rollSaved : ui.roll
      spokenAt = now
      await wait(values.roll.saved ? 1800 : 100)
      continue
    }
    if (sound) $('checks').style.setProperty('--held', breaths.held)
    if (!speaking) {
      $('note').textContent = sound ? ui.listening : ui.watching
      const before = sound ? breaths.done : gate.done.size
      const finished = sound ? breaths.push(now, camera.listen()) : steady ? steady.push(now, values || {}) : gate.push(now, values || {})
      if ((sound ? breaths.done : gate.done.size) !== before) { show(); spokenAt = now; tries = 0 }
      if (steady) { // count down on the list, and fill the item as the hold grows
        const held = steady.held(now), seconds = held ? Math.max(1, Math.ceil((1 - held) * steady.holdMs / 1000)) : 0
        $('checks').style.setProperty('--held', held)
        if (seconds !== left || finished) { left = finished ? 0 : seconds; show() }
        if (held) spokenAt = Math.max(spokenAt, now - GAP / 2)
      } else if (finished && !sound) { // everything looked right once. Now all of it together, held still.
        steady = new Steady(items.filter(i => !gate.skipped.has(i)))
        show(); speaking = true; tries = 0; asked = null
        tell(lesson.checks.steady).then(() => { speaking = false; spokenAt = performance.now() })
        continue
      }
      if (finished) {
        $('note').textContent = sound ? ui.heard : ui.confirmed
        const praise = lesson.checks.good
        if (last) { controls(backButton(), [ui.finish, () => move(1), true]); return }
        await wait(500)
        if (mine === turn) await tell(praise)
        if (mine === turn) move(1)
        return
      }
      const advice = now - spokenAt > GAP && (sound ? breaths : steady || gate).advice(now)
      if (advice?.unseen && advice.item === asked && gate.skip(asked)) show()
      else if (advice) {
        asked = advice.unseen ? advice.item : null
        if (++tries > TRIES) { $('note').textContent = ui.unsure; onward(true); spokenAt = Infinity } else {
          speaking = true
          tell(lesson.checks[advice.key]).then(() => { speaking = false; spokenAt = performance.now() })
        }
      }
    }
    await wait(sound ? 50 : 90)
  }
}
async function reopen(mine) {
  $('note').textContent = ui.loading
  try { await camera.open() } catch { if (mine === turn) $('note').textContent = ui.noAccess; return }
  if (mine !== turn) return
  await listenForDoubts()
  if (mine === turn) showStep()
}

/* ---------- doubts, asked aloud ---------- */
// Hands are on the flute, so speaking is enough. Opened only after the learner has read what happens to the clip and opened the camera.
async function listenForDoubts() {
  if (!lesson.doubts) return
  const maxHz = choice.instrument === 'bansuri' ? Math.min(340, choice.saHz * .72) : 300
  try { await ears.open({maxHz, onTalk: () => { if (!$('lesson').hidden) doubt(true) }, guru: isSpeaking}) } catch (e) { console.warn('Doubts need the button here.', e) }
}
async function doubt(spoken = false) {
  if (asking || !lesson?.doubts || (spoken && leaks && isSpeaking())) return
  const before = told, over = isSpeaking(), seeing = $('lesson').classList.contains('seeing'), step = session.step, handsFree = ears.isOpen()
  const mine = ++turn, back = () => { if (!handsFree) ears.close(); showStep(before) }
  asking = true; abort?.abort(); hush(); $('sky').hidden = true
  $('note').textContent = ui.askNow
  controls([ui.neverMind, back])
  if (seeing) (async () => { while (mine === turn) { camera.look({measure: false}); await wait(60) } })() // the mirror keeps moving
  const aside = async text => { $('note').textContent = text; await wait(1800); if (mine === turn) back() }
  try { if (!handsFree) await ears.open({}) } catch { return mine === turn && aside(ui.cannot) }
  if (mine !== turn) return
  const clip = await ears.take({started: spoken})
  if (mine !== turn) return
  if (!clip) return aside(ui.notHeard)
  $('note').textContent = ui.thinking
  let reply
  try {
    const q = new URLSearchParams({lesson: lesson.lessonId, step, locale: choice.locale, voice: choice.voice})
    const r = await fetch('/api/tutor/ask?' + q, {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: clip, signal: AbortSignal.timeout(20000)})
    if (!r.ok) throw Error(r.status)
    reply = await r.json()
  } catch { return mine === turn && aside(ui.cannot) }
  if (mine !== turn) return
  if (reply.echo && over) leaks = true
  if (!reply.answer) return spoken ? back() : aside(ui.notHeard) // a noise, not a question: carry on quietly
  asking = false // the answer can be interrupted too
  $('note').textContent = `${ui.youAsked}: ${reply.question}`
  controls([ui.continue, back, true])
  await tell(reply.answer)
  await wait(900)
  if (mine === turn) back()
}

/* ---------- playing ---------- */
function showGarland() {
  $('garland').replaceChildren(...lesson.targets.map((t, i) => {
    const li = document.createElement('li')
    li.textContent = lesson.noteNames[t.note]
    li.className = `ground-${groundOf(t.note)} ${i < session.target ? 'done' : i === session.target ? 'now' : ''}`
    return li
  }))
}
const pause = () => [ui.pause, () => { leave(); ready() }]
function ready() {
  controls(backButton(), [ui.hearNote, () => { leave(); reference(); ready() }], [ui.moveOn, () => { session.moveOn(); showStep() }],
    [ui.begin, begin, true])
}
// Refusing the microphone is fine: the lesson goes on and the learner judges by ear.
async function begin() {
  leave(); session.resume()
  const mine = turn
  if (!camera.isOpen()) {
    $('note').textContent = ui.loadingMic
    controls(pause())
    try { await camera.open({sight: false}) } catch { }
    if (mine !== turn) return
  }
  takeTurn(true)
}
function showPitch(hz, target) {
  const sun = $('sky').querySelector('b')
  sun.style.opacity = hz ? 1 : 0
  if (hz) sun.style.top = 50 - Math.max(-44, Math.min(44, 1200 * Math.log2(hz / target) / 4)) + '%'
}
async function takeTurn(withReference, previousHz = null) {
  const mine = ++turn, goal = session.goal()
  showGarland(); draw(goal.note); $('note').textContent = ''
  controls(pause())
  if (withReference) {
    await reference(lesson.phrase && session.target > 0 ? [goal] : lesson.targets)
    if (mine !== turn) return
    draw(goal.note)
  }
  $('note').textContent = `${ui.yourTurn}: ${lesson.noteNames[goal.note]}`
  const result = await listenFor(goal, previousHz, mine)
  if (mine !== turn) return
  if (result) return finishTurn(result.pass, result)
  controls(pause(), [ui.again, () => finishTurn(false)], [ui.played, () => finishTurn(true), true])
}
async function listenFor(goal, previousHz, mine) {
  if (!practise) return null
  abort = new AbortController()
  $('sky').style.setProperty('--garland', $('garland').offsetHeight + 'px')
  const onPitch = hz => {
    if (mine !== turn) return
    $('sky').hidden = false; $('lesson').classList.add('hearing')
    showPitch(hz, goal.hz)
  }
  try {
    return await practise({lessonId: lesson.lessonId, instrument: lesson.instrument, locale: choice.locale, voice: choice.voice, target: goal, previousHz, phrase: lesson.phrase}, {signal: abort.signal, onPitch})
  } catch { return null } finally { showPitch(null) }
}
// measured is missing when the learner judged by ear.
async function finishTurn(pass, measured) {
  const mine = ++turn, goal = session.goal(), outcome = session.record(pass)
  showGarland()
  controls(pause())
  if (measured?.cue) { await tell(measured.cue); if (mine !== turn) return }
  // Inside a phrase the breath keeps flowing, so go straight to the next note.
  if (outcome === 'next-note') return takeTurn(!lesson.phrase && !measured, lesson.phrase ? goal.hz : null)
  if (outcome === 'step-done') return move(1)
  if (outcome === 'easier') { await tell(lesson.easier); if (mine !== turn) return }
  if (outcome === 'rest') { ready(); return say(lesson.rest) }
  // Two silent turns in a row: stop calling and wait for the learner.
  if (measured && !measured.heard && session.misses >= 2) return ready()
  await new Promise(r => setTimeout(r, 400))
  if (mine === turn) takeTurn(!measured?.cue || measured.cue.action === 'replay' || outcome === 'easier')
}

try {
  languages = await get('/api/tutor/languages')
  radios($('languages'), 'locale', languages.map(l => [l.locale, l.label]), choice.locale, chooseLanguage)
  chooseLanguage(choice.locale)
} catch { $('problem').textContent = 'The tutorial server is not reachable. Start it and reload.' }
