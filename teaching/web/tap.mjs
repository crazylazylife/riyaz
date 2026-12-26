// Hands over every block of sound with the time it was heard. Camera work can hold messages up, but none is lost.
const CODE = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor({processorOptions: {size}}) { super(); this.size = size; this.block = new Float32Array(size); this.n = 0 }
  process([[x]]) { if (x) for (const v of x) { this.block[this.n++] = v; if (this.n === this.size) { this.port.postMessage(this.block); this.n = 0 } } return true }
})`
const ready = new WeakMap()
export async function tap(ctx, source, size, onBlock) {
  if (!ready.has(ctx)) {
    const url = URL.createObjectURL(new Blob([CODE], {type: 'text/javascript'}))
    ready.set(ctx, ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url)))
  }
  await ready.get(ctx)
  const node = new AudioWorkletNode(ctx, 'tap', {numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit', processorOptions: {size}})
  const from = performance.now()
  let count = 0, skew = 0
  node.port.onmessage = ({data}) => {
    const heardAt = from + ++count * size / ctx.sampleRate * 1000, late = performance.now() - heardAt
    skew = count === 1 ? late : Math.min(skew + .05, late)
    onBlock(data, heardAt + skew)
  }
  source.connect(node)
  return () => { node.port.onmessage = null; try { source.disconnect(node) } catch {} }
}
