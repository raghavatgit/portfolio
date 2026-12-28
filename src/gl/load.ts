/** Watches how hard the graphics card is working and decides how much to ask of it.
 *  Windows restarts a graphics driver that is stuck for two seconds, and a restart that fails takes the whole computer down.
 *  So nothing new is sent while the last picture is still being drawn, quality starts low and has to be earned,
 *  and the 3D gives up by itself long before those two seconds are over. */
const PIXELS = [0.5e6, 0.85e6, 1.2e6, 1.6e6]
interface Timer { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }

export class Load {
  tier: number
  /** Trouble was seen: nothing may be drawn any more. */
  over = false
  private fence: WebGLSync | null = null
  private sent = 0; private polled = 0
  /** How long the card has been seen working on the last picture. Time in which this page itself was busy doesn't count. */
  private busy = 0
  private ext: Timer | null
  private query: WebGLQuery | null = null; private timing = false
  private cost = 0; private seen = 0
  private strikes: number[] = []
  private good = 0
  private quiet = 0
  constructor(private gl: WebGL2RenderingContext, private most: number, low: boolean, private onTier: (most: number) => void, private stop: () => void) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as Timer | null
    // without the card's own clock the finest quality can't be proven safe
    this.most = Math.min(most, low ? 1 : this.ext ? 3 : 2)
    this.tier = Math.min(1, this.most)
    // a card in trouble can stop the page's own drawing clock, so a second one keeps looking
    setInterval(() => { if (this.fence) this.free() }, 50)
  }
  get pixels() { return PIXELS[this.tier] }
  /** The last pictures all came through quickly, so there is room to ready the places next door. */
  get steady() { return this.good > 9 }
  get fine() { return this.tier > 1 }
  /** Getting a place ready fills the queue without the card being in trouble, so that time is judged more kindly. */
  excuse(ms = 1000) { this.quiet = Math.max(this.quiet, performance.now() + ms) }

  /** Whether the card has finished the last picture and had a rest. Nothing may be drawn before that. */
  free() {
    if (this.over) return false
    const now = performance.now(), { gl } = this
    if (!this.fence) return now - this.sent > this.cost * 1.6
    this.busy += Math.min(60, now - this.polled); this.polled = now
    const kind = this.sent < this.quiet
    if (gl.getSyncParameter(this.fence, gl.SYNC_STATUS) !== gl.SIGNALED) {
      if (!document.hidden && this.busy > (kind ? 4000 : 600)) this.end()
      return false
    }
    gl.deleteSync(this.fence); this.fence = null
    if (!kind && !document.hidden) { if (this.busy > 200) this.strike(now); else this.good++; if (!this.ext && !this.over) this.weigh(Math.max(0, this.busy - 20)) }
    return !this.over && now - this.sent > this.cost * 1.6
  }
  /** One picture that took far too long: a step lighter at once, and three in half a minute end it. */
  private strike(now: number) {
    this.good = 0
    this.strikes = this.strikes.filter((t) => now - t < 30000).concat(now)
    if (this.strikes.length > 2) this.end()
    else this.lighter()
  }
  private end() {
    // still pictures for tests are drawn on the processor, which is always too slow
    if (import.meta.env.DEV && location.search.includes('still')) return
    if (!this.over) { this.over = true; this.stop() }
  }
  /** A machine that struggled once is not asked for that much again. */
  private lighter() {
    this.cost = 0; this.seen = 0
    if (!this.tier) return
    this.most = --this.tier
    this.onTier(this.most)
  }

  begin() {
    const { gl, ext } = this
    if (!ext) return
    if (this.query && gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) {
      const ms = gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6
      gl.deleteQuery(this.query); this.query = null
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && performance.now() > this.quiet) this.weigh(ms)
    }
    if (!this.query) { this.query = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, this.query!); this.timing = true }
  }
  done() {
    const { gl, ext } = this
    if (this.timing) { gl.endQuery(ext!.TIME_ELAPSED_EXT); this.timing = false }
    if (this.fence) gl.deleteSync(this.fence)
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush()
    this.sent = this.polled = performance.now(); this.busy = 0
  }
  /** Waits until the card has swallowed what was just sent, so that work for a new place never piles up. */
  async settle() {
    const { gl } = this, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    this.excuse(); gl.flush()
    for (let spent = 0, was = performance.now(); f && !this.over && !gl.isContextLost(); ) {
      await new Promise((r) => setTimeout(r, 8))
      if (gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED) break
      const now = performance.now()
      spent += Math.min(60, now - was); was = now
      if (spent > 4000) { this.end(); break }
      this.excuse()
    }
    gl.deleteSync(f)
  }
  /** What a picture costs the card, in thousandths of a second. The dear ones count most. */
  private weigh(ms: number) {
    this.cost += (ms - this.cost) * (ms > this.cost ? 0.3 : 0.04)
    if (++this.seen < 12) return
    if (this.cost > 11 && this.tier) this.lighter()
    // even the smallest picture is hard work: this machine is better off with the still ones
    else if (this.cost > 45 && this.seen > 20) this.end()
    else if (this.cost < 5 && this.seen > 90 && this.tier < this.most) { this.tier++; this.cost *= 1.4; this.seen = 0; this.onTier(this.most) }
  }
}
