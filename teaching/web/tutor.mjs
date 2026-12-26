import {fields, flute, groundOf, guitar} from './diagrams.mjs'
import * as camera from './camera.mjs'
import * as ears from './ears.mjs'
import {practise as listenHere} from './practice.mjs'
import {CHECKS, Gate, Sight, Steady} from './posture.mjs'
import {fingers, lips, player} from './postures.mjs'
import {Session} from './session.mjs'
import {hush, isPlaying, isSpeaking, level, lower, playNotes, playingHz, raise, speak, unlock} from './sound.mjs'
import {Over} from './talk.mjs'
import {Breaths} from './tone.mjs'

const $ = id => document.getElementById(id)
const get = async url => { const r = await fetch(url); if (!r.ok) throw Error((await r.json()).error); return r.json() }
const choice = {instrument: 'bansuri', locale: 'en-IN', voice: null, saHz: null}
const completed = new Map() // lesson id → 'done' | 'visited', this tab only
let languages = [], ui = {}, lesson, session
let turn = 0 // raised whenever the learner moves, so late audio and results are ignored
let abort, practise = listenHere
let busy = 0 // someone is talking, or the guru is deciding what was meant. Everything else waits.
let words = 0 // numbers each time someone talks
let running = null // the learner's turn at a note, so it can start again after an interruption
let paused = false, course = [], detour = null, muted = false
let told = false // the learner has heard this step's line to its end
let wanted = false, declined = false // the learner opened the camera in this visit, or closed it
let idleTalk = 0 // clips in a row that were not meant for the guru
let echoes = 0 // times the guru took its own voice for the learner's
let cutIn = null // what to do when the learner starts playing before the guru has finished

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
/* ---------- the learner's own Sarvam key: checked by the server, kept in a cookie this page cannot read ---------- */
function showKey(own, text = own ? 'Your key is in use.' : '') {
  $('key').parentElement.previousElementSibling.hidden = $('key').hidden = $('saveKey').hidden = own
  $('dropKey').hidden = !own; $('keyNote').textContent = text
}
async function changeKey(options, text) {
  $('saveKey').disabled = $('dropKey').disabled = true; $('keyNote').textContent = 'Checking…'
  try {
    const r = await fetch('/api/tutor/key', options), reply = await r.json()
    if (!r.ok) throw Error(reply.error)
    showKey(reply.own, text)
  } catch (e) { $('keyNote').textContent = e instanceof TypeError ? 'The server could not be reached.' : e.message }
  $('saveKey').disabled = $('dropKey').disabled = false; $('key').value = ''
}
$('keyForm').onsubmit = e => { e.preventDefault(); changeKey({method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({key: $('key').value.trim()})}) }
$('dropKey').onclick = () => changeKey({method: 'DELETE'}, 'Removed. The shared credits are used again.')
get('/api/tutor/usage').then(({own}) => { showKey(own); if (own) $('ownKey').open = true }).catch(() => {})

function screen(id) {
  for (const s of ['setup', 'path', 'lesson']) $(s).hidden = s !== id
  for (const b of ['where', 'prev', 'next', 'cam', 'ear']) $(b).hidden = id !== 'lesson'
  $('problem').textContent = ''
  scrollTo(0, 0)
}
const shut = () => { camera.close(); ears.close() }
function leave() { turn++; cutIn = null; busy = 0; running = null; paused = false; ears.cancel(); abort?.abort(); hush(); raise(); guide.playing = guide.good = false; $('ear').classList.remove('hearing'); $('sky').hidden = true; $('lesson').classList.remove('hearing'); $('checks').hidden = true }
$('home').onclick = () => { leave(); shut(); screen('setup') }
$('where').onclick = () => showPath()
$('prev').onclick = () => otherLesson(-1)
$('next').onclick = () => otherLesson(1)
$('cam').onclick = async () => {
  declined = camera.hasVideo(); wanted = !declined
  const again = told
  leave()
  if (declined) camera.close()
  else { const mine = turn; $('note').textContent = ui.loading; if (!await openSight()) $('problem').textContent = ui.noAccess; if (mine !== turn) return }
  if (!$('lesson').hidden) showStep(again)
}
$('ear').onclick = () => { if (idleTalk >= CROWD) { idleTalk = 0; return showEar() } muted = !muted; if (muted) { busy = 0; raise(); ears.close(); showEar(); showStep(told) } else listenAlways() }

