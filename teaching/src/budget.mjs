import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs'
import {dirname} from 'node:path'

export class BudgetError extends Error {}

// Spending ledger in credits (1 credit = Rs 1). Cost is reserved before a request goes out,
// so a crash or timeout overcounts rather than undercounts.
export class Budget {
  constructor(file, {total = 800, daily = 150, now = () => new Date()} = {}) {
    Object.assign(this, {file, total, daily, now})
  }
  read() {
    if (!existsSync(this.file)) return {total: 0, days: {}, kinds: {}}
    try {
      const s = JSON.parse(readFileSync(this.file, 'utf8'))
      if (!(s.total >= 0) || !s.days || !s.kinds) throw Error('shape')
      return s
    } catch {
      throw new BudgetError('Ledger is unreadable, so spending is stopped: ' + this.file)
    }
  }
  add(amount, kind) {
    const s = this.read(), day = this.day()
    s.total = round(s.total + amount)
    s.days[day] = round((s.days[day] || 0) + amount)
    s.kinds[kind] = round((s.kinds[kind] || 0) + amount)
    mkdirSync(dirname(this.file), {recursive: true})
    writeFileSync(`${this.file}.${process.pid}.tmp`, JSON.stringify(s, null, 1))
    renameSync(`${this.file}.${process.pid}.tmp`, this.file)
  }
  day() { return this.now().toLocaleDateString('en-CA', {timeZone: 'Asia/Kolkata'}) }
  left() {
    const s = this.read()
    return Math.max(0, round(Math.min(this.total - s.total, this.daily - (s.days[this.day()] || 0))))
  }
  canSpend(amount) {
    try { return this.left() >= amount } catch { return false }
  }
  // Returns settle(actual). Call settle(0) when the request was definitely not billed.
  reserve(amount, kind) {
    if (this.left() < amount) throw new BudgetError('Credit limit reached')
    this.add(amount, kind)
    let open = true
    return actual => { if (open) { open = false; this.add(actual - amount, kind) } }
  }
}
const round = n => Math.max(0, Math.round(n * 1e6) / 1e6)
