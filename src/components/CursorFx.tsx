import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'

/**
 * 1. Liquid Cursor Reveal:
 * - Velocity-deforming liquid metaball lens that stretches along pointer trajectory
 * - Drives CSS @property radial mask spotlight (.liquid-reveal-grid) to uncover an architectural blueprint layer beneath the pointer
 */
export function CursorFx() {
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 })

  const x = useMotionValue(-120)
  const y = useMotionValue(-120)
  const trailX = useSpring(x, { stiffness: 190, damping: 24, mass: 0.55 })
  const trailY = useSpring(y, { stiffness: 190, damping: 24, mass: 0.55 })
  const coreX = useSpring(x, { stiffness: 520, damping: 34, mass: 0.25 })
  const coreY = useSpring(y, { stiffness: 520, damping: 34, mass: 0.25 })

  const stretch = useMotionValue(1)
  const squeeze = useMotionValue(1)
  const angle = useMotionValue(0)
  const smoothStretch = useSpring(stretch, { stiffness: 320, damping: 24 })
  const smoothSqueeze = useSpring(squeeze, { stiffness: 320, damping: 24 })

  const revealHostRef = useRef<HTMLDivElement>(null)
  const [fine, setFine] = useState(false)
  const [active, setActive] = useState(false)
  const activeRef = useRef(false)
  const decayTimer = useRef<number>(0)

  const lensRadius = useTransform(smoothStretch, [1, 1.8], ['42%', '48%'])

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)')
    setFine(mq.matches)
    if (!mq.matches) return

    let prevX = -120
    let prevY = -120

    const move = (e: PointerEvent) => {
      const dx = e.clientX - prevX
      const dy = e.clientY - prevY
      prevX = e.clientX
      prevY = e.clientY

      x.set(e.clientX)
      y.set(e.clientY)

      const speed = Math.min(48, Math.hypot(dx, dy))
      if (speed > 1.5) {
        angle.set((Math.atan2(dy, dx) * 180) / Math.PI)
        stretch.set(1 + speed * 0.016)
        squeeze.set(Math.max(0.68, 1 - speed * 0.007))
      }

      window.clearTimeout(decayTimer.current)
      decayTimer.current = window.setTimeout(() => {
        stretch.set(1)
        squeeze.set(1)
      }, 65)

      const el = e.target as HTMLElement | null
      const hit = !!el?.closest?.('a,button,input,canvas,[role="button"],[data-cursor]')
      if (hit !== activeRef.current) {
        activeRef.current = hit
        setActive(hit)
      }

      const host = revealHostRef.current
      if (host) {
        host.style.setProperty('--mouse-x', `${e.clientX}px`)
        host.style.setProperty('--mouse-y', `${e.clientY}px`)
        host.style.setProperty('--inner-size', hit ? '64px' : '32px')
        host.style.setProperty('--outer-size', hit ? '260px' : '180px')
      }
    }

    const leave = () => {
      const host = revealHostRef.current
      if (host) {
        host.style.setProperty('--inner-size', '0px')
        host.style.setProperty('--outer-size', '0px')
      }
    }

    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('mouseleave', leave)
    return () => {
      window.clearTimeout(decayTimer.current)
      window.removeEventListener('pointermove', move)
      document.removeEventListener('mouseleave', leave)
    }
  }, [x, y, angle, stretch, squeeze])

  return (
    <>
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 right-0 top-0 z-[60] h-[2px] origin-left bg-flow"
        style={{ scaleX: progress }}
      />

      {fine && (
        <>
          {/* Registered @property radial-mask Liquid Cursor Reveal layer */}
          <div
            ref={revealHostRef}
            aria-hidden="true"
            className="liquid-reveal-grid fixed inset-0 z-[2]"
          />

          {/* Liquid velocity-deforming outer meniscus */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-0 z-[60] border border-cyan-500/65 backdrop-invert-[0.06] dark:border-cyan-300/65"
            style={{
              x: trailX,
              y: trailY,
              translateX: '-50%',
              translateY: '-50%',
              rotate: angle,
              scaleX: smoothStretch,
              scaleY: smoothSqueeze,
              borderRadius: active ? '0%' : lensRadius,
            }}
            animate={{
              width: active ? 42 : 26,
              height: active ? 42 : 26,
            }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          />

          {/* Sharp precision center point */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-0 z-[60] h-1.5 w-1.5 bg-cyan-500 dark:bg-cyan-300"
            style={{ x: coreX, y: coreY, translateX: '-50%', translateY: '-50%' }}
            animate={{ scale: active ? 0.5 : 1 }}
          />
        </>
      )}
    </>
  )
}
