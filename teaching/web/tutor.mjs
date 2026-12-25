import {fields, flute, groundOf, guitar} from './diagrams.mjs'
import {Session} from './session.mjs'
import {hush, playNotes, speak, unlock} from './sound.mjs'

const $ = id => document.getElementById(id)
const get = async url => { const r = await fetch(url); if (!r.ok) throw Error((await r.json()).error); return r.json() }
const choice = {instrument: 'bansuri', locale: 'en-IN', voice: null, saHz: null}
const completed = new Map() // lesson id → 'done' | 'visited', this tab only
let languages = [], ui = {}, lesson, session
let turn = 0 // raised whenever the learner moves, so late audio and results are ignored
let abort, practise = null

// The one link to the main app. It listens, grades and asks the coach, this page only teaches.
//   practise({lessonId, instrument, locale, voice, target, previousHz}, {signal, onPitch})
//     → {pass, heard, cue} with a v1 cue or null. Return null if nothing can listen right now.
// Until it is connected, the learner judges each note by ear.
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
  if (e.target.id === 'sa') { $('ownSa').hidden = e.target.value !== 'own'; if (e.target.value === 'own') $('ownSa').focus() }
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
function leave() { turn++; abort?.abort(); hush(); $('sky').hidden = true; $('lesson').classList.remove('hearing') }
$('home').onclick = () => { leave(); screen('setup') }
$('where').onclick = () => showPath()

async function showPath() {
  leave()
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
  if (note && !['show', 'play'].includes(kind)) {
    scene.className = 'big'
    return scene.replaceChildren(...fields(lesson.phrase ? lesson.targets.map(t => t.note) : [note], lesson.noteNames))
  }
  if (lesson.instrument === 'guitar') return scene.replaceChildren(guitar(note ? lesson.frets[note] : diagram === 'open' ? 0 : null, ui))
  const holes = note ? lesson.targets.find(t => t.note === note).holes : diagram === 'open' ? '000000' : null
  scene.replaceChildren(flute(holes, diagram, ui))
}
function controls(...buttons) {
  $('controls').replaceChildren(...buttons.filter(Boolean).map(([text, act, primary]) => {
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

async function showStep() {
  leave()
  const mine = turn, step = session.current, last = session.step === lesson.steps.length - 1
  $('steps').replaceChildren(...lesson.steps.map((s, i) => {
    const li = document.createElement('li')
    li.textContent = ui[s.kind]
    if (i === session.step) li.setAttribute('aria-current', 'step')
    return li
  }))
  $('garland').hidden = !session.playing
  $('note').textContent = step.speechUrl ? '' : ui.noVoice
  draw(lesson.targets[0]?.note)
  if (session.playing) { showGarland(); ready() } else {
    controls(backButton(), [ui.repeat, () => showStep()],
      ['listen', 'sing'].includes(step.kind) && [ui.hearNote, () => { leave(); reference() }],
      [last ? ui.finish : ui.continue, () => move(1), true])
  }
  await say(step)
  if (mine === turn && ['listen', 'sing'].includes(step.kind)) reference()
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
    [ui.begin, () => { leave(); session.resume(); takeTurn(true) }, true])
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
    return await practise({lessonId: lesson.lessonId, instrument: lesson.instrument, locale: choice.locale, voice: choice.voice, target: goal, previousHz}, {signal: abort.signal, onPitch})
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
