import {fields, flute, groundOf, guitar} from './diagrams.mjs'
import * as camera from './camera.mjs'
import * as ears from './ears.mjs'
import {Diary, dayOf, lastPlan, savePlan} from './diary.mjs'
import {notesView, planView, timeView} from './review.mjs'
import {log, logging, warn} from './log.mjs'
import {practise as listenHere} from './practice.mjs'
import {KEYS, nearestKey} from './keys.mjs'
import {CHECKS, Gate, Sight, Steady} from './posture.mjs'
import {fingers, lips, player} from './postures.mjs'
import {Follow} from './follow.mjs'
import {Session} from './session.mjs'
import {hush, isPlaying, isSpeaking, level, lower, onGuru, playNotes, playingHz, raise, speak, unlock} from './sound.mjs'
import {Join, spectrum} from './talk.mjs'
import {Breaths, Rings} from './tone.mjs'

const $ = id => document.getElementById(id)
const get = async url => { const r = await fetch(url); if (!r.ok) throw Error((await r.json()).error); return r.json() }
const GURU = 'aparna_en_edtech' // the guru in every language, as in src/voices.mjs
const choice = {instrument: 'bansuri', locale: 'en-IN', voice: null, saHz: null, follow: true, same: true, oneVoice: GURU, lefty: false, voices: {}}
// Choices stay in this browser. The learner's own Sarvam key is never among them.
const KEPT = 'riyaz.settings'
try { const k = JSON.parse(localStorage.getItem(KEPT)) || {}; for (const n of ['locale', 'saHz', 'follow', 'lefty', 'voices']) if (k[n] !== undefined && k[n] !== null) choice[n] = k[n]; if (k.guru !== undefined) { choice.same = !!k.guru; choice.oneVoice = k.guru } } catch { }
const keep = () => { try { const {locale, saHz, follow, same, oneVoice, lefty, voices} = choice; localStorage.setItem(KEPT, JSON.stringify({locale, saHz, follow, guru: same ? oneVoice : null, lefty, voices})) } catch { } }
const completed = new Map() // lesson id → 'done' | 'visited', this tab only
let languages = [], ui = {}, lesson, session
const diary = new Diary()
let asked = 0 // when the note now due was asked for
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
let retold = null // the step whose line was started again after a question
let cutIn = null // what to do when the learner starts playing before the guru has finished. Without it the guru only stops and waits.
let following = false // the learner is playing a tune, and every note already has a use
let holding = false // the learner is playing, and the guru waits for the end of it

// How an attempt is heard and graded. practice.mjs does it here. connectPractice can replace it.
//   practise({lessonId, instrument, locale, voice, target, previousHz, phrase}, {signal, onPitch})
//     → {pass, heard, cue} with a v1 cue or null. Return null if nothing can listen right now.
// Without a microphone the learner judges each note by ear.
export function connectPractice(fn) { practise = fn }

