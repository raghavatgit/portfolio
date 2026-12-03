import { useRef, useState } from 'react'
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import { GraduationCap, MapPin, RotateCw } from 'lucide-react'
import { SectionHeader } from '@/components/SectionHeader'
import { ExtrudedSlab, SpatialSection } from '@/components/SpatialSection'
import { PROFILE, SERVICES } from '@/data/profile'
import { sfx } from '@/utils/sfx'

function RigBackSpec() {
  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#070a13] p-6 font-mono text-xs text-slate-200">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <span className="text-cyan-300">STATION / DELHI</span>
          <span className="text-slate-400">28.5355 N, 77.2090 E</span>
        </div>
        <div className="mt-5 space-y-3 text-[11px]">
          <div className="flex justify-between border-b border-white/[0.06] pb-2">
            <span className="text-slate-400">Focus</span>
            <span>Native Systems · 3D Web · Embedded</span>
          </div>
          <div className="flex justify-between border-b border-white/[0.06] pb-2">
            <span className="text-slate-400">Core</span>
            <span>Rust · C# · C++ · TypeScript</span>
          </div>
          <div className="flex justify-between border-b border-white/[0.06] pb-2">
            <span className="text-slate-400">Degree</span>
            <span>B.Tech CS, SAU '29</span>
          </div>
          <div className="flex justify-between pb-1">
            <span className="text-slate-400">Status</span>
            <span className="text-emerald-400">Available</span>
          </div>
        </div>
      </div>
      <div className="text-[10px] uppercase tracking-widest text-slate-500">Click slab to flip back</div>
    </div>
  )
}

