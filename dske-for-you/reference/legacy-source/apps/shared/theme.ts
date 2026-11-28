// Light / dark switch shared by both apps. The choice is remembered per device (localStorage is optional: it can be blocked).
export type Theme = 'light' | 'dark';
const KEY = 'theme';
const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const COLORS: Record<Theme, string> = { dark: '#0a101c', light: '#f7f5f0' };

function readTheme(win: Window = window): Theme {
  try { const s = win.localStorage.getItem(KEY); if (s === 'light' || s === 'dark') return s; } catch { /* storage blocked */ }
  return win.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function applyTheme(theme: Theme, doc: Document = document): void {
  doc.documentElement.setAttribute('data-theme', theme);
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme]);
  const b = doc.getElementById('theme-toggle');
  if (b) { b.innerHTML = theme === 'dark' ? SUN : MOON; b.setAttribute('aria-pressed', String(theme === 'dark')); b.setAttribute('aria-label', theme === 'dark' ? 'التبديل إلى المظهر الفاتح' : 'التبديل إلى المظهر الداكن'); }
}

export function initTheme(doc: Document = document, win: Window = window): void {
  applyTheme(readTheme(win), doc);
  doc.getElementById('theme-toggle')?.addEventListener('click', () => {
    const next: Theme = doc.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next, doc);
    try { win.localStorage.setItem(KEY, next); } catch { /* storage blocked: the choice just is not remembered */ }
  });
}
