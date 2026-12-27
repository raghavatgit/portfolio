export interface MeshNode { id: string; x: number; y: number; kind: 'phone' | 'radio' | 'gateway' }

export const RANGE = 112
/** Urgent messages may be passed on five times: the limit in Aegis-Raksha's protocol. */
export const HOP_LIMIT = 5

export const NODES: MeshNode[] = [
  { id: 'phone', x: 30, y: 145, kind: 'phone' },
  { id: '1', x: 115, y: 75, kind: 'radio' },
  { id: '2', x: 115, y: 215, kind: 'radio' },
  { id: '3', x: 205, y: 50, kind: 'radio' },
  { id: '4', x: 200, y: 145, kind: 'radio' },
  { id: '5', x: 205, y: 240, kind: 'radio' },
  { id: '6', x: 295, y: 95, kind: 'radio' },
  { id: '7', x: 295, y: 200, kind: 'radio' },
  { id: 'gateway', x: 390, y: 145, kind: 'gateway' },
]

export const LINKS: [MeshNode, MeshNode][] = NODES.flatMap((a, i) =>
  NODES.slice(i + 1)
    .filter((b) => Math.hypot(a.x - b.x, a.y - b.y) <= RANGE)
    .map((b): [MeshNode, MeshNode] => [a, b]),
)

export interface Flood {
  /** Hop number at which each reached node first hears the message. */
  heard: Record<string, number>
  delivered: boolean
}

/** Every radio repeats a message once, so the first copy to arrive wins. */
export function flood(off: ReadonlySet<string>): Flood {
  const heard: Record<string, number> = { phone: 0 }
  let front = ['phone']
  for (let hop = 1; hop <= HOP_LIMIT && front.length; hop++) {
    const next: string[] = []
    for (const [a, b] of LINKS)
      for (const [from, to] of [[a, b], [b, a]])
        if (front.includes(from.id) && !(to.id in heard) && !off.has(to.id)) {
          heard[to.id] = hop
          next.push(to.id)
        }
    front = next.filter((id) => id !== 'gateway')
  }
  return { heard, delivered: 'gateway' in heard }
}
