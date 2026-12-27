import type { Theme } from '../gl/kit'

/** a: the signature ground. b: the second. c: light. d: dark. pop: the one bright accent on dark and light. */
export const THEMES: Theme[] = [
  { id: 'rust', name: 'Rust', a: '#ee4a1e', b: '#f5b82e', c: '#dce2e5', d: '#12161b', pop: '#ff5a2b' },
  { id: 'cobalt', name: 'Cobalt', a: '#2447e6', b: '#ff9cc4', c: '#dfe4f2', d: '#0c1128', pop: '#ff7fb2' },
  { id: 'moss', name: 'Moss', a: '#c3de3f', b: '#186a4c', c: '#e3e9de', d: '#0c1a15', pop: '#a9cc1c' },
  { id: 'graphite', name: 'Graphite', a: '#b4bbc2', b: '#59626b', c: '#eaedef', d: '#111316', pop: '#8fa3b5' },
]

export const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const f = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255)
}
export const contrast = (x: string, y: string) => {
  const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p)
  return (a + 0.05) / (b + 0.05)
}
export const INK = '#0c0e11', PAPER = '#f7f7f5'
/** The more readable of ink and paper on any ground. */
export const inkOn = (g: string) => (contrast(INK, g) >= contrast(PAPER, g) ? INK : PAPER)
