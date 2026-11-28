// Arabic -> English runtime layer. The app is written in Arabic; when the visitor picks English every text node and
// accessible label is translated after render (a MutationObserver keeps it in sync with re-renders and live updates).
// Dictionary keys are whole Arabic words/phrases; numbers, units and times are converted by rules, not listed one by one.
export type Lang = 'ar' | 'en';
const KEY = 'lang';
const AR_L = '\u0620-\u065F\u0670-\u06D3'; // Arabic letters + marks (not the Arabic comma/digits)
export const hasArabic = (s: string): boolean => new RegExp(`[${AR_L}]`).test(s);
const WEST = (d: string): string => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const LETTER_END = `(?![${AR_L}])`;

function readLang(win: Window = window): Lang {
  try { return win.localStorage.getItem(KEY) === 'en' ? 'en' : 'ar'; } catch { return 'ar'; }
}
function saveLang(lang: Lang, win: Window): void { try { win.localStorage.setItem(KEY, lang); } catch { /* storage blocked: choice not remembered */ } }

const UNIT_RULES: [RegExp, string][] = [
  [new RegExp(`(\\d)\\s*ج${LETTER_END}`, 'g'), '$1 EGP'],
  [new RegExp(`(\\d)\\s*س${LETTER_END}`, 'g'), '$1 h'],
  [new RegExp(`(\\d)\\s*د${LETTER_END}`, 'g'), '$1 min'],
  [new RegExp(`(\\d)\\s*ص${LETTER_END}`, 'g'), '$1 AM'],
  [new RegExp(`(\\d)\\s*م${LETTER_END}`, 'g'), '$1 PM'],
  [/\b(h|min) و (?=\d)/g, '$1 '],
];

/** Builds a pure string translator from a phrase dictionary (longest phrase wins, whole words only). */
export function makeTranslator(dict: Record<string, string>): (s: string) => string {
  const keys = Object.keys(dict).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
  const re = new RegExp(`(^|[^${AR_L}])(${keys.join('|')})${LETTER_END}`, 'g'); // no lookbehind: older iOS Safari lacks it
  return (input: string): string => {
    if (!hasArabic(input) && !/[٠-٩]/.test(input)) return input;
    let s = input.replace(/[٠-٩]/g, WEST).replace(/[‎‏]/g, '').replace(/٫/g, '.');
    for (const [r, to] of UNIT_RULES) s = s.replace(r, to);
    return s.replace(re, (_m, pre: string, k: string) => pre + (dict[k] ?? k)).replace(/،/g, ','); // commas last: dictionary phrases keep the Arabic comma
  };
}

const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'] as const;
const skipped = (el: Element | null): boolean => !!el?.closest('[data-i18n-skip]');

export interface I18n { lang(): Lang; set(lang: Lang): void; }

/** Wires the language toggle button and (in English) the translation pass over the document. */
export function initI18n(dict: Record<string, string>, doc: Document = document, win: Window = window): I18n {
  const tr = makeTranslator(dict);
  const written = new WeakMap<Node, string>();
  let observer: MutationObserver | null = null;
  let current: Lang = readLang(win);

  const fixText = (t: Text): void => {
    if (written.get(t) === t.data || skipped(t.parentElement)) return;
    const out = tr(t.data);
    if (out !== t.data) { written.set(t, out); t.data = out; }
  };
  const fixAttrs = (el: Element): void => {
    if (skipped(el)) return;
    for (const a of ATTRS) { const v = el.getAttribute(a); if (v && hasArabic(v)) { const o = tr(v); if (o !== v) el.setAttribute(a, o); } } // never re-set an unchanged value: it would re-fire the observer forever
  };
  const walk = (node: Node): void => {
    if (node.nodeType === 3) { fixText(node as Text); return; }
    if (node.nodeType !== 1) return;
    fixAttrs(node as Element);
    node.childNodes.forEach(walk);
  };
  const translateAll = (): void => { doc.title = tr(doc.title); walk(doc.body); };

  function paint(): void {
    const en = current === 'en';
    doc.documentElement.setAttribute('lang', en ? 'en' : 'ar');
    doc.documentElement.setAttribute('dir', en ? 'ltr' : 'rtl');
    const b = doc.getElementById('lang-toggle');
    if (b) { b.textContent = en ? 'عربي' : 'EN'; b.setAttribute('aria-label', en ? 'التبديل إلى العربية' : 'Switch to English'); b.setAttribute('lang', en ? 'ar' : 'en'); }
  }
  function start(): void {
    translateAll();
    observer = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'childList') m.addedNodes.forEach(walk);
        else if (m.type === 'characterData') walk(m.target);
        else if (m.target.nodeType === 1) fixAttrs(m.target as Element);
      }
    });
    observer.observe(doc.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: [...ATTRS] });
  }

  const api: I18n = {
    lang: () => current,
    set(lang) {
      if (lang === current) return;
      current = lang; saveLang(lang, win); paint();
      if (lang === 'en') start();
      else { observer?.disconnect(); win.location.reload(); } // Arabic is the source text: re-render from scratch
    },
  };
  paint();
  if (current === 'en') start();
  doc.getElementById('lang-toggle')?.addEventListener('click', () => api.set(current === 'en' ? 'ar' : 'en'));
  return api;
}
