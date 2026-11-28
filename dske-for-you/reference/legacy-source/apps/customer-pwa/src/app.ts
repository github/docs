import { findRule, dayPassPrice, liveEstimate, priceFor, type PricingRule } from '../../../packages/pricing-engine/src';
import { qrSvg } from '../../shared/qr-svg';
import { DEFAULT_HOURS, isOpen, statusLine, type HoursRow } from '../../shared/hours';
import { arabicError, type OfferRow, type BookingRow, type BusySlot, type Api, type Boot, type Customer, type Space, type ActiveSession, type MenuCategory, type MenuItem, type PaymentRow, type PackRow, type CloseResult, type MyOrder, type ManualPay, type CheckoutRequest, WALLET_LABEL } from './api';
import { formValues, dataOf } from '../../shared/dom';
import { esc, egp, duration, clock, cairoIso, slotDay, slotTime, KIND_LABEL, STATUS_LABEL } from './format';

type View = 'loading' | 'auth' | 'check_email' | 'unconfirmed' | 'home' | 'menu' | 'offers' | 'bookings' | 'invoices';

interface State {
  view: View; authTab: 'login' | 'register'; customer: Customer | null;
  spaces: Space[]; rules: PricingRule[]; hours: HoursRow[]; checkin: string; qrOpen: boolean; menuQ: string; menuCat: string; session: ActiveSession | null; charged: number;
  packs: PackRow[]; passes: Record<string, boolean>;
  cats: MenuCategory[]; items: MenuItem[]; cart: Record<string, number>;
  bookings: BookingRow[]; busy_slots: BusySlot[]; offers: OfferRow[]; invoices: PaymentRow[]; lastClose: CloseResult | null; lastOrder: { order_id: string; total: number } | null;
  msg: { type: 'err' | 'ok'; text: string } | null; busy: boolean; buyHours: number; buySpace: string; manual: ManualPay | null; myOrders: MyOrder[]; toast: string;
}

