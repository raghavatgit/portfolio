/** How often to draw: 60 to 90 times a second while something moves, 30 while a place only breathes,
 *  and not at all once nobody has touched it for a while. A fast screen must not make the graphics card run flat out. */
export class Pace {
  private until = 0
  private touched = performance.now()
  idle = false
  constructor() {
    const on = (ms: number, ...names: string[]) => names.forEach((n) => addEventListener(n, () => this.wake(ms), { passive: true, capture: true }))
    on(1200, 'pointermove', 'scroll', 'wheel', 'touchmove', 'resize', 'focus')
    on(4000, 'pointerdown', 'pointerup', 'click', 'keydown', 'focusin', 'hashchange', 'input')
  }
  wake(ms: number) { this.touched = performance.now(); this.until = Math.max(this.until, this.touched + ms) }
  /** Whether to draw now, `since` milliseconds after the last drawing. */
  due(now: number, since: number, moving: boolean) {
    if (moving) this.wake(400)
    if (now - this.touched > (document.hasFocus() ? 60000 : 12000)) return false
    this.idle = now > this.until
    return since > (this.idle ? 30 : 10.5)
  }
}
