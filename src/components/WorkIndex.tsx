import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { ArrowUpRight, ChevronLeft, ChevronRight, Plus, RotateCw } from 'lucide-react'
import { SectionHeader } from '@/components/SectionHeader'
import { ExtrudedSlab, SpatialSection } from '@/components/SpatialSection'
import { useMascot } from '@/context/MascotContext'
import { SKILLS, WORKS, type Work } from '@/data/profile'
import { sfx } from '@/utils/sfx'

const SKILL_LABEL = Object.fromEntries(SKILLS.map((s) => [s.id, s.label]))

function goTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Sharply detailed 3D axonometric CAD schematic plate for code-first systems builds. */
function Plate({ work, index }: { work: Work; index: number }) {
  return (
    <svg viewBox="0 0 280 180" className="h-full w-full" aria-hidden="true">
      <defs>
        <pattern id={`g-${work.id}`} width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M14 0H0V14" fill="none" stroke={work.color} strokeOpacity="0.14" strokeWidth="0.5" />
        </pattern>
        <linearGradient id={`top-${work.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={work.color} stopOpacity="0.52" />
          <stop offset="1" stopColor={work.color} stopOpacity="0.14" />
        </linearGradient>
        <linearGradient id={`left-${work.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={work.color} stopOpacity="0.28" />
          <stop offset="1" stopColor="#05070d" stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id={`glow-${work.id}`} cx="50%" cy="48%" r="52%">
          <stop offset="0" stopColor={work.color} stopOpacity="0.28" />
          <stop offset="1" stopColor={work.color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="280" height="180" fill="#05070d" />
      <rect width="280" height="180" fill={`url(#g-${work.id})`} />
      <rect width="280" height="180" fill={`url(#glow-${work.id})`} />

      {/* Perspective horizon & floor vectors */}
      <path
        d="M0 132 H280 M20 174 L112 132 M260 174 L168 132 M75 174 L128 132 M205 174 L152 132"
        stroke={work.color}
        strokeOpacity="0.25"
        strokeWidth="0.65"
      />

      {/* Orbital calibration ring */}
      <ellipse
        cx="140"
        cy="86"
        rx="68"
        ry="24"
        fill="none"
        stroke={work.color}
        strokeOpacity="0.38"
        strokeDasharray="3 3"
        strokeWidth="0.8"
      />

      {/* Shaded 3D isometric monolith */}
      <polygon points="140,28 184,52 140,76 96,52" fill={`url(#top-${work.id})`} stroke={work.color} strokeWidth="1" />
      <polygon points="96,52 140,76 140,124 96,100" fill={`url(#left-${work.id})`} stroke={work.color} strokeOpacity="0.8" strokeWidth="0.9" />
      <polygon points="184,52 140,76 140,124 184,100" fill={work.color} fillOpacity="0.09" stroke={work.color} strokeOpacity="0.8" strokeWidth="0.9" />

      {/* Inner suspended 3D core */}
      <polygon
        points="140,48 160,59 160,82 140,93 120,82 120,59"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.65"
        strokeWidth="0.85"
      />
      <circle cx="140" cy="70" r="2.6" fill="#ffffff" />

      {/* Corner registration ticks */}
      <path d="M12 18V12H18 M268 18V12H262 M12 162V168H18 M268 162V168H262" fill="none" stroke={work.color} strokeOpacity="0.55" strokeWidth="1" />
      <text x="16" y="25" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill={work.color} opacity="0.85">
        {String(index + 1).padStart(2, '0')}
      </text>
      <text x="16" y="160" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#cbd5e1" letterSpacing="1.4">
        {work.kind.toUpperCase()}
      </text>
    </svg>
  )
}

function SlabBackSpec({ work, onOpenLab }: { work: Work; onOpenLab: (lab: string) => void }) {
  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#070a13] p-4 text-left text-slate-200">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-display text-sm font-bold text-white">{work.title}</span>
          <span className="font-mono text-[9px] uppercase tracking-wider" style={{ color: work.color }}>
            {work.kind}
          </span>
        </div>
        <ul className="mt-2.5 space-y-1">
          {work.facts.map((f) => (
            <li key={f} className="border-l pl-2 font-mono text-[10px] text-slate-300" style={{ borderColor: work.color }}>
              {f}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center justify-between border-t border-white/10 pt-2 font-mono text-[10px]">
        <span className="truncate pr-2 text-slate-400">
          {work.skills.slice(0, 3).map((s) => SKILL_LABEL[s]).join(' · ')}
        </span>
        <div className="flex shrink-0 items-center gap-3" onClick={(e) => e.stopPropagation()}>
          {work.repo && (
            <a
              href={work.repo}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-300 hover:underline"
            >
              Code
            </a>
          )}
          {work.live && (
            <a
              href={work.live}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-300 hover:underline"
            >
              Live
            </a>
          )}
          {work.lab && (
            <button
              type="button"
              onClick={() => onOpenLab(work.lab!)}
              className="text-amber-300 hover:underline"
            >
              3D Lab
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function PreviewFace({
  work,
  index,
  flipped = false,
  showFlipHint = false,
  onOpenLab,
}: {
  work: Work
  index: number
  flipped?: boolean
  showFlipHint?: boolean
  onOpenLab?: (lab: string) => void
}) {
  return (
    <ExtrudedSlab
      accentColor={work.color}
      depth={11}
      flipped={flipped}
      backFace={onOpenLab ? <SlabBackSpec work={work} onOpenLab={onOpenLab} /> : undefined}
      className="h-full w-full"
    >
      <div
        className="preserve-3d relative h-full w-full overflow-hidden border border-white/25 bg-[#05070d]"
        style={{ boxShadow: `0 22px 44px -14px rgba(0,0,0,0.65), 0 0 22px -6px ${work.color}38` }}
      >
        {work.image ? (
          <img src={work.image} alt="" className="h-full w-full object-cover" />
        ) : (
          <Plate work={work} index={index} />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-3 pt-8">
          <div className="font-display text-sm font-bold text-white">{work.title}</div>
        </div>
        <div
          className="pointer-events-none absolute right-2.5 top-2.5 flex items-center gap-1.5 border border-white/25 bg-black/70 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-200 backdrop-blur-sm"
          style={{ transform: 'translateZ(18px)' }}
        >
          {showFlipHint && <RotateCw className="h-2.5 w-2.5 text-cyan-300" />}
          <span>{showFlipHint ? 'Flip' : work.year}</span>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1" style={{ backgroundColor: work.color }} />
      </div>
    </ExtrudedSlab>
  )
}

/** 6. 3D Product Flip + pointer-tilt slab inside an expanded row. */
function InlineWorkSlab({
  work,
  index,
  onOpenLab,
}: {
  work: Work
  index: number
  onOpenLab: (lab: string) => void
}) {
  const [flipped, setFlipped] = useState(false)
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const rotY = useSpring(useTransform(px, [-0.5, 0.5], [-12, 12]), { stiffness: 180, damping: 20 })
  const rotX = useSpring(useTransform(py, [-0.5, 0.5], [10, -10]), { stiffness: 180, damping: 20 })

  return (
    <div
      className="perspective-stage py-2 pr-3"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        px.set((e.clientX - r.left) / r.width - 0.5)
        py.set((e.clientY - r.top) / r.height - 0.5)
      }}
      onMouseLeave={() => {
        px.set(0)
        py.set(0)
      }}
    >
      <motion.div
        role="button"
        tabIndex={0}
        aria-label={`Flip ${work.title} 3D card`}
        onClick={() => {
          sfx.playSnap(1850)
          setFlipped((f) => !f)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            sfx.playSnap(1850)
            setFlipped((f) => !f)
          }
        }}
        style={{ rotateX: rotX, rotateY: rotY, transformStyle: 'preserve-3d' }}
        className="h-44 w-full max-w-[300px] cursor-pointer focus-visible:outline-1 focus-visible:outline-cyan-400"
      >
        <PreviewFace work={work} index={index} flipped={flipped} showFlipHint onOpenLab={onOpenLab} />
      </motion.div>
    </div>
  )
}

/**
 * 9. 3D Cylinder Carousel + 6. 3D Product Flip:
 * Places all 10 projects radially around a draggable, momentum-spinning 3D cylinder.
 */
function CylinderCarousel({
  activeIdx,
  onSelect,
  onOpenLab,
}: {
  activeIdx: number
  onSelect: (idx: number) => void
  onOpenLab: (lab: string) => void
}) {
  const reduce = useReducedMotion()
  const [autoOrbit, setAutoOrbit] = useState(true)
  const [flippedId, setFlippedId] = useState<string | null>(null)
  const [radius, setRadius] = useState(390)

  const angleRef = useRef(-activeIdx * (360 / WORKS.length))
  const velRef = useRef(0)
  const draggingRef = useRef(false)
  const movedRef = useRef(false)
  const lastXRef = useRef(0)
  const ringRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const syncRadius = () =>
      setRadius(window.innerWidth < 420 ? 215 : window.innerWidth < 640 ? 255 : 395)
    syncRadius()
    window.addEventListener('resize', syncRadius)
    return () => window.removeEventListener('resize', syncRadius)
  }, [])

  // Snap target angle when user clicks a specific project from index or arrows
  const targetAngleRef = useRef<number | null>(null)
  useEffect(() => {
    const step = 360 / WORKS.length
    const desired = -activeIdx * step
    // Shortest angular delta
    const diff = ((((desired - angleRef.current) % 360) + 540) % 360) - 180
    targetAngleRef.current = angleRef.current + diff
  }, [activeIdx])

  useEffect(() => {
    if (reduce) {
      if (ringRef.current) {
        ringRef.current.style.transform = `translateZ(${-radius}px) rotateY(${-activeIdx * (360 / WORKS.length)}deg)`
      }
      return
    }

    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (!draggingRef.current) {
        if (targetAngleRef.current !== null) {
          const delta = targetAngleRef.current - angleRef.current
          angleRef.current += delta * 0.12
          if (Math.abs(delta) < 0.15) targetAngleRef.current = null
        } else {
          angleRef.current += velRef.current + (autoOrbit && !flippedId ? -0.11 : 0)
          velRef.current *= 0.94
        }
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translateZ(${-radius}px) rotateY(${angleRef.current.toFixed(2)}deg)`
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [autoOrbit, flippedId, radius, reduce, activeIdx])

  const stepBy = (dir: -1 | 1) => {
    sfx.playSnap(1800)
    setFlippedId(null)
    const next = (activeIdx + dir + WORKS.length) % WORKS.length
    onSelect(next)
  }

  return (
    <div className="mb-14 border-y border-slate-200 py-8 dark:border-white/[0.08]">
      <div
        className="relative h-[230px] w-full cursor-grab select-none overflow-hidden active:cursor-grabbing sm:h-[250px]"
        style={{ perspective: '1350px' }}
        onPointerDown={(e) => {
          draggingRef.current = true
          movedRef.current = false
          targetAngleRef.current = null
          lastXRef.current = e.clientX
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return
          const dx = e.clientX - lastXRef.current
          if (Math.abs(dx) > 3) movedRef.current = true
          velRef.current = dx * 0.24
          angleRef.current += velRef.current
          lastXRef.current = e.clientX
        }}
        onPointerUp={() => {
          draggingRef.current = false
        }}
        onPointerLeave={() => {
          draggingRef.current = false
        }}
      >
        <div className="preserve-3d absolute inset-0 flex items-center justify-center">
          <div ref={ringRef} className="preserve-3d relative h-[138px] w-[206px] sm:h-[172px] sm:w-[258px]">
            {WORKS.map((w, i) => {
              const theta = i * (360 / WORKS.length)
              const isFlipped = flippedId === w.id
              return (
                <div
                  key={w.id}
                  onClick={() => {
                    if (movedRef.current) return
                    sfx.playSnap(1900)
                    onSelect(i)
                    setFlippedId((prev) => (prev === w.id ? null : w.id))
                  }}
                  className="preserve-3d absolute inset-0 cursor-pointer"
                  style={{
                    transform: `rotateY(${theta}deg) translateZ(${radius}px)`,
                  }}
                >
                  <PreviewFace
                    work={w}
                    index={i}
                    flipped={isFlipped}
                    showFlipHint
                    onOpenLab={onOpenLab}
                  />
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Minimal Cylinder Controls (includes WCAG 2.2.2 Pause/Orbit control) */}
      <div className="mt-4 flex items-center justify-between font-mono text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => stepBy(-1)}
            aria-label="Previous project"
            className="border border-slate-300 p-1 text-slate-700 transition-colors hover:border-cyan-500 hover:text-cyan-600 dark:border-white/15 dark:text-slate-300 dark:hover:text-cyan-300"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepBy(1)}
            aria-label="Next project"
            className="border border-slate-300 p-1 text-slate-700 transition-colors hover:border-cyan-500 hover:text-cyan-600 dark:border-white/15 dark:text-slate-300 dark:hover:text-cyan-300"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.playTick(1800)
              setAutoOrbit((o) => !o)
            }}
            className="border-b border-slate-300 pb-0.5 text-slate-700 transition-colors hover:border-cyan-500 hover:text-cyan-600 dark:border-white/20 dark:text-slate-300 dark:hover:text-cyan-300"
          >
            {autoOrbit ? 'Pause' : 'Orbit'}
          </button>
        </div>

        <span>Drag cylinder · Click slab to flip 180°</span>
      </div>
    </div>
  )
}

export function WorkIndex() {
  const [open, setOpen] = useState<string | null>('streamshield')
  const [cylinderIdx, setCylinderIdx] = useState(0)
  const [hover, setHover] = useState<{ work: Work; index: number } | null>(null)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [mounted, setMounted] = useState(false)
  const { setHighlightedBrickIndex } = useMascot()
  const resetTimer = useRef<number>(0)

  useEffect(() => {
    setMounted(true)
  }, [])

  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const vx = useMotionValue(0)
  const vy = useMotionValue(0)

  const sx = useSpring(mx, { stiffness: 220, damping: 24, mass: 0.5 })
  const sy = useSpring(my, { stiffness: 220, damping: 24, mass: 0.5 })
  const sRotY = useSpring(vx, { stiffness: 260, damping: 22 })
  const sRotX = useSpring(vy, { stiffness: 260, damping: 22 })

  const openLab = (lab: string) => {
    window.dispatchEvent(new CustomEvent('lab:open', { detail: lab }))
    goTo('sandbox')
  }

  return (
    <SpatialSection id="projects" index="01 / 05">
      <SectionHeader
        eyebrow="01 / Work"
        lead="Selected"
        accent="Builds"
        right={<span>{String(WORKS.length).padStart(2, '0')} / 2026</span>}
      />

      {/* 9. 3D Cylinder Carousel + 6. 3D Product Flip */}
      <CylinderCarousel
        activeIdx={cylinderIdx}
        onSelect={(idx) => {
          setCylinderIdx(idx)
          setOpen(WORKS[idx].id)
          setHighlightedBrickIndex(WORKS[idx].brick)
        }}
        onOpenLab={openLab}
      />

      <div
        onMouseMove={(e) => {
          mx.set(e.clientX + 36)
          my.set(e.clientY - 98)
          const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v))
          vx.set(clamp(e.movementX * 1.1, 24))
          vy.set(clamp(-e.movementY * 1.1, 20))
          window.clearTimeout(resetTimer.current)
          resetTimer.current = window.setTimeout(() => {
            vx.set(0)
            vy.set(0)
          }, 90)
        }}
        onMouseLeave={() => {
          setHover(null)
          setHoverIdx(null)
          setHighlightedBrickIndex(null)
          vx.set(0)
          vy.set(0)
        }}
        className="preserve-3d"
      >
        {WORKS.map((w, i) => {
          const isOpen = open === w.id
          const d = hoverIdx === null ? 99 : Math.abs(hoverIdx - i)
          const rowTransform =
            d === 0
              ? 'translateZ(22px) translateX(6px)'
              : d === 1
                ? `translateZ(9px) translateX(2px) rotateX(${hoverIdx! > i ? 1.5 : -1.5}deg)`
                : 'translateZ(0px)'
          const lit = d === 0 || isOpen
          return (
            <div
              key={w.id}
              className="row-3d border-b border-slate-200 dark:border-white/[0.08]"
              style={{ transform: rowTransform, opacity: hoverIdx === null || d <= 1 || isOpen ? 1 : 0.55 }}
            >
              <button
                type="button"
                onClick={() => {
                  sfx.playSnap(isOpen ? 1450 : 1900)
                  setCylinderIdx(i)
                  setOpen(isOpen ? null : w.id)
                }}
                onMouseEnter={() => {
                  setHover({ work: w, index: i })
                  setHoverIdx(i)
                  setHighlightedBrickIndex(w.brick)
                  sfx.playTick(1950 + i * 65)
                }}
                onMouseLeave={() => setHover(null)}
                aria-expanded={isOpen}
                className="group grid w-full grid-cols-[2.5rem_1fr_auto] items-center gap-4 py-4 text-left md:grid-cols-[3.5rem_1.4fr_1fr_5rem_2rem]"
              >
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="flex items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="row-3d hidden h-2.5 w-2.5 shrink-0 md:block"
                    style={{
                      backgroundColor: lit ? w.color : 'transparent',
                      border: `1px solid ${w.color}`,
                      transform: lit
                        ? 'rotateX(35deg) rotateY(45deg) rotateZ(45deg) scale(1.25)'
                        : 'rotateZ(45deg) scale(0.85)',
                      boxShadow: lit ? `0 0 12px ${w.color}80` : 'none',
                    }}
                  />
                  <span
                    className={`font-display text-2xl font-bold tracking-tight md:text-3xl ${
                      isOpen ? 'text-flow-vibrant' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {w.title}
                  </span>
                </span>
                <span className="hidden font-mono text-xs text-slate-500 dark:text-slate-400 md:block">{w.kind}</span>
                <span className="hidden font-mono text-xs tabular-nums text-slate-400 md:block">{w.year}</span>
                <Plus
                  className={`h-4 w-4 text-slate-400 transition-transform duration-300 group-hover:text-cyan-500 ${
                    isOpen ? 'rotate-45' : ''
                  }`}
                />
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
                    animate={{ height: 'auto', opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
                    exit={{ height: 0, opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
                    transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="grid grid-cols-1 items-start gap-8 pb-9 pl-0 md:grid-cols-12 md:pl-[3.5rem]">
                      <div className="md:col-span-6">
                        <p className="font-serif text-2xl italic leading-snug text-slate-900 dark:text-white sm:text-3xl">
                          {w.line}
                        </p>
                        <ul className="mt-5 space-y-1.5">
                          {w.facts.map((f) => (
                            <li
                              key={f}
                              className="border-l pl-3 text-sm font-light text-slate-600 dark:text-slate-300"
                              style={{ borderColor: w.color }}
                            >
                              {f}
                            </li>
                          ))}
                        </ul>
                        <p className="mt-5 font-mono text-xs text-slate-500 dark:text-slate-400">
                          {w.skills.map((s) => SKILL_LABEL[s]).join('  /  ')}
                        </p>
                        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs">
                          {w.repo && (
                            <a
                              href={w.repo}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 border-b border-slate-400 pb-0.5 text-slate-800 transition-colors hover:border-cyan-500 hover:text-cyan-600 dark:border-white/30 dark:text-white dark:hover:text-cyan-300"
                            >
                              Code <ArrowUpRight className="h-3 w-3" />
                            </a>
                          )}
                          {w.live && (
                            <a
                              href={w.live}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 border-b border-slate-400 pb-0.5 text-slate-800 transition-colors hover:border-cyan-500 hover:text-cyan-600 dark:border-white/30 dark:text-white dark:hover:text-cyan-300"
                            >
                              Live <ArrowUpRight className="h-3 w-3" />
                            </a>
                          )}
                          {w.lab && (
                            <button
                              type="button"
                              onClick={() => openLab(w.lab!)}
                              className="inline-flex items-center gap-1 text-flow-vibrant"
                            >
                              3D Demo <ArrowUpRight className="h-3 w-3 text-cyan-500" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex justify-start md:col-span-6 md:justify-end">
                        <InlineWorkSlab work={w} index={i} onOpenLab={openLab} />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </div>

      {/* Portal-mounted 3D Velocity-Tilted Cursor Preview Slab */}
      {mounted &&
        createPortal(
          <motion.div
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-0 z-[55] hidden h-[170px] w-[262px] md:block"
            style={{
              x: sx,
              y: sy,
              rotateY: sRotY,
              rotateX: sRotX,
              transformPerspective: 850,
              transformStyle: 'preserve-3d',
            }}
          >
            <AnimatePresence mode="wait">
              {hover && (
                <motion.div
                  key={hover.work.id}
                  className="preserve-3d h-full w-full"
                  initial={{ opacity: 0, scale: 0.88, z: -30 }}
                  animate={{ opacity: 1, scale: 1, z: 0 }}
                  exit={{ opacity: 0, scale: 0.9, z: -20 }}
                  transition={{ duration: 0.2 }}
                >
                  <PreviewFace work={hover.work} index={hover.index} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>,
          document.body
        )}
    </SpatialSection>
  )
}
