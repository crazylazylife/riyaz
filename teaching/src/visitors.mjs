import {BudgetError} from './budget.mjs'
import {Sarvam} from './sarvam.mjs'

// Who is asking, and whose credits they use. Kept in memory only, and never logged.
export const COOKIE = 'riyaz_key'
const KEY = /^[\x21-\x7e]{8,200}$/
export const validKey = key => typeof key === 'string' && KEY.test(key)
export function ownKey(req) {
  const found = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='))
  try { const key = decodeURIComponent(found.slice(COOKIE.length + 1)); return validKey(key) ? key : null } catch { return null }
}
// The page's own scripts cannot read this cookie, and it goes to this server's /api only. Nothing keeps it here.
export const keyCookie = (key, {secure, seconds = 43200}) =>
  `${COOKIE}=${key ? encodeURIComponent(key) : ''}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${key ? seconds : 0}${secure ? '; Secure' : ''}`

const NO_LIMIT = {canSpend: () => true, reserve: () => () => {}}
const MOST = 20000

export class Visitors {
  // daily: shared credits one visitor may use in a day. proxied: only then is the forwarded address believed.
  constructor({sarvam, budget, daily = Infinity, perMinute = 40, proxied = false, now = Date.now}) {
    Object.assign(this, {sarvam, budget, daily, perMinute, proxied, now, seen: new Map()})
  }
  address(req) {
    const a = String((this.proxied && req.headers['x-real-ip']) || req.socket?.remoteAddress || '')
    if (!a.includes(':') || a.startsWith('::ffff:')) return a
    const [head, tail = ''] = a.split('::'), h = head ? head.split(':') : [], t = tail ? tail.split(':') : []
    return [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t].slice(0, 4).join(':') // one home has a whole /64
  }
  record(req) {
    const id = this.address(req), day = this.budget.day()
    let v = this.seen.get(id)
    if (!v || v.day !== day) v = {day, spent: 0, recent: v?.recent || []}
    this.seen.delete(id); this.seen.set(id, v)
    if (this.seen.size > MOST) this.seen.delete(this.seen.keys().next().value)
    return v
  }
  // False when this visitor sends too much. One busy visitor does not hold up the others.
  allow(req, cost = 1) {
    const v = this.record(req), t = this.now()
    v.recent = v.recent.filter(x => t - x < 60000)
    if (v.recent.length + cost > this.perMinute) return false
    for (let i = 0; i < cost; i++) v.recent.push(t)
    return true
  }
  // The Sarvam to use for this request: the visitor's own key, or ours within the shared limits.
  sarvamFor(req) {
    const key = ownKey(req)
    if (key) return Object.assign(new Sarvam({key, budget: NO_LIMIT, send: this.sarvam.send}), {own: true})
    if (this.daily === Infinity) return this.sarvam
    const v = this.record(req), {budget, daily} = this
    return this.sarvam.spending({
      canSpend: a => v.spent + a <= daily && budget.canSpend(a),
      reserve(a, kind) {
        if (v.spent + a > daily) throw new BudgetError('Visitor limit reached')
        const settle = budget.reserve(a, kind)
        v.spent += a
        let open = true
        return actual => { if (open) { open = false; v.spent += actual - a; settle(actual) } }
      }
    })
  }
}
