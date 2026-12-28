import {GREETINGS} from './greetings.mjs'

const $ = id => document.getElementById(id), make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- sound, made here. It starts only when someone plays. ---------- */
let ctx, out, meter, wave
function sound() {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); meter = ctx.createAnalyser(); meter.fftSize = 1024; wave = new Float32Array(1024)
    // A small room: the dry sound, and a second and a half of soft echo.
    const room = ctx.createConvolver(), wet = ctx.createGain(), n = ctx.sampleRate * 1.5, b = ctx.createBuffer(2, n, ctx.sampleRate)
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2 }
    room.buffer = b; wet.gain.value = .22
    out.connect(ctx.destination); out.connect(room).connect(wet).connect(ctx.destination); out.connect(meter)
  }
  ctx.resume()
  return ctx
}
// Letters widen with the loudness of whatever is playing.
let bouncing = null, wide = 100
function bounce(element, rest, reach) {
  if (calm) return
  if (bouncing && bouncing.element !== element) bouncing.element.style.removeProperty('--wide')
  const start = !bouncing
  if (bouncing?.element !== element) wide = rest
  bouncing = {element, rest, reach, quiet: 0}
  if (start) requestAnimationFrame(follow)
}
function follow() {
  const {element, rest, reach} = bouncing
  meter.getFloatTimeDomainData(wave)
  const loud = Math.min(1, Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length) * 5.5)
  wide += (rest + reach * loud - wide) * .2
  element.style.setProperty('--wide', wide.toFixed(1))
  bouncing.quiet = loud < .01 && Math.abs(wide - rest) < .3 ? bouncing.quiet + 1 : 0
  if (bouncing.quiet > 40) { element.style.removeProperty('--wide'); bouncing = null } else requestAnimationFrame(follow)
}

/* ---------- bansuri: closing the holes from the mouth down to this one gives this note ---------- */
const NOTES = [['Ga', 5 / 4], ['Re', 9 / 8], ['Sa', 1], ['Ni', 15 / 16], ['Dha', 5 / 6], ['Pa', 3 / 4]], SA = 440
const holes = NOTES.map(([name], i) => {
  const b = make('button', {type: 'button', className: 'hole'}, make('span', {textContent: name}))
  b.setAttribute('aria-label', `${name}, ${i + 1} ${i ? 'holes' : 'hole'} closed`)
  $('holes').append(b)
  return b
})
let breath = null
function blow(i) {
  const c = sound(), hz = SA * NOTES[i][1], t = c.currentTime
  if (!breath) {
    const g = c.createGain(), sway = c.createOscillator(), depth = c.createGain(), tones = [[1, .3], [2, .085], [3, .03], [4, .01]].map(([n, a]) => {
      const o = c.createOscillator(), v = c.createGain(); o.frequency.value = hz * n; v.gain.value = a; depth.connect(o.detune); o.connect(v).connect(g); o.start(); return [o, n]
    })
    const air = c.createBufferSource(), band = c.createBiquadFilter(), hush = c.createGain(), b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0)
    for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1
    air.buffer = b; air.loop = true; band.type = 'bandpass'; band.Q.value = 1.4; band.frequency.value = hz * 2; hush.gain.setValueAtTime(.12, t); hush.gain.setTargetAtTime(.03, t + .03, .07)
    air.connect(band).connect(hush).connect(g); air.start()
    sway.frequency.value = 5; depth.gain.setValueAtTime(0, t); depth.gain.setTargetAtTime(9, t + .3, .25); sway.connect(depth); sway.start()
    g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(.8, t, .035); g.connect(out)
    breath = {g, tones, band, all: [...tones.map(x => x[0]), air, sway]}
  } else { for (const [o, n] of breath.tones) o.frequency.setTargetAtTime(hz * n, t, .028); breath.band.frequency.setTargetAtTime(hz * 2, t, .03) }
  holes.forEach((h, k) => { h.classList.toggle('shut', k <= i); h.classList.toggle('on', k === i) })
  bounce(document.querySelector('h1'), 100, 21)
}
function rest() {
  if (breath) { const {g, all} = breath, t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .06); all.forEach(n => n.stop(t + .6)); breath = null }
  holes.forEach(h => h.classList.remove('shut', 'on'))
}
let tune = 0, held = false
const wait = ms => new Promise(r => setTimeout(r, ms))
// Sa Re Ga Pa Dha, the five notes of Raag Bhupali.
async function phrase() {
  if (tune) { tune = 0; return }
  const mine = tune = Date.now()
  $('phrase').textContent = 'Stop'
  for (const [i, ms] of [[0, 620], [1, 300], [2, 760], [4, 420], [2, 300], [1, 300], [0, 900], [1, 260], [2, 260], [4, 520], [5, 420], [4, 300], [2, 1500]]) { blow(i); await wait(ms); if (tune !== mine) break }
  if (tune === mine || !tune) { tune = 0; if (!held) rest(); $('phrase').textContent = 'Play a phrase' }
}
$('phrase').onclick = phrase
const at = e => holes.indexOf(document.elementFromPoint(e.clientX, e.clientY)?.closest('.hole'))
$('holes').onpointerdown = e => { const i = at(e); if (i < 0 || e.button) return; tune = 0; held = true; e.target.releasePointerCapture?.(e.pointerId); blow(i) }
addEventListener('pointermove', e => { if (!held) return; const i = at(e); if (i >= 0 && !holes[i].classList.contains('on')) blow(i) })
const lift = () => { if (held) { held = false; rest() } }
addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('blur', lift)
holes.forEach((h, i) => { h.onclick = async e => { if (e.detail) return; tune = 0; blow(i); await wait(600); if (!held && !tune) rest() } }) // from the keyboard

