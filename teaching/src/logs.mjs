// Session logs for finding faults on our own machine. Never made on the public link: see services() in setup.mjs.
// They hold events, timings and measured numbers. No sound, pictures, spoken words or keys.
import {appendFileSync, mkdirSync, readdirSync, statSync, unlinkSync} from 'node:fs'
import {join} from 'node:path'

const KEEP = 40, MOST = 5_000_000, NAME = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-[a-z0-9]{4,12}$/
const local = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString() } // the clock on the wall
const clean = (v, most) => String(v).replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, most)
export class Logs {
  constructor(dir) { this.dir = dir; mkdirSync(dir, {recursive: true}); this.tidy() }
  tidy() {
    const old = readdirSync(this.dir).filter(f => /^\d{4}-.*\.log$/.test(f)).sort()
    for (const f of old.slice(0, -KEEP)) unlinkSync(join(this.dir, f))
  }
  add(name, lines) {
    const file = join(this.dir, name + '.log')
    try { if (statSync(file).size > MOST) return } catch { }
    try { appendFileSync(file, lines.map(l => l + '\n').join('')) } catch (e) { console.warn('log: ' + e.message) } // a full disk must not stop a lesson
  }
  // One file for each time the page is opened. Gives false when it is not a log at all.
  session({id, lines} = {}) {
    if (!NAME.test(id) || !Array.isArray(lines) || lines.length > 500) return false
    this.add(id, lines.map(l => clean(l, 600)))
    return true
  }
  server(line) { const now = local(); this.add(now.slice(0, 10) + '-server', [`${now.slice(11, 23)} ${clean(line, 400)}`]) }
}
