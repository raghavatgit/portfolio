import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { emit, on, say } from '../bus'
import { image, later, print } from '../gl/media'
import { box, canvasTex, clamp, cyl, damp, dolly, font, frameCam, mat, mesh, model, motes, patch, pbr, world, type Set3 } from '../gl/kit'

const W = 1280, H = 800
interface Win { n: string; x: number; y: number; w: number; h: number; hide: number; want: number; draw(c: CanvasRenderingContext2D): void }

const line = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h = 14, col = '#d8dad6') => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill() }

export function stream(): Set3 {
  // a room at midday: a photographed loft lights it, and the sun comes through one tall window behind the viewer
  const w = world({
    photo: { env: 'loft', turn: 0.55 }, env: 0.8, key: 3.9, keyColor: '#fff0dc', from: [-5.2, 6.2, 7.5], area: 4.6, soft: 3.4, fov: 28,
    fx: { ao: [0.45, 1.25], haze: 0.012, open: 0, hazeColor: '#fff4e4', dof: 0.75, con: 1.07, sat: 0.96, shadows: '#e6ecfb', lights: '#fbfaf8' },
  })
  const { scene, camera } = w
  scene.background = new THREE.Color('#d9d4ca')

  const wall = mesh(new THREE.PlaneGeometry(30, 14), pbr('plaster', { scale: 0.42, tint: '#f4efe6', k: 1.25, grey: 0.75, bump: 0.7 }), 0, 4, -1.6); wall.castShadow = false
  const top = mesh(new RoundedBoxGeometry(9, 0.16, 3.1, 4, 0.05), pbr('oak', { scale: 0.42, tint: '#f0dcc6', grey: 0.12, bump: 0.8, rough: 0.8, phys: { clearcoat: 0.25, clearcoatRoughness: 0.35 } }), 0, -0.08, 0.1)
  scene.add(wall, top)
  // the window's bars, out of sight, so the sun arrives in panes
  const bars = mat('#888', 1).clone(); bars.colorWrite = bars.depthWrite = false // the camera starts behind it: it throws a shadow and is never drawn
  const frame = new THREE.Group()
  for (const x of [-1.9, -0.63, 0.63, 1.9]) frame.add(mesh(box(0.14, 6, 0.1), bars, x, 0, 0))
  for (const y of [-2.2, -0.75, 0.75, 2.2]) frame.add(mesh(box(4, 0.14, 0.1), bars, 0, y, 0))
  for (const x of [-4.8, 4.8]) frame.add(mesh(box(5.7, 14, 0.1), bars, x, 0, 0))
  for (const y of [-5, 5]) frame.add(mesh(box(14, 5.5, 0.1), bars, 0, y, 0))
  frame.position.set(-3.1, 4.7, 5); frame.lookAt(-0.6, 1.2, -0.4)
  scene.add(frame)

  let mask = false, me = 0
  const wins: Win[] = [
    {
      n: 'your notes', x: 60, y: 70, w: 720, h: 560, hide: 0, want: 0,
      draw(c) {
        c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, 720, 560); c.fillStyle = '#1d2326'; c.font = font(40, 700); c.fillText('Physics lecture 12', 48, 128)
        for (let i = 0; i < 7; i++) line(c, 48, 172 + i * 34, [560, 600, 480, 590, 520, 610, 300][i])
        c.fillStyle = '#e4a83a'; c.beginPath(); c.roundRect(48, 430, 290, 96, 14); c.fill(); c.fillStyle = '#2f6f73'; c.beginPath(); c.roundRect(358, 430, 290, 96, 14); c.fill()
      },
    },
    {
      n: 'the chat', x: 520, y: 270, w: 430, h: 480, hide: 0, want: 0,
      draw(c) {
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, 430, 480); c.fillStyle = '#23292c'; c.font = font(24, 700); c.fillText('Ma', 92, 96); c.fillStyle = '#d2694a'; c.beginPath(); c.arc(54, 88, 24, 0, 7); c.fill()
        const m: [string, number][] = [['Did you eat?', 0], ['In class, sharing my screen', 1], ['Is that a no', 0], ['It’s a no', 1]]
        c.font = font(21, 550)
        m.forEach(([t, r], i) => { const l = c.measureText(t).width + 36, x = r ? 402 - l : 28; c.fillStyle = r ? '#2f6f73' : '#ecebe6'; c.beginPath(); c.roundRect(x, 138 + i * 66, l, 52, 24); c.fill(); c.fillStyle = r ? '#fff' : '#23292c'; c.fillText(t, x + 18, 171 + i * 66) })
        line(c, 28, 418, 374, 40, '#ecebe6')
      },
    },
    {
      n: 'the music player', x: 900, y: 84, w: 320, h: 180, hide: 0, want: 0,
      draw(c) {
        c.fillStyle = '#22282c'; c.fillRect(0, 0, 320, 180); c.fillStyle = '#e06a45'; c.beginPath(); c.roundRect(24, 58, 92, 92, 14); c.fill(); c.fillStyle = '#f3c26b'; c.beginPath(); c.arc(70, 104, 26, 0, 7); c.fill()
        line(c, 138, 70, 140, 14, '#f4f1ea'); line(c, 138, 96, 90, 12, '#8d979b'); line(c, 138, 132, 156, 8, '#48525a'); line(c, 138, 132, 70, 8, '#e06a45')
      },
    },
  ]
  const bar = (c: CanvasRenderingContext2D, w: Win) => { c.fillStyle = w.w === 320 ? '#2b3237' : '#e7e5df'; c.fillRect(0, 0, w.w, 44); ;['#d8604a', '#e2ab45', '#5f9f74'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(26 + i * 24, 22, 7.5, 0, 7); c.fill() }) }
  const photo = image('sky-summit', { mips: false, wrap: false })
  const scenery = (c: CanvasRenderingContext2D) => { c.fillStyle = '#b98a7c'; c.fillRect(0, 0, W, H); print(c, photo, 0, 0, W, H, 0.3, 0.7, 0.85) }
  const paint = (viewer: boolean) => (c: CanvasRenderingContext2D) => {
    scenery(c)
    wins.forEach((v, i) => {
      c.save()
      c.translate(v.x, v.y)
      const shape = () => { c.beginPath(); c.roundRect(0, 0, v.w, v.h, 18) }
      const gone = viewer ? v.hide : 0
      if (gone > 0 && mask) {
        shape(); c.save(); c.clip(); v.draw(c); bar(c, v); c.fillStyle = '#08090a'; c.fillRect(0, 0, v.w, v.h * gone); c.restore()
      } else {
        c.globalAlpha = 1 - gone
        c.shadowColor = 'rgba(20,30,32,.34)'; c.shadowBlur = 34; c.shadowOffsetY = 14; c.fillStyle = '#fff'; shape(); c.fill(); c.shadowColor = 'transparent'
        shape(); c.clip(); v.draw(c); bar(c, v)
      }
      c.restore()
      if (!viewer && (v.hide > 0.01 || i === me)) {
        c.save(); c.translate(v.x, v.y)
        if (v.hide > 0.01) {
          c.strokeStyle = `rgba(196,64,40,${v.hide})`; c.lineWidth = 6; c.beginPath(); c.roundRect(-3, -3, v.w + 6, v.h + 6, 20); c.stroke()
          c.globalAlpha = v.hide; c.font = font(20, 650); const t = 'Only you see this', l = c.measureText(t).width + 32
          c.fillStyle = '#c44028'; c.beginPath(); c.roundRect(v.w - l - 14, 4, l, 36, 18); c.fill(); c.fillStyle = '#fff'; c.fillText(t, v.w - l + 2, 29)
        }
        c.restore()
      }
    })
  }
  const mine = canvasTex(W, H, paint(false)), theirs = canvasTex(W, H, paint(true))
  later(photo.ready.then(() => { mine.redraw(); theirs.redraw() }))

  const metal = mat('#c4c5c2', 0.34, { metalness: 0.92, wear: 0.4 }), black = mat('#0f1213', 0.35)
  const screenMat = (t: THREE.Texture) => patch(mat('#000', 0.16, { emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.86, envMapIntensity: 0.5 }), {})
  // the monitor
  const mon = new THREE.Group(), face = mesh(new THREE.PlaneGeometry(3.04, 1.9), screenMat(mine), 0, 0, 0.041, false)
  mon.add(mesh(new RoundedBoxGeometry(3.14, 2, 0.06, 5, 0.03), metal), mesh(new RoundedBoxGeometry(3.11, 1.97, 0.02, 4, 0.01), black, 0, 0, 0.028), face)
  mon.position.set(-0.3, 1.52, -0.45)
  const neck = mesh(new RoundedBoxGeometry(0.42, 1.05, 0.05, 3, 0.02), metal, -0.3, 0.55, -0.56), foot = mesh(new RoundedBoxGeometry(1.0, 0.035, 0.72, 4, 0.016), metal, -0.3, 0.018, -0.42)
  // what a viewer gets, on a tablet beside it
  const tab = new THREE.Group(), face2 = mesh(new THREE.PlaneGeometry(1.36, 0.85), screenMat(theirs), 0, 0, 0.032, false)
  tab.add(mesh(new RoundedBoxGeometry(1.47, 0.96, 0.05, 6, 0.024), mat('#2b2f31', 0.45, { metalness: 0.6 })), mesh(new RoundedBoxGeometry(1.44, 0.93, 0.02, 4, 0.01), black, 0, 0, 0.018), face2)
  tab.position.set(1.62, 0.5, 0.72); tab.rotation.set(-0.24, -0.3, 0)
  const prop = mesh(box(0.5, 0.62, 0.02), metal, 1.68, 0.3, 0.46); prop.rotation.set(0.45, -0.3, 0)
  scene.add(mon, neck, foot, tab, prop)
  // small life on the desk
  const cup = mesh(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.155, 0.03], [0.165, 0.3], [0.15, 0.3], [0.142, 0.05], [0, 0.045]].map(([x, y]) => new THREE.Vector2(x, y)), 48), mat('#b4593d', 0.35, { clearcoat: 0.6, clearcoatRoughness: 0.2 }), -2.28, 0, 0.35)
  const ear = mesh(new THREE.TorusGeometry(0.075, 0.018, 12, 28, Math.PI), cup.material as THREE.Material, -2.44, 0.16, 0.35); ear.rotation.z = Math.PI / 2
  const tea = mesh(cyl(0.15, 0.004), mat('#6b3a1c', 0.15), -2.28, 0.25, 0.35)
  const plant = model('plant', { bump: 0.8, leaf: 0.5 })
  plant.position.set(2.82, 0, -0.62); plant.scale.setScalar(1.55); plant.rotation.y = 0.8
  const books = model('books', {})
  books.position.set(-2.35, 0, -0.62); books.scale.setScalar(1.75); books.rotation.y = 0.12
  const pens = model('pencils', {})
  pens.scale.setScalar(1.9); pens.position.set(-1.45, 0, 0.7); pens.rotation.y = 0.5
  motes(w, { n: 130, at: [0.2, 1.6, 1.6], size: [6, 3.4, 4], r: 0.005, k: 0.35 })
  scene.add(cup, ear, tea, plant, books, pens)

  const words = () => {
    const h = wins.filter((v) => v.want).map((v) => v.n)
    say('stream-status', h.length ? `Viewers ${mask ? 'see a black box over' : 'can’t see'} ${h.join(' or ').replace(/ or (?=.* or )/g, ', ')}.` : 'Viewers see everything on your screen.')
    const b = document.querySelector('[data-act=hide]')
    if (b) { b.setAttribute('aria-pressed', String(!!wins[1].want)); b.textContent = wins[1].want ? 'Show the chat' : 'Hide the chat' }
  }
  const flip = (i: number) => { wins[i].want = wins[i].want ? 0 : 1; me = i; words() }
  on('hide', () => flip(1))
  on('mask', (b: HTMLElement) => { mask = !mask; b.setAttribute('aria-pressed', String(mask)); if (!wins.some((v) => v.want)) flip(1); words(); mine.redraw(); theirs.redraw() })
  words()

  let hot = -1, first = true, grab = -1
  const at = new THREE.Vector2()
  return {
    scene, camera,
    update(f) {
      w.u.uT.value = f.calm ? 0 : f.t
      frameCam(camera, f.aspect, 1, 1.36, 0.17)
      dolly(camera, f, [[-1, [-2.6, 2.2, 8.6], [0.5, 1.1, 0]], [0, [-0.9, 1.75, 8.1], [0.42, 1.12, 0]], [1, [0.5, 1.6, 7.4], [0.62, 1.05, 0]], [2, [1.4, 1.2, 5.2], [1.1, 0.8, 0]]], 0.3)
      let move = first
      first = false
      hot = -1
      if (f.active) {
        const h = f.ray.intersectObject(face)[0]
        if (h?.uv) {
          at.set(h.uv.x * W, (1 - h.uv.y) * H)
          for (let i = wins.length - 1; i >= 0; i--) { const v = wins[i]; if (at.x > v.x && at.x < v.x + v.w && at.y > v.y && at.y < v.y + v.h) { hot = i; break } }
        }
        emit('cursor', hot >= 0)
      }
      if (hot >= 0 && hot !== grab) { grab = hot }
      for (const v of wins) {
        const n = Math.abs(v.want - v.hide) < 0.004 ? v.want : damp(v.hide, v.want, 9, f.dt)
        if (n !== v.hide) { v.hide = clamp(n, 0, 1); move = true }
      }
      if (move) { mine.redraw(); theirs.redraw() }
    },
    click() { if (hot >= 0) flip(hot) },
  }
}
