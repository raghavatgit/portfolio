import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useTheme } from '@/context/ThemeContext'
import { sfx } from '@/utils/sfx'

const VIBRANT_BRICK_COLORS = [
  '#FF1853',
  '#0066FF',
  '#00F5FF',
  '#00FF88',
  '#FFAA00',
  '#9D00FF',
  '#FF007F',
  '#00D4FF',
]

function createBeveledBrickGeometry(w: number, h: number, d: number, radius: number, bevel: number) {
  const iw = w - bevel * 2
  const id = d - bevel * 2
  const ih = h - bevel * 2
  const hw = iw / 2
  const hd = id / 2
  const r = Math.min(radius, hw * 0.4, hd * 0.4)

  const shape = new THREE.Shape()
  shape.moveTo(-hw + r, -hd)
  shape.lineTo(hw - r, -hd)
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r)
  shape.lineTo(hw, hd - r)
  shape.quadraticCurveTo(hw, hd, hw - r, hd)
  shape.lineTo(-hw + r, hd)
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r)
  shape.lineTo(-hw, -hd + r)
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd)

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: ih,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 8,
  })
  geo.rotateX(-Math.PI / 2)
  geo.center()
  geo.computeVertexNormals()
  return geo
}

/**
 * Sharply enhanced 3D Lego Cube featuring:
 * - Precision beveled extruded bricks, recessed rims & dual-gimbal refractive core
 * - #3 Object Click Momentum (physical off-axis torque + flick-drag rotational inertia)
 * - #4 Particle Disintegration (640 brick-mapped voxel sparks that dissolve & reform on command or impact)
 */
