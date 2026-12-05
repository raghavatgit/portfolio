import { useState, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { motion, AnimatePresence } from 'framer-motion'
import { Layers, Volume2, VolumeX, ArrowUp } from 'lucide-react'
import { useMascot } from '@/context/MascotContext'
import { sfx } from '@/utils/sfx'

const MASCOT_COLORS = [
  '#FF1853',
  '#0066FF',
  '#00F5FF',
  '#00FF88',
  '#FFAA00',
  '#9D00FF',
  '#FF007F',
  '#00D4FF',
]

function createMiniBevelBrick(size: number, height: number, bevel: number) {
  const s = size - bevel * 2
  const h = height - bevel * 2
  const hs = s / 2
  const r = 0.045
  const shape = new THREE.Shape()
  shape.moveTo(-hs + r, -hs)
  shape.lineTo(hs - r, -hs)
  shape.quadraticCurveTo(hs, -hs, hs, -hs + r)
  shape.lineTo(hs, hs - r)
  shape.quadraticCurveTo(hs, hs, hs - r, hs)
  shape.lineTo(-hs + r, hs)
  shape.quadraticCurveTo(-hs, hs, -hs, hs - r)
  shape.lineTo(-hs, -hs + r)
  shape.quadraticCurveTo(-hs, -hs, -hs + r, -hs)

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  })
  geo.rotateX(-Math.PI / 2)
  geo.center()
  geo.computeVertexNormals()
  return geo
}

/**
 * Enhanced 3D Docked Companion with:
 * - Full 2x2 four-stud beveled bricks & dual rim lighting
 * - #5 Genie Scroll dock/undock funnel trajectory
 * - #3 Click angular momentum kick
 */