export function createApp(root: HTMLElement, api: Api) {
  const S: State = {
    view: 'loading', authTab: 'login', customer: null, spaces: [], rules: [], session: null, charged: 0,
    packs: [], passes: {}, cats: [], items: [], cart: {}, bookings: [], busy_slots: [], offers: [], invoices: [], lastClose: null, lastOrder: null, manual: null, myOrders: [], toast: '',
    msg: null, busy: false, buyHours: 1, buySpace: 'floor1', hours: DEFAULT_HOURS, checkin: '', qrOpen: false, menuQ: '', menuCat: '',
  };
  let timer: number | undefined;

  const spaceName = (code: string) => S.spaces.find((s) => s.code === code)?.name ?? code;
  const bookable = () => S.spaces.filter((s) => s.kind !== 'classroom');
  const rule = (space: string) => { try { return findRule(S.rules, space, S.customer!.customer_type); } catch { return null; } };
  const typeLabel = (c: Customer) => (c.customer_type === 'student' ? 'طالب' : 'غير طالب');

  async function loadBookings() {
    const from = new Date(), to = new Date(from.getTime() + 14 * 86400e3);
    [S.bookings, S.busy_slots, S.packs] = await Promise.all([api.myBookings(), api.calendar(from.toISOString(), to.toISOString()), api.packs()]);
  }

  // ------------------------------------------------------------------ data
  async function loadHome() {
    const [spaces, rules, session, packs, hours] = await Promise.all([api.spaces(), api.rules(), api.activeSession(), api.packs(), api.hours()]);
    S.hours = hours; S.spaces = spaces; S.checkin = await api.checkinCode().catch(() => ''); S.rules = rules; S.session = session; S.packs = packs;
    const floors = spaces.filter((s) => s.kind !== 'classroom');
    const passes = await Promise.all(floors.map(async (s) => [s.code, await api.hasDayPass(s.code)] as const));
    S.passes = Object.fromEntries(passes);
    S.charged = session ? await api.chargedToday(session.space_code) : 0;
    if (!floors.some((s) => s.code === S.buySpace)) S.buySpace = floors[0]?.code ?? '';
  }

  async function route(boot: Boot) {
    if (boot.kind === 'anon') { S.view = 'auth'; return; }
    S.customer = boot.customer;
    if (boot.kind === 'unconfirmed') { S.view = 'unconfirmed'; return; }
    await loadHome();
    S.view = 'home';
    await linkDeviceFromUrl();
  }

  /** The hotspot login page opens the app with ?mac=<device MAC>; link it once, then drop the parameter. */
  async function linkDeviceFromUrl() {
    const mac = new URLSearchParams(location.search).get('mac');
    if (!mac) return;
    try { await api.registerDevice(mac); S.msg = { type: 'ok', text: 'تم ربط جهازك بالواي فاي ✓' }; }
    catch (e) { S.msg = { type: 'err', text: arabicError(e) }; }
    history.replaceState(null, '', location.pathname);
  }

  async function guarded(fn: () => Promise<void>, okText?: string) {
    if (S.busy) return;
    S.busy = true; S.msg = null; render();
    try { await fn(); if (okText) S.msg = { type: 'ok', text: okText }; }
    catch (e) { S.msg = { type: 'err', text: arabicError(e) }; }
    finally { S.busy = false; render(); }
  }

  // ------------------------------------------------------------------ views
  const banner = () => (S.msg ? `<div class="banner ${S.msg.type}" role="${S.msg.type === 'err' ? 'alert' : 'status'}">${esc(S.msg.text)}</div>` : '');

  function authView() {
    const login = S.authTab === 'login';
    return `
      <header class="hero"><h1>أهلاً بيك في مساحة العمل</h1><p>سجّل مرة واحدة، وبعد كده الدخول برقم موبايلك بس.</p></header>
      ${banner()}
      <div class="tabs" role="tablist">
        <button role="tab" aria-selected="${login}" data-act="tab-login">دخول</button>
        <button role="tab" aria-selected="${!login}" data-act="tab-register">تسجيل جديد</button>
      </div>
      ${login ? `
      <form data-form="login" class="card" autocomplete="on">
        <label>رقم الموبايل<input name="phone" type="tel" inputmode="tel" dir="ltr" placeholder="01012345678" required autocomplete="tel"></label>
        <button class="primary" ${S.busy ? 'disabled' : ''}>دخول</button>
        <p class="hint">لو ده جهازك المعتاد هتدخل مباشرة. لو جهاز جديد هيوصلك رابط على إيميلك المسجل.</p>
      </form>` : `
      <form data-form="register" class="card" autocomplete="on">
        <label>الاسم<input name="name" required minlength="2" autocomplete="name"></label>
        <label>رقم الموبايل<input name="phone" type="tel" inputmode="tel" dir="ltr" placeholder="01012345678" required autocomplete="tel"></label>
        <label>الإيميل<input name="email" type="email" dir="ltr" required autocomplete="email"></label>
        <fieldset><legend>النوع</legend>
          <label class="radio"><input type="radio" name="type" value="student" checked> طالب / طالبة</label>
          <label class="radio"><input type="radio" name="type" value="non_student"> غير طالب</label>
        </fieldset>
        <button class="primary" ${S.busy ? 'disabled' : ''}>تسجيل</button>
        <p class="hint">هنبعتلك رابط تأكيد على الإيميل. التسجيل مرة واحدة فقط.</p>
      </form>`}`;
  }

  const checkEmailView = () => `
    <header class="hero"><h1>شوف إيميلك 📧</h1></header>${banner()}
    <div class="card"><p>لو البيانات صحيحة هيوصلك رابط على الإيميل المسجل. افتحه من نفس الموبايل وهتدخل تلقائيًا.</p>
    <button data-act="back-auth">رجوع</button></div>`;

  const unconfirmedView = () => `
    <header class="hero"><h1>أكّد إيميلك الأول</h1></header>${banner()}
    <div class="card"><p>لسه ماأكدتش الإيميل <b dir="ltr">${esc(S.customer?.email)}</b>. افتح الرابط اللي وصلك وبعدين اضغط تحديث.</p>
    <button class="primary" data-act="refresh">أكدت — تحديث</button>
    <button data-act="resend" ${S.busy ? 'disabled' : ''}>ابعت الرابط تاني</button>
    <button data-act="signout" class="link">خروج</button></div>`;

  function priceLine(space: string) {
    const r = rule(space);
    if (!r || r.hourlyRate == null) return 'بالباقات والعروض';
    return `${egp(r.hourlyRate)}/ساعة${r.dayCap != null ? ` — فل داي ${egp(r.dayCap)}` : ''}`;
  }

  function sessionCard() {
    const s = S.session!;
    return `
      <section class="card session" aria-live="polite">
        <h2>سيشن شغالة</h2>
        <p class="space">${esc(spaceName(s.space_code))}</p>
        <div class="live"><span class="clock" id="live-clock" dir="ltr">00:00:00</span>
          <span class="amount">التكلفة الحالية: <b id="live-amount">—</b></span></div>
        <p class="hint" id="live-note"></p>
        <button class="danger" data-act="close-session" ${S.busy ? 'disabled' : ''}>إنهاء السيشن</button>
        <p class="hint">الإنترنت بيشتغل طول ما السيشن شغالة، وبيتقطع تلقائيًا بعد الإنهاء.</p>
      </section>`;
  }

  function lastCloseCard() {
    const c = S.lastClose!;
    return `
      <section class="card receipt">
        <h2>تم إنهاء السيشن</h2>
        <p>المدة المحسوبة: <b>${duration(c.billed_minutes)}</b></p>
        <p>الإجمالي: <b id="close-amount">${egp(c.amount)}</b>${c.day_pass ? ' (مغطاة بالفل داي)' : ''}</p>
        ${c.amount > 0 ? `<button class="primary" data-act="pay-session" data-id="${esc(c.session_id)}">ادفع بالمحفظة</button>
        <p class="hint">أو ادفع كاش عند الكاشير.</p>` : ''}
        <button class="link" data-act="dismiss-close">تمام</button>
      </section>`;
  }

  function checkinCard() {
    if (!S.checkin) return '';
    return `<details class="card qr-card" id="checkin" ${S.qrOpen ? 'open' : ''}><summary>كود الدخول السريع</summary><div class="qr" data-code="${esc(S.checkin)}">${qrSvg(S.checkin, 200)}</div><p class="hint">وري الكود ده للاستف علشان يفتح لك السيشن من غير ما تكتب رقمك.</p></details>`;
  }
  function pickerCard() {
    const open = isOpen(S.hours, new Date());
    return `
      <section class="card" id="start-card"><h2>ابدأ سيشن</h2><p class="hours-line ${open ? 'is-open' : 'is-closed'}" id="hours-status">${esc(statusLine(S.hours, new Date()))}</p>
        <div class="grid">${bookable().map((s) => `
          <button class="space-btn" data-act="open" data-space="${esc(s.code)}" ${S.busy || !open ? 'disabled' : ''}>
            <b>${esc(s.name)}</b><small>${esc(priceLine(s.code))}</small></button>`).join('')}
        </div>
      </section>`;
  }

  function buyCard() {
    const type = S.customer!.customer_type;
    const passes = S.spaces.filter((s) => s.kind === 'floor').map((s) => {
      const p = (() => { try { return dayPassPrice(S.rules, s.code, type); } catch { return null; } })();
      if (p == null) return '';
      const owned = S.passes[s.code];
      return `<button class="space-btn" data-act="buy-pass" data-space="${esc(s.code)}" ${owned || S.busy ? 'disabled' : ''}>
        <b>فل داي — ${esc(s.name)}</b><small>${egp(p)} ${owned ? '· معاك فل داي النهاردة ✓' : ''}</small></button>`;
    }).join('');
    const hrs = [0.5, 1, 2, 3, 4, 5, 6, 8];
    let hoursPrice = '';
    try { hoursPrice = egp(priceFor(S.rules, S.buySpace, type, S.buyHours * 60, 0)); } catch { /* no rule */ }
    return `
      <section class="card"><h2>اشتري وقت</h2>
        <div class="grid">${passes}</div>
        <form data-form="hours" class="row">
          <label>المكان<select name="space">${bookable().map((s) => `<option value="${esc(s.code)}" ${s.code === S.buySpace ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
          <label>الساعات<select name="hours">${hrs.map((h) => `<option value="${h}" ${h === S.buyHours ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
          <button class="primary" ${S.busy ? 'disabled' : ''}>اشتري${hoursPrice ? ` — ${hoursPrice}` : ''}</button>
        </form>
        ${S.packs.length ? `<p class="hint">رصيدك: ${S.packs.map((p) => `${esc(spaceName(p.space_code))} ${duration(p.minutes_left)}`).join(' · ')}</p>` : ''}
      </section>`;
  }

  const homeView = () => `
    <header class="top"><div><h1>أهلاً ${esc(S.customer!.name)}</h1><span class="badge">${typeLabel(S.customer!)}</span></div>
      <button class="link" data-act="signout">خروج</button></header>
    ${banner()}
    ${S.session ? sessionCard() : (S.lastClose ? lastCloseCard() : '')}
    ${S.session ? '' : pickerCard()}
    ${S.session ? '' : checkinCard()}
    ${buyCard()}`;

  function menuView() {
    const total = Object.entries(S.cart).reduce((s, [id, q]) => s + (S.items.find((i) => i.id === id)?.price ?? 0) * q, 0);
    const count = Object.values(S.cart).reduce((a, b) => a + b, 0);
    const term = S.menuQ.trim().toLowerCase();
    const itemsOf = (cat: string) => S.items.filter((i) => i.category_id === cat && (!term || i.name.toLowerCase().includes(term) || (i.description ?? '').toLowerCase().includes(term)));
    const shown = S.cats.filter((c) => (!S.menuCat || c.id === S.menuCat) && itemsOf(c.id).length > 0);
    return `
      <header class="top"><h1>المنيو</h1></header>${banner()}
      ${S.lastOrder ? `<section class="card receipt"><h2>تم إرسال طلبك ✓</h2><p>الإجمالي: <b id="order-total">${egp(S.lastOrder.total)}</b></p>
        <button class="primary" data-act="pay-order" data-id="${esc(S.lastOrder.order_id)}">ادفع بالمحفظة</button>
        <p class="hint">أو ادفع كاش للكاشير.</p><button class="link" data-act="dismiss-order">تمام</button></section>` : ''}
      ${!S.session ? '<p class="banner err">لازم تبدأ سيشن الأول علشان تطلب.</p>' : ''}
      <form data-form="menu-search" class="inline" role="search"><input name="q" type="search" value="${esc(S.menuQ)}" placeholder="دوّر في المنيو" aria-label="بحث في المنيو"><button>بحث</button></form>
      <div class="chips" role="group" aria-label="الأقسام"><button class="chip" data-act="cat" data-id="" aria-pressed="${S.menuCat === ''}">الكل</button>${S.cats.map((c) => `<button class="chip" data-act="cat" data-id="${esc(c.id)}" aria-pressed="${S.menuCat === c.id}">${esc(c.name)}</button>`).join('')}</div>
      ${shown.length === 0 ? '<p class="hint" id="menu-empty">مفيش صنف بالاسم ده.</p>' : ''}
      ${shown.map((c) => `<section class="card"><h2>${esc(c.name)}</h2>${itemsOf(c.id).map((i) => `
        <div class="item"><div><b>${esc(i.name)}</b>${i.description ? `<small>${esc(i.description)}</small>` : ''}</div>
          <div class="qty"><span class="price">${egp(i.price)}</span>
            <button aria-label="أقل" data-act="dec" data-id="${esc(i.id)}">−</button>
            <output data-qty="${esc(i.id)}">${S.cart[i.id] ?? 0}</output>
            <button aria-label="أكتر" data-act="inc" data-id="${esc(i.id)}">+</button></div></div>`).join('')}</section>`).join('')}
      <div class="cartbar"><span>${count} صنف — <b id="cart-total">${egp(total)}</b></span>
        <button class="primary" data-act="order" ${count === 0 || !S.session || S.busy ? 'disabled' : ''}>اطلب</button></div>`;
  }

  const invoicesView = () => `
    <header class="top"><h1>فواتيري</h1></header>${banner()}
    <section class="card">${S.invoices.length ? S.invoices.map((p) => `
      <div class="item"><div><b>${esc(KIND_LABEL[p.kind] ?? p.kind)}</b><small>${esc(new Date(p.created_at).toLocaleString('ar-EG'))}</small></div>
        <div class="qty"><span class="price">${egp(p.amount)}</span><span class="badge s-${esc(p.status)}">${esc(STATUS_LABEL[p.status] ?? p.status)}</span></div></div>`).join('')
      : '<p class="hint">مفيش فواتير لسه.</p>'}</section>`;

  function offersView() {
    const label = { weekly: 'أسبوعي', monthly: 'شهري' } as const;
    const card = (o: OfferRow) => `<div class="item"><div><b>${esc(o.name)}</b><small>${esc(label[o.period])} · ${duration(o.minutes)} · صالح ${o.valid_days} يوم · ${esc(spaceName(o.space_code))}</small></div>
      <div class="qty"><span class="price">${egp(o.price)}</span><button class="primary" data-act="buy-offer" data-id="${esc(o.id)}" ${S.busy ? 'disabled' : ''}>اشترِ</button></div></div>`;
    return `<header class="top"><h1>العروض</h1></header>${banner()}
      ${S.packs.length ? `<p class="card">رصيدك: ${S.packs.map((p) => `${esc(spaceName(p.space_code))} ${duration(p.minutes_left)}`).join(' · ')}</p>` : ''}
      ${(['weekly', 'monthly'] as const).map((p) => { const rows = S.offers.filter((o) => o.period === p); return rows.length ? `<section class="card"><h2>عروض ${label[p]}</h2>${rows.map(card).join('')}</section>` : ''; }).join('')
        || '<p class="hint center">مفيش عروض متاحة حاليًا.</p>'}`;
  }

  function bookingsView() {
    const left = S.packs.filter((p) => p.space_code === 'classroom').reduce((a, p) => a + p.minutes_left, 0);
    const reserved = S.bookings.reduce((a, b) => a + (Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000, 0);
    const days = new Map<string, BusySlot[]>();
    for (const s of S.busy_slots) days.set(slotDay(s.starts_at), [...(days.get(slotDay(s.starts_at)) ?? []), s]);
    const durations = [0.5, 1, 1.5, 2, 3, 4, 6, 8];
    return `<header class="top"><h1>حجز الكلاس روم</h1></header>${banner()}
      <p class="card">رصيدك: <b>${duration(left)}</b> · محجوز: <b>${duration(reserved)}</b> · متاح للحجز: <b>${duration(Math.max(0, left - reserved))}</b></p>
      ${left > 0 ? `<form data-form="book" class="card row"><h2>حجز جديد</h2>
        <label>اليوم<input name="date" type="date" required></label>
        <label>الساعة<input name="time" type="time" step="900" required></label>
        <label>المدة<select name="hours">${durations.map((h) => `<option value="${h}">${duration(h * 60)}</option>`).join('')}</select></label>
        <button class="primary" ${S.busy ? 'disabled' : ''}>احجز</button></form>`
        : '<p class="card hint">محتاج عرض أسبوعي أو شهري الأول عشان تحجز — شوف تبويب العروض.</p>'}
      <section class="card"><h2>حجوزاتي</h2>${S.bookings.map((b) => `<div class="item"><div><b>${esc(slotDay(b.starts_at))}</b><small>${esc(slotTime(b.starts_at))} – ${esc(slotTime(b.ends_at))}</small></div>
        <button data-act="cancel-booking" data-id="${esc(b.id)}" ${S.busy ? 'disabled' : ''}>إلغاء</button></div>`).join('') || '<p class="hint">مفيش حجوزات جاية.</p>'}</section>
      <section class="card"><h2>الأوقات المشغولة (١٤ يوم)</h2>${[...days].map(([d, xs]) => `<div class="item"><div><b>${esc(d)}</b>
        <small>${xs.map((s) => `${esc(slotTime(s.starts_at))} – ${esc(slotTime(s.ends_at))}${s.mine ? ' (حجزك)' : ''}`).join(' · ')}</small></div></div>`).join('') || '<p class="hint">الكلاس فاضي الأيام الجاية.</p>'}</section>`;
  }

  const nav = () => `<nav class="bottom">
    <button data-act="go-home" aria-current="${S.view === 'home'}">الرئيسية</button>
    <button data-act="go-menu" aria-current="${S.view === 'menu'}">المنيو</button>
    <button data-act="go-offers" aria-current="${S.view === 'offers'}">العروض</button>
    <button data-act="go-bookings" aria-current="${S.view === 'bookings'}">الحجز</button>
    <button data-act="go-invoices" aria-current="${S.view === 'invoices'}">فواتيري</button></nav>`;

  /** Gateway checkout when configured; otherwise show the manual wallet-transfer instructions. */
  async function pay(req: CheckoutRequest) {
    const r = await api.checkout(req);
    if (r.manual) { S.manual = r.manual; return; }
    location.href = r.checkout_url!;
  }
  const ORDER_AR: Record<string, string> = { new: 'اتبعت للمطبخ', preparing: 'بيتحضّر', ready: 'جاهز — استلمه من الكاشير ✓' };
  const ordersLive = () => !S.myOrders.length ? '' : `<section class="card" id="my-orders"><h2>طلباتك</h2>${S.myOrders.map((o) => `<div class="item"><span>${egp(o.total)}</span><b data-ostatus="${esc(o.status)}">${esc(ORDER_AR[o.status] ?? o.status)}</b></div>`).join('')}</section>`;
  /** Poll the customer's open orders; a status change to "ready" beeps/vibrates and shows a message without reloading. */
  let polling = false, orderTicks = 0;
  async function pollOrders() {
    if (polling || !S.customer || S.view === 'auth' || !navigator.onLine) return;
    polling = true;
    try {
      const fresh = await api.myOrders();
      const before = new Map(S.myOrders.map((o) => [o.id, o.status]));
      const nowReady = fresh.find((o) => o.status === 'ready' && before.get(o.id) && before.get(o.id) !== 'ready');
      const changed = JSON.stringify(fresh.map((o) => [o.id, o.status])) !== JSON.stringify(S.myOrders.map((o) => [o.id, o.status]));
      S.myOrders = fresh;
      if (nowReady) { S.toast = 'طلبك جاهز ✓ استلمه من الكاشير'; try { navigator.vibrate?.([200, 100, 200]); } catch { /* none */ } }
      if (changed || nowReady) { const typing = root.contains(document.activeElement) && ['INPUT', 'SELECT', 'TEXTAREA'].includes((document.activeElement as HTMLElement).tagName); if (!typing) render(); }
    } catch { /* offline: retry on next tick */ } finally { polling = false; }
  }
  const toastBar = () => S.toast ? `<div class="bar ok" role="status" id="order-toast">${esc(S.toast)} <button class="link" data-act="dismiss-toast">تمام</button></div>` : '';
  const manualPanel = () => {
    const m = S.manual; if (!m) return '';
    const one = m.receivers.length === 1 ? m.receivers[0] : undefined;
    const target = one
      ? `<p>حوّل <b>${egp(m.amount)}</b> بالظبط على <b>${esc(WALLET_LABEL[one.wallet] ?? one.wallet)}</b> رقم:</p>
         <div class="item"><b dir="ltr" class="num">${esc(one.number)}</b><button type="button" class="link" data-act="copy" data-text="${esc(one.number)}">نسخ الرقم</button></div>${one.label ? `<p class="hint">${esc(one.label)}</p>` : ''}`
      : `<p>حوّل <b>${egp(m.amount)}</b> بالظبط على واحد من الأرقام دي، وبعدين اكتب بيانات التحويل:</p>
         ${m.receivers.map((r) => `<div class="item"><span>${esc(WALLET_LABEL[r.wallet] ?? r.wallet)}${r.label ? ` <small>${esc(r.label)}</small>` : ''}</span><b dir="ltr">${esc(r.number)}</b></div>`).join('')}`;
    return `<section class="card" id="manual-pay"><h2>ادفع بتحويل محفظة</h2>
      ${target}
      <form data-form="claim" class="stack">
        ${one ? `<input type="hidden" name="wallet" value="${esc(one.wallet)}">` : `<label>حوّلت من أنهي محفظة<select name="wallet">${m.receivers.map((r) => `<option value="${esc(r.wallet)}">${esc(WALLET_LABEL[r.wallet] ?? r.wallet)}</option>`).join('')}</select></label>`}
        <label>رقم موبايلك اللي حوّلت منه<input name="phone" dir="ltr" inputmode="tel" required pattern="[0-9+ ]{8,16}"></label>
        <label>رقم العملية (من رسالة التحويل)<input name="ref" dir="ltr" required pattern="[0-9A-Za-z-]{6,40}" minlength="6"></label>
        <button class="primary" ${S.busy ? 'disabled' : ''}>أكدت التحويل</button>
        <button type="button" class="link" data-act="manual-cancel">إلغاء</button>
      </form><p class="hint">الموظف بيراجع التحويل وبيتفعّل طلبك بعد التأكد (دقايق).</p></section>`;
  };

  function render() {
    const views: Record<View, () => string> = {
      loading: () => '<p class="hint center">جاري التحميل…</p>', auth: authView, check_email: checkEmailView,
      unconfirmed: unconfirmedView, home: homeView, menu: menuView, offers: offersView, bookings: bookingsView, invoices: invoicesView,
    };
    const withNav = S.view === 'home' || S.view === 'menu' || S.view === 'offers' || S.view === 'bookings' || S.view === 'invoices';
    root.innerHTML = `<main>${toastBar()}${manualPanel()}${S.view === 'menu' || S.view === 'home' ? ordersLive() : ''}${views[S.view]()}</main>${withNav ? nav() : ''}`;
    tick();
  }

  // ------------------------------------------------------------------ live estimate (updates text only — keeps focus/scroll)
  function tick() {
    if (++orderTicks % 10 === 0) void pollOrders();
    if (S.view !== 'home' || !S.session || !S.customer) return;
    const clockEl = root.querySelector('#live-clock'), amtEl = root.querySelector('#live-amount'), note = root.querySelector('#live-note');
    if (!clockEl || !amtEl) return;
    const opened = new Date(S.session.opened_at), now = new Date();
    clockEl.textContent = clock(now.getTime() - opened.getTime());
    const prepaid = S.packs.filter((p) => p.space_code === S.session!.space_code).reduce((a, p) => a + p.minutes_left, 0);
    const pass = !!S.passes[S.session.space_code];
    try {
      const est = liveEstimate(S.rules, S.session.space_code, S.customer.customer_type, opened, now, S.charged, prepaid, pass);
      amtEl.textContent = egp(est.amount);
      if (note) note.textContent = pass ? 'مغطاة بالفل داي' : (prepaid > 0 ? `بيتخصم أول ${duration(prepaid)} من رصيدك` : '');
    } catch { amtEl.textContent = 'بالباقة'; }
  }

  // ------------------------------------------------------------------ events
  const form = (e: Event) => formValues(e.target as HTMLFormElement);
  // the check-in card stays open across re-renders (polling would otherwise snap it shut under the customer's finger)
  root.addEventListener('toggle', (e) => { const t = e.target as HTMLElement; if (t.id === 'checkin') S.qrOpen = (t as HTMLDetailsElement).open; }, true);

  root.addEventListener('submit', (e) => {
    e.preventDefault();
    const kind = (e.target as HTMLElement).getAttribute('data-form');
    const f = form(e);
    if (kind === 'menu-search') { S.menuQ = f.q; return render(); }
    if (kind === 'login') guarded(async () => { await api.requestLogin(f.phone); S.view = 'check_email'; });
    if (kind === 'register') guarded(async () => {
      await api.register({ name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), type: f.type as any });
      S.view = 'check_email';
    });
    if (kind === 'book') guarded(async () => {
      const start = cairoIso(f.date, f.time), end = new Date(Date.parse(start) + Number(f.hours) * 3600e3).toISOString();
      await api.bookClassroom(start, end); await loadBookings();
    }, 'تم الحجز');
    if (kind === 'claim') guarded(async () => {
      await api.submitWalletClaim(S.manual!.payment_id, f.wallet, f.phone, f.ref.trim()); S.manual = null;
    }, 'اتسجّل التحويل — الموظف هيراجعه ويفعّل طلبك.');
    if (kind === 'hours') guarded(async () => {
      await pay({ kind: 'hours', space: f.space, hours: Number(f.hours) });
    });
  });

  root.addEventListener('change', (e) => {
    const t = e.target as HTMLSelectElement;
    if (t.closest('[data-form="hours"]')) {
      const fd = new FormData(t.closest('form') as HTMLFormElement);
      S.buySpace = String(fd.get('space')); S.buyHours = Number(fd.get('hours')); render();
    }
  });

  root.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
    if (!el) return;
    const { act, id, space } = dataOf(el);
    const bump = (d: number) => {
      const q = Math.min(50, Math.max(0, (S.cart[id] ?? 0) + d));
      if (q) S.cart[id] = q; else delete S.cart[id];
      render();
    };
    switch (act) {
      case 'tab-login': S.authTab = 'login'; S.msg = null; return render();
      case 'tab-register': S.authTab = 'register'; S.msg = null; return render();
      case 'back-auth': S.view = 'auth'; S.msg = null; return render();
      case 'signout': return void guarded(async () => { await api.signOut(); S.customer = null; S.view = 'auth'; });
      case 'refresh': return void guarded(async () => { await route(await api.bootstrap()); });
      case 'resend': return void guarded(async () => { await api.resendConfirmation(); }, 'بعتنالك الرابط تاني.');
      case 'open': return void guarded(async () => { await api.openSession(space); S.lastClose = null; await loadHome(); });
      case 'close-session': return void guarded(async () => { S.lastClose = await api.closeSession(S.session!.id); await loadHome(); });
      case 'dismiss-close': S.lastClose = null; return render();
      case 'dismiss-order': S.lastOrder = null; return render();
      case 'dismiss-toast': S.toast = ''; return render();
      case 'copy': return void (async () => { const t = el.dataset.text ?? ''; try { await navigator.clipboard.writeText(t); el.textContent = 'اتنسخ ✓'; } catch { const r = document.createRange(); const n = el.parentElement?.querySelector('.num'); if (n) { r.selectNodeContents(n); const sel = getSelection(); sel?.removeAllRanges(); sel?.addRange(r); } el.textContent = 'اضغط مطوّلًا للنسخ'; } })();
      case 'manual-cancel': S.manual = null; return render();
      case 'pay-session': return void guarded(async () => { await pay({ kind: 'session', session: id }); });
      case 'pay-order': return void guarded(async () => { await pay({ kind: 'order', order: id }); });
      case 'buy-pass': return void guarded(async () => { await pay({ kind: 'day_pass', space }); });
      case 'cat': S.menuCat = id; return render();
      case 'inc': return bump(1);
      case 'dec': return bump(-1);
      case 'order': return void guarded(async () => {
        const items = Object.entries(S.cart).map(([item, qty]) => ({ item, qty }));
        S.lastOrder = await api.createOrder(S.session!.id, items); S.cart = {};
      });
      case 'go-home': return void guarded(async () => { await loadHome(); S.view = 'home'; });
      case 'go-menu': return void guarded(async () => { const m = await api.menu(); S.cats = m.categories; S.items = m.items; S.session = await api.activeSession(); S.view = 'menu'; });
      case 'go-offers': return void guarded(async () => { [S.offers, S.packs] = await Promise.all([api.offers(), api.packs()]); if (!S.spaces.length) S.spaces = await api.spaces(); S.view = 'offers'; });
      case 'buy-offer': return void guarded(async () => { await pay({ kind: 'offer', offer: id }); });
      case 'go-bookings': return void guarded(async () => { await loadBookings(); S.view = 'bookings'; });
      case 'cancel-booking': return void guarded(async () => { await api.cancelBooking(id); await loadBookings(); }, 'تم إلغاء الحجز');
      case 'go-invoices': return void guarded(async () => { S.invoices = await api.invoices(); S.view = 'invoices'; });
    }
  });

  // ------------------------------------------------------------------ boot
  return {
    async start() {
      if (timer) clearInterval(timer);
      S.view = 'loading'; S.msg = null;
      render();
      try { await route(await api.bootstrap()); }
      catch (e) { S.view = 'auth'; S.msg = { type: 'err', text: arabicError(e) }; }
      render();
      timer = window.setInterval(tick, 1000);
    },
    stop() { if (timer) clearInterval(timer); },
  };
}