export function LegoCube() {
  const mountRef = useRef<HTMLDivElement>(null)
  const isExplodedRef = useRef(false)
  const isDissolvedRef = useRef(false)
  const [dissolvedUi, setDissolvedUi] = useState(false)
  const topTwistRef = useRef(0)
  const targetTopTwistRef = useRef(0)
  const propagateRef = useRef<(idx: number) => void>(() => {})
  const actionsRef = useRef<{
    explode: () => void
    twist: () => void
    wave: () => void
    dissolve: () => void
  }>({
    explode: () => {},
    twist: () => {},
    wave: () => {},
    dissolve: () => {},
  })

  const { colorScheme, theme } = useTheme()
  const colorSchemeRef = useRef(colorScheme)
  colorSchemeRef.current = colorScheme
  const themeRef = useRef(theme)
  themeRef.current = theme

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    const width = container.clientWidth || 500
    const height = container.clientHeight || 520

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100)
    const initDist = width < 420 ? 5.2 : 4.5
    camera.position.set(initDist, 3.8, initDist)
    camera.lookAt(0, 0, 0)

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      return
    }

    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.38
    container.appendChild(renderer.domElement)

    const masterGroup = new THREE.Group()
    scene.add(masterGroup)

    const topLayerGroup = new THREE.Group()
    const bottomLayerGroup = new THREE.Group()
    masterGroup.add(topLayerGroup)
    masterGroup.add(bottomLayerGroup)

    // Multi-point studio lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.85)
    scene.add(ambientLight)

    const keyLight = new THREE.DirectionalLight(0xffffff, 3.6)
    keyLight.position.set(7, 11, 8)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.width = 1024
    keyLight.shadow.mapSize.height = 1024
    keyLight.shadow.bias = -0.0001
    scene.add(keyLight)

    const cyanRim = new THREE.DirectionalLight(0x00f5ff, 3.4)
    cyanRim.position.set(-8, -4, -6)
    scene.add(cyanRim)

    const magentaRim = new THREE.DirectionalLight(0xff007f, 2.9)
    magentaRim.position.set(6, -5, -7)
    scene.add(magentaRim)

    const specularLight = new THREE.PointLight(0xffffff, 2.8, 14)
    specularLight.position.set(0, 6, 0)
    scene.add(specularLight)

    // Enhanced Multi-Gimbal Quantum Core
    const coreGeo = new THREE.IcosahedronGeometry(0.36, 2)
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x00f5ff,
      emissive: 0x00f5ff,
      emissiveIntensity: 1.15,
      roughness: 0.05,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.96,
    })
    const coreMesh = new THREE.Mesh(coreGeo, coreMat)
    masterGroup.add(coreMesh)

    const haloGeo = new THREE.IcosahedronGeometry(0.5, 1)
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    })
    const haloMesh = new THREE.Mesh(haloGeo, haloMat)
    coreMesh.add(haloMesh)

    const gimbalGeo = new THREE.TorusGeometry(0.64, 0.014, 12, 56)
    const gimbalMatA = new THREE.MeshBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.65 })
    const gimbalMatB = new THREE.MeshBasicMaterial({ color: 0xff007f, transparent: true, opacity: 0.55 })
    const gimbalA = new THREE.Mesh(gimbalGeo, gimbalMatA)
    const gimbalB = new THREE.Mesh(gimbalGeo, gimbalMatB)
    gimbalB.rotation.x = Math.PI / 2
    masterGroup.add(gimbalA, gimbalB)

    // Ambient orbital sparks
    const sparkCount = 150
    const sparkGeo = new THREE.BufferGeometry()
    const sparkPos = new Float32Array(sparkCount * 3)
    const sparkColors = new Float32Array(sparkCount * 3)
    const pColor1 = new THREE.Color('#00F5FF')
    const pColor2 = new THREE.Color('#FF007F')
    for (let i = 0; i < sparkCount * 3; i += 3) {
      const r = 0.8 + Math.random() * 1.9
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(Math.random() * 2 - 1)
      sparkPos[i] = r * Math.sin(phi) * Math.cos(theta)
      sparkPos[i + 1] = r * Math.sin(phi) * Math.sin(theta)
      sparkPos[i + 2] = r * Math.cos(phi)
      const mixed = pColor1.clone().lerp(pColor2, Math.random())
      sparkColors[i] = mixed.r
      sparkColors[i + 1] = mixed.g
      sparkColors[i + 2] = mixed.b
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3))
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3))
    const sparkMat = new THREE.PointsMaterial({
      size: 0.042,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    })
    const particleCloud = new THREE.Points(sparkGeo, sparkMat)
    masterGroup.add(particleCloud)

    // Precision stage pedestal
    const stageGroup = new THREE.Group()
    stageGroup.position.y = -2.05
    scene.add(stageGroup)

    const outerRingGeo = new THREE.RingGeometry(2.15, 2.18, 64)
    outerRingGeo.rotateX(-Math.PI / 2)
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    })
    stageGroup.add(new THREE.Mesh(outerRingGeo, outerRingMat))

    const innerRingGeo = new THREE.RingGeometry(1.38, 1.4, 48)
    innerRingGeo.rotateX(-Math.PI / 2)
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xff007f,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    })
    stageGroup.add(new THREE.Mesh(innerRingGeo, innerRingMat))

    const crosshairPts: number[] = []
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const inner = i % 3 === 0 ? 1.32 : 1.85
      crosshairPts.push(Math.cos(a) * inner, 0, Math.sin(a) * inner, Math.cos(a) * 2.34, 0, Math.sin(a) * 2.34)
    }
    const stageTicksGeo = new THREE.BufferGeometry()
    stageTicksGeo.setAttribute('position', new THREE.Float32BufferAttribute(crosshairPts, 3))
    const stageTicksMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.24 })
    stageGroup.add(new THREE.LineSegments(stageTicksGeo, stageTicksMat))

    // Sharply enhanced Beveled Lego Brick Geometries
    const brickSize = 0.94
    const brickHeight = 0.76
    const studRadius = 0.148
    const studHeight = 0.145
    const tubeRadius = 0.22
    const tubeHeight = 0.13

    const boxGeo = createBeveledBrickGeometry(brickSize, brickHeight, brickSize, 0.06, 0.036)
    const boxEdgesGeo = new THREE.EdgesGeometry(boxGeo, 32)
    const studGeo = new THREE.CylinderGeometry(studRadius * 0.95, studRadius, studHeight, 32)
    const studRingGeo = new THREE.TorusGeometry(studRadius * 0.7, 0.02, 12, 28)
    const tubeGeo = new THREE.CylinderGeometry(tubeRadius, tubeRadius, tubeHeight, 28, 1, true)

    const brickGroups: THREE.Group[] = []
    const brickMaterials: THREE.MeshPhysicalMaterial[] = []
    const edgeMaterials: THREE.LineBasicMaterial[] = []

    const positions = [
      { x: -0.5, y: 0.43, z: 0.5, isTop: true },
      { x: 0.5, y: 0.43, z: 0.5, isTop: true },
      { x: -0.5, y: 0.43, z: -0.5, isTop: true },
      { x: 0.5, y: 0.43, z: -0.5, isTop: true },
      { x: -0.5, y: -0.43, z: 0.5, isTop: false },
      { x: 0.5, y: -0.43, z: 0.5, isTop: false },
      { x: -0.5, y: -0.43, z: -0.5, isTop: false },
      { x: 0.5, y: -0.43, z: -0.5, isTop: false },
    ]

    positions.forEach((pos, idx) => {
      const bGroup = new THREE.Group()
      bGroup.position.set(pos.x, pos.y, pos.z)
      bGroup.userData = {
        index: idx,
        isTop: pos.isTop,
        basePos: new THREE.Vector3(pos.x, pos.y, pos.z),
        explodeDir: new THREE.Vector3(
          pos.x > 0 ? 0.95 : -0.95,
          pos.y > 0 ? 0.85 : -0.85,
          pos.z > 0 ? 0.95 : -0.95
        ),
        elasticOffset: new THREE.Vector3(0, 0, 0),
        elasticVelocity: new THREE.Vector3(0, 0, 0),
        spinVelocity: 0,
        burstEnergy: 0,
      }

      const baseColor = new THREE.Color(VIBRANT_BRICK_COLORS[idx])
      const mat = new THREE.MeshPhysicalMaterial({
        color: baseColor,
        roughness: 0.06,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        reflectivity: 1.0,
        emissive: baseColor,
        emissiveIntensity: 0.14,
      })
      brickMaterials.push(mat)

      const body = new THREE.Mesh(boxGeo, mat)
      body.castShadow = true
      body.receiveShadow = true
      bGroup.add(body)

      const edgeMat = new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.18,
      })
      edgeMaterials.push(edgeMat)
      bGroup.add(new THREE.LineSegments(boxEdgesGeo, edgeMat))

      const studOffset = 0.235
      const studs = [
        [-studOffset, studOffset],
        [studOffset, studOffset],
        [-studOffset, -studOffset],
        [studOffset, -studOffset],
      ]

      studs.forEach(([sx, sz]) => {
        const stud = new THREE.Mesh(studGeo, mat)
        stud.position.set(sx, brickHeight / 2 + studHeight / 2 - 0.01, sz)
        stud.castShadow = true
        stud.receiveShadow = true
        bGroup.add(stud)

        const studRing = new THREE.Mesh(studRingGeo, mat)
        studRing.rotation.x = Math.PI / 2
        studRing.position.set(sx, brickHeight / 2 + studHeight - 0.005, sz)
        bGroup.add(studRing)
      })

      const underTube = new THREE.Mesh(tubeGeo, mat)
      underTube.position.set(0, -brickHeight / 2 + tubeHeight / 2, 0)
      bGroup.add(underTube)

      if (pos.isTop) topLayerGroup.add(bGroup)
      else bottomLayerGroup.add(bGroup)

      brickGroups.push(bGroup)
    })

    // #4 Particle Disintegration System: 640 voxel sparks mapped onto the 8 bricks (80 per brick)
    const perBrickVoxels = 80
    const totalVoxels = 8 * perBrickVoxels
    const voxelLocalOffsets = new Float32Array(totalVoxels * 3)
    const voxelSwirlSeeds = new Float32Array(totalVoxels * 3)
    const voxelPositions = new Float32Array(totalVoxels * 3)
    const voxelColors = new Float32Array(totalVoxels * 3)

    for (let bIdx = 0; bIdx < 8; bIdx++) {
      const col = new THREE.Color(VIBRANT_BRICK_COLORS[bIdx])
      for (let k = 0; k < perBrickVoxels; k++) {
        const p = (bIdx * perBrickVoxels + k) * 3
        voxelLocalOffsets[p] = (Math.random() - 0.5) * brickSize
        voxelLocalOffsets[p + 1] = (Math.random() - 0.5) * brickHeight
        voxelLocalOffsets[p + 2] = (Math.random() - 0.5) * brickSize

        const rad = 1.15 + Math.random() * 1.45
        const ang = Math.random() * Math.PI * 2
        const elev = (Math.random() - 0.5) * 2.2
        voxelSwirlSeeds[p] = rad
        voxelSwirlSeeds[p + 1] = ang
        voxelSwirlSeeds[p + 2] = elev

        voxelColors[p] = col.r
        voxelColors[p + 1] = col.g
        voxelColors[p + 2] = col.b
      }
    }

    const voxelGeo = new THREE.BufferGeometry()
    const voxelPosAttr = new THREE.BufferAttribute(voxelPositions, 3)
    voxelGeo.setAttribute('position', voxelPosAttr)
    voxelGeo.setAttribute('color', new THREE.BufferAttribute(voxelColors, 3))
    const voxelMat = new THREE.PointsMaterial({
      size: 0.068,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    })
    const voxelSystem = new THREE.Points(voxelGeo, voxelMat)
    masterGroup.add(voxelSystem)

    // Laser core lines
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    })
    const linePositions = new Float32Array(8 * 2 * 3)
    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3))
    const lineSegments = new THREE.LineSegments(lineGeo, lineMat)
    masterGroup.add(lineSegments)

    // Raycaster & #3 Object Click Momentum State
    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2(-100, -100)

    let isDragging = false
    let prevMouseX = 0
    let prevMouseY = 0
    let rotX = 0.1
    let rotY = 0.1
    let angVelX = 0
    let angVelY = 0.008
    let lastHoveredIdx: number | null = null
    let dissolveMix = 0

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

      if (isDragging) {
        const deltaX = e.clientX - prevMouseX
        const deltaY = e.clientY - prevMouseY
        angVelY = deltaX * 0.0085
        angVelX = deltaY * 0.0085
        rotY += angVelY
        rotX = THREE.MathUtils.clamp(rotX + angVelX, -1.2, 1.2)
        prevMouseX = e.clientX
        prevMouseY = e.clientY
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true
      prevMouseX = e.clientX
      prevMouseY = e.clientY
    }

    const onPointerUp = () => {
      isDragging = false
    }

    const neighborsOf = (idx: number) => {
      const a = brickGroups[idx].userData.basePos as THREE.Vector3
      return brickGroups.filter((g, j) => {
        if (j === idx) return false
        const b = g.userData.basePos as THREE.Vector3
        const diff =
          Number(Math.sign(a.x) !== Math.sign(b.x)) +
          Number(Math.sign(a.y) !== Math.sign(b.y)) +
          Number(Math.sign(a.z) !== Math.sign(b.z))
        return diff === 1
      })
    }

    const timers: number[] = []
    const kick = (g: THREE.Group, s: number) => {
      g.userData.elasticVelocity.add((g.userData.explodeDir as THREE.Vector3).clone().multiplyScalar(s))
    }

    propagateRef.current = (idx: number) => {
      neighborsOf(idx).forEach((g) => timers.push(window.setTimeout(() => kick(g, 0.2), 38)))
    }

    // #3 Object Click Momentum + Local Voxel Burst on Direct Brick Hit
    const onClick = () => {
      if (isDissolvedRef.current) {
        isDissolvedRef.current = false
        setDissolvedUi(false)
        sfx.playExplode(false)
        angVelY += 0.14
        return
      }

      raycaster.setFromCamera(mouse, camera)
      const allMeshes: THREE.Object3D[] = []
      brickGroups.forEach((g) => allMeshes.push(...g.children))
      const intersects = raycaster.intersectObjects(allMeshes)

      if (intersects.length > 0) {
        const hitGroup = intersects[0].object.parent as THREE.Group
        if (hitGroup && typeof hitGroup.userData.index === 'number') {
          const idx = hitGroup.userData.index
          const base = hitGroup.userData.basePos as THREE.Vector3
          kick(hitGroup, 0.5)
          hitGroup.userData.spinVelocity = 0.48
          hitGroup.userData.burstEnergy = 1.0
          // Transfer physical off-axis torque momentum to whole cube
          angVelY += (base.x * 0.08 + base.z * 0.05)
          angVelX -= base.y * 0.065
          sfx.playChime(idx)
          propagateRef.current(idx)
        }
      } else {
        sfx.playTick(1500)
      }
    }

    const onDoubleClick = () => {
      isExplodedRef.current = !isExplodedRef.current
      angVelY += isExplodedRef.current ? 0.12 : -0.1
      sfx.playExplode(isExplodedRef.current)
    }

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault()
      targetTopTwistRef.current += Math.PI / 2
      angVelY += 0.06
      sfx.playSnap(1950)
    }

    actionsRef.current = {
      explode: () => {
        isDissolvedRef.current = false
        setDissolvedUi(false)
        isExplodedRef.current = !isExplodedRef.current
        angVelY += 0.11
        sfx.playExplode(isExplodedRef.current)
      },
      twist: () => {
        targetTopTwistRef.current += Math.PI / 2
        angVelY += 0.07
        sfx.playSnap(1950)
      },
      wave: () => {
        isDissolvedRef.current = false
        setDissolvedUi(false)
        angVelY += 0.09
        const order = [0, 1, 3, 2, 6, 7, 5, 4]
        order.forEach((idx, step) => {
          timers.push(
            window.setTimeout(() => {
              kick(brickGroups[idx], 0.36)
              brickGroups[idx].userData.spinVelocity = 0.26
              brickGroups[idx].userData.burstEnergy = 0.65
              sfx.playChime(step)
            }, step * 44)
          )
        })
      },
      dissolve: () => {
        isDissolvedRef.current = !isDissolvedRef.current
        setDissolvedUi(isDissolvedRef.current)
        angVelY += isDissolvedRef.current ? 0.18 : -0.14
        sfx.playExplode(isDissolvedRef.current)
      },
    }

    const dom = renderer.domElement
    dom.addEventListener('pointermove', onPointerMove)
    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)
    dom.addEventListener('click', onClick)
    dom.addEventListener('dblclick', onDoubleClick)
    dom.addEventListener('contextmenu', onContextMenu)

    let frameId: number
    let clockTime = 0
    let scrollFactor = 0
    const tempWorld = new THREE.Vector3()
    const yAxis = new THREE.Vector3(0, 1, 0)

    const animate = () => {
      frameId = requestAnimationFrame(animate)
      clockTime += 0.024

      const rawScroll = Math.min(1, Math.max(0, window.scrollY / 620))
      scrollFactor = THREE.MathUtils.lerp(scrollFactor, rawScroll, 0.085)

      // #3 Coasting Rotational Momentum + Soft Pointer Magnetic Bias
      if (!isDragging) {
        rotY += angVelY
        rotX = THREE.MathUtils.clamp(rotX + angVelX, -0.95, 0.95)
        angVelY *= 0.962
        angVelX *= 0.94
        if (Math.abs(angVelY) < 0.002) {
          angVelY = THREE.MathUtils.lerp(angVelY, 0.0022, 0.03)
        }
        if (mouse.x > -2 && Math.abs(angVelX) < 0.01) {
          rotX = THREE.MathUtils.lerp(rotX, -mouse.y * 0.28, 0.04)
        }
      }

      masterGroup.rotation.x = rotX + scrollFactor * 0.22
      masterGroup.rotation.y = rotY + scrollFactor * 0.85
      camera.position.y = 3.8 + scrollFactor * 0.95
      camera.lookAt(0, -scrollFactor * 0.15, 0)

      topTwistRef.current = THREE.MathUtils.lerp(
        topTwistRef.current,
        targetTopTwistRef.current + scrollFactor * (Math.PI * 0.5),
        0.14
      )
      topLayerGroup.rotation.y = topTwistRef.current

      coreMesh.rotation.y += 0.028
      coreMesh.rotation.x += 0.018
      const corePulse = 1 + Math.sin(clockTime * 2.8) * 0.1 + dissolveMix * 0.35
      coreMesh.scale.setScalar(corePulse)
      haloMesh.rotation.z -= 0.015
      gimbalA.rotation.x = clockTime * 0.55
      gimbalA.rotation.y = clockTime * 0.35
      gimbalB.rotation.y = -clockTime * 0.65
      gimbalB.rotation.z = clockTime * 0.3

      if (colorSchemeRef.current === 'solar') {
        cyanRim.color.setHex(0xffa502)
        magentaRim.color.setHex(0xff4757)
      } else if (colorSchemeRef.current === 'aurora') {
        cyanRim.color.setHex(0x00ff88)
        magentaRim.color.setHex(0x00f5ff)
      } else if (colorSchemeRef.current === 'violet') {
        cyanRim.color.setHex(0xa855f7)
        magentaRim.color.setHex(0xff007f)
      } else {
        cyanRim.color.setHex(0x00f5ff)
        magentaRim.color.setHex(0xff007f)
      }

      gimbalMatA.color.copy(cyanRim.color)
      gimbalMatB.color.copy(magentaRim.color)
      outerRingMat.color.copy(cyanRim.color)
      innerRingMat.color.copy(magentaRim.color)
      outerRingMat.opacity = themeRef.current === 'light' ? 0.34 : 0.24
      innerRingMat.opacity = themeRef.current === 'light' ? 0.26 : 0.18
      stageGroup.rotation.y = rotY * 0.35 + clockTime * 0.04

      particleCloud.rotation.y -= 0.005
      particleCloud.rotation.z += 0.003

      // #4 Particle Disintegration interpolation
      const targetDissolve = isDissolvedRef.current ? 1 : 0
      dissolveMix = THREE.MathUtils.lerp(dissolveMix, targetDissolve, 0.1)

      let currentHoveredIdx: number | null = null
      if (dissolveMix < 0.5) {
        raycaster.setFromCamera(mouse, camera)
        const allMeshes: THREE.Object3D[] = []
        brickGroups.forEach((g) => allMeshes.push(...g.children))
        const intersects = raycaster.intersectObjects(allMeshes)
        if (intersects.length > 0) {
          const hitGroup = intersects[0].object.parent as THREE.Group
          if (hitGroup && typeof hitGroup.userData.index === 'number') {
            currentHoveredIdx = hitGroup.userData.index
          }
        }
      }

      if (currentHoveredIdx !== null && currentHoveredIdx !== lastHoveredIdx) {
        sfx.playTick(1900)
      }
      lastHoveredIdx = currentHoveredIdx

      const isExploded = isExplodedRef.current
      const linePosAttr = lineSegments.geometry.attributes.position as THREE.BufferAttribute
      const vArr = voxelPosAttr.array as Float32Array
      let maxBurst = 0

      brickGroups.forEach((group, idx) => {
        const base = group.userData.basePos as THREE.Vector3
        const explodeDir = group.userData.explodeDir as THREE.Vector3
        const mat = brickMaterials[idx]

        group.userData.burstEnergy *= 0.91
        if (group.userData.burstEnergy > maxBurst) maxBurst = group.userData.burstEnergy

        let target = base.clone()
        if (isExploded) {
          target.add(explodeDir)
          target.y += Math.sin(clockTime * 2.2 + idx) * 0.045
        } else {
          if (scrollFactor > 0.01) {
            target.add(explodeDir.clone().multiplyScalar(scrollFactor * 0.85))
          }
          target.y += Math.sin(clockTime * 1.8 + idx * 0.7) * 0.035
        }

        const hoveredBase =
          currentHoveredIdx !== null ? (brickGroups[currentHoveredIdx].userData.basePos as THREE.Vector3) : null
        const isNeighbor =
          hoveredBase !== null &&
          currentHoveredIdx !== idx &&
          Number(Math.sign(hoveredBase.x) !== Math.sign(base.x)) +
            Number(Math.sign(hoveredBase.y) !== Math.sign(base.y)) +
            Number(Math.sign(hoveredBase.z) !== Math.sign(base.z)) ===
            1

        const solidScale = Math.max(0.001, 1 - dissolveMix * 0.98)
        if (currentHoveredIdx === idx) {
          target.add(explodeDir.clone().multiplyScalar(0.42))
          group.scale.lerp(new THREE.Vector3(1.1 * solidScale, 1.1 * solidScale, 1.1 * solidScale), 0.22)
          mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.58, 0.2)
        } else if (isNeighbor) {
          target.add(explodeDir.clone().multiplyScalar(0.12))
          group.scale.lerp(new THREE.Vector3(1.03 * solidScale, 1.03 * solidScale, 1.03 * solidScale), 0.18)
          mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.26, 0.15)
        } else {
          group.scale.lerp(new THREE.Vector3(solidScale, solidScale, solidScale), 0.2)
          mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.14, 0.1)
        }
        group.visible = dissolveMix < 0.94

        const springForce = group.userData.elasticOffset.clone().multiplyScalar(-0.2)
        group.userData.elasticVelocity.add(springForce)
        group.userData.elasticVelocity.multiplyScalar(0.86)
        group.userData.elasticOffset.add(group.userData.elasticVelocity)

        target.add(group.userData.elasticOffset)
        group.position.lerp(target, 0.14)

        if (group.userData.spinVelocity > 0.001) {
          group.rotation.y += group.userData.spinVelocity
          group.userData.spinVelocity *= 0.92
        } else {
          group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, 0, 0.1)
        }

        tempWorld.copy(group.position)
        if (group.userData.isTop) {
          tempWorld.applyAxisAngle(yAxis, topTwistRef.current)
        }

        if (linePosAttr) {
          linePosAttr.setXYZ(idx * 2, 0, 0, 0)
          linePosAttr.setXYZ(idx * 2 + 1, tempWorld.x, tempWorld.y, tempWorld.z)
        }

        // Update 80 disintegration particles belonging to this brick
        const localMix = Math.max(dissolveMix, group.userData.burstEnergy * 0.55)
        for (let k = 0; k < perBrickVoxels; k++) {
          const p = (idx * perBrickVoxels + k) * 3
          const hx = tempWorld.x + voxelLocalOffsets[p]
          const hy = tempWorld.y + voxelLocalOffsets[p + 1]
          const hz = tempWorld.z + voxelLocalOffsets[p + 2]

          const swirlR = voxelSwirlSeeds[p]
          const swirlAng = voxelSwirlSeeds[p + 1] + clockTime * (0.9 + (k % 5) * 0.18)
          const vx = Math.cos(swirlAng) * swirlR + explodeDir.x * 0.45
          const vy = voxelSwirlSeeds[p + 2] + Math.sin(clockTime * 2 + k) * 0.25
          const vz = Math.sin(swirlAng) * swirlR + explodeDir.z * 0.45

          vArr[p] = hx + (vx - hx) * localMix
          vArr[p + 1] = hy + (vy - hy) * localMix
          vArr[p + 2] = hz + (vz - hz) * localMix
        }
      })

      voxelPosAttr.needsUpdate = true
      voxelMat.opacity = Math.min(0.95, dissolveMix * 0.95 + maxBurst * 0.85)

      const targetLineOpacity = isDissolvedRef.current
        ? 0.25
        : isExploded
          ? 0.55
          : Math.min(0.45, scrollFactor * 0.65)
      lineMat.opacity = THREE.MathUtils.lerp(lineMat.opacity, targetLineOpacity, 0.12)
      linePosAttr.needsUpdate = true

      renderer.render(scene, camera)
    }

    animate()

    const onResize = () => {
      if (!container) return
      const newW = container.clientWidth || 500
      const newH = container.clientHeight || 520
      const camDist = newW < 420 ? 5.2 : 4.5
      camera.position.x = camDist
      camera.position.z = camDist
      camera.aspect = newW / newH
      camera.updateProjectionMatrix()
      renderer.setSize(newW, newH)
    }

    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', onResize)
      dom.removeEventListener('pointermove', onPointerMove)
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      dom.removeEventListener('click', onClick)
      dom.removeEventListener('dblclick', onDoubleClick)
      dom.removeEventListener('contextmenu', onContextMenu)
      timers.forEach((t) => window.clearTimeout(t))
      renderer.dispose()
      boxGeo.dispose()
      boxEdgesGeo.dispose()
      studGeo.dispose()
      studRingGeo.dispose()
      tubeGeo.dispose()
      coreGeo.dispose()
      haloGeo.dispose()
      gimbalGeo.dispose()
      gimbalMatA.dispose()
      gimbalMatB.dispose()
      sparkGeo.dispose()
      sparkMat.dispose()
      voxelGeo.dispose()
      voxelMat.dispose()
      lineGeo.dispose()
      lineMat.dispose()
      outerRingGeo.dispose()
      outerRingMat.dispose()
      innerRingGeo.dispose()
      innerRingMat.dispose()
      stageTicksGeo.dispose()
      stageTicksMat.dispose()
      brickMaterials.forEach((m) => m.dispose())
      edgeMaterials.forEach((m) => m.dispose())
      if (container.contains(dom)) {
        container.removeChild(dom)
      }
    }
  }, [])

  return (
    <div className="relative flex h-[clamp(320px,52dvh,560px)] w-full select-none items-center justify-center overflow-hidden">
      <span aria-hidden="true" className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 border-l border-t border-slate-300 dark:border-white/20" />
      <span aria-hidden="true" className="pointer-events-none absolute right-2 top-2 h-3.5 w-3.5 border-r border-t border-slate-300 dark:border-white/20" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 h-3.5 w-3.5 border-b border-l border-slate-300 dark:border-white/20" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 h-3.5 w-3.5 border-b border-r border-slate-300 dark:border-white/20" />

      <div
        ref={mountRef}
        className="relative z-10 h-full w-full cursor-grab active:cursor-grabbing"
        title="Click: momentum kick · Drag: flick spin · Double-click: open · Right-click: twist"
      />

      {/* Minimal interactive physics bar */}
      <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 select-none items-center gap-3 whitespace-nowrap font-mono text-[11px] text-slate-500 dark:text-slate-400">
        {(
          [
            ['Open', () => actionsRef.current.explode()],
            ['Twist', () => actionsRef.current.twist()],
            ['Wave', () => actionsRef.current.wave()],
            [dissolvedUi ? 'Reform' : 'Dissolve', () => actionsRef.current.dissolve()],
          ] as const
        ).map(([label, run], i, arr) => (
          <span key={label} className="flex items-center gap-3">
            <span
              role="button"
              tabIndex={0}
              onClick={run}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), run())}
              className="cursor-pointer border-b border-transparent pb-px transition-colors hover:border-cyan-500 hover:text-cyan-600 focus-visible:border-cyan-500 focus-visible:outline-none dark:hover:text-cyan-300"
            >
              {label}
            </span>
            {i < arr.length - 1 && <span className="text-slate-300 dark:text-white/20">/</span>}
          </span>
        ))}
      </div>
    </div>
  )
}