export function MascotCompanion() {
  const mountRef = useRef<HTMLDivElement>(null)
  const spinBoostRef = useRef(0)
  const {
    isDocked,
    activeSection,
    hoveredProject,
    highlightedBrickIndex,
    mascotMode,
    setMascotMode,
    soundEnabled,
    setSoundEnabled,
  } = useMascot()

  const [localExploded, setLocalExploded] = useState(false)
  const [bubbleText, setBubbleText] = useState('3D')
  const [showControls, setShowControls] = useState(false)

  useEffect(() => {
    if (hoveredProject) {
      setBubbleText(hoveredProject)
    } else {
      switch (activeSection) {
        case 'projects':
          setBubbleText('Work')
          break
        case 'sandbox':
          setBubbleText('3D Lab')
          break
        case 'stack':
          setBubbleText('Orbit')
          break
        case 'about':
          setBubbleText('About')
          break
        case 'contact':
          setBubbleText('Contact')
          break
        default:
          setBubbleText('Cube')
          break
      }
    }
  }, [activeSection, hoveredProject])

  useEffect(() => {
    if (!isDocked) return
    const container = mountRef.current
    if (!container) return

    const size = 48
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50)
    camera.position.set(3.9, 3.1, 3.9)
    camera.lookAt(0, 0, 0)

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      return
    }
    renderer.setSize(size, size)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.3
    container.appendChild(renderer.domElement)

    const ambient = new THREE.AmbientLight(0xffffff, 1.9)
    scene.add(ambient)
    const direct = new THREE.DirectionalLight(0xffffff, 3.2)
    direct.position.set(5, 8, 6)
    scene.add(direct)
    const cyanRim = new THREE.DirectionalLight(0x00f5ff, 2.6)
    cyanRim.position.set(-6, -3, -5)
    scene.add(cyanRim)
    const pinkRim = new THREE.DirectionalLight(0xff007f, 2.2)
    pinkRim.position.set(5, -4, -6)
    scene.add(pinkRim)

    const masterGroup = new THREE.Group()
    scene.add(masterGroup)

    const coreGeo = new THREE.IcosahedronGeometry(0.3, 1)
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    })
    const core = new THREE.Mesh(coreGeo, coreMat)
    masterGroup.add(core)

    const brickSize = 0.82
    const brickHeight = 0.68
    const brickGeo = createMiniBevelBrick(brickSize, brickHeight, 0.032)
    const studGeo = new THREE.CylinderGeometry(0.11, 0.115, 0.11, 16)

    const offsets = [
      { x: -0.44, y: 0.38, z: 0.44 },
      { x: 0.44, y: 0.38, z: 0.44 },
      { x: -0.44, y: 0.38, z: -0.44 },
      { x: 0.44, y: 0.38, z: -0.44 },
      { x: -0.44, y: -0.38, z: 0.44 },
      { x: 0.44, y: -0.38, z: 0.44 },
      { x: -0.44, y: -0.38, z: -0.44 },
      { x: 0.44, y: -0.38, z: -0.44 },
    ]

    const brickGroups: THREE.Group[] = []
    const materials: THREE.MeshPhysicalMaterial[] = []
    const studPos = [
      [-0.19, 0.19],
      [0.19, 0.19],
      [-0.19, -0.19],
      [0.19, -0.19],
    ]

    offsets.forEach((pos, idx) => {
      const bGroup = new THREE.Group()
      bGroup.position.set(pos.x, pos.y, pos.z)
      bGroup.userData = {
        index: idx,
        basePos: new THREE.Vector3(pos.x, pos.y, pos.z),
        explodeDir: new THREE.Vector3(
          pos.x > 0 ? 0.65 : -0.65,
          pos.y > 0 ? 0.6 : -0.6,
          pos.z > 0 ? 0.65 : -0.65
        ),
      }

      const col = new THREE.Color(MASCOT_COLORS[idx])
      const mat = new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        emissive: col,
        emissiveIntensity: 0.12,
      })
      materials.push(mat)

      bGroup.add(new THREE.Mesh(brickGeo, mat))
      studPos.forEach(([sx, sz]) => {
        const stud = new THREE.Mesh(studGeo, mat)
        stud.position.set(sx, brickHeight / 2 + 0.045, sz)
        bGroup.add(stud)
      })

      masterGroup.add(bGroup)
      brickGroups.push(bGroup)
    })

    let frameId = 0
    let clock = 0

    const animate = () => {
      frameId = requestAnimationFrame(animate)
      clock += 0.022

      spinBoostRef.current *= 0.92
      masterGroup.rotation.y += 0.014 + spinBoostRef.current
      core.rotation.x -= 0.018

      const isExploded = localExploded || mascotMode === 'exploded'
      const isWave = mascotMode === 'wave'
      const isBeacon = mascotMode === 'beacon'

      if (isBeacon) {
        const pulse = 1 + Math.sin(clock * 4) * 0.22
        core.scale.setScalar(pulse)
      } else {
        core.scale.setScalar(1)
      }

      brickGroups.forEach((bGroup, idx) => {
        const base = bGroup.userData.basePos as THREE.Vector3
        const explodeDir = bGroup.userData.explodeDir as THREE.Vector3
        const target = base.clone()

        if (isExploded) {
          target.add(explodeDir)
          target.y += Math.sin(clock * 2 + idx) * 0.05
        } else if (isWave) {
          target.y += Math.sin(clock * 3 + idx * 0.8) * 0.22
        }

        if (highlightedBrickIndex === idx) {
          target.add(explodeDir.clone().multiplyScalar(0.52))
          bGroup.scale.lerp(new THREE.Vector3(1.22, 1.22, 1.22), 0.16)
        } else {
          bGroup.scale.lerp(new THREE.Vector3(1, 1, 1), 0.16)
        }

        bGroup.position.lerp(target, 0.14)
      })

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(frameId)
      renderer.dispose()
      brickGeo.dispose()
      studGeo.dispose()
      coreGeo.dispose()
      coreMat.dispose()
      materials.forEach((m) => m.dispose())
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [isDocked, localExploded, mascotMode, highlightedBrickIndex])

  const handleClickMascot = () => {
    spinBoostRef.current = 0.22
    setLocalExploded((prev) => {
      const next = !prev
      sfx.playExplode(next)
      return next
    })
  }

  const handleScrollToTop = () => {
    sfx.playSnap(2100)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <AnimatePresence>
      {isDocked && (
        <motion.div
          initial={{ opacity: 0, scaleX: 0.22, scaleY: 0.08, y: -70, x: -28 }}
          animate={{ opacity: 1, scaleX: 1, scaleY: 1, y: 0, x: 0 }}
          exit={{ opacity: 0, scaleX: 0.18, scaleY: 0.06, y: -60, x: -24 }}
          transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
          style={{
            transformOrigin: 'bottom right',
            bottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))',
            right: 'max(1.25rem, env(safe-area-inset-right, 0px))',
          }}
          onMouseEnter={() => setShowControls(true)}
          onMouseLeave={() => setShowControls(false)}
          className="pointer-events-auto fixed z-50 flex select-none flex-col items-end gap-2"
        >
          <motion.div
            key={bubbleText}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="border border-cyan-500/35 bg-white/95 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-cyan-700 shadow-lg backdrop-blur-xl dark:border-cyan-400/35 dark:bg-[#090d18]/95 dark:text-cyan-300"
          >
            {bubbleText}
          </motion.div>

          <div className="flex items-center gap-1.5 border border-slate-300 bg-white/90 p-1.5 shadow-2xl shadow-black/15 backdrop-blur-2xl transition-colors dark:border-white/[0.15] dark:bg-[#080b16]/92 dark:shadow-black/80">
            <AnimatePresence>
              {showControls && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  className="flex items-center gap-1.5 overflow-hidden pr-1"
                >
                  <button
                    type="button"
                    onClick={() => {
                      const next = !localExploded
                      spinBoostRef.current = 0.18
                      sfx.playExplode(next)
                      setLocalExploded(next)
                      setMascotMode(next ? 'exploded' : 'assembled')
                    }}
                    className={`p-2 transition-colors ${
                      localExploded
                        ? 'bg-cyan-500 font-bold text-slate-950'
                        : 'bg-slate-100 text-slate-700 hover:text-slate-950 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:text-white'
                    }`}
                    title="Open / Close 3D Cube"
                  >
                    <Layers className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleScrollToTop}
                    className="bg-slate-100 p-2 text-slate-700 transition-colors hover:bg-slate-200 hover:text-slate-950 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.14] dark:hover:text-white"
                    title="Top"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className="bg-slate-100 p-2 text-slate-700 transition-colors hover:bg-slate-200 hover:text-slate-950 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.14] dark:hover:text-white"
                    title={soundEnabled ? 'Mute' : 'Unmute'}
                  >
                    {soundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 text-slate-500" />
                    )}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div
              ref={mountRef}
              onClick={handleClickMascot}
              className="relative flex h-12 w-12 cursor-pointer items-center justify-center overflow-hidden border border-cyan-500/45 bg-gradient-to-br from-cyan-500/10 via-indigo-500/10 to-purple-500/10 transition-transform hover:scale-105 active:scale-95"
              title="Click: momentum spin & open"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
