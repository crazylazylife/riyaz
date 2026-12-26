// The 3D guru: a rigged character holding the bansuri. Drag, or use the arrow keys, to see the hold from another side.
// It is drawn only when something changes, so it takes no time from the camera checks.
import {el} from './diagrams.mjs'
const VIEWS = { // where to look, from how far to the front, and the width and height that must fit, in cm
  player: {look: [-10, 148, 8], from: [0, 12, 180], fit: [92, 68], turn: 1.1},
  lips: {look: [-2, 160.5, 12], from: [0, 6, 40], fit: [13.5, 13.5], turn: .7}
}
let stage
async function build() {
  const THREE = await import('three'), {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js')
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true})
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 5, 800), key = new THREE.DirectionalLight(0xfff2dd, 2.6), rim = new THREE.DirectionalLight(0xbfd8ff, 1.2)
  key.position.set(-120, 260, 300); rim.position.set(200, 200, -200)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8a78, 1.9), key, rim)
  const picture = async (name, colour) => {
    const t = await new THREE.TextureLoader().loadAsync(`art/guru-${name}.jpg`)
    if (colour) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  const [model, head, headNormal, body, bodyNormal] = await Promise.all([new GLTFLoader().loadAsync('art/guru.glb'), picture('head', true), picture('head-normal'), picture('body', true), picture('body-normal')])
  const skin = {head: new THREE.MeshStandardMaterial({map: head, normalMap: headNormal, roughness: .62}), body: new THREE.MeshStandardMaterial({map: body, normalMap: bodyNormal, roughness: .8})}
  model.scene.traverse(o => { if (o.isSkinnedMesh) { o.material = skin[o.name]; o.frustumCulled = false } })
  scene.add(model.scene)
  scene.updateMatrixWorld(true)
  const at = bone => model.scene.getObjectByName('Bip01_' + bone).getWorldPosition(new THREE.Vector3())
  return {THREE, renderer, scene, camera, at}
}
const load = () => stage ??= build().catch(e => { console.warn('3D guru unavailable, showing a picture', e); return null })

// notes: [{bone, text, dx, dy, anchor}], offsets in px from the point they name.
export function guru(view, title, notes = []) {
  const {look, from, fit, turn: most} = VIEWS[view]
  const box = document.createElement('div'), still = document.createElement('img')
  box.className = 'guru'; box.tabIndex = 0
  box.setAttribute('role', 'img'); box.setAttribute('aria-label', title)
  still.src = `art/guru-${view === 'lips' ? 'lips' : 'poster'}.webp`; still.alt = ''
  box.append(still)
  load().then(s => {
    if (!s) return
    const {THREE, renderer, scene, camera, at} = s, words = el('svg', {'aria-hidden': 'true'}), points = notes.map(n => at(n.bone))
    let turn = 0, asked = 0
    const paint = () => {
      asked = 0
      const w = box.clientWidth, h = box.clientHeight
      if (!box.isConnected || !w || !h) return
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h)
      const target = new THREE.Vector3(...look), way = new THREE.Vector3(...from).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), turn)
      const half = Math.tan(camera.fov * Math.PI / 360)
      camera.aspect = w / h; camera.updateProjectionMatrix()
      camera.position.copy(target).addScaledVector(way, Math.max(fit[1], fit[0] * h / w) / 2 / half); camera.lookAt(target)
      renderer.render(scene, camera)
      // The picture is mirrored like the learner's own camera view, the words are not.
      words.setAttribute('viewBox', `0 0 ${w} ${h}`)
      words.replaceChildren(...notes.flatMap(({text, dx, dy, anchor = 'middle'}, i) => {
        const p = points[i].clone().project(camera), x = (1 - p.x) / 2 * w, y = (1 - p.y) / 2 * h, line = {x1: x + dx, y1: y + dy, x2: x, y2: y}
        const t = el('text', {class: 'note', x: x + dx + (anchor === 'end' ? -6 : anchor === 'start' ? 6 : 0), y: y + dy + (anchor === 'middle' ? (dy < 0 ? -7 : 20) : 5), 'text-anchor': anchor}, text)
        return [el('line', {class: 'halo', ...line}), el('line', {class: 'lead', ...line}), el('circle', {class: 'dark', cx: x, cy: y, r: 4}), t]
      }))
      for (const t of words.querySelectorAll('text')) { // keep every word inside the picture
        const {x, width} = t.getBBox(), over = Math.max(4 - x, 0) || Math.min(w - 4 - x - width, 0)
        if (over) t.setAttribute('x', Number(t.getAttribute('x')) + over)
      }
    }
    const ask = () => { asked ||= requestAnimationFrame(paint) }
    const rotate = to => { turn = Math.max(-most, Math.min(most, to)); ask() }
    box.replaceChildren(renderer.domElement, words)
    const size = new ResizeObserver(() => box.isConnected ? ask() : size.disconnect())
    size.observe(box)
    box.onpointerdown = e => { box.setPointerCapture(e.pointerId); box.classList.add('turning') }
    box.onpointermove = e => { if (box.classList.contains('turning')) rotate(turn + e.movementX * .008) }
    box.onpointerup = box.onpointercancel = () => box.classList.remove('turning')
    box.ondblclick = () => rotate(0)
    box.onkeydown = e => { const d = {ArrowLeft: -.15, ArrowRight: .15}[e.key]; if (d) { e.preventDefault(); rotate(turn + d) } }
    ask()
  })
  return box
}
