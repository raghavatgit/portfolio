import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useTheme, type ColorScheme } from '@/context/ThemeContext'

const SCHEME_HEX: Record<ColorScheme, [number, number]> = {
  chromatic: [0x00f0ff, 0x8b5cf6],
  solar: [0xffa502, 0xff4757],
  aurora: [0x00e676, 0x38bdf8],
  violet: [0xa855f7, 0xec4899],
}

/**
 * 2. 3D Page Flythrough & 7. Hyperspace Tunnel:
 * - Camera flies through calibrated octagonal 3D portal gates & faceted gimbal sculptures along Z
 * - Scroll velocity stretches 220 cylindrical star-streaks & widens FOV into a Hyperspace Warp Tunnel
 */
export function FlowingBackground() {
  const { theme, colorScheme } = useTheme()
  const isLight = theme === 'light'
  const canvasHostRef = useRef<HTMLDivElement>(null)
  const themeRef = useRef({ isLight, colorScheme })
  themeRef.current = { isLight, colorScheme }

  useEffect(() => {
    const host = canvasHostRef.current
    if (!host) return

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let renderer: THREE.WebGLRenderer | null = null

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      return
    }

    const width = host.clientWidth || window.innerWidth
    const height = host.clientHeight || window.innerHeight
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6))
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 130)
    camera.position.set(0, 0.9, 10)

    const worldGroup = new THREE.Group()
    scene.add(worldGroup)

    // Calibrated architectural 3D floor & ceiling grids
    const gridFloor = new THREE.GridHelper(68, 52, 0x00f0ff, 0x334155)
    gridFloor.position.set(0, -5.2, -16)
    const floorMats = Array.isArray(gridFloor.material) ? gridFloor.material : [gridFloor.material]
    floorMats.forEach((m) => {
      m.transparent = true
      m.opacity = 0.14
    })
    worldGroup.add(gridFloor)

    const gridRoof = new THREE.GridHelper(68, 34, 0x8b5cf6, 0x1e293b)
    gridRoof.position.set(0, 7.0, -16)
    const roofMats = Array.isArray(gridRoof.material) ? gridRoof.material : [gridRoof.material]
    roofMats.forEach((m) => {
      m.transparent = true
      m.opacity = 0.08
    })
    worldGroup.add(gridRoof)

    // 2. 3D Page Flythrough: Concentric octagonal architectural portal frames along the camera corridor
    const gateGeo = new THREE.RingGeometry(5.8, 5.88, 8)
    const gateInnerGeo = new THREE.RingGeometry(5.15, 5.18, 8)
    const gateMats: THREE.MeshBasicMaterial[] = []
    const gates: THREE.Group[] = []

    for (let i = 0; i < 8; i++) {
      const gGroup = new THREE.Group()
      const zPos = 2 - i * 6.2
      gGroup.position.set(0, 0.6, zPos)
      gGroup.rotation.z = (i % 2) * (Math.PI / 8)

      const mOuter = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
      })
      const mInner = new THREE.MeshBasicMaterial({
        color: 0x8b5cf6,
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
      })
      gateMats.push(mOuter, mInner)

      gGroup.add(new THREE.Mesh(gateGeo, mOuter), new THREE.Mesh(gateInnerGeo, mInner))
      worldGroup.add(gGroup)
      gates.push(gGroup)
    }

    // Sharply enhanced flanking 3D gimbal & faceted crystal sculptures
    const shellGeo = new THREE.OctahedronGeometry(1.05, 0)
    const shellEdges = new THREE.EdgesGeometry(shellGeo)
    const crystalGeo = new THREE.IcosahedronGeometry(0.56, 0)
    const crystalEdges = new THREE.EdgesGeometry(crystalGeo)
    const ringGeo = new THREE.TorusGeometry(1.22, 0.016, 10, 56)

    interface Assembly {
      group: THREE.Group
      ringA: THREE.Mesh
      ringB: THREE.Mesh
      crystalSolid: THREE.Mesh
      coreWire: THREE.LineSegments
      shell: THREE.LineSegments
      matA: THREE.LineBasicMaterial
      matB: THREE.LineBasicMaterial
      solidMat: THREE.MeshBasicMaterial
      ringMatA: THREE.MeshBasicMaterial
      ringMatB: THREE.MeshBasicMaterial
      baseY: number
      phase: number
      side: -1 | 1
    }

    const assemblies: Assembly[] = []
    const placements: { x: number; y: number; z: number; s: number; side: -1 | 1 }[] = [
      { x: -8.0, y: 1.4, z: -3, s: 1.05, side: -1 },
      { x: 8.0, y: -1.0, z: -9, s: 1.18, side: 1 },
      { x: -8.0, y: 0.3, z: -15, s: 1.3, side: -1 },
      { x: 8.0, y: 1.8, z: -21, s: 1.22, side: 1 },
      { x: -8.0, y: -0.8, z: -27, s: 1.35, side: -1 },
      { x: 8.0, y: 0.9, z: -33, s: 1.26, side: 1 },
    ]

    placements.forEach((p, i) => {
      const group = new THREE.Group()
      group.position.set(p.x, p.y, p.z)
      group.scale.setScalar(p.s)

      const matA = new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.32 })
      const matB = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })
      const solidMat = new THREE.MeshBasicMaterial({
        color: 0x8b5cf6,
        transparent: true,
        opacity: 0.12,
      })
      const ringMatA = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.24 })
      const ringMatB = new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.2 })

      const shell = new THREE.LineSegments(shellEdges, matA)
      const crystalSolid = new THREE.Mesh(crystalGeo, solidMat)
      const coreWire = new THREE.LineSegments(crystalEdges, matB)
      const ringA = new THREE.Mesh(ringGeo, ringMatA)
      const ringB = new THREE.Mesh(ringGeo, ringMatB)
      ringA.rotation.x = Math.PI / 3
      ringB.rotation.y = Math.PI / 3

      group.add(shell, crystalSolid, coreWire, ringA, ringB)
      worldGroup.add(group)
      assemblies.push({
        group,
        ringA,
        ringB,
        crystalSolid,
        coreWire,
        shell,
        matA,
        matB,
        solidMat,
        ringMatA,
        ringMatB,
        baseY: p.y,
        phase: i * 1.05,
        side: p.side,
      })
    })

    // 7. Hyperspace Tunnel: 220 cylindrical warp streaks that elongate with scroll velocity
    const streakCount = 220
    const streakSeeds = new Float32Array(streakCount * 3)
    const streakVerts = new Float32Array(streakCount * 2 * 3)
    for (let i = 0; i < streakCount; i++) {
      const r = 2.4 + Math.random() * 14
      const theta = Math.random() * Math.PI * 2
      const x = Math.cos(theta) * r
      const y = Math.sin(theta) * r * 0.65
      const z = 12 - Math.random() * 60
      streakSeeds[i * 3] = x
      streakSeeds[i * 3 + 1] = y
      streakSeeds[i * 3 + 2] = z

      const b = i * 6
      streakVerts[b] = x
      streakVerts[b + 1] = y
      streakVerts[b + 2] = z
      streakVerts[b + 3] = x
      streakVerts[b + 4] = y
      streakVerts[b + 5] = z - 0.14
    }
    const streakGeo = new THREE.BufferGeometry()
    const streakAttr = new THREE.BufferAttribute(streakVerts, 3)
    streakGeo.setAttribute('position', streakAttr)
    const streakMat = new THREE.LineBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.34,
    })
    const hyperspaceStreaks = new THREE.LineSegments(streakGeo, streakMat)
    worldGroup.add(hyperspaceStreaks)

    let targetMouseX = 0
    let targetMouseY = 0
    let smoothMouseX = 0
    let smoothMouseY = 0
    let targetScroll = 0
    let smoothScroll = 0
    let prevScrollY = window.scrollY
    let warpEnergy = 0

    const onPointerMove = (e: PointerEvent) => {
      targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2
      targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2
    }

    const onScroll = () => {
      const y = window.scrollY
      const dy = Math.abs(y - prevScrollY)
      prevScrollY = y
      warpEnergy = Math.min(1, warpEnergy + dy * 0.0045)

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      targetScroll = y / maxScroll
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    const onResize = () => {
      if (!host || !renderer) return
      const w = host.clientWidth || window.innerWidth
      const h = host.clientHeight || window.innerHeight
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener('resize', onResize)

    let raf = 0
    let t = 0
    const syncColorsAndRender = () => {
      const { isLight: light, colorScheme: scheme } = themeRef.current
      const [c1, c2] = SCHEME_HEX[scheme]

      floorMats.forEach((m, idx) => {
        if ('color' in m && m.color instanceof THREE.Color) {
          m.color.setHex(idx === 0 ? c1 : light ? 0x94a3b8 : 0x334155)
        }
        m.opacity = light ? (idx === 0 ? 0.15 : 0.1) : idx === 0 ? 0.17 : 0.09
      })
      roofMats.forEach((m, idx) => {
        if ('color' in m && m.color instanceof THREE.Color) {
          m.color.setHex(idx === 0 ? c2 : light ? 0xcbd5e1 : 0x1e293b)
        }
        m.opacity = light ? 0.07 : 0.08
      })

      gateMats.forEach((m, idx) => {
        m.color.setHex(idx % 2 === 0 ? c1 : c2)
        m.opacity = (light ? 0.11 : 0.14) + warpEnergy * 0.12
      })

      streakMat.color.setHex(c1)
      streakMat.opacity = (light ? 0.24 : 0.34) + warpEnergy * 0.42

      assemblies.forEach((a) => {
        a.matA.color.setHex(c1)
        a.solidMat.color.setHex(c2)
        a.ringMatA.color.setHex(c1)
        a.ringMatB.color.setHex(c2)
        a.matA.opacity = light ? 0.28 : 0.34
        a.matB.opacity = light ? 0.24 : 0.42
        a.solidMat.opacity = light ? 0.08 : 0.13
      })

      renderer!.render(scene, camera)
    }

    if (reducedMotion) {
      syncColorsAndRender()
    } else {
      const tick = () => {
        raf = requestAnimationFrame(tick)
        t += 0.007
        smoothMouseX += (targetMouseX - smoothMouseX) * 0.05
        smoothMouseY += (targetMouseY - smoothMouseY) * 0.05
        smoothScroll += (targetScroll - smoothScroll) * 0.075
        warpEnergy *= 0.91

        // Dynamic FOV dilation during hyperspace scroll bursts
        const targetFov = 46 + warpEnergy * 13
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov += (targetFov - camera.fov) * 0.16
          camera.updateProjectionMatrix()
        }

        // Fly camera smoothly through octagonal 3D portal gates along -Z
        const camZ = 10 - smoothScroll * 32
        camera.position.x = smoothMouseX * 1.1
        camera.position.y = 0.85 - smoothMouseY * 0.55 - smoothScroll * 0.35
        camera.position.z = camZ
        camera.lookAt(smoothMouseX * 0.25, 0.4 - smoothScroll * 0.25, camZ - 16)

        // Update Hyperspace Tunnel streak lengths & Z-wrapping
        const streakLen = 0.14 + warpEnergy * 4.4
        const arr = streakAttr.array as Float32Array
        for (let i = 0; i < streakCount; i++) {
          const sx = streakSeeds[i * 3]
          const sy = streakSeeds[i * 3 + 1]
          let sz = streakSeeds[i * 3 + 2] + t * 1.6
          // Keep streaks distributed around the moving camera corridor
          const rel = ((sz - (camZ - 46)) % 56 + 56) % 56
          sz = camZ - 46 + rel
          const b = i * 6
          arr[b] = sx
          arr[b + 1] = sy
          arr[b + 2] = sz
          arr[b + 3] = sx
          arr[b + 4] = sy
          arr[b + 5] = sz - streakLen
        }
        streakAttr.needsUpdate = true

        const scrollAngle = smoothScroll * Math.PI * 3
        gates.forEach((g, idx) => {
          g.rotation.z = (idx % 2 === 0 ? 1 : -1) * (t * 0.08 + scrollAngle * 0.18) + (idx % 2) * (Math.PI / 8)
        })

        assemblies.forEach((a) => {
          a.group.position.y = a.baseY + Math.sin(t * 1.2 + a.phase) * 0.22
          a.shell.rotation.y = a.side * (t * 0.32 + scrollAngle * 0.45) + a.phase
          a.shell.rotation.x = t * 0.18 + scrollAngle * 0.25
          a.crystalSolid.rotation.y = -a.side * (t * 0.55 + scrollAngle * 0.65)
          a.crystalSolid.rotation.z = t * 0.26
          a.coreWire.rotation.copy(a.crystalSolid.rotation)
          a.ringA.rotation.z = scrollAngle * 0.8 + t * 0.4
          a.ringB.rotation.x = -scrollAngle * 0.6 - t * 0.3
        })

        syncColorsAndRender()
      }
      tick()
    }

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      gateGeo.dispose()
      gateInnerGeo.dispose()
      gateMats.forEach((m) => m.dispose())
      shellGeo.dispose()
      shellEdges.dispose()
      crystalGeo.dispose()
      crystalEdges.dispose()
      ringGeo.dispose()
      streakGeo.dispose()
      streakMat.dispose()
      assemblies.forEach((a) => {
        a.matA.dispose()
        a.matB.dispose()
        a.solidMat.dispose()
        a.ringMatA.dispose()
        a.ringMatB.dispose()
      })
      renderer?.dispose()
      if (renderer && host.contains(renderer.domElement)) {
        host.removeChild(renderer.domElement)
      }
    }
  }, [])

  const getNodeClasses = () => {
    switch (colorScheme) {
      case 'solar':
        return {
          node1: isLight ? 'bg-amber-400/[0.14]' : 'bg-amber-500/[0.10]',
          node2: isLight ? 'bg-rose-400/[0.12]' : 'bg-rose-600/[0.08]',
          node3: isLight ? 'bg-orange-300/[0.13]' : 'bg-orange-500/[0.08]',
        }
      case 'aurora':
        return {
          node1: isLight ? 'bg-emerald-400/[0.14]' : 'bg-emerald-500/[0.10]',
          node2: isLight ? 'bg-cyan-400/[0.14]' : 'bg-cyan-500/[0.10]',
          node3: isLight ? 'bg-teal-300/[0.12]' : 'bg-teal-500/[0.08]',
        }
      case 'violet':
        return {
          node1: isLight ? 'bg-purple-400/[0.14]' : 'bg-purple-600/[0.10]',
          node2: isLight ? 'bg-pink-400/[0.12]' : 'bg-pink-600/[0.08]',
          node3: isLight ? 'bg-indigo-300/[0.12]' : 'bg-indigo-500/[0.08]',
        }
      case 'chromatic':
      default:
        return {
          node1: isLight ? 'bg-cyan-400/[0.14]' : 'bg-cyan-500/[0.09]',
          node2: isLight ? 'bg-indigo-400/[0.12]' : 'bg-indigo-600/[0.10]',
          node3: isLight ? 'bg-emerald-400/[0.12]' : 'bg-emerald-500/[0.07]',
        }
    }
  }

  const nodes = getNodeClasses()

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden transition-colors duration-700"
      aria-hidden="true"
    >
      <div
        className={`animate-flow-1 absolute -top-[15%] left-[10%] h-[50vw] w-[50vw] max-h-[640px] max-w-[640px] rounded-full blur-[150px] transition-colors duration-700 ${nodes.node1}`}
      />
      <div
        className={`animate-flow-2 absolute top-[35%] -right-[10%] h-[55vw] w-[55vw] max-h-[680px] max-w-[680px] rounded-full blur-[160px] transition-colors duration-700 ${nodes.node2}`}
      />
      <div
        className={`animate-flow-3 absolute -bottom-[20%] left-[25%] h-[48vw] w-[48vw] max-h-[600px] max-w-[600px] rounded-full blur-[150px] transition-colors duration-700 ${nodes.node3}`}
      />

      <div ref={canvasHostRef} className="absolute inset-0" />

      <div
        className={`absolute inset-0 transition-colors duration-700 ${
          isLight ? 'bg-slate-50/42' : 'bg-[#06080e]/32'
        }`}
      />
    </div>
  )
}