/* ---------- guitar: open strings, thick to thin ---------- */
const STRINGS = [82.41, 110, 146.83, 196, 246.94, 329.63], WIDTH = [5.4, 4.6, 3.7, 2.9, 2.2, 1.7], plucks = STRINGS.map(() => null), kept = new Map()
const neck = document.querySelector('.neck')
for (const x of [17, 38, 58, 77, 95]) { const f = make('i'); f.style.left = x + '%'; neck.append(f) }
for (const x of [28, 68]) { const d = make('b'); d.style.left = x + '%'; neck.append(d) }
// Karplus-Strong: a burst of noise in a loop as long as the string, losing its edge each time round.
function string(hz) {
  if (!kept.has(hz)) {
    const rate = ctx.sampleRate, b = ctx.createBuffer(1, rate * 3, rate), d = b.getChannelData(0), n = Math.round(rate / hz - .5), loss = hz < 150 ? .9985 : .9965
    let last = 0
    for (let i = 0; i < n; i++) d[i] = last = last * .55 + (Math.random() * 2 - 1) * .45
    for (let i = n; i < d.length; i++) d[i] = loss * .5 * (d[i - n] + d[Math.max(0, i - n - 1)])
    for (let i = 1; i <= 4000; i++) d[d.length - i] *= i / 4000
    kept.set(hz, b)
  }
  return kept.get(hz)
}
function pluck(i, later = 0, down = 1) {
  const c = sound(), s = c.createBufferSource(), g = c.createGain()
  s.buffer = string(STRINGS[i]); g.gain.value = .75; s.connect(g).connect(out); s.start(c.currentTime + later)
  plucks[i] = {at: performance.now() + later * 1000, down}
  if (!drawing) { drawing = true; requestAnimationFrame(draw) }
}
const canvas = $('strings'), pen = canvas.getContext('2d')
let drawing = false, W = 0, H = 0
const line = i => H * (.255 + i * .098)
function draw() {
  const now = performance.now()
  pen.clearRect(0, 0, W, H)
  let moving = false
  const end = W * .905
  STRINGS.forEach((hz, i) => {
    const p = plucks[i], t = p ? (now - p.at) / 1000 : 9, sway = p && t >= 0 && !calm ? H * .03 * p.down * Math.exp(-t * (1.5 + i * .25)) * Math.cos(t * (62 + i * 11)) : 0
    if (p && t < 3) moving = true
    const y = line(i), curve = dy => { pen.beginPath(); pen.moveTo(0, y + dy); pen.quadraticCurveTo(end * .55, y + dy + sway * 2, end, y + dy); pen.stroke() }
    pen.lineWidth = WIDTH[i]; pen.strokeStyle = 'rgba(30,8,0,.42)'; curve(H * .024)
    pen.strokeStyle = i < 4 ? '#8f5a22' : '#8d8f8c'; curve(0)
    pen.lineWidth = WIDTH[i] * .45; pen.strokeStyle = i < 4 ? '#ffdf9f' : '#fff'; curve(-WIDTH[i] * .14)
  })
  if (moving) requestAnimationFrame(draw); else drawing = false
}
new ResizeObserver(() => { const r = devicePixelRatio || 1; W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * r; canvas.height = H * r; pen.setTransform(r, 0, 0, r, 0, 0); draw() }).observe(canvas)
let from = null
const y = e => e.clientY - canvas.getBoundingClientRect().top
canvas.onpointerdown = e => { from = y(e); const near = STRINGS.findIndex((_, i) => Math.abs(line(i) - from) < H * .05); if (near >= 0) pluck(near) }
canvas.onpointermove = e => {
  if (from === null || !e.buttons) return
  const to = y(e), hit = STRINGS.map((_, i) => i).filter(i => (line(i) - from) * (line(i) - to) < 0)
  if (to < from) hit.reverse()
  hit.forEach((i, k) => pluck(i, k * .012, to > from ? 1 : -1))
  from = to
}
canvas.onpointerup = canvas.onpointerleave = canvas.onpointercancel = () => { from = null }
$('strum').onclick = () => STRINGS.forEach((_, i) => pluck(i, i * .045))

