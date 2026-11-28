import { playChime, soundOn, setSound } from './sound';
import { liveEstimate } from '../../../packages/pricing-engine/src';
import { startScanner, type Scanner } from './scanner';
import { esc, egp, clock, cairoIso, slotDay, slotTime } from '../../customer-pwa/src/format';
import { toCsv } from './csv';
import { createViews } from './views';
import type { State } from './state';
import { formValues, dataOf } from '../../shared/dom';
import { DEFAULT_HOURS } from '../../shared/hours';

import { arabicError, type StaffApi } from './api';

import { KIND_AR, TAB_LABEL, tabsFor, primaryTabs, soundLabel, cairoToday, type Tab } from './tabs';
export { tabsFor, primaryTabs };

export function createStaffApp(root: HTMLElement, api: StaffApi) {
  const S: State = {
    me: null, tab: 'sessions', booted: false, busy: false, msg: null, spaces: [], rules: [], summary: null, lastShiftClose: null,
    live: [], unpaid: [], found: [], q: '', lastClose: null, orders: [], cats: [], items: [], cart: {}, cartCustomer: '',
    team: [], slots: [], offers: [], ruleRows: [], dash: null, alerts: [], from: cairoToday(), to: cairoToday(),
    scanning: false, sel: new Set(), profile: null, hours: DEFAULT_HOURS, occ: [], firstVisit: new Set(), day: null, claims: [], receivers: [], seenClaims: null, seenOrders: null, seenBookings: null, badge: {}, toast: '', more: false,
  };
  let ticks = 0, watching = false;
  let timer: number | undefined;

  const role = () => S.me?.role;
  const hasShift = () => !!S.me?.open_shift_id;
  const needsShift = () => (role() === 'shift' || role() === 'admin') && !hasShift();
  const spaceName = (c: string) => S.spaces.find((s) => s.code === c)?.name ?? c;
  const bookable = () => S.spaces.filter((s) => s.kind !== 'classroom');
  const { loginView, sessionsView, ordersView, reportsView, transfersView, kitchenView, shiftView, customersView, menuView, teamView, classroomView, offersView, pricesView, oversightView } = createViews({ S, role, hasShift, needsShift, spaceName, bookable });

  // ------------------------------------------------------------------ loading
  async function refreshMe() { S.me = await api.me(); }
  async function load(tab: Tab) {
    if (!S.me) return;
    if (!S.spaces.length) { [S.spaces, S.rules] = await Promise.all([api.spaces(), api.rules()]); }
    if (tab === 'sessions') { let fv: string[]; [S.live, S.unpaid, S.occ, fv, S.hours] = await Promise.all([api.liveSessions(), api.unpaidSessions(), api.occupancy(), api.firstVisits(), api.hours()]); S.firstVisit = new Set(fv); }
    if (tab === 'orders' || tab === 'kitchen') { [S.orders, { categories: S.cats, items: S.items }, S.live] = await Promise.all([api.orders(), api.menu(), api.liveSessions()]); }
    if (tab === 'transfers') [S.claims, S.receivers] = await Promise.all([api.walletClaims(), api.receivers()]);
    if (tab === 'shift' && hasShift()) S.summary = await api.shiftSummary();
    if (tab === 'menu') ({ categories: S.cats, items: S.items } = await api.menu());
    if (tab === 'team') S.team = await api.staffList();
    if (tab === 'classroom') { const f = new Date(), t = new Date(f.getTime() + 14 * 86400e3); S.slots = await api.classroomCalendar(f.toISOString(), t.toISOString()); S.found = S.q ? await api.findCustomers(S.q) : S.found; }
    if (tab === 'offers') { S.offers = await api.offers(); S.found = S.q ? await api.findCustomers(S.q) : S.found; }
    if (tab === 'prices') { [S.ruleRows, S.occ, S.hours] = await Promise.all([api.ruleRows(), api.occupancy(), api.hours()]); }
    if (tab === 'customers') S.found = await api.findCustomers(S.q);
    if (tab === 'oversight') [S.dash, S.alerts] = await Promise.all([api.dashboard(S.from, S.to), api.alerts()]);
    S.tab = tab;
    if (tab === 'orders' || tab === 'kitchen') { S.badge.orders = 0; S.badge.kitchen = 0; } else delete S.badge[tab];
  }
  async function guarded(fn: () => Promise<void>, ok?: string) {
    if (S.busy) return;
    S.busy = true; S.msg = null; render();
    try { await fn(); if (ok) S.msg = { type: 'ok', text: ok }; }
    catch (e) { S.msg = { type: 'err', text: arabicError(e) }; }
    finally { S.busy = false; render(); }
  }
  const reload = async () => { await refreshMe(); await load(S.tab); };

  // ------------------------------------------------------------------ views
  function beep() {
    playChime();
    try { navigator.vibrate?.([200, 100, 200]); } catch { /* no vibration */ }
  }
  function notify(text: string, tab: Tab) {
    S.toast = text; S.badge[tab] = (S.badge[tab] ?? 0) + 1;
    if (tab === 'orders') S.badge.kitchen = S.badge.orders ?? 0;
    beep();
    try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('مساحة العمل', { body: text, tag: tab, icon: 'icon.svg' }); } catch { /* ignore */ }
    const toast = root.querySelector<HTMLElement>('#live-toast'); if (toast) { toast.textContent = text; toast.hidden = false; }
    root.querySelectorAll<HTMLElement>('nav.tabs button[data-tab], .more-grid button[data-tab]').forEach((b) => {
      const t = b.dataset.tab as Tab, n = S.badge[t]; b.querySelector('.dot')?.remove();
      if (n) { const i = document.createElement('i'); i.className = 'dot'; i.textContent = String(n); b.append(i); }
    });
    const moreBtn = root.querySelector<HTMLElement>('#more-toggle');
    if (moreBtn && S.me) {
      const all = tabsFor(S.me.role), shown = primaryTabs(all);
      moreBtn.querySelector('.dot')?.remove();
      if (all.some((t) => !shown.includes(t) && S.badge[t])) { const i = document.createElement('i'); i.className = 'dot'; i.setAttribute('aria-hidden', 'true'); i.textContent = '•'; moreBtn.append(i); }
    }
  }
  async function watch() {
    if (watching || !S.me || S.me.role === 'customer' || !navigator.onLine) return;
    watching = true;
    try {
      const orders = await api.orders();
      const ids = new Set(orders.map((o) => o.id));
      if (S.seenOrders) {
        const fresh = orders.filter((o) => !S.seenOrders!.has(o.id) && o.status === 'new');
        const first = fresh[0]; if (first) notify(`طلب جديد من ${first.customer_name}${fresh.length > 1 ? ` (+${fresh.length - 1})` : ''}`, 'orders');
      }
      S.seenOrders = ids;
      const claims = await api.walletClaims();
      if (S.seenClaims) {
        const fresh = claims.filter((c) => !S.seenClaims!.has(c.id));
        const first = fresh[0]; if (first) notify(`تحويل محفظة جديد من ${first.customer_name} — ${egp(first.amount)}`, 'transfers');
      }
      S.seenClaims = new Set(claims.map((c) => c.id));
      const from = new Date(), to = new Date(from.getTime() + 14 * 86400e3);
      const bookings = await api.classroomCalendar(from.toISOString(), to.toISOString());
      const bids = new Set(bookings.map((b) => b.id));
      if (S.seenBookings) {
        const fresh = bookings.filter((b) => !S.seenBookings!.has(b.id));
        const first = fresh[0]; if (first) notify(`حجز كلاس جديد — ${slotDay(first.starts_at)} ${slotTime(first.starts_at)}`, 'classroom');
      }
      S.seenBookings = bids;
      // keep the visible board fresh without wiping a form the staff member is typing in
      const typing = root.contains(document.activeElement) && ['INPUT', 'SELECT', 'TEXTAREA'].includes((document.activeElement as HTMLElement).tagName);
      if (!typing && !S.busy && (S.tab === 'kitchen' || S.tab === 'orders')) { const keep = { ...S.badge }; await load(S.tab); S.badge = keep; render(); }
    } catch { /* offline or session expired: the next tick retries */ } finally { watching = false; }
  }

  let scan: Scanner | null = null;
  function endScan(redraw = true) { scan?.stop(); scan = null; if (S.scanning) { S.scanning = false; if (redraw) render(); } }
  function beginScan() {
    S.scanning = true; S.msg = null; render();
    const video = document.getElementById('scan-video') as HTMLVideoElement | null; if (!video) return;
    void startScanner(video, (text) => {
      scan = null; S.scanning = false;
      api.customerByCode(text).then((c) => {
        S.found = [{ id: c.id, name: c.name, phone: c.phone, email: c.email, customer_type: c.customer_type, email_confirmed: c.email_confirmed }]; S.q = c.phone;
        S.msg = c.active_session ? { type: 'err', text: `${c.name} عنده سيشن شغالة بالفعل.` } : { type: 'ok', text: `تم التعرف على ${c.name}${c.first_visit ? ' — أول زيارة 🎉' : ''}` };
      }).catch((e) => { S.msg = { type: 'err', text: arabicError(e) }; }).finally(() => render());
    }, (why) => { scan = null; S.scanning = false; S.msg = { type: 'err', text: why === 'denied' ? 'الكاميرا اتمنعت — اسمح بيها من إعدادات المتصفح، أو دوّر برقم الموبايل.' : 'مفيش كاميرا شغالة على الجهاز ده — دوّر برقم الموبايل.' }; render(); }).then((s) => { scan = s; });
  }
  function render() {
    if (!S.booted) { root.innerHTML = '<main><p class="hint center">جاري التحميل…</p></main>'; return; }
    if (!S.me || S.me.role === 'customer') {
      root.innerHTML = `<main>${loginView()}</main>`; return;
    }
    const tabs = tabsFor(S.me.role), main = primaryTabs(tabs), rest = tabs.filter((t) => !main.includes(t));
    const tabBtn = (t: Tab) => `<button role="tab" data-act="tab" data-tab="${t}" aria-selected="${S.tab === t}">${TAB_LABEL[t]}${S.badge[t] ? `<i class="dot" aria-label="جديد">${S.badge[t]}</i>` : ''}</button>`;
    const body: Record<Tab, () => string> = { sessions: sessionsView, orders: ordersView, kitchen: kitchenView, transfers: transfersView, reports: reportsView, shift: shiftView, offers: offersView, classroom: classroomView, team: teamView, customers: customersView, menu: menuView, prices: pricesView, oversight: oversightView };
    root.innerHTML = `<header class="top"><div><h1>${esc(S.me.name ?? 'الأونر')}</h1><span class="badge">${S.me.role === 'owner' ? 'أونر' : S.me.role === 'admin' ? 'إدارة' : 'مسؤول شيفت'}</span>${hasShift() ? '<span class="badge ok">شيفت مفتوح</span>' : ''}</div><span class="actions"><button class="link ic" aria-label="فعّل الإشعارات" data-act="enable-notify" ${typeof Notification !== 'undefined' && Notification.permission === 'granted' ? 'hidden' : ''}>🔔<span class="lbl"> فعّل الإشعارات</span></button> <button class="link ic" aria-label="تشغيل/كتم صوت التنبيه" data-act="toggle-sound" aria-pressed="${soundOn()}">${soundLabel(soundOn())}</button> <button class="link" data-act="signout">خروج</button></span></header>
      <div id="offline-bar" class="bar err" role="alert" ${navigator.onLine ? 'hidden' : ''}>مفيش إنترنت — الشاشة دي مش بتتحدّث، وأي إجراء مش هيتسجّل لحد ما النت يرجع.</div>
      <div id="live-toast" class="bar ok" role="status" ${S.toast ? '' : 'hidden'}>${esc(S.toast)}</div>
      <main>${body[S.tab]()}</main>
      <div class="more-sheet" id="more-sheet" ${S.more ? '' : 'hidden'}><button class="more-backdrop" data-act="more" aria-label="إغلاق"></button><div class="more-grid" role="tablist">${rest.map(tabBtn).join('')}</div></div>
      <nav class="tabs bottombar" role="tablist">${main.map(tabBtn).join('')}${rest.length ? `<button id="more-toggle" data-act="more" aria-expanded="${S.more}" aria-controls="more-sheet" aria-selected="${rest.includes(S.tab)}">المزيد${rest.some((t) => S.badge[t]) ? '<i class="dot" aria-hidden="true">•</i>' : ''}</button>` : ''}</nav>`;
  }

  /** Update only the running clocks (keeps typed text and focus). */
  function tick() {
    const now = Date.now();
    if (++ticks % 10 === 0) void watch();
    root.querySelectorAll<HTMLElement>('[data-live]').forEach((el) => {
      const opened = new Date(el.dataset.live!).getTime();
      const t = el.querySelector('.t'), est = el.querySelector('.est');
      if (t) t.textContent = clock(now - opened);
      try { if (est) est.textContent = `تقريبي ${egp(liveEstimate(S.rules, el.dataset.space!, el.dataset.type as any, new Date(opened), new Date(now)).amount)}`; } catch { /* no hourly rate */ }
    });
  }

  // ------------------------------------------------------------------ events
  const fd = (e: Event) => formValues(e.target as HTMLFormElement);
  const attr = (e: Event, name: string) => (e.target as HTMLElement).closest('form')?.getAttribute(name) ?? '';

  root.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = (e.target as HTMLElement).getAttribute('data-form'), f = fd(e), id = attr(e, 'data-id');
    switch (form) {
      case 'login': return void guarded(async () => { await api.signIn(f.email, f.password); await refreshMe(); S.tab = tabsFor(S.me!.role)[0] ?? 'sessions'; await load(S.tab); });
      case 'search': S.q = f.q; return void guarded(async () => { S.found = await api.findCustomers(f.q); });
      case 'add-staff': return void guarded(async () => { await api.createStaff({ name: f.name.trim(), email: f.email.trim(), password: f.password, role: f.role as any }); (e.target as HTMLFormElement).reset(); S.team = await api.staffList(); }, 'تمت إضافة العضو');
      case 'search-class': S.q = f.q; return void guarded(async () => { S.found = await api.findCustomers(f.q); });
      case 'book-class': return void guarded(async () => {
        const start = cairoIso(f.date, f.time), end = new Date(Date.parse(start) + Number(f.hours) * 3600e3).toISOString();
        await api.bookClassroomFor(attr(e, 'data-cust'), start, end, f.note?.trim() || undefined); await load('classroom');
      }, 'تم الحجز');
      case 'search-offer': S.q = f.q; return void guarded(async () => { S.found = await api.findCustomers(f.q); });
      case 'sell-offer': return void guarded(async () => { await api.cashSale({ kind: 'offer', customer: attr(e, 'data-cust'), offer: f.offer }); }, 'تم بيع العرض كاش');
      case 'hours': return void guarded(async () => { await api.setHours(Number((e.target as HTMLFormElement).dataset.dow), f.opens || null, f.closes || null); S.hours = await api.hours(); }, 'تم حفظ المواعيد');
      case 'whatsapp': return void guarded(async () => { const id = (e.target as HTMLFormElement).dataset.id ?? ''; await api.setWhatsapp(id, f.phone.trim() || null); S.profile = await api.customerProfile(id); }, 'تم حفظ رقم الواتساب');
      case 'capacity': return void guarded(async () => { const v = (e.target as HTMLFormElement).dataset.space ?? ''; await api.setCapacity(v, f.capacity.trim() === '' ? null : Number(f.capacity)); S.occ = await api.occupancy(); }, 'تم حفظ السعة');
      case 'close-day': return void guarded(async () => { S.day = await api.closeDay(f.date || null); });
      case 'export': return void guarded(async () => {
        const rows = await api.exportPayments(f.from, f.to);
        const csv = toCsv(['التاريخ', 'العميل', 'الموبايل', 'النوع', 'الطريقة', 'المبلغ', 'الموظف', 'المرجع'],
          rows.map((r) => [new Date(r.paid_at).toLocaleString('en-GB', { timeZone: 'Africa/Cairo' }), r.customer_name, r.customer_phone, KIND_AR[r.kind] ?? r.kind, r.method === 'cash' ? 'كاش' : 'محفظة', r.amount, r.staff_name ?? '', r.reference ?? '']));
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `payments_${f.from}_${f.to}.csv`;
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }, 'تم تنزيل الملف');
      case 'review-claim': return void guarded(async () => {
        const approve = ((e as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'approve';
        await api.reviewClaim(id, approve, approve ? Number(f.received) : null, approve ? undefined : 'rejected by staff'); S.claims = await api.walletClaims();
      }, 'تم');
      case 'add-receiver': return void guarded(async () => { await api.setReceiver(f.wallet, f.number.trim(), f.label ?? '', true); (e.target as HTMLFormElement).reset(); S.receivers = await api.receivers(); }, 'تمت الإضافة');
      case 'add-offer': return void guarded(async () => { await api.addOffer({ name: f.name.trim(), period: f.period as any, space_code: f.space_code, minutes: Math.round(Number(f.hours) * 60), price: Number(f.price), valid_days: Number(f.valid_days) }); (e.target as HTMLFormElement).reset(); S.offers = await api.offers(); }, 'تمت إضافة العرض');
      case 'search-customers': S.q = f.q; return void guarded(async () => { S.found = await api.findCustomers(f.q); });
      case 'open': return void guarded(async () => { await api.openSession(attr(e, 'data-cust'), f.space); S.found = []; await load('sessions'); }, 'تم فتح السيشن');
      case 'start-shift': return void guarded(async () => { await api.startShift(Number(f.cash)); S.lastShiftClose = null; await reload(); }, 'تم فتح الشيفت');
      case 'close-shift': return void guarded(async () => { S.lastShiftClose = await api.closeShift(Number(f.counted)); S.summary = null; await reload(); });
      case 'cancel': return void guarded(async () => { await api.cancelOrder(id, f.reason); await load('orders'); }, 'تم إلغاء الطلب');
      case 'add-customer': return void guarded(async () => { await api.addCustomer({ name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), type: f.type as any }); (e.target as HTMLFormElement).reset(); S.found = await api.findCustomers(S.q); }, 'تمت إضافة العميل');
      case 'delete-customer': return void guarded(async () => { await api.deleteCustomer(id, f.reason); S.found = await api.findCustomers(S.q); }, 'تم حذف العميل');
      case 'add-item': return void guarded(async () => { await api.addMenuItem({ category_id: f.category_id, name: f.name.trim(), price: Number(f.price), ...(f.description.trim() ? { description: f.description.trim() } : {}) }); await load('menu'); }, 'تمت إضافة الصنف');
      case 'rule': return void guarded(async () => { await api.updateRule(Number(id), f.hourly === '' ? null : Number(f.hourly), f.cap === '' ? null : Number(f.cap)); S.rules = await api.rules(); S.ruleRows = await api.ruleRows(); }, 'تم حفظ السعر');
      case 'adjust': return void guarded(async () => { await api.adjustSession(f.id.trim(), new Date(f.at).toISOString(), f.reason.trim()); await load('sessions'); }, 'تم تعديل الوقت');
      case 'range': S.from = f.from; S.to = f.to; return void guarded(async () => { S.dash = await api.dashboard(S.from, S.to); });
    }
  });

  root.addEventListener('change', (e) => {
    const t = e.target as HTMLSelectElement;
    if (t.dataset.bind === 'cartCustomer') { S.cartCustomer = t.value; render(); }
  });

  root.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
    if (!el) return;
    const { act, id, cust, to, tab } = dataOf(el);
    const bump = (d: number) => { const q = Math.min(50, Math.max(0, (S.cart[id] ?? 0) + d)); if (q) S.cart[id] = q; else delete S.cart[id]; render(); };
    switch (act) {
      case 'toggle-sound': { const on = !soundOn(); setSound(on); el.innerHTML = soundLabel(on); el.setAttribute('aria-pressed', String(on)); if (on) playChime(); return; }
      case 'enable-notify': return void (async () => { try { await Notification.requestPermission(); } catch { /* unsupported */ } el.hidden = true; })();
      case 'signout': return void guarded(async () => { await api.signOut(); S.me = null; });
      case 'more': S.more = !S.more; root.querySelector('#more-sheet')?.toggleAttribute('hidden', !S.more); root.querySelector('#more-toggle')?.setAttribute('aria-expanded', String(S.more)); return;
      case 'tab': endScan(false); S.more = false; return void guarded(async () => { await load(tab as Tab); });
      case 'close-session': return void guarded(async () => { const r = await api.closeSession(id); S.lastClose = { ...r, name: el.dataset.name!, customer_id: cust }; await refreshMe(); await load('sessions'); });
      case 'dismiss-close': S.lastClose = null; return render();
      case 'scan-start': return beginScan();
      case 'scan-stop': return endScan();
      case 'sel': if (S.sel.has(id)) S.sel.delete(id); else S.sel.add(id); return render();
      case 'sel-all': S.sel = S.sel.size === S.unpaid.length ? new Set() : new Set(S.unpaid.map((u) => u.id)); return render();
      case 'cash-group': return void guarded(async () => { const r = await api.cashSessions([...S.sel]); S.sel = new Set(); S.lastClose = null; await load('sessions'); S.msg = { type: 'ok', text: `تم تحصيل ${r.count} سيشن — ${egp(r.total)}` }; render(); });
      case 'profile': return void guarded(async () => { S.profile = await api.customerProfile(id); });
      case 'profile-close': S.profile = null; return render();
      case 'day-step': return void guarded(async () => { const d = new Date(`${S.day?.date ?? S.to}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + Number(to)); S.day = await api.closeDay(d.toISOString().slice(0, 10)); });
      case 'cash-session': return void guarded(async () => { await api.cashSale({ kind: 'session', customer: cust, session: id }); if (S.lastClose?.session_id === id) S.lastClose = null; await load('sessions'); }, 'تم تسجيل الكاش');
      case 'cash-order': return void guarded(async () => { await api.cashSale({ kind: 'order', customer: cust, order: id }); await load('orders'); }, 'تم تسجيل الكاش');
      case 'status': return void guarded(async () => { await api.setOrderStatus(id, to as any); await load(S.tab === 'kitchen' ? 'kitchen' : 'orders'); });
      case 'inc': return bump(1);
      case 'dec': return bump(-1);
      case 'new-order': return void guarded(async () => {
        const [customer = '', session = ''] = S.cartCustomer.split('|');
        await api.createOrder(customer, session || null, Object.entries(S.cart).map(([item, qty]) => ({ item, qty })));
        S.cart = {}; await load('orders');
      }, 'تم إرسال الطلب');
      case 'toggle-staff': return void guarded(async () => { await api.setStaffActive(id, el.dataset.active !== 'true'); S.team = await api.staffList(); });
      case 'cancel-booking': return void guarded(async () => { await api.cancelBooking(id, 'cancelled by staff'); await load('classroom'); }, 'تم إلغاء الحجز');
      case 'drop-receiver': return void guarded(async () => { await api.setReceiver(el.dataset.wallet!, el.dataset.number!, '', false); S.receivers = await api.receivers(); }, 'تم الإيقاف');
      case 'toggle-offer': return void guarded(async () => { await api.setOfferActive(id, el.dataset.active !== 'true'); S.offers = await api.offers(); });
      case 'toggle-item': return void guarded(async () => { await api.setMenuItemActive(id, el.dataset.active !== 'true'); await load('menu'); });
      case 'ack': return void guarded(async () => { await api.ackAlerts([Number(id)]); await load('oversight'); });
      case 'ack-all': return void guarded(async () => { await api.ackAlerts(S.alerts.filter((a) => !a.acked_at).map((a) => a.id)); await load('oversight'); });
    }
  });

  const setOnline = () => { const b = root.querySelector<HTMLElement>('#offline-bar'); if (b) b.hidden = navigator.onLine; if (navigator.onLine) void watch(); };
  window.addEventListener('online', setOnline); window.addEventListener('offline', setOnline);

  return {
    async start() {
      if (timer) clearInterval(timer);
      S.booted = false; render();
      try { await refreshMe(); if (S.me && S.me.role !== 'customer') { S.tab = tabsFor(S.me.role)[0] ?? 'sessions'; await load(S.tab); } }
      catch (e) { S.msg = { type: 'err', text: arabicError(e) }; }
      S.booted = true; render();
      timer = window.setInterval(tick, 1000);
    },
  };
}
