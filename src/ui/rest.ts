/** Remembers whether this machine can hold the 3D: '1' for the pictures, '0' when the 3D was asked for by hand. */
const KEY = 'pictures', MARK = 'drawing'
const get = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const set = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* private mode */ } }

/** A browser that went down while a place was on screen never got to tidy up, so a mark left behind counts as a crash,
 *  unless another window is still drawing. */
export async function wantsPictures() {
  if (get(MARK)) {
    const held = await navigator.locks?.query().then((q) => q.held, () => undefined)
    if (!held?.some((l) => l.name === MARK)) trouble()
  }
  const k = get(KEY)
  return k ? k === '1' : !capable()
}
export const choose = (pictures: boolean) => { set(MARK, null); set(KEY, pictures ? '1' : '0') }

/** The highest quality this machine is allowed, 0 to 3. It only ever goes down, and to 0 only after real trouble. */
const MOST = 'most'
export const most = () => { const n = get(MOST); return n === null ? 3 : Math.max(0, Math.min(3, +n || 0)) }
export const allow = (n: number) => { if (n < most()) set(MOST, String(n)) }
/** The 3D had to stop, or took the browser down with it: pictures from now on, and only light 3D if it is asked for again. */
export const trouble = () => { allow(Math.max(0, Math.min(1, most() - 1))); choose(true) }

/** Without a graphics card the browser either refuses or draws every point on the processor. */
function capable() {
  const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  const name = g && String(g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER))
  g?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!name && !/swiftshader|llvmpipe|softpipe|basic render|software/i.test(name)
}
/** Holds the mark only while the 3D is really on screen. */
export function guard() {
  const mark = () => set(MARK, document.hidden ? null : '1')
  mark()
  void navigator.locks?.request(MARK, { mode: 'shared' }, () => new Promise(() => {})).catch(() => {})
  document.addEventListener('visibilitychange', mark)
  addEventListener('pagehide', () => set(MARK, null))
  addEventListener('pageshow', (e) => { if (e.persisted) mark() })
}

/** Only one window draws at a time, the one used last. The others keep their last picture and give their memory back. */
export function turns(st: { asleep: boolean; doze(): void; rouse(): Promise<void> }, woke: () => void) {
  let rest = 0
  const take = () => {
    void navigator.locks?.request('stage', { steal: true }, () => new Promise(() => {})).catch(() => st.doze())
  }
  const back = () => {
    clearTimeout(rest)
    if (document.hidden) { rest = window.setTimeout(() => st.doze(), 20000); return }
    if (st.asleep) { take(); void st.rouse().then(woke) }
  }
  if (document.hidden) back(); else take()
  document.addEventListener('visibilitychange', back)
  for (const n of ['focus', 'pointerdown', 'keydown']) addEventListener(n, back)
}
