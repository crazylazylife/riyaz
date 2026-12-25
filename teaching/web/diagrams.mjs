const NS = 'http://www.w3.org/2000/svg'
function el(name, attrs, ...children) {
  const n = document.createElementNS(NS, name)
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
  n.append(...children)
  return n
}
const svg = (label, ...c) => el('svg', {viewBox: '0 0 800 220', role: 'img', 'aria-label': label}, ...c)
const label = (x, y, s, anchor = 'middle') => el('text', {x, y, 'text-anchor': anchor}, s)

export function flute(holes, mode, ui) {
  const x = i => 330 + i * 62 + (i > 2 ? 22 : 0)
  const picture = svg(holes ? 'Bansuri: ' + [...holes].map((h, i) => `hole ${i + 1} ${h === '1' ? 'closed' : 'open'}`).join(', ') : 'Bansuri with one breath hole and six finger holes',
    el('rect', {class: 'bamboo', x: 40, y: 84, width: 720, height: 52, rx: 14}),
    ...[70, 236, 736].map(bx => el('rect', {class: 'thread', x: bx, y: 82, width: 12, height: 56, rx: 2})),
    el('ellipse', {class: 'breath', cx: 160, cy: 110, rx: 17, ry: 13}), label(160, 66, ui.breath))
  for (let i = 0; i < 6; i++) {
    const closed = holes?.[i] === '1'
    picture.append(el('circle', {class: 'hole' + (closed ? ' closed' : ''), cx: x(i), cy: 110, r: closed ? 19 : 13}), label(x(i), 66, String(i + 1)))
  }
  if (mode === 'hold') picture.append(
    el('path', {class: 'bracket', d: `M${x(0) - 18} 156v12h${x(2) - x(0) + 36}v-12`}), label(x(1), 196, ui.leftHand),
    el('path', {class: 'bracket', d: `M${x(3) - 18} 156v12h${x(5) - x(3) + 36}v-12`}), label(x(4), 196, ui.rightHand))
  else if (holes) picture.append(label(x(0), 178, `● ${ui.closed}   ○ ${ui.open}`, 'start'))
  return picture
}
export function guitar(fret, ui) {
  const fx = [120, 300, 470, 630, 780], y = i => 38 + i * 25
  const picture = svg(fret == null ? 'Guitar neck, six strings' : fret ? `Thinnest string, fret ${fret}` : 'Thinnest string, open')
  picture.append(el('rect', {class: 'neck', x: 120, y: 26, width: 660, height: 150, rx: 4}), el('rect', {class: 'nut', x: 112, y: 26, width: 10, height: 150}))
  fx.slice(1).forEach((x, i) => picture.append(el('line', {class: 'fret', x1: x, x2: x, y1: 26, y2: 176}), label((fx[i] + x) / 2, 206, String(i + 1))))
  for (let i = 0; i < 6; i++) picture.append(el('line', {class: 'string' + (i === 5 && fret != null ? ' active' : ''), x1: 60, x2: 780, y1: y(i), y2: y(i), 'stroke-width': 5 - i * 0.7}))
  picture.append(label(50, y(0) + 5, ui.thick, 'end'), label(50, y(5) + 5, ui.thin, 'end'))
  if (fret != null) picture.append(el('circle', {class: fret ? 'press' : 'open', cx: fret ? fx[fret] - 34 : 90, cy: y(5), r: fret ? 17 : 11}))
  return picture
}