export function AboutSection() {
  const photoRef = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [flipped, setFlipped] = useState(false)

  const { scrollYProgress } = useScroll({
    target: photoRef,
    offset: ['start end', 'end start'],
  })
  const scrollPanY = useSpring(useTransform(scrollYProgress, [0, 0.5, 1], [-8, 0, 8]), { stiffness: 120, damping: 22 })
  const scrollLift = useSpring(useTransform(scrollYProgress, [0, 0.5, 1], [18, 0, -18]), { stiffness: 120, damping: 22 })

  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const hoverRotY = useSpring(useTransform(px, [-0.5, 0.5], [-10, 10]), { stiffness: 180, damping: 22 })
  const hoverRotX = useSpring(useTransform(py, [-0.5, 0.5], [10, -10]), { stiffness: 180, damping: 22 })

  return (
    <SpatialSection id="about" index="04 / 05">
      <SectionHeader
        eyebrow="04 / Focus"
        lead="Craft &"
        accent="Approach"
        right={
          <span className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
            {PROFILE.location}
          </span>
        }
      />

      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="space-y-8 lg:col-span-7">
          <h3 className="font-serif text-3xl font-normal italic leading-snug text-slate-900 transition-colors dark:text-white sm:text-4xl">
            Tiny binaries. Zero bloat. Built from scratch.
          </h3>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-slate-200 py-3.5 font-mono text-xs text-slate-700 transition-colors dark:border-white/[0.08] dark:text-slate-300">
            <span className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              {PROFILE.university} '29
            </span>
            <span className="h-3.5 w-px bg-slate-300 dark:bg-white/20" />
            <span>SIH 2026</span>
            <span className="h-3.5 w-px bg-slate-300 dark:bg-white/20" />
            <span className="text-emerald-600 dark:text-emerald-400">Available</span>
          </div>

          <div
            className="perspective-stage preserve-3d divide-y divide-slate-200 dark:divide-white/[0.08]"
            onMouseLeave={() => setHoverIdx(null)}
          >
            {SERVICES.map((s, idx) => {
              const d = hoverIdx === null ? 99 : Math.abs(hoverIdx - idx)
              const wave =
                d === 0
                  ? 'translateZ(18px) translateX(5px)'
                  : d === 1
                    ? 'translateZ(7px) translateX(2px)'
                    : 'translateZ(0px)'
              return (
                <div
                  key={s.n}
                  onMouseEnter={() => {
                    setHoverIdx(idx)
                    sfx.playTick(2050 + idx * 140)
                  }}
                  style={{ transform: wave, opacity: hoverIdx === null || d <= 1 ? 1 : 0.6 }}
                  className="row-3d group grid grid-cols-[2.5rem_1fr] items-baseline gap-4 py-4 md:grid-cols-[2.5rem_9.5rem_1fr]"
                >
                  <span className="font-mono text-xs tabular-nums text-slate-400">{s.n}</span>
                  <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {s.title}
                  </span>
                  <span className="col-start-2 text-sm font-light text-slate-600 dark:text-slate-400 md:col-start-auto">
                    {s.line}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* 8. Clip-Path Reveal + 6. 3D Product Flip Desk Slab */}
        <motion.div
          ref={photoRef}
          initial={reduce ? false : { clipPath: 'inset(100% 0 0 0)', opacity: 0.4 }}
          whileInView={reduce ? undefined : { clipPath: 'inset(0% 0 0 0)', opacity: 1 }}
          viewport={{ once: true, margin: '-10%' }}
          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          className="perspective-stage py-3 pr-4 lg:col-span-5"
        >
          <motion.div
            role="button"
            tabIndex={0}
            aria-label="Flip desk workstation 3D slab"
            onClick={() => {
              sfx.playSnap(1900)
              setFlipped((f) => !f)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                sfx.playSnap(1900)
                setFlipped((f) => !f)
              }
            }}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              px.set((e.clientX - r.left) / r.width - 0.5)
              py.set((e.clientY - r.top) / r.height - 0.5)
            }}
            onMouseLeave={() => {
              px.set(0)
              py.set(0)
            }}
            style={
              reduce
                ? { transformStyle: 'preserve-3d' }
                : {
                    y: scrollLift,
                    rotateX: hoverRotX,
                    rotateY: hoverRotY,
                    transformStyle: 'preserve-3d',
                  }
            }
            className="cursor-pointer focus-visible:outline-1 focus-visible:outline-cyan-400"
          >
            <motion.div style={reduce ? { transformStyle: 'preserve-3d' } : { rotateY: scrollPanY, transformStyle: 'preserve-3d' }}>
              <ExtrudedSlab accentColor="#00F0FF" depth={14} flipped={flipped} backFace={<RigBackSpec />}>
                <div className="group relative border border-slate-200 bg-white/40 shadow-2xl shadow-black/20 dark:border-white/[0.14] dark:bg-black/40 dark:shadow-black/70">
                  <div className="overflow-hidden">
                    <img
                      src="/assets/media/setup.jpg"
                      alt="Raghav's desk setup"
                      className="h-72 w-full object-cover object-center opacity-95 transition-transform duration-700 group-hover:scale-[1.04] dark:opacity-90 sm:h-80"
                      loading="lazy"
                    />
                  </div>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-100/90 via-transparent to-transparent dark:from-[#06080e]" />
                  <div
                    className="pointer-events-none absolute right-3 top-3 flex items-center gap-1.5 border border-white/25 bg-black/65 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-200 backdrop-blur-sm"
                    style={{ transform: 'translateZ(22px)' }}
                  >
                    <RotateCw className="h-2.5 w-2.5 text-cyan-300" />
                    <span>Flip</span>
                  </div>
                  <div
                    className="pointer-events-none absolute bottom-3.5 left-4 right-4 flex items-center justify-between font-mono text-[11px]"
                    style={{ transform: 'translateZ(26px)' }}
                  >
                    <span className="text-slate-900 dark:text-white">Workstation</span>
                    <span className="text-cyan-700 dark:text-cyan-300">28.5355 N, 77.2090 E</span>
                  </div>
                </div>
              </ExtrudedSlab>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </SpatialSection>
  )
}
