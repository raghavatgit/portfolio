/** Lets the page's buttons talk to the 3D sets, and the sets report back. */
type Fn = (v: any) => void
const map = new Map<string, Fn[]>()
export const on = (k: string, f: Fn) => { map.set(k, [...(map.get(k) ?? []), f]) }
export const emit = (k: string, v?: unknown) => map.get(k)?.forEach((f) => f(v))
export const say = (id: string, text: string) => {
  const el = document.getElementById(id)
  if (el && el.textContent !== text) el.textContent = text
}
