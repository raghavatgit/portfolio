import * as THREE from 'three'

/** Photographs and objects, fetched when a place first asks for them. Scenes stay ordinary code: everything here fills in later. */
const files = import.meta.glob('../media/*', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const url = (n: string) => files['../media/' + n]

let jobs: Promise<unknown>[] = []
export function later(p: Promise<unknown>) { jobs.push(p.catch((e) => console.warn('A file for this place did not load.', e))) }
/** Everything asked for since the last call, including what those files ask for in turn. */
export async function settled() { while (jobs.length) { const j = jobs; jobs = []; await Promise.all(j) } }

const buffers = new Map<string, Promise<ArrayBuffer>>()
export function blob(n: string) {
  let p = buffers.get(n)
  if (!p) buffers.set(n, (p = fetch(url(n)).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer() })))
  return p
}

/** Photographs that have arrived but are not on the graphics card yet. */
let fresh: THREE.Texture[] = []
export function arrivals() { const f = fresh; fresh = []; return f }

export type Picture = THREE.Texture & { ready: Promise<unknown> }
const pictures = new Map<string, Picture>()
export function image(n: string, o: { srgb?: boolean; flip?: boolean; mips?: boolean; wrap?: boolean } = {}): Picture {
  const id = n + JSON.stringify(o), old = pictures.get(id)
  if (old) return old
  const t = new THREE.Texture() as Picture
  t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace
  t.wrapS = t.wrapT = o.wrap === false ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
  if (o.mips === false && o.wrap) t.wrapT = THREE.ClampToEdgeWrapping
  t.generateMipmaps = o.mips !== false
  t.minFilter = o.mips === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter
  t.anisotropy = 8; t.flipY = false
  t.ready = fetch(url(n + '.webp')).then((r) => { if (!r.ok) throw new Error(n); return r.blob() })
    .then((b) => createImageBitmap(b, { imageOrientation: o.flip === false ? 'none' : 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
    .then((b) => { t.image = b as unknown as HTMLImageElement; t.needsUpdate = true; fresh.push(t) })
  later(t.ready)
  pictures.set(id, t)
  return t
}

/** Draws part of a photograph on a canvas, filling the box. `cx` and `cy` say which part, 0 to 1, and `k` how much of its height. */
export function print(c: CanvasRenderingContext2D, p: Picture, x: number, y: number, w: number, h: number, cx = 0.5, cy = 0.5, k = 1) {
  const m = p.image as ImageBitmap | null
  if (!m) return
  const H = m.height * k, W = Math.min(m.width, (H * w) / h)
  c.save(); c.translate(x, y + h); c.scale(1, -1) // kept upside down for the graphics card
  c.drawImage(m, (m.width - W) * cx, (m.height - H) * (1 - cy), W, H, 0, 0, w, h)
  c.restore()
}
