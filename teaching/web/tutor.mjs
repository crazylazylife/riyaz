import {coach} from '/app/coach.mjs'
import {Attempt} from './attempt.mjs'
import {flute, guitar} from './diagrams.mjs'
import {Session} from './session.mjs'
import {hush, playNotes, speak, unlock} from './sound.mjs'

const $ = id => document.getElementById(id)
const get = async url => { const r = await fetch(url); if (!r.ok) throw Error((await r.json()).error); return r.json() }
const choice = {instrument: 'bansuri', locale: 'en-IN', voice: null, saHz: null}
const completed = new Map() // lesson id → 'done' | 'visited', this tab only
let languages = [], lessons = [], ui = {}, lesson, session
let turn = 0          // raised whenever the learner moves, so late audio, frames or cues are ignored
let listener = null, lastFrameAt = -Infinity, abort

/* ---------- setup ---------- */
function radios(box, name, options, picked, change) {
  box.querySelectorAll('label').forEach(l => l.remove())
  for (const [value, text] of options) {
    const label = document.createElement('label'), input = document.createElement('input'), span = document.createElement('span')
    Object.assign(input, {type: 'radio', name, value, checked: value === picked}); span.textContent = text
    input.onchange = () => change(value)
    label.append(input, span); box.append(label)
  }
}
function chooseLanguage(locale) {
  const {voices} = languages.find(l => l.locale === locale)
  Object.assign(choice, {locale, voice: voices[0]})
  radios($('voices'), 'voice', voices.map(v => [v, v[0].toUpperCase() + v.slice(1, v.indexOf('_'))]), voices[0], v => { choice.voice = v })
}
$('choices').onchange = e => {
  if (e.target.name === 'instrument') { choice.instrument = e.target.value; $('tonic').hidden = choice.instrument === 'guitar' }
  if (e.target.id === 'sa') { $('ownSa').hidden = e.target.value !== 'own' }
}
$('choices').onsubmit = async e => {
  e.preventDefault()
  unlock()
  if (choice.instrument === 'bansuri') {
    const field = $('sa').value === 'own' ? $('ownSa') : $('sa'), hz = Number(field.value)
    field.setCustomValidity(hz >= 150 && hz <= 1000 ? '' : 'Choose your flute, or enter its Sa between 150 and 1000 Hz')
    if (!field.reportValidity()) { field.oninput = () => field.setCustomValidity(''); return }
    choice.saHz = hz
  } else choice.saHz = null
  await showPath()
}
function screen(id) {
  for (const s of ['setup', 'path', 'lesson']) $(s).hidden = s !== id
  scrollTo(0, 0)
}
function leave() { turn++; listener = null; abort?.abort(); hush() }
$('home').onclick = () => { leave(); $('where').textContent = ''; screen('setup') }

async function showPath() {
  leave()
  try {
    ({lessons, ui} = await get(`/api/tutor/lessons?instrument=${choice.instrument}&locale=${choice.locale}`))
  } catch (e) { $('where').textContent = e.message; return }
  document.documentElement.lang = choice.locale
  $('where').textContent = ui.lessons
  $('quiet').textContent = ui.noVoice; $('micTitle').textContent = ui.mic; $('micHint').textContent = ui.micHint
  $('lessons').replaceChildren(...lessons.map((l, i) => {
    const li = document.createElement('li'), b = document.createElement('button')
    for (const t of [i + 1, l.title, {done: '✓', visited: '○'}[completed.get(l.lessonId)] || '']) { const s = document.createElement('span'); s.textContent = t; b.append(s) }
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
  try { lesson = await get(`/api/tutor/lessons/${id}?${q}`) } catch (e) { $('where').textContent = e.message; return }
  session = new Session(lesson)
  $('where').textContent = lesson.title
  $('ear').hidden = !lesson.targets.length
  screen('lesson')
  showStep()
}
const names = () => lesson.targets.map(t => lesson.noteNames[t.note])
const hearing = () => performance.now() - lastFrameAt < 1500

function draw(note) {
  const kind = session.current.diagram
  if (!kind) return $('diagram').replaceChildren()
  if (lesson.instrument === 'guitar') return $('diagram').replaceChildren(guitar(kind === 'note' ? lesson.frets[note] : kind === 'open' ? 0 : null, ui))
  const holes = kind === 'note' ? lesson.targets.find(t => t.note === note).holes : kind === 'open' ? '000000' : null
  $('diagram').replaceChildren(flute(holes, kind, ui))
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
  const heard = await speak(line.speechUrl)
  $('quiet').hidden = heard
  return heard
}
// A correction must stay up long enough to read when there is no voice.
async function tell(line) {
  if (!await say(line)) await new Promise(r => setTimeout(r, 1200 + line.text.length * 45))
}
function reference(notes = lesson.targets) {
  const seconds = lesson.phrase ? 0.9 : 1.8
  const list = lesson.phrase ? notes : notes.slice(0, 1)
  return playNotes(lesson.instrument, list.map(t => ({hz: t.hz, seconds})), i => draw(list[i].note))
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
    if (i < session.step) li.className = 'past'
    if (i === session.step) li.setAttribute('aria-current', 'step')
    return li
  }))
  $('practice').hidden = !session.playing
  $('heard').textContent = ''
  draw(lesson.targets[0]?.note)
  if (session.playing) { showPhrase(); ready() } else {
    controls(backButton(), [ui.repeat, () => showStep()],
      ['listen', 'sing'].includes(step.kind) && [ui.hearNote, () => { leave(); reference() }],
      [last ? ui.finish : ui.continue, () => move(1), true])
  }
  await say(step)
  if (mine === turn && ['listen', 'sing'].includes(step.kind)) reference()
}

