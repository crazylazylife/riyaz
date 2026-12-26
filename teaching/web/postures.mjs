// Pictures of the body: how to sit, which part of each finger closes a hole, and where the breath goes.
import {el, label, svg} from './diagrams.mjs'
const path = (cls, d, extra = {}) => el('path', {class: cls, d, ...extra})
const dot = (cls, cx, cy, r) => el('circle', {class: cls, cx, cy, r})
const lead = (x1, y1, x2, y2) => el('line', {class: 'lead', x1, y1, x2, y2})

// Photo by Kannan Shanmugam, CC BY-SA 4.0. Shown mirrored, like the camera view, so the learner's right is on the right.
const photo = (file, x, y, w, h) => el('image', {href: `art/${file}.jpg`, x: -x - w, y, width: w, height: h, transform: 'scale(-1 1)', preserveAspectRatio: 'xMidYMid slice'})
const note = (x, y, s, anchor) => { const t = label(x, y, s, anchor); t.setAttribute('class', 'note'); return t }
const point = (x1, y1, x2, y2) => el('g', {}, el('line', {class: 'halo', x1, y1, x2, y2}), lead(x1, y1, x2, y2), dot('dark', x2, y2, 4))

export function player(ui) {
  return svg('A bansuri player seen as in a mirror. The flute points to the right and slopes gently down. Left hand near the mouth, right hand further along, fingers flat, thumbs below, head upright.', '0 0 680 453',
    photo('hold', 0, 0, 680, 453),
    point(452, 214, 400, 288), note(456, 206, ui.leftHand), point(590, 268, 540, 338), note(594, 260, ui.rightHand),
    point(420, 412, 512, 402), note(414, 420, ui.thumbs, 'end'))
}

function palm(x, flip, numbers, title, ui) {
  // Palm side up. Index and middle: middle section. Ring: pad near the tip.
  const finger = (fx, top, w, h) => el('rect', {class: 'skin line', x: fx, y: top, width: w, height: h, rx: w / 2})
  const g = el('g', {transform: `translate(${x} 0)` + (flip ? ' scale(-1 1)' : '')},
    path('skin line', 'M-62 262Q-116 236-128 196Q-134 176-118 174Q-104 174-96 196Q-84 222-56 222Z'),
    finger(-66, 86, 32, 160), finger(-29, 66, 33, 180), finger(9, 88, 32, 160), finger(46, 128, 27, 120),
    path('skin line', 'M-66 214Q-72 300-44 344L50 344Q74 300 73 212L41 206 9 206-29 206Z'), path('skin', 'M-63 190H70V232H-63Z'),
    path('crease', 'M-62 126h24M-62 172h24M-25 110h25M-25 160h25M13 128h24M13 170h24M50 158h19M-50 250Q0 232 58 256M-52 262Q-16 280-20 330'),
    ...[[-50, 149], [-12.5, 135], [25, 107]].flatMap(([cx, cy]) => [dot('closed line', cx, cy, 14)]))
  const s = flip ? -1 : 1
  return [g, ...[[-50, 149], [-12.5, 135], [25, 107]].map(([cx, cy], i) => el('text', {class: 'number', x: x + s * cx, y: cy + 7, 'text-anchor': 'middle'}, String(numbers[i]))), label(x, 378, title)]
}
export function fingers(ui) {
  return svg('Both palms. Index and middle fingers close holes with the middle section, ring fingers with the soft pad near the tip.', '60 30 680 360',
    ...palm(240, true, [1, 2, 3], ui.leftHand), ...palm(560, false, [4, 5, 6], ui.rightHand),
    lead(400, 149, 310, 149), lead(400, 149, 490, 149), label(400, 138, ui.middlePart),
    path('lead', 'M216 88V56H584V88'), label(400, 48, ui.softPad))
}

// Left: a player's lips on the flute. Right: the same place cut through, to show what the photo hides.
export function lips(ui, blowing) {
  const cx = 404, cy = 262, r = 74, top = 50
  const cut = el('svg', {x: 400, y: top, width: 320, height: 320, viewBox: '262 112 250 250'},
    path('skin line', 'M200 30H262Q272 74 268 92Q318 122 322 138Q318 152 290 152Q302 160 326 168Q344 180 324 190L312 193Q300 197 312 201Q352 204 354 224Q350 242 322 244Q306 262 322 296Q316 344 236 356L200 372Z'),
    path('lipfill line', 'M302 163Q344 172 338 183Q328 193 306 194Q296 178 302 163Z'), path('lipfill line', 'M306 201Q352 202 355 222Q350 240 318 242Q302 222 306 201Z'),
    dot('wood line', cx, cy, r), dot('inside line', cx, cy, r - 17),
    // The opening faces up. Its near edge sits against the lip.
    path('inside', `M${cx - 34} ${cy - 72}L${cx + 24} ${cy - 76}L${cx + 20} ${cy - 48}L${cx - 30} ${cy - 46}Z`),
    path('feature', `M${cx - 34} ${cy - 66}L${cx - 30} ${cy - 49}M${cx + 24} ${cy - 71}L${cx + 20} ${cy - 53}`),
    path(blowing ? 'stream flow' : 'stream', `M322 197Q374 186 ${cx + 21} ${cy - 66}`),
    ...(blowing ? [path('stream', 'M486 214q10 12 0 24M497 204q15 22 0 44')] : []))
  return svg('Left, a player with the flute resting under the lower lip. Right, the same place cut through: the lip covers a small part of the breath hole, and the air crosses the hole to its far edge.', '40 30 700 360',
    photo('lips', 60, top, 320, 320), cut,
    ...[60, 400].map(x => el('rect', {class: 'frame', x, y: top, width: 320, height: 320})),
    point(620, 100, 616, 152), note(626, 92, ui.edge), point(540, 100, 548, 146), note(534, 92, ui.air), point(476, 318, 505, 205), note(478, 340, ui.lowerLip))
}
export const credit = () => {
  const p = document.createElement('p')
  p.className = 'credit'
  p.innerHTML = 'Photo: <a href="https://commons.wikimedia.org/wiki/File:Himanshu_nanda_flautist.jpg" target="_blank" rel="noopener">Himanshu Nanda by Kannan Shanmugam</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>, cropped and mirrored'
  return p
}
