import { useRef, type ReactNode } from 'react'
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'

interface SpatialSectionProps {
  id: string
  index?: string
  children: ReactNode
  className?: string
}

/**
 * 5. Genie Scroll Section Stage:
 * Smoothly funnels scaleX, scaleY, rotateX, and Z-depth as sections enter and exit the viewport.
 */
export function SpatialSection({ id, children, className = '' }: SpatialSectionProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: hostRef,
    offset: ['start end', 'end start'],
  })

  const smooth = useSpring(scrollYProgress, { stiffness: 115, damping: 25, mass: 0.48 })

  const rotateX = useTransform(smooth, [0, 0.22, 0.78, 1], [9, 0, 0, -7])
  const translateZ = useTransform(smooth, [0, 0.22, 0.78, 1], [-85, 0, 0, -60])
  const translateY = useTransform(smooth, [0, 0.22, 0.78, 1], [36, 0, 0, -28])
  const scaleX = useTransform(smooth, [0, 0.2, 0.8, 1], [0.92, 1, 1, 0.93])
  const scaleY = useTransform(smooth, [0, 0.2, 0.8, 1], [0.95, 1, 1, 0.96])
  const opacity = useTransform(smooth, [0, 0.14, 0.86, 1], [0.28, 1, 1, 0.36])

  return (
    <section
      ref={hostRef}
      id={id}
      className={`relative mx-auto max-w-7xl scroll-mt-24 px-4 py-24 sm:px-8 lg:pr-20 xl:px-8 ${className}`}
      style={{ perspective: '1600px' }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-14 h-2 w-2 border-l border-t border-slate-300 dark:border-white/20 sm:left-8"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-4 top-14 h-2 w-2 border-r border-t border-slate-300 dark:border-white/20 sm:right-8 lg:right-20 xl:right-8"
      />

      <motion.div
        style={
          reduce
            ? undefined
            : {
                rotateX,
                z: translateZ,
                y: translateY,
                scaleX,
                scaleY,
                opacity,
                transformStyle: 'preserve-3d',
                transformOrigin: 'center top',
              }
        }
      >
        {children}
      </motion.div>
    </section>
  )
}

interface ExtrudedSlabProps {
  children: ReactNode
  backFace?: ReactNode
  flipped?: boolean
  accentColor?: string
  depth?: number
  className?: string
}

/**
 * Physical CSS 3D slab with machined top/bottom/left/right thickness walls and optional 6. 3D Product Flip back face.
 */
export function ExtrudedSlab({
  children,
  backFace,
  flipped = false,
  accentColor = '#00F0FF',
  depth = 12,
  className = '',
}: ExtrudedSlabProps) {
  return (
    <motion.div
      animate={{ rotateY: flipped ? 180 : 0 }}
      transition={{ type: 'spring', stiffness: 210, damping: 24 }}
      className={`preserve-3d relative ${className}`}
    >
      {/* Rear Face (supports 180° 3D Product Flip when backFace is provided) */}
      <div
        className="backface-hidden absolute inset-0 border border-slate-300/40 bg-[#070a14] dark:border-white/15"
        style={{ transform: `translateZ(${-depth}px) rotateY(180deg)` }}
      >
        {backFace}
      </div>

      {/* Top 3D Thickness Wall */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-full origin-bottom opacity-85"
        style={{
          height: `${depth}px`,
          transform: 'rotateX(90deg)',
          background: `linear-gradient(90deg, ${accentColor}88, rgba(30,41,59,0.92))`,
        }}
      />

      {/* Bottom 3D Thickness Wall */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-full origin-top opacity-90"
        style={{
          height: `${depth}px`,
          transform: 'rotateX(-90deg)',
          background: `linear-gradient(90deg, ${accentColor}aa, rgba(15,23,42,0.94))`,
        }}
      />

      {/* Left 3D Thickness Wall */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-full origin-right opacity-80"
        style={{
          width: `${depth}px`,
          transform: 'rotateY(-90deg)',
          background: `linear-gradient(180deg, ${accentColor}77, rgba(15,23,42,0.94))`,
        }}
      />

      {/* Right 3D Thickness Wall */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-full origin-left opacity-85"
        style={{
          width: `${depth}px`,
          transform: 'rotateY(90deg)',
          background: `linear-gradient(180deg, ${accentColor}99, rgba(15,23,42,0.94))`,
        }}
      />

      {/* Front Face */}
      <div className="backface-hidden preserve-3d relative h-full w-full">{children}</div>
    </motion.div>
  )
}
