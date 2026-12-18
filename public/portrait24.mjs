import { defaultLook } from './wardrobe.mjs'
import { COLORS, createActors } from './avatar.mjs'
import { icon } from './icons.mjs'

const options = [
  { gender: 'male', label: '男生', center: 1.426, az: .235 },
  { gender: 'female', label: '女生', center: 1.346, az: .33 }
]

// Pack both orthographic portraits into one transparent image per outfit.
// The live game uses its own canvas and never has to restore our GL state.
function renderPair(gl, draw, key) {
  const [color,hair,outfit,look]=JSON.parse(key)
  const side = gl.canvas.height
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  options.forEach(({ gender, center, az }, i) => {
    const k = 2 / .67
    const vp = new Float32Array([0,0,-1,0, k,0,0,0, 0,k,0,0, 0,-center*k,0,1])
    gl.viewport(i * side, 0, side, side)
    draw(vp, [{ id: gender, gender, x: 0, y: 0, z: 0, az, color, hair, outfit, look:look?.gender===gender?look:look?defaultLook(gender):null }], .6,
      [2, 0, center], { sunDir: [.84,-.38,.83], quality: 2 })
  })
  return gl.canvas.toDataURL()
}

export function mountPortraits(host, { gender, color, hair=0, outfit=0, look, onPick }) {
  host.setAttribute('role', 'group')
  host.setAttribute('aria-label', '选择角色')
  const cards = options.map(({ gender, label }) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.gender = gender
    button.innerHTML = '<span aria-hidden="true"><img alt="" draggable="false" hidden>' +
      icon('user') + '</span><b>' + label + '</b><i>' + icon('check') + '</i>'
    button.onclick = () => onPick(gender)
    return button
  })
  host.replaceChildren(...cards)
  const images = cards.map(card => card.querySelector('img'))
  const cache = new Map()
  let gl, draw, frame, selected, unavailable = false
  function release() {
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    gl = draw = null
  }
  function finish() {
    if (frame != null) {
      cancelAnimationFrame(frame)
      paint()
    }
    release()
  }
  host.closest('form')?.addEventListener('submit', finish)
  window.addEventListener('pagehide', finish)
  function paint() {
    frame = null
    try {
      if (!cache.has(selected)) {
        if (!gl) {
          const canvas = document.createElement('canvas')
          canvas.width = 384
          canvas.height = 192
          gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
          if (!gl) { unavailable = true; return }
          draw = createActors(gl)
        }
        const src = renderPair(gl, draw, selected)
        if (gl.isContextLost() || src === 'data:,') throw Error('Portrait unavailable')
        cache.set(selected, src)
        if (cache.size > 12) cache.delete(cache.keys().next().value)
      }
      for (const image of images) {
        image.src = cache.get(selected)
        image.hidden = false
      }
    } catch {
      // Keep the selector usable even if this device cannot render previews.
      release()
      unavailable = true
      for (const image of images) image.hidden = true
    }
  }
  function update(gender, color, style=hair, dress=outfit, current=look) {
    hair=style;outfit=dress;look=current
    for (const card of cards) card.setAttribute('aria-pressed', card.dataset.gender === gender)
    const next = JSON.stringify([Number.isInteger(color) && COLORS[color] ? color : 0,hair,outfit,look])
    if (next === selected || unavailable) return
    selected = next
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(paint)
  }
  update(gender, color)
  return update
}