/* ---------- choosing ---------- */
$('artBansuri').append(flute()); $('artGuitar').append(guitar())
// The first page links here with the instrument already chosen.
if (new URLSearchParams(location.search).get('instrument') === 'guitar') { choice.instrument = 'guitar'; document.querySelector('[name=instrument][value=guitar]').checked = true; $('tonic').hidden = true }
function radios(field, name, options, picked, change) {
  const box = document.createElement('div')
  box.className = 'options'
  for (const [value, text, mark] of options) {
    const label = document.createElement('label'), input = document.createElement('input'), span = document.createElement('span')
    Object.assign(input, {type: 'radio', name, value, checked: value === picked}); span.textContent = text
    if (mark) span.append(Object.assign(document.createElement('small'), {textContent: mark}))
    input.onchange = () => change(value)
    label.append(input, span); box.append(label)
  }
  field.querySelector('.options')?.remove()
  field.querySelector('legend').after(box)
}
function chooseLanguage(locale) {
  const {voices, beta} = languages.find(l => l.locale === locale), kept = choice.voices[locale]
  $('beta').hidden = !beta
  const one = choice.same && languages.some(l => l.voices.includes(choice.oneVoice)) ? choice.oneVoice : null
  Object.assign(choice, {locale, voice: one || (voices.includes(kept) ? kept : voices[0])})
  radios($('voices'), 'voice', [...new Set([choice.voice, ...(choice.same ? [GURU] : []), ...voices])].sort().map(v => [v, v[0].toUpperCase() + v.slice(1, v.indexOf('_'))]), choice.voice, v => { choice.voice = v; if (choice.same) choice.oneVoice = v; else choice.voices[locale] = v })
}
$('choices').onchange = e => {
  if (e.target.name === 'instrument') { choice.instrument = e.target.value; $('tonic').hidden = choice.instrument === 'guitar' }
  if (e.target.id === 'sa') { $('ownSa').hidden = e.target.value !== 'own'; if (e.target.value === 'own') $('ownSa').focus() }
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
  const hz = Number(notes.sort((a, b) => a - b)[10].toFixed(1)), {name, cents} = nearestKey(hz)
  showSa(hz)
  say(`Your Sa is ${hz} Hz. That is a ${name} flute${Math.abs(cents) < 12 ? '' : cents > 0 ? ', sounding a little high' : ', sounding a little low'}. I will follow your flute.`)
}
for (const [title, from, to] of [['Shorter flute, under about 60 cm', 410, 900], ['Longer flute, over about 60 cm', 150, 410]]) {
  const group = Object.assign(document.createElement('optgroup'), {label: title})
  group.append(...KEYS.filter(k => k.hz > from && k.hz <= to).map(k => new Option(`${k.name}, ${from < 400 ? 'long' : 'short'}`, k.hz)))
  $('sa').append(group)
}
$('sa').append(new Option('Other, enter Sa in Hz', 'own'))
function showSa(hz) {
  const listed = KEYS.find(k => k.hz === hz)
  $('sa').value = listed ? hz : 'own'; $('ownSa').hidden = !!listed; $('ownSa').value = listed ? '' : hz
  for (const f of ['sa', 'ownSa']) $(f).setCustomValidity('')
}
if (choice.saHz) showSa(choice.saHz)
$('choices').onsubmit = async e => {
  e.preventDefault()
  unlock()
  if (choice.instrument === 'bansuri') {
    const field = $('sa').value === 'own' ? $('ownSa') : $('sa'), hz = Number(field.value)
    field.setCustomValidity(hz >= 150 && hz <= 1000 ? '' : 'Choose your flute’s key, or enter its Sa between 150 and 1000 Hz')
    field.oninput = () => field.setCustomValidity('')
    if (!field.reportValidity()) return
    choice.saHz = hz; keep()
  }
  await showPath()
}
/* ---------- the learner's own Sarvam key: checked by the server, kept in a cookie this page cannot read ---------- */
function showKey(own, text = own ? 'Your key is in use. The guru runs on your credits.' : '') {
  document.querySelector('label[for=key]').hidden = $('keyWhy').hidden = $('key').hidden = $('saveKey').hidden = own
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
get('/api/tutor/usage').then(({own, logging: on}) => { logging(on); showKey(own) }).catch(() => logging(false))
/* ---------- settings: open at any time, and a lesson goes on where it was ---------- */
let before = '', where = false
const state = () => [choice.locale, choice.voice, choice.lefty].join()
$('set').onclick = () => {
  before = state(); where = told
  $('follow').checked = choice.follow; $('same').checked = choice.same; $('lefty').checked = choice.lefty
  if (!$('lesson').hidden) { leave(); told = where }
  $('settings').insertBefore($('ownKey'), $('setDone')) // the key form is on the first screen, and here while Settings is open
  choosing = true; $('settings').showModal()
}
$('same').onchange = e => { choice.same = e.target.checked; choice.oneVoice = choice.same ? GURU : null; chooseLanguage(choice.locale) }
$('follow').onchange = e => { choice.follow = e.target.checked }
$('lefty').onchange = e => { choice.lefty = e.target.checked; camera.forget() }
let choosing = false
$('setDone').onclick = () => { $('settings').close(); settled() }
$('settings').onclose = () => settled() // also closed with Escape. This event may come late.
async function settled() {
  if (!choosing) return
  choosing = false
  $('setup').append($('ownKey'))
  keep()
  const changed = before !== state()
  if (!$('path').hidden) return changed && showPath()
  if (!$('review').hidden) return changed && loadCourse().then(({lessons}) => showReview(lessons))
  if ($('lesson').hidden) return
  if (!changed) return showStep(where)
  try { await loadCourse() } catch (e) { $('problem').textContent = e.message; return }
  openLesson(lesson.lessonId, session.step)
}

function screen(id) {
  if (id !== 'lesson') diary.stop()
  for (const s of ['setup', 'path', 'review', 'lesson']) $(s).hidden = s !== id
  for (const b of ['where', 'prev', 'next', 'cam', 'ear']) $(b).hidden = id !== 'lesson' && !(id === 'review' && b === 'where')
  document.body.classList.toggle('looking', id === 'review')
  $('problem').textContent = ''
  scrollTo(0, 0)
}
const shut = () => { camera.close(); ears.close() }
function leave() { turn++; cutIn = null; holding = following = false; guide.trying = Infinity; busy = 0; running = null; paused = false; ears.cancel(); abort?.abort(); hush(); raise(); guide.playing = guide.good = false; $('ear').classList.remove('hearing'); $('sky').hidden = true; $('lesson').classList.remove('hearing'); $('checks').hidden = true }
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

async function loadCourse() {
  const found = await get(`/api/tutor/lessons?instrument=${choice.instrument}&locale=${choice.locale}`)
  ui = found.ui; course = found.lessons.map(l => l.lessonId)
  document.documentElement.lang = choice.locale; $('set').textContent = ui.settings; $('where').textContent = ui.lessons
  return found
}
async function showPath() {
  leave(); shut(); detour = null
  let found
  try { found = await loadCourse() } catch (e) { $('problem').textContent = e.message; return }
  const {lessons, doubts, limit} = found
  $('hears').textContent = doubts ? ui.hearsYou : limit ? ui.limit : ''
  $('where').textContent = $('pathTitle').textContent = ui.lessons
  $('basicsTitle').textContent = ui.basics; $('musicTitle').textContent = ui.music
  for (const [list, section] of [['lessons', 'basics'], ['music', 'music']]) $(list).replaceChildren(...lessons.filter(l => l.section === section).map((l, i) => {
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
  showToday(lessons)
  screen('path')
  camera.prepare().catch(e => warn('Tracking could not be prepared.', e))
}

/* ---------- looking back at today ---------- */
function showToday(lessons) {
  const plan = lastPlan(choice.instrument), due = plan && plan.day < dayOf() && plan.locale === choice.locale && plan.review.plan.every(p => lessons.some(l => l.lessonId === p.lesson)), some = diary.hasSomething(choice.instrument)
  $('today').hidden = !due && !some
  $('todayTitle').hidden = $('todayPlan').hidden = !due
  $('todayTitle').textContent = ui.planToday; $('todayPlan').replaceChildren(...due ? planView(plan.review.plan, ui, id => openLesson(id)) : [])
  $('lookBack').hidden = !some; $('lookBack').textContent = ui.reviewAsk
  $('lookBack').onclick = () => { unlock(); showReview(lessons) }
}
// The dots and times come from this browser. The words and the plan are asked for once, and again only when there is more practice to look at.
async function showReview(lessons) {
  leave(); screen('review')
  const mine = turn, day = diary.summary(choice.instrument), key = JSON.stringify([day, choice.locale]), names = Object.assign({}, ...lessons.map(l => l.noteNames)), notes = diary.tries(choice.instrument)
  for (const [id, text] of [['reviewTitle', 'review'], ['slipsTitle', 'slips'], ['slowTitle', 'slow'], ['planTitle', 'plan'], ['hearReview', 'reviewHear'], ['sent', 'reviewSent']]) $(id).textContent = ui[text]
  const show = r => {
    $('slipNotes').replaceChildren(...notesView(notes, names, ui, r?.slips)); $('slipNotes').hidden = !notes.length
    $('slipHold').replaceChildren(...(r?.slips || []).filter(s => s.about.startsWith('hold:')).map(s => Object.assign(document.createElement('li'), {textContent: s.text})), ...r && !r.slips.length ? [Object.assign(document.createElement('li'), {textContent: ui.noSlips})] : [])
    $('times').replaceChildren(...timeView(day.parts, lessons)); $('slowText').textContent = r?.slow || ''
    $('tomorrow').hidden = !r; $('plan').replaceChildren(...r ? planView(r.plan, ui, id => openLesson(id)) : [])
    $('openingText').textContent = r?.opening || ui.reviewWait; $('hearReview').hidden = !r?.speechUrl
    $('hearReview').onclick = () => isSpeaking() ? hush() : speak(r.speechUrl)
  }
  const kept = lastPlan(choice.instrument)
  if (kept?.key === key) return show(kept.review)
  show(null)
  try {
    const r = await fetch('/api/tutor/review?' + new URLSearchParams({locale: choice.locale, voice: choice.voice}), {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(day), signal: AbortSignal.timeout(90000)})
    if (!r.ok) throw Error(r.status)
    const review = await r.json()
    savePlan(choice.instrument, {day: dayOf(), locale: choice.locale, key, review})
    log('review', {slips: review.slips.map(s => s.about), plan: review.plan.map(p => p.lesson)})
    if (mine === turn && !$('review').hidden) show(review)
  } catch (e) { if (mine === turn) $('openingText').textContent = e.message === '402' ? ui.keyRefused : ui.reviewFail }
}
document.addEventListener('visibilitychange', () => document.hidden ? diary.pause() : !$('lesson').hidden && !paused && diary.resume())
addEventListener('pagehide', () => diary.pause())

/* ---------- lesson ---------- */
async function openLesson(id, step = 0, again = false) {
  const q = new URLSearchParams({locale: choice.locale, voice: choice.voice})
  if (choice.saHz && choice.instrument === 'bansuri') q.set('saHz', choice.saHz)
  let next
  try { next = await get(`/api/tutor/lessons/${id}?${q}`) } catch (e) { $('problem').textContent = e.message; return }
  leave()
  lesson = next; session = new Session(lesson); explained.clear()
  if (step) session.go(step)
  screen('lesson') // first, because the camera only opens for a lesson on screen
  log('lesson', {id, step, locale: choice.locale, voice: choice.voice, saHz: choice.saHz, doubts: !!lesson.doubts})
  // Lessons with notes show the fingers on the video from the first step. The first lesson asks for the camera itself.
  if (!declined && !camera.hasVideo() && lesson.targets.length) openSight().then(() => { if (lesson === next && !$('lesson').hidden && $('note').textContent === ui.loading) stepNote() })
  else if (wanted && !camera.hasVideo()) { $('say').textContent = ''; $('note').textContent = ui.loading; await openSight() } // allowed earlier in this visit
  if (lesson !== next || $('lesson').hidden) return
  const at = course.indexOf(id)
  for (const [b, text, to] of [['prev', ui.prevLesson, at - 1], ['next', ui.nextLesson, at + 1]]) { $(b).textContent = text; $(b).hidden = !course[to] }
  listenAlways()
  showStep(again)
}
function otherLesson(delta) { detour = null; const id = course[course.indexOf(lesson.lessonId) + delta]; id ? openLesson(id) : showPath() }
/* ---------- the learner's video, open from the first check to the last note ---------- */
const sight = new Sight(), guide = {fret: null, string: 1, trying: -Infinity, check: undefined, holes: null, items: [], playing: false, hz: null, tuned: -Infinity, sounded: -Infinity}
let frame = {n: 0, values: null}, watching = false
const tips = () => lesson.checks || lesson.tips
let opening = null // one request at a time
const openSight = () => opening ??= turnOn().finally(() => { opening = null })
async function turnOn() {
  const from = performance.now()
  try { await camera.open() } catch (e) { declined = true; warn('The camera did not open.', e); return false }
  log('camera', {open: camera.hasVideo(), tracking: camera.canSee(), ms: Math.round(performance.now() - from)})
  if (!camera.hasVideo()) return false // closed again meanwhile
  wanted = true; declined = false
  $('problem').textContent = ''
  if ($('lesson').hidden) { camera.close(); return false }
  watch(); overhear(); showCam(); mirror()
  return true
}
function showCam() {
  const on = camera.hasVideo()
  $('cam').hidden = $('lesson').hidden
  $('cam').textContent = on ? ui.camOn : ui.camOff
  $('cam').setAttribute('aria-pressed', on)
}
const UNSEEN = new Set(['hands', 'face', 'flute']) // out of the picture, which is no mistake in the hold
const SETTLE = 1200
const SHAPED = ['show', 'play', 'reflect', 'tune'] // steps in which a note is formed with the hands
// What matters now, most important first. While the learner only listens or sings, the flute is followed and nothing is corrected.
function watchFor(step) {
  sight.clear(); sight.said = {}
  guide.check = undefined
  if (lesson.instrument === 'guitar') { guide.items = CHECKS[step.check] || (lesson.targets.length && SHAPED.includes(step.kind) ? ['inView'] : []); return }
  guide.items = step.check ? CHECKS[step.check] || (['blow', 'breaths'].includes(step.check) ? ['level', 'head'] : [])
    : lesson.targets.length && SHAPED.includes(step.kind) ? ['level', 'holes', 'near', 'lips', 'head'] : []
}
// Every few seconds: how fast the picture is measured, and in what share of the frames each thing was seen.
const seen = {n: 0, ms: 0, from: 0, of: {}}
let fault = ''
function tally(ms, values, shown) {
  const now = performance.now()
  if (!seen.n) seen.from = now
  seen.n++; seen.ms += ms
  for (const k of ['face', 'flute', 'nearSeen', 'farSeen', 'bothHands', 'inView']) if (values?.[k] === true) seen.of[k] = (seen.of[k] || 0) + 1
  const name = shown ? shown.key + (shown.hole ?? '') : ''
  if (name !== fault) log('shown on video', {what: fault = name})
  if (now - seen.from < 5000) return
  log('tracking', {fps: Number((seen.n / (now - seen.from) * 1000).toFixed(1)), frameMs: Math.round(seen.ms / seen.n), measured: !!values, seen: Object.fromEntries(Object.entries(seen.of).map(([k, n]) => [k, Number((n / seen.n).toFixed(2))]))})
  Object.assign(seen, {n: 0, ms: 0, of: {}})
}
async function watch() {
  if (watching) return
  watching = true; seen.n = 0
  try {
    for (let n = 0; camera.hasVideo() && !$('lesson').hidden; n++) {
      const start = performance.now(), aiming = guide.holes && guide.items.length
      let shown = null
      if (!isPlaying() && !isSpeaking()) { const {hz} = camera.listen(); if (hz) guide.sounded = start; if (hz && guide.hz && Math.abs(1200 * Math.log2(hz / guide.hz)) < 35) guide.tuned = start }
      const calibrate = guide.check === 'fingers' || !!(aiming && session.current.kind === 'show' && !isSpeaking() && !busy)
      const values = camera.look({guitar: lesson.instrument === 'guitar' && {lefty: choice.lefty, finger: {1: 'index', 3: 'ring'}[guide.fret], fret: guide.fret, string: guide.string}, calibrate, check: guide.check || (aiming && n % 4 === 0 ? 'lips' : undefined), holes: aiming ? guide.holes : null, direction: v => {
        if (v.roll?.request || v.roll?.saved) sight.clear() // turned on purpose
        else sight.push(start, v)
        // Between the notes of a tune fingers are on their way. They are corrected only when a note has been due for a while.
        const moving = session.current.kind === 'tune' && start - guide.trying < SETTLE
        const f = sight.fault(start, moving ? guide.items.filter(i => i === 'level' || i === 'head') : guide.items), tuned = start - guide.tuned < 500, good = tuned || !!guide.good
        // The right sound is better proof than the camera, so then no finger or lip is corrected.
        // Any note at all means the flute is at the lips, whatever the camera has lost sight of.
        shown = f && !(good && !['raise', 'lower', 'head'].includes(f.key)) && !(f.unseen && start - guide.sounded < 3000) ? f : null
        // Which finger goes where matters more than a hand out of the picture, so on the guitar both are shown.
        const fault = shown && ui['dir.' + shown.key].replace('{n}', shown.hole + 1), finger = guide.fret === null ? '' : ui['dir.fret' + guide.fret], both = !!(shown?.key === 'hands' && finger)
        const text = fault && !both ? fault : good ? ui['dir.good'] : finger, also = both ? fault : '', label = [text, also].filter(Boolean).join('. ')
        if (camera.canvas.getAttribute('aria-label') !== label) camera.canvas.setAttribute('aria-label', label)
        return {key: shown?.key, hole: shown?.hole, text, also, good: good && !shown, words: {roll: ui['dir.roll'], rollLift: ui['dir.rollLift'], rollBack: ui['dir.rollBack']}}
      }})
      frame = {n: frame.n + 1, values}
      tally(performance.now() - start, values, shown)
      // While a note is being played the microphone needs its turn, so the picture is measured less often.
      await wait(Math.max(guide.playing ? 70 : 30, 90 - (performance.now() - start)))
    }
  } catch (e) { warn('Tracking stopped.', e) } finally { watching = false }
}
async function nextFrame(mine) {
  const {n} = frame
  while (frame.n === n && mine === turn && watching) await wait(15)
  return frame.values
}
// Says the tip that the arrow is already showing, when the arrow alone was not enough.
function spokenTip(waited) {
  const key = guide.items.length && performance.now() - guide.tuned > 500 && !sight.now?.unseen && sight.toSay(performance.now(), {waited})
  if (key && tips()?.[key] && !UNSEEN.has(key)) diary.corrected(lesson.instrument, key)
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
  if (on) $('scene').append(camera.picture); else camera.picture.remove()
}

function ground(place) {
  $('painting').className = 'painting ground-' + place + (place === 3 ? ' on-night' : '')
}
function draw(note) {
  picture(note)
  const target = lesson.instrument === 'bansuri' && SHAPED.includes(session.current.kind) && lesson.targets.find(t => t.note === note)
  if ((target?.holes || null) !== guide.holes) sight.clear()
  guide.fret = lesson.instrument === 'guitar' && SHAPED.includes(session.current.kind) ? lesson.frets?.[note] ?? null : null
  guide.string = lesson.strings?.[note] ?? 1
  guide.holes = target?.holes || null; guide.hz = lesson.targets.find(t => t.note === note)?.hz
  mirror()
}
function picture(note) {
  const {diagram, kind} = session.current, scene = $('scene')
  scene.className = ''
  ground(groundOf(note))
  const body = {player, fingers, lips, blow: ui => lips(ui, true)}[diagram]
  if (body) return scene.replaceChildren(body(ui))
  if (note && !['show', 'play', 'tune'].includes(kind)) {
    scene.className = 'big'
    return scene.replaceChildren(...fields(lesson.tune ? [...new Set(lesson.targets.map(t => t.note))] : lesson.phrase ? lesson.targets.map(t => t.note) : [note], lesson.noteNames))
  }
  if (lesson.instrument === 'guitar') return scene.replaceChildren(guitar(note ? lesson.frets[note] : diagram === 'open' ? 0 : null, ui, lesson.strings?.[note]))
  const holes = note ? lesson.targets.find(t => t.note === note).holes : diagram === 'open' ? '000000' : null
  scene.replaceChildren(flute(holes, diagram, ui))
}
function controls(...buttons) {
  const all = buttons.filter(Boolean), main = all.findIndex(b => b[2])
  if (lesson.doubts && !(ears.isOpen() && canCutIn())) all.splice(main < 0 ? all.length : main, 0, [ui.ask, () => attend()])
  $('controls').replaceChildren(...all.map(([text, act, primary]) => {
    const b = document.createElement('button')
    b.textContent = text; b.onclick = act
    if (primary) b.className = 'primary'
    return b
  }))
}
async function say(line) {
  $('say').textContent = line.text
  log('says', {text: line.asked ? 'an answer' : line.text.slice(0, 60), voice: !!line.speechUrl})
  return speak(line.speechUrl)
}
// A correction must stay up long enough to read when there is no voice.
async function tell(line) {
  if (!await say(line)) await new Promise(r => setTimeout(r, 1200 + line.text.length * 45))
}
function reference(notes = lesson.targets, slow = 1) {
  if (lesson.tune) return playPart(slow)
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
function stepNote() {
  const step = session.current
  $('note').textContent = !step.speechUrl ? ui.noVoice : opening && !camera.canSee() ? ui.loading : camera.canSee() && guide.items.length && !step.check ? lesson.instrument === 'guitar' ? ui.trackingGuitar : ui.tracking : !camera.hasVideo() && !declined ? ui.privacy : ''
}
async function showStep(again = false) {
  leave(); told = again === 'heard' ? again : !!again // 'heard': the note has been played too
  const mine = turn, step = session.current, last = session.step === lesson.steps.length - 1
  $('steps').replaceChildren(...lesson.steps.map((s, i) => {
    const li = document.createElement('li')
    const name = s.whole ? ui.whole : s.span ? ui.part.replace('{n}', lesson.steps.slice(0, i + 1).filter(x => x.span).length) : ui[s.check] || ui[s.kind]
    if (lesson.tune) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { session.go(i - session.step); showStep() }; li.append(b) } else li.textContent = name
    if (i === session.step) li.setAttribute('aria-current', 'step')
    return li
  }))
  $('garland').hidden = !session.playing && !step.span; $('garland').classList.toggle('tune', !!step.span)
  log('step', {at: session.step, kind: step.kind, check: step.check, again, camera: camera.hasVideo(), tracking: camera.canSee(), microphone: camera.isOpen(), ears: ears.isOpen()})
  diary.visit(choice.instrument, lesson.lessonId, session.step)
  watchFor(step); showCam()
  stepNote()
  draw(step.note || lesson.targets[step.span?.[0] || 0]?.note)
  if (step.check) return showCheck(step, mine, again)
  if (step.span) return showTune(step, mine, again)
  if (session.playing) { showGarland(); ready() } else {
    controls(backButton(), [ui.repeat, () => showStep()],
      ['listen', 'sing'].includes(step.kind) && [ui.hearNote, () => { leave(); reference() }], step.note && [ui.hearNote, () => { leave(); sample(step.note) }],
      [last ? ui.finish : ui.continue, () => move(1), true])
  }
  cutIn = joinIn()
  if (again) $('say').textContent = step.text
  else {
    if (!await say(step) && ears.isOpen()) await wait(step.text.length * 60) // no voice: time to read it
    if (mine === turn) told = true
  }
  await calm()
  if (mine !== turn) return
  if (step.note && again !== 'heard') { await sample(step.note); if (mine === turn) told = 'heard'; await calm() }
  const heard = ['listen', 'sing'].includes(step.kind)
  if (heard && again !== 'heard') { await reference(); if (mine === turn) told = 'heard'; await calm() }
  if (camera.canSee() && step.kind === 'show' && guide.holes) await practiseSight(mine, 12000)
  if (last && camera.canSee() && guide.items.length) while (mine === turn && camera.canSee()) await practiseSight(mine, 60000) // riyaz: the guru keeps watching
  // With a microphone or camera open, nobody should have to put the instrument down to tap a button.
  if (mine !== turn || last || !(camera.isOpen() || ears.isOpen())) return
  await calm(again ? 1500 : step.kind === 'sing' ? 3000 : 700)
  if (mine === turn) session.playing ? begin() : move(1)
}
// A note cuts the guru short only in the steps where the learner plays. While it explains or shows, any stray sound used to start that
// step again, and it never ended. Words are heard in every step: the guru pauses, and if they were not meant for it, the line goes on.
const canCutIn = () => ['play', 'tune'].includes(session.current.kind) || !!SOUNDS[session.current.check]
function joinIn() {
  if (session.current.span) return heard => playTune(heard)
  return session.playing ? heard => begin(false, heard) : null
}
/* ---------- checking the body by camera, and the breath by ear ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms))
// Waits, and longer while someone is talking.
async function calm(ms = 0) { await wait(ms); while (busy || holding) await wait(60) }
const GAP = 5000, TRIES = 3
// Steps confirmed by ear. The guitar's need the pitch of its thinnest string.
const SOUNDS = {
  blow: () => new Breaths({count: 1, saHz: choice.saHz}), breaths: () => new Breaths({count: 5, saHz: choice.saHz}),
  tune: () => new Rings({hz: lesson.openHz, cents: 20, holdMs: 700}), pluck: () => new Rings({hz: lesson.openHz}), rings: () => new Rings({count: 5, hz: lesson.openHz})
}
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
  const last = session.step === lesson.steps.length - 1, sound = !!SOUNDS[step.check]
  const onward = primary => controls(backButton(), [ui.repeat, () => showStep()],
    !camera.hasVideo() && [ui.openCamera, () => reopen(mine)], [last ? ui.finish : ui.continue, () => move(1), primary])
  const able = sound ? camera.isOpen() : camera.canSee()
  onward(!able)
  if (!able && again === 'recheck' && !camera.isOpen()) return checkAgain()
  if (!able) { $('note').textContent = camera.isOpen() ? ui.unsure : ''; return again ? ($('say').textContent = step.text) : say(step) }

  $('note').textContent = sound ? '' : ui.watching
  const items = sound ? null : CHECKS[step.check], gate = sound ? null : new Gate(items)
  const breaths = sound ? SOUNDS[step.check]() : null
  cutIn = sound ? hush : null // playing already: no need to hear the rest
  let speaking = true, spokenAt = 0, tries = 0, asked = null, steady = null, left = 0
  const show = () => sound
    ? checklist(breaths.count > 1 ? ['1', '2', '3', '4', '5'] : [ui[step.check === 'tune' ? 'item.tune' : 'item.tone']], i => i < breaths.done, breaths.done)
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
      const heard = sound && camera.listen()
      if (step.check === 'tune') { $('sky').hidden = false; $('lesson').classList.add('hearing'); showPitch(heard.hz, lesson.openHz) }
      const finished = sound ? breaths.push(now, heard) : steady ? steady.push(now, values || {}) : gate.push(now, values || {})
      if ((sound ? breaths.done : gate.done.size) !== before) { log('check', {step: step.check, done: sound ? breaths.done : [...gate.done]}); show(); spokenAt = now; tries = 0 }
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
        log('check passed', {step: step.check})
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
        log('check advice', {step: step.check, ...advice, tries: tries + 1})
        if (!UNSEEN.has(advice.key) && lesson.checks[advice.key]) diary.corrected(lesson.instrument, advice.key)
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
  if (!ears.isOpen()) try { await ears.open({maxHz, onTalk: () => attend(true), guru: level}) } catch (e) { warn('Speaking needs the button here.', e) }
  if ($('lesson').hidden || muted) return ears.close()
  // The pitch microphone opens with it, so a note is noticed at any moment of the lesson.
  if (ears.isOpen() && !camera.isOpen()) try { await camera.open({sight: false}) } catch { }
  if ($('lesson').hidden) return shut()
  overhear()
  showEar()
  if (ears.isOpen() && canCutIn()) [...$('controls').children].find(b => b.textContent === ui.ask)?.remove()
  // The step may have finished talking while the microphone was opening.
  if (before === turn && told && ears.isOpen() && !session.current.check) showStep(told)
}
// Someone spoke. Hold everything, find out what was meant, then act on it or go on as if nothing had happened.
async function attend(spoken = false) {
  if (busy || !lesson?.doubts || $('lesson').hidden || (spoken && idleTalk >= CROWD)) return
  const me = busy = ++words, handsFree = ears.isOpen(), loud = isSpeaking() || isPlaying(), before = $('note').textContent
  const seeing = !$('checks').hidden
  const doing = paused ? 'paused' : isSpeaking() ? 'speaking' : isPlaying() ? 'playing' : running?.listening || following ? 'waiting' : seeing ? 'checking' : 'idle'
  log('someone speaks', {spoken, doing})
  const gone = () => me !== busy
  lower(); $('note').textContent = ui.askNow; $('ear').classList.add('hearing')
  const redo = running?.listening ? running : null
  if (redo) { turn++; abort?.abort() } // talking is not an attempt at the note
  const goOn = async text => {
    log('goes on', {why: text || 'not for the guru'})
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
  const from = performance.now()
  try {
    const q = new URLSearchParams({lesson: lesson.lessonId, step: session.step, locale: choice.locale, voice: choice.voice, doing, called: spoken ? 0 : 1, own: own ? 1 : 0, follow: choice.follow ? 1 : 0, same: choice.same ? 1 : 0})
    const r = await fetch('/api/tutor/ask?' + q, {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: clip, signal: AbortSignal.timeout(20000)})
    if (!r.ok) throw Error(r.status)
    reply = await r.json()
  } catch (e) { return gone() || goOn(e.message === '402' ? ui.keyRefused : ui.cannot) }
  if (gone()) return
  log('answer', {action: reply.action, note: reply.note, part: reply.part, ms: Math.round(performance.now() - from), clip: clip.size})
  if (own && reply.action === 'ignore') { echoes++; ears.ownVoice() }
  idleTalk = reply.action === 'ignore' && spoken && !reply.echo && !own ? idleTalk + (reply.quiet ? 0 : 1) : 0
  if (idleTalk >= CROWD) showEar()
  if (reply.action === 'ignore') return goOn(spoken ? '' : ui.notHeard)
  if (!handsFree) ears.close()
  act(reply)
}
async function act({action, question, note, part, answer, locale}) {
  // A question in the middle of the guru's line: the line is told again, but only once, so that nothing can hold the learner in one step.
  const cut = !told && !running, here = lesson.lessonId + '/' + session.step
  if (cut && action === 'answer') { if (retold === here) told = true; retold = here }
  const inTurn = !!running, before = told, said = `${ui.youAsked}: ${question}`
  const back = () => inTurn ? takeTurn(true) : showStep(action.startsWith('play_') ? 'heard' : before)
  const waiting = session.current.check === 'camera' && !camera.isOpen() && !refused, open = () => { leave(); openCamera(turn) }
  const simple = {
    repeat: () => showStep(), next_step: () => waiting ? open() : move(1), previous_step: () => move(-1),
    next_lesson: () => otherLesson(1), previous_lesson: () => otherLesson(-1), check_again: () => checkAgain(part),
    change_language: async () => { leave(); chooseLanguage(locale); radios($('languages'), 'locale', languages.map(l => [l.locale, l.label, l.beta && 'beta']), locale, chooseLanguage); keep(); await loadCourse(); openLesson(lesson.lessonId, session.step) },
    resume: () => waiting ? open() : session.playing ? begin() : showStep(before || paused),
    pause: () => { leave(); diary.pause(); told = before; paused = true; $('note').textContent = ui.paused; controls([ui.continue, () => session.playing ? begin() : showStep(before), true]) }
  }[action]
  if (simple) return simple()
  // The lesson stays on screen while the guru answers or plays.
  const mine = ++turn
  abort?.abort(); hush(); raise(); busy = 0; if (running) running.listening = false
  $('note').textContent = said
  cutIn = inTurn ? heard => takeTurn(false, null, heard) : joinIn()
  if (action === 'play_note' || action === 'play_slowly') {
    if (inTurn && !note && action === 'play_note') return takeTurn(true)
    await wait(250)
    if (mine === turn) await sample(note, action === 'play_slowly' ? 2 : 1)
    if (inTurn) { await calm(300); if (mine === turn) takeTurn(false); return }
  } else await tell({...answer, asked: true}) // its words stay out of the log
  await calm(900)
  if (mine === turn) back()
}
// Plays the note asked for. In the first flute lesson that is the open note, with every hole uncovered.
function sample(note, slow = 1) {
  if (!lesson.targets.length) return playNotes(lesson.instrument, [{hz: lesson.openHz || choice.saHz * 2 ** (6 / 12), seconds: 2 * slow}])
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

// Listens for the learner's note all the time, also under the guru's own voice and notes. The guru goes quiet for a moment,
// and if the note is still there, it is the learner's, and it counts.
let join = null, of = '', checking = false, guruRate = 0, awaited = null // awaited: the one note of a tune that may cut the guru short
const roll = () => { const last = new Float32Array(4096); return x => { last.copyWithin(0, x.length); last.set(x, last.length - x.length); return last } }
function overhear() {
  if (guruRate) return
  const mic = roll(), out = roll()
  guruRate = onGuru((x, t) => {
    const all = out(x)
    if (!join || !(isSpeaking() || isPlaying())) return
    const amps = spectrum(all), k = join.step * 4096 / guruRate // the two may run at different rates
    join.out(t, k === 1 ? amps : amps.map((_, i) => amps[Math.round(i * k)] || 0))
  })
  camera.everyBlock((x, t, rate) => {
    const all = mic(x)
    if ($('lesson').hidden || busy || checking || following || running?.listening) return join?.clear()
    const now = [lesson.lessonId, choice.saHz, rate].join()
    if (of !== now) {
      of = now
      const pitches = lesson.targets.length ? lesson.targets.map(t => t.hz) : lesson.openHz ? [lesson.openHz] : choice.saHz ? [choice.saHz, choice.saHz * 2 ** (6 / 12)] : []
      join = pitches.length ? new Join({low: Math.min(...pitches) * .84, high: Math.max(...pitches) * 2.1, rate}) : null
    }
    const found = join?.push(t, spectrum(all), playingHz())
    if (found && awaited?.turn === turn && Math.abs(1200 * Math.log2(found.hz / awaited.hz)) > 60) return void (join.run = []) // the last string is still ringing
    if (found && !canCutIn()) return void (join.run = [])
    if (found) noteHeard(found, isSpeaking() || isPlaying())
  })
}
async function noteHeard({hz, since, sure}, over) {
  log('note heard', {hz: Math.round(hz), over, sure, used: !!cutIn})
  const act = cutIn, mine = turn, right = guide.hz && Math.abs(1200 * Math.log2(hz / guide.hz)) < 35
  if (!act && !over) { // nothing to do with it here, but show that it was heard
    if (right) guide.tuned = performance.now()
    return join.wrong(performance.now())
  }
  checking = true
  let rms = 0
  try {
    if (over && !sure) { // the guru falls silent for a moment. What still sounds is the learner's.
      lower(0); await wait(200)
      let still = 0
      for (let i = 0; i < 4; i++) { const now = camera.listen(), off = now.hz ? 1200 * Math.log2(now.hz / hz) : null; if (off !== null && Math.abs(off - 1200 * Math.round(off / 1200)) < 60) { still++; rms = now.rms } await wait(35) }
      if (mine !== turn || busy) { if (!busy) raise(); return }
      if (still < 2) { join.wrong(performance.now()); raise(); return log('note was the guru') }
    }
    join.clear(); hush(); raise()
    if (act !== hush) cutIn = null
    if (right) guide.tuned = performance.now()
    $('note').textContent = ui.heard
  } finally { checking = false }
  if (act) return act({since, hz, rms})
  // No attempt belongs here, as while singing. The guru waits for a pause before going on.
  holding = true
  const until = performance.now() + 10000
  for (let quiet = 0; mine === turn && quiet < 12 && performance.now() < until;) { await wait(50); quiet = camera.listen().hz ? 0 : quiet + 1 }
  if (mine === turn) holding = false
}

/* ---------- a tune, part by part ---------- */
const NEW_NOTE = 1200, BEAT = .55, partNotes = ({span: [from, to]} = session.current) => lesson.targets.slice(from, to).map((t, i) => ({...t, beats: lesson.beats[from + i]}))
function showNotes(notes, at, missed = new Set()) {
  $('garland').replaceChildren(...notes.map((n, i) => {
    const li = document.createElement('li')
    li.textContent = lesson.noteNames[n.note]
    li.style.setProperty('--beats', n.beats)
    li.className = `ground-${groundOf(n.note)} ${i < at ? missed.has(i) ? 'done slipped' : 'done' : i === at ? 'now' : ''}`
    return li
  }))
}
function playPart(slow = 1) {
  if (!session.current.span) return sample(session.current.note || lesson.targets[0].note, slow)
  const notes = partNotes()
  return playNotes(lesson.instrument, notes.map(n => ({hz: n.hz, seconds: n.beats * BEAT * slow - .06})), i => { showNotes(notes, i); if (notes[i].note !== notes[i - 1]?.note) draw(notes[i].note) })
}
function tuneControls(primary) {
  const last = session.step === lesson.steps.length - 1, hear = slow => async () => { leave(); told = true; const mine = turn; cutIn = joinIn(); tuneControls(); await playPart(slow); if (mine === turn) playTune() }
  controls(backButton(), [ui.hearTune, hear(1)], [ui.hearSlow, hear(1.8)], !camera.isOpen() && [ui.begin, () => playTune(), !primary], [last ? ui.finish : ui.continue, () => move(1), primary || camera.isOpen()])
}
async function showTune(step, mine, again) {
  showNotes(partNotes(), 0); tuneControls()
  cutIn = joinIn()
  guide.trying = Infinity // the learner is only listening, so no finger is corrected yet
  if (!declined && !camera.hasVideo()) openSight().then(() => mine === turn && tuneControls())
  if (again) $('say').textContent = step.text
  else {
    if (!await say(step)) await wait(step.text.length * 45)
    if (mine === turn) told = true
  }
  await calm(200)
  if (mine === turn && again !== 'heard') { await playPart(); if (mine === turn) told = 'heard'; await calm(200) }
  if (mine === turn && (camera.isOpen() || ears.isOpen())) playTune()
}
// The learner plays and the marks move on with every right note. Nothing is said in between, and nothing is sent anywhere.
const explained = new Set() // notes of this lesson whose fingering the guru has said, or that were played without it
async function playTune(heard = null, tries = 0) {
  leave(); told = 'heard'
  const mine = turn, notes = partNotes(), last = session.step === lesson.steps.length - 1
  showNotes(notes, 0); draw(notes[0].note)
  if (!declined && !camera.hasVideo()) { // the note that brought us here goes on being heard meanwhile
    const seen = openSight()
    if (!camera.isOpen()) { $('note').textContent = ui.loading; await seen; if (mine !== turn) return }
  }
  if (!camera.isOpen()) {
    $('note').textContent = ui.loadingMic
    try { await camera.open({sight: false}) } catch { if (mine === turn) { $('note').textContent = ui.noAccess; tuneControls(true) } return }
    if (mine !== turn) return
    overhear()
  }
  tuneControls()
  const follow = new Follow(notes)
  if (heard) for (let t = heard.since; t < performance.now(); t += 50) if (follow.at === 0) follow.push({timeMs: t, hz: heard.hz, rms: heard.rms})
  const show = () => { guide.trying = performance.now(); showNotes(notes, follow.at, follow.missed); if (follow.goal) { draw(follow.goal.note); $('note').textContent = ui.follow } }
  show(); $('sky').style.setProperty('--garland', $('garland').offsetHeight + 'px'); $('sky').hidden = false; $('lesson').classList.add('hearing')
  following = guide.playing = true
  let since = performance.now() // the last note played, right or wrong
  let helped = 0, waitFrom = performance.now(), before = null // before: the note just played, which may ring on
  // The guru helps with the note that is due. Playing that note cuts the help short, and it counts.
  const help = async give => {
    let early = null
    following = false; awaited = {turn: mine, hz: follow.goal.hz}; cutIn = h => { early = h }
    await give(() => mine === turn && !early); await calm(early ? 0 : 200)
    if (mine !== turn) return
    awaited = cutIn = null
    if (early) for (let t = early.since, now = performance.now(), at = follow.at; t < now && follow.at === at; t += 50) if (follow.push({timeMs: t, hz: early.hz, rms: early.rms}) === 'right') { helped = 0; before = early.hz }
    $('say').textContent = session.current.text; following = true; waitFrom = performance.now(); show()
  }
  const explain = async hint => { for (const [n, h] of Object.entries(lesson.hints)) if (h.text === hint.text) explained.add(n); await tell(hint) }
  while (mine === turn && follow.goal) {
    await wait(40)
    const now = performance.now()
    if (mine !== turn) return
    if (busy) { waitFrom = now; continue }
    if (!camera.isOpen()) { following = false; return showStep('heard') }
    const due = follow.goal, {hz, rms} = camera.listen(), result = follow.push({timeMs: now, hz, rms})
    showPitch(hz, follow.goal?.hz || hz)
    if (result) { log('tune', {result, due: due.note, hz: Math.round(hz || 0), at: follow.at, of: notes.length}); diary.note(lesson.instrument, due.note, {pass: result !== 'wrong', hz, want: due.hz, ms: now - since}); since = now; waitFrom = now; if (result !== 'wrong') { helped = 0; explained.add(due.note); before = due.hz } show() } else if (hz) waitFrom = Math.max(waitFrom, now - 3000)
    if (!follow.goal) break
    // A note that is new in this lesson: if it does not come by itself, the guru says which finger goes where.
    const hint = lesson.hints?.[follow.goal.note], ringing = hz && before && Math.abs(1200 * Math.log2(hz / before)) < 60
    if (hint && !explained.has(follow.goal.note) && now - waitFrom > NEW_NOTE && (!hz || ringing)) { await help(() => explain(hint)); if (mine !== turn) return; continue }
    // A finger that stays wrong: the arrow is on the video, and after a while the guru says it too. Then the time to try starts again.
    const line = now - waitFrom > 4000 && !hz ? spokenTip() : null
    if (line) {
      await help(() => tell(line))
      if (mine !== turn) return
      continue
    }
    // Nothing for a while: say the fingering once more and play the note that is due. The second time only the note. Then wait quietly.
    if (now - waitFrom > 7000 && helped < 2) {
      helped++
      await help(async waiting => { if (hint && helped === 1) { await explain(hint); await calm(200) } if (waiting()) await playNotes(lesson.instrument, [{hz: follow.goal.hz, seconds: 1}]) })
      if (mine !== turn) return
    }
  }
  if (mine !== turn) return
  guide.trying = Infinity; showPitch(null)
  $('note').textContent = `${follow.clean} / ${notes.length}`
  await wait(700) // let the last note ring
  if (mine !== turn) return
  following = guide.playing = false; join?.judged(notes.at(-1).hz)
  const good = follow.clean >= notes.length * .7 || tries >= 2
  cutIn = again => good ? hush() : playTune(again, tries + 1)
  await tell(good ? lesson.tuneGood : lesson.tuneAgain)
  await calm(300)
  if (mine !== turn) return
  if (!good) { await playPart(1.8); await calm(200); return mine === turn && playTune(null, tries + 1) }
  if (last) return tuneControls(true)
  move(1)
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
    [ui.begin, () => begin(), true])
}
// Refusing the microphone is fine: the lesson goes on and the learner judges by ear.
async function begin(withReference = true, heard = null) {
  leave(); session.resume()
  const mine = turn
  const video = !declined && !camera.hasVideo()
  if (video || !camera.isOpen()) {
    $('note').textContent = video ? ui.loading : ui.loadingMic
    controls(pause())
    const seen = video && openSight() // joins later when a note is already being heard
    if (!camera.isOpen()) { await seen; try { await camera.open({sight: false}) } catch { } }
    if (mine !== turn) return
    overhear()
  }
  takeTurn(!!withReference, null, heard)
}
function showPitch(hz, target) {
  const sun = $('sky').querySelector('b')
  sun.style.opacity = hz ? 1 : 0
  if (hz) sun.style.top = 50 - Math.max(-44, Math.min(44, 1200 * Math.log2(hz / target) / 4)) + '%'
}
async function takeTurn(withReference, previousHz = null, heard = null) {
  const mine = ++turn, goal = session.goal()
  running = {previousHz, listening: false}; paused = false; diary.resume(); asked = performance.now()
  showGarland(); draw(goal.note); $('note').textContent = ''
  controls(pause())
  cutIn = heard => takeTurn(false, null, heard)
  if (withReference) {
    await reference(lesson.phrase && session.target > 0 ? [goal] : lesson.targets)
    await calm()
    if (mine !== turn) return
    draw(goal.note)
  }
  cutIn = null
  running.listening = guide.playing = true
  $('note').textContent = `${ui.yourTurn}: ${lesson.noteNames[goal.note]}`
  const result = await listenFor(goal, previousHz, mine, heard)
  if (mine !== turn) return
  if (result) return finishTurn(result.pass, result)
  controls(pause(), [ui.again, () => finishTurn(false)], [ui.played, () => finishTurn(true), true])
}
async function listenFor(goal, previousHz, mine, heard = null) {
  if (!practise) return null
  abort = new AbortController()
  $('sky').style.setProperty('--garland', $('garland').offsetHeight + 'px')
  const onPitch = hz => {
    if (mine !== turn) return
    $('sky').hidden = false; $('lesson').classList.add('hearing')
    showPitch(hz, goal.hz)
  }
  try {
    const result = await practise({lessonId: lesson.lessonId, instrument: lesson.instrument, locale: choice.locale, voice: choice.voice, target: goal, previousHz, heard, phrase: lesson.phrase}, {signal: abort.signal, onPitch})
    if (result) log('attempt', {want: goal.note, wantHz: Math.round(goal.hz), hz: Math.round(result.hz || 0), holdMs: result.holdMs, pass: result.pass, dropped: mine !== turn})
    if (mine === turn && result?.hz) join?.judged(result.hz)
    return result
  } catch { return null } finally { showPitch(null) }
}
// Few flutes are exactly on their printed key, and a learner may have picked the wrong one. Two steady notes in a row, off by the same
// small amount, mean that the flute is right and we are not. A wrong finger is off by more.
let strays = []
async function retune(pass, measured, goal) {
  if (pass || !measured?.hz || !lesson.tuned || measured.holdMs < 400) { strays = []; return false }
  const off = 1200 * Math.log2(measured.hz / goal.hz)
  strays = Math.abs(off) > 30 && Math.abs(off) < 145 && strays.every(s => Math.abs(s - off) < 30) ? [...strays, off] : []
  if (strays.length < 2) return false
  const mine = turn, line = lesson.tuned
  choice.saHz = Number((choice.saHz * 2 ** ((strays[0] + strays[1]) / 2400)).toFixed(1)); strays = []
  keep(); showSa(choice.saHz)
  await tell(line)
  await calm()
  if (mine === turn) openLesson(lesson.lessonId, session.step, true)
  return true
}
// measured is missing when the learner judged by ear.
async function finishTurn(pass, measured) {
  const mine = ++turn, goal = session.goal(), outcome = session.record(pass)
  if (running) running.listening = false
  // A flute away from its chosen key is not the learner's mistake, so two such notes in a row are settled first.
  if (await retune(pass, measured, goal)) return
  diary.note(lesson.instrument, goal.note, {pass, hz: measured && (measured.hz ?? null), want: goal.hz, ms: performance.now() - asked})
  if (mine !== turn) return
  showGarland()
  controls(pause())
  guide.playing = false
  // Playing over the guru's words starts the next turn, unless this note was the last.
  cutIn = ['step-done', 'rest'].includes(outcome) ? hush : heard => takeTurn(false, null, heard)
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
  radios($('languages'), 'locale', languages.map(l => [l.locale, l.label, l.beta && 'beta']), choice.locale, chooseLanguage)
  chooseLanguage(choice.locale)
} catch { $('problem').textContent = 'The tutorial server is not reachable. Start it and reload.' }
