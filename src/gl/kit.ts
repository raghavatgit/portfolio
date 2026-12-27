import * as THREE from 'three'
import { NOISE, STUDIO } from './glsl'

/** The five pigments of a theme. Every set picks its colours from these roles. */
export interface Theme { id: string; name: string; a: string; b: string; c: string; d: string; pop: string }
export type Role = 'a' | 'b' | 'c' | 'd' | 'pop'

export interface Frame {
  t: number; dt: number
  /** 0 to 1 while the set arrives, holds, and leaves. */
  enter: number; hold: number; leave: number
  /** Smoothed pointer, -1 to 1. */
  mx: number; my: number
  ray: THREE.Raycaster
  aspect: number
  /** Only the set being looked at reacts to input. */
  active: boolean
  calm: boolean
}

export interface Set3 {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  update(f: Frame): void
  theme?(t: Theme): void
  /** Extra passes, such as a mirror, before the set itself is drawn. */
  pre?(r: THREE.WebGLRenderer): void
  click?(f: Frame): void
  key?(e: KeyboardEvent, down: boolean): void
}

export const low = matchMedia('(pointer: coarse)').matches || innerWidth < 760
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || (import.meta.env.DEV && location.search.includes('calm'))

export const damp = THREE.MathUtils.damp
export const lerp = THREE.MathUtils.lerp
export const clamp = THREE.MathUtils.clamp
export const smooth = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
export const out = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 4)

/** Seeded random, so every visit builds the same objects. */
export function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

export function mat(color: THREE.ColorRepresentation, rough = 0.5, o: THREE.MeshPhysicalMaterialParameters = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: rough, ...o })
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = shadow
  return o
}

/** Injects code into a standard material while keeping its lighting. */
export function patch(
  m: THREE.Material,
  o: { uniforms?: Record<string, THREE.IUniform>; vHead?: string; vMain?: string; fHead?: string; fColor?: string; fEmit?: string; fRough?: string },
) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, o.uniforms)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;\n${NOISE}\n${o.vHead ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=position;\n${o.vMain ?? ''}
      #ifdef USE_INSTANCING\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;\n${NOISE}\n${o.fHead ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.fColor ?? ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.fRough ?? ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.fEmit ?? ''}`)
  }
  m.customProgramCacheKey = () => (o.vHead ?? '') + (o.vMain ?? '') + (o.fHead ?? '') + (o.fColor ?? '') + (o.fEmit ?? '') + (o.fRough ?? '')
  return m
}

export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  const c = cv.getContext('2d')!
  draw(c, w, h)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return Object.assign(tex, { redraw() { draw(c, w, h); tex.needsUpdate = true } })
}

let pmrem: THREE.PMREMGenerator
let envScene: THREE.Scene
const envMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { uTint: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 uTint;varying vec3 vD;${STUDIO}void main(){gl_FragColor=vec4(studio(normalize(vD),uTint),1.);}`,
})
const envCache = new Map<string, THREE.Texture>()
let gl: THREE.WebGLRenderer
export function initKit(r: THREE.WebGLRenderer) {
  gl = r
  pmrem = new THREE.PMREMGenerator(r)
  envScene = new THREE.Scene()
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), envMat))
}
export function studioEnv(tint: string) {
  let t = envCache.get(tint)
  if (!t) {
    const target = gl.getRenderTarget()
    envMat.uniforms.uTint.value.set(tint)
    t = pmrem.fromScene(envScene, 0.012, 0.1, 30).texture
    envCache.set(tint, t)
    gl.setRenderTarget(target)
  }
  return t
}

export interface Base { scene: THREE.Scene; camera: THREE.PerspectiveCamera; key: THREE.DirectionalLight; ground(color: string, env?: number): void }

/** A scene with a studio, one key light with soft shadows, and an endless floor. */
export function base(o: { fov?: number; floor?: number | false; shadow?: number; area?: number; key?: number; from?: [number, number, number] } = {}): Base {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(o.fov ?? 30, 1, 0.1, 120)
  camera.userData.fov = o.fov ?? 30
  const key = new THREE.DirectionalLight('#fff6ea', o.key ?? 2.2)
  key.position.set(...(o.from ?? [-4, 8, 4]))
  key.castShadow = true
  key.shadow.mapSize.setScalar(low ? 1024 : 2048)
  const a = o.area ?? 5
  Object.assign(key.shadow.camera, { left: -a, right: a, top: a, bottom: -a, near: 0.5, far: 30 })
  key.shadow.radius = 5
  key.shadow.normalBias = 0.03
  scene.add(key, key.target)
  if (o.floor !== false) {
    const f = mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: o.shadow ?? 0.3 }), 0, o.floor ?? 0, 0)
    f.rotation.x = -Math.PI / 2
    f.castShadow = false
    scene.add(f)
  }
  return {
    scene, camera, key,
    ground(color, env = 0.75) {
      scene.background = new THREE.Color(color)
      scene.environment = studioEnv(color)
      scene.environmentIntensity = env
    },
  }
}

/** While the index is open its list takes the left, so every subject moves right. */
export const view = { list: false }

/** Keeps the subject whole on any screen and clear of the text.
 *  side: 1 puts it right of centre, -1 left, 0 centred. On tall screens it moves up.
 *  need: how wide the subject is, measured in screen heights, at the camera's own zoom. */
export function frameCam(cam: THREE.PerspectiveCamera, aspect: number, side = 0, need = 1, lift = 0.18) {
  const base = cam.userData.fov as number
  const tall = aspect <= 1
  if (view.list && !tall) { side = 1; need *= 1.12 }
  const zoom = tall ? Math.max(side ? 1.55 : 1, need / aspect) : Math.max(1, need / (aspect * (side ? 0.56 : 0.94)))
  cam.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * zoom))
  cam.aspect = aspect
  const w = 1000 * aspect
  cam.setViewOffset(w, 1000, tall ? 0 : -side * (aspect > 1.95 ? 0.25 : 0.2) * w, tall ? lift * 1000 : 0, w, 1000)
}
