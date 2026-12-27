const NS = 'http://www.w3.org/2000/svg'
export function el(name, attrs, ...children) {
  const n = document.createElementNS(NS, name)
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
  n.append(...children)
  return n
}
export const svg = (label, box, ...c) => el('svg', {viewBox: box, role: 'img', 'aria-label': label}, ...c)
export const label = (x, y, s, anchor = 'middle') => el('text', {x, y, 'text-anchor': anchor}, s)

// Pass no labels to get the plain picture used on the first screen.
export function flute(holes, mode, ui) {
  const x = i => 330 + i * 62 + (i > 2 ? 22 : 0)
  const picture = svg(holes ? 'Bansuri: ' + [...holes].map((h, i) => `hole ${i + 1} ${h === '1' ? 'closed' : 'open'}`).join(', ') : 'Bansuri with one breath hole and six finger holes',
    ui ? '20 40 760 170' : '20 70 760 80',
    el('rect', {class: 'wood line', x: 40, y: 82, width: 720, height: 56, rx: 12}),
    ...[70, 236, 732].map(bx => el('rect', {class: 'thread line', x: bx, y: 82, width: 16, height: 56})),
    el('ellipse', {class: 'dark', cx: 160, cy: 110, rx: 18, ry: 13}))
  for (let i = 0; i < 6; i++) picture.append(holes?.[i] === '1'
    ? el('circle', {class: 'closed line', cx: x(i), cy: 110, r: 20}) : el('circle', {class: 'hole', cx: x(i), cy: 110, r: 12}))
  if (!ui) return picture
  picture.append(label(160, 66, ui.breath), ...[0, 1, 2, 3, 4, 5].map(i => label(x(i), 66, String(i + 1))))
  if (mode === 'hold') picture.append(
    el('path', {class: 'bracket', d: `M${x(0) - 18} 154v12h${x(2) - x(0) + 36}v-12`}), label(x(1), 192, ui.leftHand),
    el('path', {class: 'bracket', d: `M${x(3) - 18} 154v12h${x(5) - x(3) + 36}v-12`}), label(x(4), 192, ui.rightHand))
  else if (holes) picture.append(
    el('circle', {class: 'closed line', cx: x(0), cy: 176, r: 11}), label(x(0) + 20, 183, ui.closed, 'start'),
    el('circle', {class: 'hole', cx: x(3), cy: 176, r: 9}), label(x(3) + 20, 183, ui.open, 'start'))
  return picture
}
export function guitar(fret, ui, string = 1) {
  const fx = [130, 305, 475, 635, 785], y = i => 38 + i * 25
  const picture = svg(fret == null ? 'Guitar neck, six strings' : `${string === 1 ? 'Thinnest string' : 'Second string'}, ${fret ? 'fret ' + fret : 'open'}`, ui ? '0 14 800 208' : '56 20 736 164',
    el('rect', {class: 'neck line', x: 130, y: 24, width: 655, height: 154}), el('rect', {class: 'nut line', x: 118, y: 24, width: 13, height: 154}))
  fx.slice(1, 4).forEach(x => picture.append(el('line', {class: 'fretline', x1: x, x2: x, y1: 26, y2: 176})))
  for (let i = 0; i < 6; i++) picture.append(el('line', {class: 'string' + (i === 6 - string && fret != null ? ' active' : ''), x1: 131, x2: 784, y1: y(i), y2: y(i), 'stroke-width': 6 - i * 0.7}),
    el('line', {class: 'line', x1: 66, x2: 118, y1: y(i), y2: y(i)}))
  if (!ui) return picture
  picture.append(label(58, y(0) + 6, ui.thick, 'end'), label(58, y(5) + 6, ui.thin, 'end'), ...[0, 1, 2, 3].map(i => label((fx[i] + fx[i + 1]) / 2, 208, String(i + 1))))
  if (fret != null) picture.append(fret ? el('circle', {class: 'press line', cx: fx[fret] - 36, cy: y(6 - string), r: 18}) : el('circle', {class: 'ring', cx: 92, cy: y(6 - string), r: 13}))
  return picture
}

// Each note keeps its own ground, and a higher note leaves less sky above it. A phrase then draws its own shape.
const PLACE = {Sa: 1, Re: 2, Ga: 3, E4: 1, F4: 2, G4: 3}
export const groundOf = note => PLACE[note] || 0
export function fields(notes, names) {
  return notes.map(note => {
    const place = groundOf(note), d = document.createElement('div'), s = document.createElement('span')
    d.className = 'field ground-' + place
    d.style.setProperty('--sky-height', place ? 46 - place * 11 + '%' : '22%')
    s.textContent = names[note] || ''
    d.append(s)
    return d
  })
}
