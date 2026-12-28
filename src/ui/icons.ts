/** One drawn object per chapter, 24 by 24, in the order of the page. `f` parts are filled. */
const i = (s: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`
export const ICONS = [
  i('<path d="M2.500 6.500l19-3.500M12 5v4"/><rect class="f" x="5" y="9" width="14" height="11.500" rx="3"/><path class="cut" d="M5.500 14.500h13M12 10v10"/>'),
  i('<path class="f" d="M6 13a6 6 0 0 1 12 0z"/><path d="M3 16.5h18M7 20h10"/>'),
  i('<path stroke-dasharray="2.2 2.6" d="M8 4h11a1.5 1.5 0 0 1 1.5 1.5V14"/><rect class="f" x="3.5" y="8.5" width="13" height="11" rx="2"/>'),
  i('<circle class="f" cx="12" cy="15.5" r="2.6"/><path d="M7.6 11.6a6.2 6.2 0 0 1 8.8 0M4.4 8.2a10.8 10.8 0 0 1 15.2 0"/>'),
  i('<path d="M3.5 20v-7a8.5 8.5 0 0 1 17 0v7"/><path class="f" d="M10.8 12h2.4l2.3 8h-7z"/>'),
  i('<path d="M12 21V8"/><path class="f" d="M12 9c0-3 1.4-5 0-6.500-1.400 1.500 0 3.500 0 6.500zM12 14c-3.800 0-5.600-1.800-6-5 3.500.2 5.700 1.600 6 5zM12 18.500c3.800 0 5.600-1.800 6-5-3.500.2-5.700 1.600-6 5z"/>'),
  i('<circle cx="12" cy="12" r="9"/><path class="f" d="M12 12C9.500 9.500 10 6.500 13 5.500c1.500 2 1 4.500-1 6.500zM12 12c2.500-2.500 5.500-2 6.500 1-2 1.500-4.500 1-6.500-1zM12 12c2.500 2.500 2 5.500-1 6.500-1.500-2-1-4.500 1-6.500zM12 12c-2.500 2.500-5.500 2-6.500-1 2-1.500 4.500-1 6.500 1z"/>'),
  i('<rect x="3" y="5" width="18" height="14" rx="3.500"/><path class="f" d="M10 9.200v5.600l4.800-2.800z"/>'),
  i('<path class="f" d="M4 5h16v10H4z"/><path d="M8 15l-1.500 5M16 15l1.500 5"/>'),
  i('<path class="f" d="M9 3c2.600 3.600 4.300 6 4.300 8.400a4.300 4.300 0 0 1-8.600 0C4.700 9 6.400 6.600 9 3z"/><path d="M17.500 11.500c1.600 2.300 2.500 3.700 2.500 5a2.500 2.500 0 0 1-5 0c0-1.300.9-2.700 2.500-5z"/>'),
  i('<path d="M6 8.500V5h12v3.500M4.500 12V8.500h15V12"/><path class="f" d="M3 12h6l1 2h4l1-2h6v7.500H3z"/>'),
  i('<rect class="f" x="4" y="4" width="16" height="11" rx="2"/><path d="M12 15v5M8 20h8"/>'),
  i('<rect class="f" x="3" y="5.500" width="18" height="13" rx="2.500"/><path class="cut" d="M4.500 8l7.500 5.500L19.500 8"/>'),
]
