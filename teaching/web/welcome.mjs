import {flute, guitar} from './diagrams.mjs'
import {GREETINGS} from './greetings.mjs'

const $ = id => document.getElementById(id), get = async url => { const r = await fetch(url); if (!r.ok) throw Error(r.status); return r.json() }
$('shows').append(guitar())
const mirror = Object.assign(new Image(), {src: '/tutorial/art/guru-poster.webp', alt: ''})
$('watches').append(mirror)
$('listens').append(flute('111000'))

// One line at a time. Pressing the same language again stops it.
const player = new Audio()
let picked = null
function pick(button) {
  for (const b of $('tongues').children) b.setAttribute('aria-pressed', b === button)
  picked = button
}
async function hear(button, locale) {
  player.pause()
  if (picked === button) return pick(null)
  pick(button)
  const [lesson, voice] = GREETINGS[locale]
  try {
    const {steps: [first]} = await get(`/api/tutor/lessons/${lesson}?${new URLSearchParams({locale, voice, saHz: 440})}`)
    if (picked !== button) return
    $('line').lang = locale; $('line').textContent = first.text
    player.src = first.speechUrl
    await player.play()
  } catch (e) { if (picked === button && e.name !== 'AbortError') { pick(null); $('line').lang = 'en'; $('line').textContent = 'The voice could not play. Open a lesson to try again.' } }
}
player.onended = () => pick(null)
get('/api/tutor/languages').then(list => {
  for (const {locale, label} of list.filter(l => GREETINGS[l.locale])) {
    const b = Object.assign(document.createElement('button'), {type: 'button', textContent: label, lang: locale})
    b.setAttribute('aria-pressed', 'false'); b.onclick = () => hear(b, locale)
    $('tongues').append(b)
  }
}).catch(() => { $('voices').hidden = true })