async function showPath() {
  leave(); shut(); detour = null
  let lessons, doubts, limit
  try { ({lessons, doubts, limit, ui} = await get(`/api/tutor/lessons?instrument=${choice.instrument}&locale=${choice.locale}`)) } catch (e) { $('problem').textContent = e.message; return }
  document.documentElement.lang = choice.locale
  course = lessons.map(l => l.lessonId)
  $('hears').textContent = doubts ? ui.hearsYou : limit ? ui.limit : ''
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
async function openLesson(id, step = 0, again = false) {
  const q = new URLSearchParams({locale: choice.locale, voice: choice.voice})
  if (choice.saHz) q.set('saHz', choice.saHz)
  let next
  try { next = await get(`/api/tutor/lessons/${id}?${q}`) } catch (e) { $('problem').textContent = e.message; return }
  leave()
  lesson = next; session = new Session(lesson)
  if (step) session.go(step)
  if (lesson.instrument === 'bansuri' && wanted && !camera.hasVideo()) await openSight() // allowed earlier in this visit
  if (lesson !== next) return
  const at = course.indexOf(id)
  screen('lesson')
  for (const [b, text, to] of [['prev', ui.prevLesson, at - 1], ['next', ui.nextLesson, at + 1]]) { $(b).textContent = text; $(b).hidden = !course[to] }
  listenAlways()
  showStep(again)
}
function otherLesson(delta) { detour = null; const id = course[course.indexOf(lesson.lessonId) + delta]; id ? openLesson(id) : showPath() }
/* ---------- the learner's video, open from the first check to the last note ---------- */
const sight = new Sight(), guide = {check: undefined, holes: null, items: [], playing: false, hz: null, tuned: -Infinity, sounded: -Infinity}
let frame = {n: 0, values: null}, watching = false
const tips = () => lesson.checks || lesson.tips
async function openSight() {
  try { await camera.open(); wanted = true; declined = false } catch { return false }
  $('problem').textContent = ''
  if ($('lesson').hidden) { camera.close(); return false }
  watch(); overhear(); showCam()
  return true
}
function showCam() {
  const on = camera.hasVideo()
  $('cam').hidden = lesson?.instrument !== 'bansuri' || $('lesson').hidden
  $('cam').textContent = on ? ui.camOn : ui.camOff
  $('cam').setAttribute('aria-pressed', on)
}
// What matters now, most important first. While the learner only listens or sings, the flute is followed and nothing is corrected.
function watchFor(step) {
  sight.clear(); sight.said = {}
  guide.check = undefined
  guide.items = step.check ? CHECKS[step.check] || (['blow', 'breaths'].includes(step.check) ? ['level', 'head'] : [])
    : lesson.targets.length && ['show', 'play', 'reflect'].includes(step.kind) ? ['level', 'holes', 'near', 'lips', 'head'] : []
}
async function watch() {
  if (watching) return
  watching = true
  try {
    for (let n = 0; camera.hasVideo() && !$('lesson').hidden; n++) {
      const start = performance.now(), aiming = guide.holes && guide.items.length
      let shown = null
      if (!isPlaying() && !isSpeaking()) { const {hz} = camera.listen(); if (hz) guide.sounded = start; if (hz && guide.hz && Math.abs(1200 * Math.log2(hz / guide.hz)) < 35) guide.tuned = start }
      const calibrate = guide.check === 'fingers' || !!(aiming && session.current.kind === 'show' && !isSpeaking() && !busy)
      const values = camera.look({calibrate, check: guide.check || (aiming && n % 4 === 0 ? 'lips' : undefined), holes: aiming ? guide.holes : null, direction: v => {
        if (v.roll?.request || v.roll?.saved) sight.clear() // turned on purpose
        else sight.push(start, v)
        const f = sight.fault(start, guide.items), tuned = start - guide.tuned < 500, good = tuned || !!guide.good
        // The right sound is better proof than the camera, so then no finger or lip is corrected.
        // Any note at all means the flute is at the lips, whatever the camera has lost sight of.
        shown = f && !(good && !['raise', 'lower', 'head'].includes(f.key)) && !(f.unseen && start - guide.sounded < 3000) ? f : null
        const text = shown ? ui['dir.' + shown.key].replace('{n}', shown.hole + 1) : good ? ui['dir.good'] : ''
        if (camera.canvas.getAttribute('aria-label') !== text) camera.canvas.setAttribute('aria-label', text)
        return {key: shown?.key, hole: shown?.hole, text, good: good && !shown, words: {roll: ui['dir.roll'], rollLift: ui['dir.rollLift'], rollBack: ui['dir.rollBack']}}
      }})
      frame = {n: frame.n + 1, values}
      // While a note is being played the microphone needs its turn, so the picture is measured less often.
      await wait(Math.max(guide.playing ? 70 : 30, 90 - (performance.now() - start)))
    }
  } catch (e) { console.warn('Tracking stopped.', e) } finally { watching = false }
}
async function nextFrame(mine) {
  const {n} = frame
  while (frame.n === n && mine === turn && watching) await wait(15)
  return frame.values
}
// Says the tip that the arrow is already showing, when the arrow alone was not enough.
function spokenTip(waited) {
  const key = guide.items.length && performance.now() - guide.tuned > 500 && !sight.now?.unseen && sight.toSay(performance.now(), {waited})
  return key ? tips()?.[key] : null
}
// Time to try a position with the arrows. It ends early once nothing needs correcting.
async function practiseSight(mine, ms) {
  let end = performance.now() + ms
  let clean = null
  while (mine === turn && performance.now() < end) {
    await calm(100)
    if (!camera.canSee()) return
    const now = performance.now()
    if (frame.values?.roll?.request) { end = Math.max(end, now + 4000); continue }
    clean = sight.now || !frame.values?.flute ? null : clean ?? now
    if (clean && now - clean > 2500) return
    const line = spokenTip()
    if (line && mine === turn) { await tell(line); if (mine === turn) $('say').textContent = session.current.text }
  }
}
function mirror() {
  const on = camera.hasVideo()
  $('lesson').classList.toggle('seeing', on)
  if (on) $('scene').append(camera.canvas); else camera.canvas.remove()
}

function ground(place) {
  $('painting').className = 'painting ground-' + place + (place === 3 ? ' on-night' : '')
}
function draw(note) {
  picture(note)
  const target = lesson.instrument === 'bansuri' && ['show', 'play', 'reflect'].includes(session.current.kind) && lesson.targets.find(t => t.note === note)
  if ((target?.holes || null) !== guide.holes) sight.clear()
  guide.holes = target?.holes || null; guide.hz = lesson.targets.find(t => t.note === note)?.hz
  mirror()
}
function picture(note) {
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
  if (lesson.doubts && !ears.isOpen()) all.splice(main < 0 ? all.length : main, 0, [ui.ask, () => attend()])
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
function reference(notes = lesson.targets, slow = 1) {
  const list = lesson.phrase ? notes : notes.slice(0, 1), seconds = (lesson.phrase ? 0.9 : 1.8) * slow
  return playNotes(lesson.instrument, list.map(t => ({hz: t.hz, seconds})), i => { if (session.playing) draw(list[i].note) })
}
const move = delta => {
  if (delta > 0 && detour && CHECKS[session.current.check]) { const d = detour; detour = null; return openLesson(d.id, d.step, true) }
  session.go(delta)
  if (session.finished) { completed.set(lesson.lessonId, session.skipped ? 'visited' : 'done'); return camera.hasVideo() ? otherLesson(1) : showPath() } // the video stays on from lesson to lesson
  showStep()
}
const backButton = () => session.step > 0 && [ui.back, () => move(-1)]

// again: the learner has already heard this step's line, for example before asking a doubt.
async function showStep(again = false) {
  leave(); told = again === 'heard' ? again : !!again // 'heard': the note has been played too
  const mine = turn, step = session.current, last = session.step === lesson.steps.length - 1
  $('steps').replaceChildren(...lesson.steps.map((s, i) => {
    const li = document.createElement('li')
    li.textContent = ui[s.check] || ui[s.kind]
    if (i === session.step) li.setAttribute('aria-current', 'step')
    return li
  }))
  $('garland').hidden = !session.playing
  watchFor(step); showCam()
  $('note').textContent = !step.speechUrl ? ui.noVoice : camera.canSee() && guide.items.length && !step.check ? ui.tracking : lesson.instrument === 'bansuri' && !camera.hasVideo() && !declined ? ui.privacy : ''
  draw(lesson.targets[0]?.note)
  if (step.check) return showCheck(step, mine, again)
  if (session.playing) { showGarland(); ready() } else {
    controls(backButton(), [ui.repeat, () => showStep()],
      ['listen', 'sing'].includes(step.kind) && [ui.hearNote, () => { leave(); reference() }],
      [last ? ui.finish : ui.continue, () => move(1), true])
  }
  if (session.playing) cutIn = () => begin(false)
  if (again) $('say').textContent = step.text
  else {
    if (!await say(step) && ears.isOpen()) await wait(step.text.length * 60) // no voice: time to read it
    if (mine === turn) told = true
  }
  await calm()
  if (mine !== turn) return
  const heard = ['listen', 'sing'].includes(step.kind)
  if (heard && again !== 'heard') { await reference(); if (mine === turn) told = 'heard'; await calm() }
  if (camera.canSee() && step.kind === 'show' && guide.holes) await practiseSight(mine, 12000)
  if (last && camera.canSee() && guide.items.length) while (mine === turn && camera.canSee()) await practiseSight(mine, 60000) // riyaz: the guru keeps watching
  // With a microphone or camera open, nobody should have to put the instrument down to tap a button.
  if (mine !== turn || last || !(camera.isOpen() || ears.isOpen())) return
  await calm(again ? 2500 : step.kind === 'sing' ? 5000 : 1200)
  if (mine === turn) session.playing ? begin() : move(1)
}
/* ---------- checking the body by camera, and the breath by ear ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms))
// Waits, and longer while someone is talking.
async function calm(ms = 0) { await wait(ms); while (busy) await wait(60) }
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
let refused = false // the camera was refused, so “next” means go on without it
async function openCamera(mine) {
  $('note').textContent = ui.loading
  controls(backButton(), [ui.noCamera, () => move(1)])
  let failed = false
  failed = !await openSight()
  refused = failed
  if (mine !== turn) return
  if (failed) { $('note').textContent = ui.noAccess; return controls([ui.openCamera, () => openCamera(mine)], [ui.continue, () => move(1), true]) }
  move(1)
}
async function showCheck(step, mine, again) {
  if (step.check === 'camera') {
    $('note').textContent = ui.privacy
    if (camera.hasVideo()) { // already open from before
      controls([ui.repeat, () => showStep()], [ui.continue, () => move(1), true])
      if (!again && !await say(step)) await wait(step.text.length * 45)
      await calm(800)
      return mine === turn && move(1)
    }
    controls([ui.repeat, () => showStep()], [ui.noCamera, () => { declined = true; move(1) }], [ui.openCamera, () => { hush(); openCamera(mine) }, true])
    return again ? ($('say').textContent = step.text) : say(step)
  }
  const last = session.step === lesson.steps.length - 1, sound = step.check === 'blow' || step.check === 'breaths'
  const onward = primary => controls(backButton(), [ui.repeat, () => showStep()],
    !camera.hasVideo() && [ui.openCamera, () => reopen(mine)], [last ? ui.finish : ui.continue, () => move(1), primary])
  const able = sound ? camera.isOpen() : camera.canSee()
  onward(!able)
  if (!able && again === 'recheck' && !camera.isOpen()) return checkAgain()
  if (!able) { $('note').textContent = camera.isOpen() ? ui.unsure : ''; return again ? ($('say').textContent = step.text) : say(step) }

  $('note').textContent = sound ? '' : ui.watching
  const items = sound ? null : CHECKS[step.check], gate = sound ? null : new Gate(items)
  const breaths = sound ? new Breaths({count: step.check === 'breaths' ? 5 : 1, saHz: choice.saHz}) : null
  if (sound) cutIn = hush // blowing already: no need to hear the rest
  let speaking = true, spokenAt = 0, tries = 0, asked = null, steady = null, left = 0
  const show = () => sound
    ? checklist(step.check === 'breaths' ? ['1', '2', '3', '4', '5'] : [ui['item.tone']], i => i < breaths.done, breaths.done)
    : checklist([...items.map(i => ui['item.' + i]), left ? `${ui.holdStill} · ${left}` : ui.holdStill], i => i < items.length ? gate.done.has(items[i]) : !!steady?.finished,
      steady ? items.length : items.findIndex(i => !gate.done.has(i) && !gate.skipped.has(i)), i => gate.skipped.has(items[i]))
  show()
  // The mirror runs from the start. Judging waits until the guru has finished, so the learner can listen first.
  const line = again === 'recheck' ? lesson.checks.again : step
  if (again === true) { $('say').textContent = step.text; speaking = false; spokenAt = performance.now() }
  else say(line).then(async heard => { if (!heard) await wait(line.text.length * 45); if (mine === turn) told = true; speaking = false; spokenAt = performance.now() })
  while (mine === turn) {
    if (busy) { // the mirror keeps moving, and nothing is judged while the learner talks
      if (steady) steady.frames = []
      spokenAt = performance.now()
      await wait(60)
      continue
    }
    // Turning the flute to scan its holes would break the steady hold, so no scan is asked for then.
    guide.check = speaking || (steady && step.check === 'fingers') ? undefined : step.check
    guide.good = !!steady && !speaking
    const values = sound ? null : await nextFrame(mine), now = performance.now()
    if (mine !== turn) return
    if (!sound && !camera.canSee()) return showStep(true)
    if (values?.roll?.request || values?.roll?.saved) { $('note').textContent = ''; spokenAt = now; continue } // shown on the video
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
        await calm()
        if (mine === turn) await tell(praise)
        await calm()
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
    if (sound) await wait(50)
  }
}
async function reopen(mine) {
  $('note').textContent = ui.loading
  if (!await openSight()) { if (mine === turn) $('note').textContent = ui.noAccess; return }
  if (mine === turn) showStep()
}

/* ---------- being spoken to ---------- */
const CROWD = 5 // a television or a conversation nearby would otherwise be sent, sentence by sentence
function showEar() {
  const on = ears.isOpen() && idleTalk < CROWD
  $('ear').hidden = !lesson?.doubts || $('lesson').hidden
  $('ear').textContent = on ? ui.earOn : ears.isOpen() ? ui.earRest : ui.earOff
  $('ear').setAttribute('aria-pressed', on)
}
// Hands are on the instrument, so the guru listens whenever a lesson is open. What happens to a clip is said on the page before this one.
async function listenAlways() {
  if (!lesson.doubts || muted) return showEar()
  const maxHz = choice.instrument === 'bansuri' ? Math.min(340, choice.saHz * .72) : 300, before = turn
  if (!ears.isOpen()) try { await ears.open({maxHz, onTalk: () => attend(true), guru: level}) } catch (e) { console.warn('Speaking needs the button here.', e) }
  if ($('lesson').hidden || muted) return ears.close()
  // The pitch microphone opens with it, so a note is noticed at any moment of the lesson.
  if (ears.isOpen() && !camera.isOpen() && lesson.targets.length) try { await camera.open({sight: false}) } catch { }
  if ($('lesson').hidden) return shut()
  overhear()
  showEar()
  if (ears.isOpen()) [...$('controls').children].find(b => b.textContent === ui.ask)?.remove()
  // The step may have finished talking while the microphone was opening.
  if (before === turn && told && ears.isOpen() && !session.current.check) showStep(told)
}
// Someone spoke. Hold everything, find out what was meant, then act on it or go on as if nothing had happened.
async function attend(spoken = false) {
  if (busy || !lesson?.doubts || $('lesson').hidden || (spoken && idleTalk >= CROWD)) return
  const me = busy = ++words, handsFree = ears.isOpen(), loud = isSpeaking() || isPlaying(), before = $('note').textContent
  const seeing = !$('checks').hidden
  const doing = paused ? 'paused' : isSpeaking() ? 'speaking' : isPlaying() ? 'playing' : running?.listening ? 'waiting' : seeing ? 'checking' : 'idle'
  const gone = () => me !== busy
  lower(); $('note').textContent = ui.askNow; $('ear').classList.add('hearing')
  const redo = running?.listening ? running : null
  if (redo) { turn++; abort?.abort() } // talking is not an attempt at the note
  const goOn = async text => {
    if (text) { $('note').textContent = text; await wait(1500); if (gone()) return }
    busy = 0; raise(); $('ear').classList.remove('hearing'); $('note').textContent = before
    if (!handsFree) ears.close()
    if (redo) takeTurn(false, redo.previousHz)
  }
  try { if (!handsFree) await ears.open({}) } catch { return gone() || goOn(ui.cannot) }
  if (gone()) return
  const clip = await ears.take({started: spoken})
  if (gone()) return
  if (!clip) return goOn(spoken ? '' : ui.notHeard)
  const own = spoken && loud && !ears.keptTalking() // it stopped together with the guru, so perhaps it was the guru
  if (own && echoes >= 2) { ears.ownVoice(); return goOn('') } // known by now: nothing is sent
  $('ear').classList.remove('hearing')
  let reply
  try {
    const q = new URLSearchParams({lesson: lesson.lessonId, step: session.step, locale: choice.locale, voice: choice.voice, doing, called: spoken ? 0 : 1, own: own ? 1 : 0})
    const r = await fetch('/api/tutor/ask?' + q, {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: clip, signal: AbortSignal.timeout(20000)})
    if (!r.ok) throw Error(r.status)
    reply = await r.json()
  } catch (e) { return gone() || goOn(e.message === '402' ? ui.keyRefused : ui.cannot) }
  if (gone()) return
  if (own && reply.action === 'ignore') { echoes++; ears.ownVoice() }
  idleTalk = reply.action === 'ignore' && spoken && !reply.echo && !own ? idleTalk + 1 : 0
  if (idleTalk >= CROWD) showEar()
  if (reply.action === 'ignore') return goOn(spoken ? '' : ui.notHeard)
  if (!handsFree) ears.close()
  act(reply)
}
async function act({action, question, note, part, answer}) {
  const inTurn = !!running, before = told, said = `${ui.youAsked}: ${question}`
  const back = () => inTurn ? takeTurn(true) : showStep(action.startsWith('play_') ? 'heard' : before)
  const waiting = session.current.check === 'camera' && !camera.isOpen() && !refused, open = () => { leave(); openCamera(turn) }
  const simple = {
    repeat: () => showStep(), next_step: () => waiting ? open() : move(1), previous_step: () => move(-1),
    next_lesson: () => otherLesson(1), previous_lesson: () => otherLesson(-1), check_again: () => checkAgain(part),
    resume: () => waiting ? open() : session.playing ? begin() : showStep(before || paused),
    pause: () => { leave(); told = before; paused = true; $('note').textContent = ui.paused; controls([ui.continue, () => session.playing ? begin() : showStep(before), true]) }
  }[action]
  if (simple) return simple()
  // The lesson stays on screen while the guru answers or plays.
  const mine = ++turn
  abort?.abort(); hush(); raise(); busy = 0; if (running) running.listening = false
  $('note').textContent = said
  if (action === 'play_note' || action === 'play_slowly') {
    if (inTurn && !note && action === 'play_note') return takeTurn(true)
    await wait(250)
    if (mine === turn) await sample(note, action === 'play_slowly' ? 2 : 1)
    if (inTurn) { await calm(300); if (mine === turn) takeTurn(false); return }
  } else await tell(answer)
  await calm(900)
  if (mine === turn) back()
}
// Plays the note asked for. In the first flute lesson that is the open note, with every hole uncovered.
function sample(note, slow = 1) {
  if (!lesson.targets.length) return playNotes(lesson.instrument, [{hz: choice.saHz * 2 ** (6 / 12), seconds: 2 * slow}])
  const one = lesson.targets.find(t => t.note === note)
  return one ? playNotes(lesson.instrument, [{hz: one.hz, seconds: 1.8 * slow}], () => { if (session.playing) draw(note) }) : reference(lesson.targets, slow)
}
// Looks at the hold from the beginning again. From a later flute lesson it goes to the first one and comes back afterwards.
async function checkAgain(part) {
  if (!lesson.checks) { detour = {id: lesson.lessonId, step: session.step}; return openLesson(course[0], {fingers: 3, lips: 4}[part] || 2, 'recheck') }
  if (part || !CHECKS[session.current.check]) session.go(lesson.steps.findIndex(s => s.check === (part || 'hold')) - session.step)
  if (camera.canSee()) return showStep('recheck')
  leave(); $('note').textContent = ui.loading
  const mine = turn
  if (!await openSight()) { if (mine === turn) { showStep(true); $('note').textContent = ui.noAccess } return }
  if (mine === turn) showStep('recheck')
}

// Listens for the learner's note under the guru's own voice and notes. A held pitch makes the guru go quiet for a moment.
// If the note is still there, it is the learner's, and it counts.
let overhearing = false
async function overhear() {
  if (overhearing) return
  overhearing = true
  let over, of
  try {
    while (!$('lesson').hidden && camera.isOpen()) {
      await wait(50)
      if (busy || !camera.isOpen() || !(isSpeaking() || isPlaying())) { over?.clear(); continue }
      if (of !== lesson) {
        of = lesson
        const all = lesson.targets.length ? lesson.targets.map(t => t.hz) : lesson.checks ? [choice.saHz, choice.saHz * 2 ** (6 / 12)] : []
        over = all.length ? new Over({low: Math.min(...all) * .92, high: Math.max(...all) * 2.1}) : null
      }
      if (!over) continue
      const note = playingHz(), found = over.push(performance.now(), camera.listen(), {out: level(), note})
      if (!found) continue
      const act = cutIn, mine = turn, right = guide.hz && Math.abs(1200 * Math.log2(found.hz / guide.hz)) < 35
      if (!act) { // only listening or watching here: show that it was heard, and let the guru finish
        if (right) { guide.tuned = performance.now(); $('note').textContent = ui.heard }
        continue
      }
      lower(0)
      await wait(300)
      let still = 0
      for (let i = 0; i < 4; i++) { const {hz, rms} = camera.listen(); if (hz && Math.abs(1200 * Math.log2(hz / found.hz)) < 60 && rms > found.rms * .3) still++; await wait(45) }
      if (mine !== turn || busy) { if (!busy) raise(); continue }
      if (still < 3) { over.wrong(performance.now(), found, note); raise(); continue }
      over.clear(); hush(); raise(); cutIn = null
      if (right) guide.tuned = performance.now()
      $('note').textContent = ui.heard
      act()
    }
  } catch (e) { console.warn('Listening for notes stopped.', e) } finally { overhearing = false }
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
  running = null
  controls(backButton(), [ui.hearNote, () => { leave(); reference(); ready() }], [ui.moveOn, () => { session.moveOn(); showStep() }],
    [ui.begin, begin, true])
}
// Refusing the microphone is fine: the lesson goes on and the learner judges by ear.
async function begin(withReference = true) {
  leave(); session.resume()
  const mine = turn
  const flute = lesson.instrument === 'bansuri' && !declined && !camera.hasVideo()
  if (flute || !camera.isOpen()) {
    $('note').textContent = flute ? ui.loading : ui.loadingMic
    controls(pause())
    if (!flute || !await openSight()) try { await camera.open({sight: false}) } catch { }
    if (mine !== turn) return
    overhear()
  }
  takeTurn(!!withReference)
}
function showPitch(hz, target) {
  const sun = $('sky').querySelector('b')
  sun.style.opacity = hz ? 1 : 0
  if (hz) sun.style.top = 50 - Math.max(-44, Math.min(44, 1200 * Math.log2(hz / target) / 4)) + '%'
}
async function takeTurn(withReference, previousHz = null) {
  const mine = ++turn, goal = session.goal()
  running = {previousHz, listening: false}; paused = false
  showGarland(); draw(goal.note); $('note').textContent = ''
  controls(pause())
  cutIn = () => takeTurn(false)
  if (withReference) {
    await reference(lesson.phrase && session.target > 0 ? [goal] : lesson.targets)
    await calm()
    if (mine !== turn) return
    draw(goal.note)
  }
  cutIn = null
  running.listening = guide.playing = true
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
  if (running) running.listening = false
  showGarland()
  controls(pause())
  guide.playing = false
  // Playing over the guru's words starts the next turn, unless this note was the last.
  cutIn = ['step-done', 'rest'].includes(outcome) ? hush : () => takeTurn(false)
  // One thing at a time: when the video shows a lasting reason, say that instead of describing the sound.
  const tip = !pass && spokenTip(1500)
  if (tip) { await tell(tip); await calm(); if (mine !== turn) return } else if (measured?.cue) { await tell(measured.cue); await calm(); if (mine !== turn) return }
  // Inside a phrase the breath keeps flowing, so go straight to the next note.
  if (outcome === 'next-note') return takeTurn(!lesson.phrase && !measured, lesson.phrase ? goal.hz : null)
  if (outcome === 'step-done') return move(1)
  if (outcome === 'easier') { await tell(lesson.easier); await calm(); if (mine !== turn) return }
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
