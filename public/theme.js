// Applies the saved theme before the first paint.
try { const t = localStorage.getItem('showcase-theme'); if (t) document.documentElement.dataset.theme = t } catch {}