/* ---------- greetings: one saved line in each language ---------- */
const HELLO = {'hi-IN': ['नमस्ते', 'हिन्दी'], 'bn-IN': ['নমস্কার', 'বাংলা'], 'ta-IN': ['வணக்கம்', 'தமிழ்'], 'te-IN': ['నమస్తే', 'తెలుగు'], 'pa-IN': ['ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ', 'ਪੰਜਾਬੀ'], 'mr-IN': ['नमस्कार', 'मराठी'],
  'kn-IN': ['ನಮಸ್ಕಾರ', 'ಕನ್ನಡ'], 'ml-IN': ['നമസ്തേ', 'മലയാളം'], 'gu-IN': ['નમસ્તે', 'ગુજરાતી'], 'od-IN': ['ନମସ୍କାର', 'ଓଡ଼ିଆ'], 'en-IN': ['Namaste', 'English']}
const voice = new Audio()
let picked = null, wired = false
function pick(button) { picked = button; $('hello').classList.toggle('playing', !!button); for (const b of $('hello').children) b.setAttribute('aria-pressed', b === button) }
async function hear(button, locale) {
  voice.pause()
  if (picked === button) return pick(null)
  pick(button); tune = 0
  const c = sound(), [lesson, who] = GREETINGS[locale]
  if (!wired) { wired = true; const s = c.createMediaElementSource(voice); s.connect(meter); s.connect(c.destination) }
  try {
    const r = await fetch(`/api/tutor/lessons/${lesson}?${new URLSearchParams({locale, voice: who, saHz: 440})}`)
    if (!r.ok) throw Error(r.status)
    const {steps: [first]} = await r.json()
    if (picked !== button) return
    $('line').lang = locale; $('line').textContent = first.text
    voice.src = first.speechUrl
    await voice.play()
    bounce(button, 88, 26)
  } catch (e) { if (picked === button && e.name !== 'AbortError') { pick(null); $('line').lang = 'en'; $('line').textContent = 'The voice could not play. Try again in a moment.' } }
}
voice.onended = () => pick(null)
// Its widest shape is reserved, so nothing moves while it speaks.
const swelling = text => { const b = make('b', {textContent: text}); b.dataset.word = text; return b }
for (const [locale, [word, name]] of Object.entries(HELLO)) {
  const b = make('button', {type: 'button', lang: locale}, swelling(word), make('small', {textContent: name}))
  b.setAttribute('aria-pressed', 'false'); b.onclick = () => hear(b, locale)
  $('hello').append(b)
}

// The guru's answer, as the shape of speech.
$('voice').innerHTML = [8, 20, 44, 62, 38, 70, 52, 24, 10, 34, 58, 76, 48, 30, 54, 36, 14, 8, 26, 46, 30, 12].map((h, i) => `<rect x="${36 + i * 15.4}" y="${146 - h / 2}" width="8" height="${h}"/>`).join('')
