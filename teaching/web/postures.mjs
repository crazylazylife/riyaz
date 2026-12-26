// Pictures of the body: how to sit, which part of each finger closes a hole, and where the breath goes.
import {el, label, svg} from './diagrams.mjs'
const path = (cls, d, extra = {}) => el('path', {class: cls, d, ...extra})
const dot = (cls, cx, cy, r) => el('circle', {class: cls, cx, cy, r})
const lead = (x1, y1, x2, y2) => el('line', {class: 'lead', x1, y1, x2, y2})

// Mirrored, like the camera view, so the learner's right is on the right.
export function player(ui) {
  const g = el('g', {transform: 'translate(0 15) rotate(9 300 176)'},
    el('rect', {class: 'wood line', x: 262, y: 165, width: 372, height: 22, rx: 6}),
    ...[276, 340, 604].map(x => el('rect', {class: 'thread line', x, y: 165, width: 9, height: 22})),
    dot('hole', 302, 170, 5), ...[0, 1, 2, 3, 4, 5].map(i => dot('hole', 392 + i * 27 + (i > 2 ? 22 : 0), 171, 4)))
  const fingers = (x, y) => [0, 1, 2].map(i => el('rect', {class: 'skin line', x: x + i * 23, y: y + i * 3.6 - 20, width: 17, height: 44, rx: 8.5}))
  return svg('A player seen as in a mirror. The flute points to the right and slopes down a little. Left hand near the mouth, right hand further along.', '60 20 640 390',
    path('cloth line', 'M150 420C150 330 190 268 262 256L338 256C416 266 452 330 452 420Z'),
    path('skin line', 'M274 222L274 262Q300 284 326 262L326 222Z'),
    path('skin line', 'M238 128Q236 214 300 232Q364 214 362 128Q356 72 300 70Q244 72 238 128Z'),
    path('dark', 'M232 142Q226 52 300 50Q374 52 368 142Q356 92 300 92Q244 92 232 142Z'),
    path('feature', 'M262 134q14-9 28 0M312 134q14-9 28 0'), dot('dark', 277, 137, 4), dot('dark', 325, 137, 4),
    path('feature', 'M302 138Q310 158 298 160'),
    path('lip', 'M282 170Q300 163 318 170Q300 176 282 170Z'),
    // Far arm goes behind the flute, near arm in front.
    path('cloth line', 'M428 300Q520 372 566 312L540 268Q500 316 440 268Z'), path('skin line', 'M540 268Q532 250 520 238L596 250Q592 292 566 312Z'),
    path('cloth line', 'M178 312Q196 268 232 284Q322 330 396 262L424 302Q300 404 178 312Z'), path('skin line', 'M396 262Q388 246 390 228L462 236Q462 278 424 302Z'),
    g, ...fingers(386, 202), ...fingers(492, 219),
    lead(424, 170, 424, 128), label(424, 116, ui.leftHand), lead(536, 188, 536, 146), label(536, 134, ui.rightHand),
    label(560, 372, ui.thumbs), lead(556, 350, 556, 300), label(300, 44, ui.you))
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

// Side view: the lower lip meets the flute, and the air crosses the hole to its far edge.
export function lips(ui, blowing) {
  const cx = 404, cy = 262, r = 74
  return svg('Side view. The flute rests under the lower lip, which covers a small part of the breath hole. The air crosses the hole and meets its far edge.', '60 30 680 360',
    path('skin line', 'M60 30H262Q272 74 268 92Q318 122 322 138Q318 152 290 152Q302 160 326 168Q344 180 324 190L312 193Q300 197 312 201Q352 204 354 224Q350 242 322 244Q306 262 322 296Q316 344 236 356L60 372Z'),
    path('lipfill line', 'M302 163Q344 172 338 183Q328 193 306 194Q296 178 302 163Z'), path('lipfill line', 'M306 201Q352 202 355 222Q350 240 318 242Q302 222 306 201Z'),
    dot('wood line', cx, cy, r), dot('inside line', cx, cy, r - 17),
    // The opening faces up. Its near edge sits against the lip.
    path('inside', `M${cx - 34} ${cy - 72}L${cx + 24} ${cy - 76}L${cx + 20} ${cy - 48}L${cx - 30} ${cy - 46}Z`),
    path('feature', `M${cx - 34} ${cy - 66}L${cx - 30} ${cy - 49}M${cx + 24} ${cy - 71}L${cx + 20} ${cy - 53}`),
    path(blowing ? 'stream flow' : 'stream', `M322 197Q380 186 ${cx + 21} ${cy - 66}`),
    lead(cx + 26, cy - 68, 540, 150), label(548, 146, ui.edge, 'start'), lead(352, 226, 250, 300), label(244, 322, ui.lowerLip),
    label(392, 150, ui.air), lead(392, 156, 384, 186), ...(blowing ? [path('stream', 'M530 210q14 14 0 28M552 198q24 26 0 52M574 186q34 38 0 76')] : []))
}