/* ---------- playing ---------- */
function showPhrase() {
  $('phrase').replaceChildren(...names().map((n, i) => {
    const s = document.createElement('span')
    s.textContent = n
    s.className = i < session.target ? 'done' : i === session.target ? 'now' : ''
    return s
  }))
}
function ready() {
  controls(backButton(), [ui.hearNote, () => { leave(); reference(); ready() }], [ui.moveOn, () => { session.moveOn(); showStep() }],
    [ui.begin, () => { leave(); session.resume(); takeTurn(true) }, true])
}
async function takeTurn(withReference, previousHz = null) {
  const mine = ++turn, goal = session.goal()
  showPhrase(); draw(goal.note); $('heard').textContent = ''
  if (withReference) {
    controls([ui.pause, () => { leave(); ready() }])
    await reference(lesson.phrase && session.target > 0 ? [goal] : lesson.targets)
    if (mine !== turn) return
    draw(goal.note)
  }
  if (!hearing()) {
    $('ear').open = true
    embedLab()
    $('heard').textContent = `${ui.yourTurn}: ${lesson.noteNames[goal.note]}`
    return controls([ui.pause, () => { leave(); ready() }], [ui.again, () => finishTurn(false)], [ui.played, () => finishTurn(true), true])
  }
  $('heard').textContent = `${ui.yourTurn}: ${lesson.noteNames[goal.note]}`
  controls([ui.pause, () => { leave(); ready() }])
  const attempt = new Attempt(goal, {previousHz})
  listener = frame => {
    needle(frame.pitchHz, goal.hz)
    const result = attempt.push(frame)
    if (result) { listener = null; needle(null); finishTurn(result.pass, {goal, result}) }
  }
}
function needle(hz, target) {
  const b = $('needle').querySelector('b')
  b.style.opacity = hz ? 1 : 0
  if (hz) b.style.left = 50 + Math.max(-49, Math.min(49, 1200 * Math.log2(hz / target) / 4)) + '%'
}
// measured is missing when the learner judged by ear. Then nothing is sent to the coach.
async function finishTurn(pass, measured) {
  const mine = ++turn, goal = session.goal(), outcome = session.record(pass)
  showPhrase()
  // Inside a phrase keep flowing. Speak only on a mistake or at the end.
  if (outcome === 'next-note' && (lesson.phrase || !measured)) return takeTurn(!lesson.phrase && !measured, lesson.phrase ? goal.hz : null)
  controls([ui.pause, () => { leave(); ready() }])
  let replay = !measured
  if (measured) {
    const cue = await askCoach(measured, pass)
    if (mine !== turn) return
    if (cue) {
      await tell(cue)
      replay = cue.action === 'replay'
    }
  }
  if (mine !== turn) return
  if (outcome === 'step-done') return move(1)
  if (outcome === 'easier') await tell(lesson.easier)
  if (outcome === 'rest') {
    ready()
    return say(lesson.rest)
  }
  if (mine !== turn) return
  // Two silent waits in a row: stop calling and wait for the learner.
  if (measured?.result.pitchHz === null && session.misses >= 2) return ready()
  await new Promise(r => setTimeout(r, 400))
  if (mine === turn) takeTurn(replay || outcome === 'easier')
}
async function askCoach({goal, result}, pass) {
  abort = new AbortController()
  const attempt = {
    version: 1, type: 'attempt', attemptId: crypto.randomUUID(), lessonId: lesson.lessonId, instrument: lesson.instrument, locale: choice.locale,
    target: goal, observation: {pitchHz: result.pitchHz, holdMs: result.holdMs, holes: lesson.instrument === 'guitar' ? null : '??????', visionVerified: false},
    allowedActions: pass ? ['advance'] : ['retry', 'replay', 'slow_down']
  }
  try {
    return await coach(attempt, AbortSignal.any([abort.signal, AbortSignal.timeout(9000)]),
      (path, options) => fetch('/api/tutor/coach?voice=' + encodeURIComponent(choice.voice), options))
  } catch { return null }
}

/* ---------- measurements from the vision lab ---------- */
const consume = e => {
  if (e.detail?.version !== 1 || e.detail.type !== 'frame') return
  lastFrameAt = performance.now()
  listener?.(e.detail)
}
addEventListener('riyaz:frame', consume)
function embedLab() {
  if ($('lab').firstChild) return
  const f = document.createElement('iframe')
  f.title = 'Microphone and measurements'; f.allow = 'microphone; camera'; f.src = '/prototype/index.html'
  f.onload = () => f.contentWindow.addEventListener('riyaz:frame', consume)
  $('lab').append(f)
}
$('ear').ontoggle = () => { if ($('ear').open) embedLab() }

try {
  languages = await get('/api/tutor/languages')
  radios($('languages'), 'locale', languages.map(l => [l.locale, l.label]), choice.locale, chooseLanguage)
  chooseLanguage(choice.locale)
} catch { $('where').textContent = 'The tutorial server is not reachable. Start it and reload.' }
