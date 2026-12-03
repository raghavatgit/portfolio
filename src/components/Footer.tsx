import { ArrowUp } from 'lucide-react'

export function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <footer className="mx-auto max-w-7xl border-t border-slate-200 px-4 py-12 transition-colors dark:border-white/[0.06] sm:px-8 lg:pr-20 xl:px-8">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <span className="select-none font-brush text-3xl text-flow-chromatic drop-shadow-[0_2px_10px_rgba(0,240,255,0.2)]">
            raghavgoyal.
          </span>
          <span className="text-slate-300 dark:text-white/20">/</span>
          <span>2026 · Delhi</span>
        </div>

        <button
          type="button"
          onClick={scrollToTop}
          className="flex items-center gap-1.5 text-[11px] text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          title="Scroll to top"
        >
          <span>Top</span>
          <ArrowUp className="h-3 w-3 text-cyan-600 dark:text-cyan-400" />
        </button>
      </div>
    </footer>
  )
}
