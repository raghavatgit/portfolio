const shots = import.meta.glob<string>('../media/shot-*.webp', { eager: true, query: '?url', import: 'default' })
const shot = (id: string) => shots[`../media/shot-${id}.webp`]

/** What a link leads to: a name, where it is, and a picture from this site. */
function about(a: HTMLAnchorElement): [string, string, string] {
  const u = new URL(a.href), path = u.pathname.split('/').filter(Boolean), at = a.closest('.ch')?.id
  if (u.host.endsWith('linkedin.com')) return ['Raghav Goyal', 'On LinkedIn', 'lake']
  if (u.host.endsWith('youtube.com')) return [path[0], 'On YouTube', 'ytm-player']
  if (u.host.endsWith('instagram.com')) return [`@${path[0]}`, 'On Instagram', 'top']
  if (path.length < 2) return [path[0], u.search ? 'Every repository, on GitHub' : 'On GitHub', 'about']
  return [path[1], path[2] === 'releases' ? 'Latest release, on GitHub' : 'Source code, on GitHub', at && at !== 'contact' ? at : 'about']
}

/** A small card that says where an outside link goes, on hover and on keyboard focus. */
export function previews() {
  const card = document.createElement('div')
  card.className = 'peek'; card.popover = 'manual'; card.setAttribute('aria-hidden', 'true')
  card.innerHTML = '<img alt="" width="480" height="270"><b></b><span></span>'
  document.body.append(card)
  const [img, name, where] = card.children as unknown as [HTMLImageElement, HTMLElement, HTMLElement]
  let wait = 0, on: Element | null = null
  const hide = () => { clearTimeout(wait); on = null; if (card.matches(':popover-open')) card.hidePopover() }
  const show = (a: HTMLAnchorElement) => {
    if (on === a) return
    clearTimeout(wait); on = a
    const [n, w, s] = about(a), src = shot(s)
    if (src) img.src = src
    wait = window.setTimeout(async () => {
      await img.decode().catch(() => {})
      if (on !== a || !a.isConnected) return
      name.textContent = n; where.textContent = w
      if (!card.matches(':popover-open')) card.showPopover()
      // beside the row of links, on the side where there is room, so that it never covers the words
      const r = a.getBoundingClientRect(), row = a.closest('.links,ul')!.getBoundingClientRect(), W = card.offsetWidth, H = card.offsetHeight
      const side = a.closest<HTMLElement>('.ch')?.dataset.side, last = [...a.closest('.links,ul')!.querySelectorAll('a')].reduce((m, l) => Math.max(m, l.getBoundingClientRect().right), 0)
      const x = side === 'mid' ? -1 : side === 'right' ? row.left - W - 20 : last + 20
      const beside = x > 12 && x + W < innerWidth - 12
      const top = beside ? r.top + r.height / 2 - H / 2 : side === 'mid' || r.top < H + 24 ? r.bottom + 12 : r.top - H - 12
      card.style.left = `${beside ? x : Math.max(12, Math.min(innerWidth - W - 12, r.left + r.width / 2 - W / 2))}px`
      card.style.top = `${Math.max(12, Math.min(innerHeight - H - 12, top))}px`
    }, 160)
  }
  const link = (e: Event) => (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="https:"]') ?? null
  if (matchMedia('(hover: hover)').matches) {
    document.addEventListener('pointerover', (e) => { const a = link(e); if (a) show(a); else if (on) hide() })
    document.addEventListener('pointerleave', hide)
  }
  document.addEventListener('focusin', (e) => { const a = link(e); if (a?.matches(':focus-visible')) show(a); else hide() })
  document.addEventListener('focusout', hide)
  addEventListener('scroll', hide, { passive: true })
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide() })
}
