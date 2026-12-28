const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined)); return e }
const art = (tag, attrs, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...kids); return e }

// Every try at one note, in order, joined like a tune. The red line is the note itself: above it was too high, below it too low.
function tries(list) {
  const shown = list.slice(-16), w = 600, h = 130, mid = 62, gap = Math.min(64, (w - 40) / Math.max(1, shown.length - 1))
  const at = shown.map(([kind, cents], i) => [20 + i * gap, kind === 'silent' || kind === 'missed' ? h - 12 : kind === 'octave' ? 12 : mid - Math.max(-46, Math.min(50, (cents || 0) * .42))])
  return art('svg', {viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'xMinYMid meet', 'aria-hidden': 'true'}, art('line', {x1: 0, x2: w, y1: mid, y2: mid, class: 'aimline'}), art('polyline', {points: at.map(p => p.join()).join(' '), class: 'tune'}),
    ...shown.map(([kind], i) => art('circle', {cx: at[i][0], cy: at[i][1], r: 10, class: kind === 'right' ? 'hit' : ['silent', 'missed'].includes(kind) ? 'none' : 'slip'})))
}
export function notesView(list, names, ui, slips = []) {
  return list.map(({note, tries: all}) => {
    const right = all.filter(([k]) => k === 'right').length, text = slips.find(s => s.about === note)?.text
    return make('li', {}, make('b', {textContent: names[note]}), tries(all), make('div', {}, make('small', {textContent: ui.rightOf.replace('{n}', right).replace('{m}', all.length)}), text && make('p', {textContent: text})))
  })
}
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
export function timeView(parts, lessons) {
  const most = parts[0]?.seconds || 1
  return parts.slice(0, 5).map(p => {
    const l = lessons.find(x => x.lessonId === p.lesson), li = make('li', {}, make('span', {textContent: `${l.title}: ${l.steps[p.step]}`}), make('time', {textContent: clock(p.seconds)}), make('i'))
    li.style.setProperty('--part', p.seconds / most)
    return li
  })
}
export function planView(plan, ui, open) {
  return plan.map(p => { const b = make('button', {type: 'button', onclick: () => open(p.lesson)}, make('small', {textContent: ui.minutes.replace('{n}', p.minutes)}), make('strong', {textContent: p.title}), make('span', {textContent: p.text})); return make('li', {}, b) })
}
