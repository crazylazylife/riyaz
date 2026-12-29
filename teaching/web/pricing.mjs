// Sample prices only. Nothing here takes a payment.
// Up to three instruments share one price, and each one more adds the same amount. A year costs ten months.
export const priceOf = (instruments, yearly = false) => (199 + 50 * Math.max(0, instruments - 3)) * (yearly ? 10 : 1)
export const rupees = n => '₹' + n.toLocaleString('en-IN')
const WORDS = ['one', 'two', 'three', 'four', 'five', 'six']

if (globalThis.document) {
  const $ = id => document.getElementById(id)
  let count = 3
  const holes = WORDS.map((word, i) => {
    const b = document.createElement('button'), label = document.createElement('span')
    b.type = 'button'; b.className = 'hole'; label.textContent = i + 1; b.append(label)
    b.setAttribute('aria-label', `${word} instrument${i ? 's' : ''}`)
    b.onclick = () => { count = i + 1; show() }
    return b
  })
  $('holes').append(...holes)
  const show = () => {
    const yearly = document.querySelector('[name=pay]:checked').value === 'year', price = rupees(priceOf(count, yearly)), per = yearly ? 'a year' : 'a month'
    $('amount').textContent = price
    $('deal').textContent = `${per}, for ${count <= 3 ? 'up to three' : WORDS[count - 1]} instruments`
    $('plan').textContent = `${price} ${per}`
    holes.forEach((h, k) => { h.classList.toggle('shut', k < count); h.classList.toggle('on', k === count - 1); h.setAttribute('aria-pressed', k === count - 1) })
  }
  document.querySelectorAll('[name=pay]').forEach(r => { r.onchange = show })
  show()
}
