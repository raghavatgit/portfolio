import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

interface Props {
  eyebrow: string
  lead: string
  accent: string
  accentClass?: string
  note?: string
  right?: ReactNode
  sub?: string
}

/**
 * 8. Clip-Path Reveal + 10. Agentic Hairline Trace:
 * Unmasks section headlines laterally while drawing the structural datum rule across the grid.
 */
export function SectionHeader({ eyebrow, lead, accent, accentClass = 'text-flow-chromatic', right, sub }: Props) {
  const reduce = useReducedMotion()

  return (
    <div className="relative mb-12 pb-7">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="preserve-3d">
          <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
            {eyebrow}
          </div>
          <motion.h2
            initial={reduce ? false : { clipPath: 'inset(0 100% 0 0)', opacity: 0.4 }}
            whileInView={reduce ? undefined : { clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
            viewport={{ once: true, margin: '-8%' }}
            transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
            style={{ transform: 'translateZ(16px)' }}
            className="flex flex-wrap items-baseline gap-x-3 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            <span>{lead}</span>
            <span className={`pr-1 font-serif text-[1.08em] font-normal italic ${accentClass}`}>{accent}</span>
          </motion.h2>
          {sub && (
            <p className="mt-2.5 max-w-xl text-sm font-light leading-relaxed text-slate-600 dark:text-slate-400">
              {sub}
            </p>
          )}
        </div>
        {right && <div className="font-mono text-xs text-slate-500 dark:text-slate-400">{right}</div>}
      </div>

      {/* Self-drawing architectural baseline */}
      <motion.div
        aria-hidden="true"
        initial={reduce ? false : { scaleX: 0 }}
        whileInView={reduce ? undefined : { scaleX: 1 }}
        viewport={{ once: true, margin: '-6%' }}
        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-x-0 bottom-0 h-px origin-left bg-slate-200 dark:bg-white/[0.09]"
      />
    </div>
  )
}
