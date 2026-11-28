import { liveEstimate } from '../../../packages/pricing-engine/src';
import { esc, egp, clock, duration, slotDay, slotTime } from '../../customer-pwa/src/format';
import { isOpen, statusLine, DAY_AR } from '../../shared/hours';
import { TITLES, ICON } from '../../../supabase/functions/_shared/alerts';
import { WALLET_LABEL } from './api';
import { KIND_AR, NEXT, STATUS_AR, alertDetail } from './tabs';

import type { Me } from './api';
import type { State } from './state';

/** What the views need from the app: the state object and four small read-only lookups. */
export interface ViewCtx {
  S: State; role: () => Me['role'] | undefined; hasShift: () => boolean; needsShift: () => boolean;
  spaceName: (code: string) => string; bookable: () => State['spaces'];
}

/** Pure HTML renderers: each returns a string from the current state; no events, no network. */
export function createViews({ S, role, hasShift, needsShift, spaceName, bookable }: ViewCtx) {
  const banner = () => (S.msg ? `<div class="banner ${S.msg.type}" role="${S.msg.type === 'err' ? 'alert' : 'status'}">${esc(S.msg.text)}</div>` : '');

  const shiftGate = () => (needsShift() ? '<p class="banner err">افتح الشيفت الأول من تبويب «الشيفت» — من غيره مينفعش تسجّل أي بيع أو سيشن.</p>' : '');

  const loginView = () => `
    <header class="hero"><h1>دخول الموظفين</h1></header>${banner()}
    <form data-form="login" class="card">
      <label>الإيميل<input name="email" type="email" dir="ltr" required autocomplete="username"></label>
      <label>كلمة السر<input name="password" type="password" dir="ltr" required autocomplete="current-password"></label>
      <button class="primary" ${S.busy ? 'disabled' : ''}>دخول</button>
    </form>`;

  function sessionsView() {
    const now = new Date();
    const rows = S.live.map((s) => {
      let est = '—';
      try { est = egp(liveEstimate(S.rules, s.space_code, s.customer_type, new Date(s.opened_at), now).amount); } catch { est = 'بالباقة'; }
      return `<tr><td>${esc(s.name)}${S.firstVisit.has(s.customer_id) ? ' <span class="badge first">أول زيارة</span>' : ''}<small dir="ltr">${esc(s.phone)}</small></td><td>${esc(spaceName(s.space_code))}</td>
        <td class="num" data-live="${esc(s.opened_at)}" data-space="${esc(s.space_code)}" data-type="${esc(s.customer_type)}"><span class="t">${clock(now.getTime() - new Date(s.opened_at).getTime())}</span><small class="est">تقريبي ${est}</small></td>
        <td><button class="danger" data-act="close-session" data-id="${esc(s.id)}" data-name="${esc(s.name)}" data-cust="${esc(s.customer_id)}" ${S.busy ? 'disabled' : ''}>إنهاء</button></td></tr>`;
    }).join('');
    return `${banner()}${shiftGate()}
      <section class="card"><h2>سيشن جديدة</h2>
        ${S.scanning ? `<div class="scan" id="scan"><video id="scan-video" muted playsinline aria-label="الكاميرا"></video><p class="hint">وجّه الكاميرا على كود العميل…</p><button data-act="scan-stop">إلغاء</button></div>`
          : `<button class="primary" data-act="scan-start" ${S.busy ? 'disabled' : ''}>مسح كود العميل (QR)</button>`}
        <form data-form="search" class="inline"><input name="q" value="${esc(S.q)}" placeholder="رقم الموبايل أو الاسم" dir="auto" aria-label="بحث عن عميل"><button>بحث</button></form>
        ${S.found.map((c) => `<form data-form="open" class="inline found" data-cust="${esc(c.id)}"><span><b>${esc(c.name)}</b> <small dir="ltr">${esc(c.phone)}</small> <small>${c.customer_type === 'student' ? 'طالب' : 'غير طالب'}${c.email_confirmed ? '' : ' · إيميل غير مؤكد'}</small></span>
          <select name="space" aria-label="المكان">${bookable().map((s) => `<option value="${esc(s.code)}">${esc(s.name)}</option>`).join('')}</select>
          <button class="primary" ${c.email_confirmed && !S.busy ? '' : 'disabled'}>ابدأ</button></form>`).join('')}
      </section>
      ${S.lastClose ? `<section class="card receipt"><h2>تم إنهاء سيشن ${esc(S.lastClose.name)}</h2><p>المدة المحسوبة ${duration(S.lastClose.billed_minutes)} — الإجمالي <b id="close-amount">${egp(S.lastClose.amount)}</b>${S.lastClose.day_pass ? ' (فل داي)' : ''}</p>
        ${S.lastClose.amount > 0 ? `<button class="primary" data-act="cash-session" data-id="${esc(S.lastClose.session_id)}" data-cust="${esc(S.lastClose.customer_id)}" ${needsShift() || S.busy ? 'disabled' : ''}>تحصيل كاش ${egp(S.lastClose.amount)}</button>` : ''}
        <button class="link" data-act="dismiss-close">إغلاق</button></section>` : ''}
      <section class="card" id="occupancy"><h2>الإشغال الآن</h2><p class="hours-line ${isOpen(S.hours, new Date()) ? 'is-open' : 'is-closed'}" id="hours-status">${esc(statusLine(S.hours, new Date()))}</p>
        ${S.occ.map((o) => { const pct = o.capacity ? Math.min(100, Math.round((o.in_use / o.capacity) * 100)) : 0; const full = o.capacity != null && o.in_use >= o.capacity;
          return `<div class="occ" data-space="${esc(o.space_code)}"><div class="item"><div><b>${esc(o.name)}</b><small>${o.capacity == null ? `${o.in_use} داخل — بدون حد أقصى` : full ? 'مكتمل' : `${o.free} مقعد فاضي من ${o.capacity}`}</small></div><span class="price num">${o.in_use}${o.capacity == null ? '' : ` / ${o.capacity}`}</span></div>
          ${o.capacity == null ? '' : `<div class="meter${full ? ' full' : pct >= 80 ? ' high' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${o.capacity}" aria-valuenow="${o.in_use}" aria-label="${esc(o.name)}"><i data-pct="${Math.round(pct / 5) * 5}"></i></div>`}</div>`; }).join('')}
      </section>
      <section class="card"><h2>السيشنات الشغالة (${S.live.length})</h2>
        ${rows ? `<table><thead><tr><th>العميل</th><th>المكان</th><th>المدة</th><th></th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="hint">مفيش سيشنات شغالة.</p>'}
      </section>
      <section class="card"><h2>مقفولة ومحتاجة تحصيل (${S.unpaid.length})</h2>
        ${S.unpaid.length > 1 ? `<div class="item" id="group-bar"><label class="check"><input type="checkbox" data-act="sel-all" ${S.sel.size === S.unpaid.length ? 'checked' : ''}> تحديد الكل</label><button class="primary" data-act="cash-group" ${S.sel.size === 0 || needsShift() || S.busy ? 'disabled' : ''}>تحصيل المحدد (${S.sel.size}) — ${egp(S.unpaid.filter((u) => S.sel.has(u.id)).reduce((a, u) => a + u.amount, 0))}</button></div>` : ''}
        ${S.unpaid.map((u) => `<div class="item"><label class="check"><input type="checkbox" data-act="sel" data-id="${esc(u.id)}" ${S.sel.has(u.id) ? 'checked' : ''} aria-label="تحديد ${esc(u.name)}"></label><div class="grow"><b>${esc(u.name)}</b><small>${esc(spaceName(u.space_code))}</small></div>
          <div class="qty"><span class="price">${egp(u.amount)}</span><button class="primary" data-act="cash-session" data-id="${esc(u.id)}" data-cust="${esc(u.customer_id)}" ${needsShift() || S.busy ? 'disabled' : ''}>كاش</button></div></div>`).join('') || '<p class="hint">مفيش.</p>'}
      </section>
      ${role() === 'admin' || role() === 'owner' ? `<section class="card"><h2>تعديل وقت سيشن مقفولة</h2>
        <form data-form="adjust" class="row"><label>رقم السيشن<input name="id" dir="ltr" required></label><label>وقت الإنهاء الجديد<input name="at" type="datetime-local" required></label>
        <label>السبب<input name="reason" required minlength="5"></label><button ${S.busy ? 'disabled' : ''}>تعديل</button></form></section>` : ''}`;
  }

  function ordersView() {
    const qtyTotal = Object.values(S.cart).reduce((a, b) => a + b, 0);
    const total = Object.entries(S.cart).reduce((s, [id, q]) => s + (S.items.find((i) => i.id === id)?.price ?? 0) * q, 0);
    return `${banner()}${shiftGate()}
      <section class="card"><h2>طلب جديد</h2>
        <label>العميل (سيشن شغالة)<select name="cartCustomer" data-bind="cartCustomer"><option value="">— اختر —</option>${S.live.map((s) => `<option value="${esc(s.customer_id)}|${esc(s.id)}" ${S.cartCustomer === `${s.customer_id}|${s.id}` ? 'selected' : ''}>${esc(s.name)} — ${esc(spaceName(s.space_code))}</option>`).join('')}</select></label>
        ${S.cats.map((c) => `<div class="cat"><b>${esc(c.name)}</b>${S.items.filter((i) => i.category_id === c.id && i.active).map((i) => `
          <div class="item"><span>${esc(i.name)} <small>${egp(i.price)}</small></span><span class="qty"><button aria-label="أقل" data-act="dec" data-id="${esc(i.id)}">−</button><output>${S.cart[i.id] ?? 0}</output><button aria-label="أكتر" data-act="inc" data-id="${esc(i.id)}">+</button></span></div>`).join('')}</div>`).join('')}
        <button class="primary" data-act="new-order" ${qtyTotal && S.cartCustomer && !needsShift() && !S.busy ? '' : 'disabled'}>أرسل الطلب — <span id="cart-total">${egp(total)}</span></button>
      </section>
      <section class="card"><h2>الطلبات (${S.orders.length})</h2>
        ${S.orders.map((o) => {
          const n = NEXT[o.status];
          return `<article class="order" data-order="${esc(o.id)}"><div class="item"><div><b>${esc(o.customer_name)}</b> <span class="badge">${esc(STATUS_AR[o.status] ?? o.status)}</span> ${o.payment_status === 'paid' ? '<span class="badge ok">مدفوع</span>' : '<span class="badge s-pending">غير مدفوع</span>'}<small>${esc(o.items)}</small></div><span class="price">${egp(o.total)}</span></div>
          <div class="actions">${n ? `<button data-act="status" data-id="${esc(o.id)}" data-to="${n.to}" ${S.busy ? 'disabled' : ''}>${n.label}</button>` : ''}
            ${o.payment_status === 'unpaid' ? `<button class="primary" data-act="cash-order" data-id="${esc(o.id)}" data-cust="${esc(o.customer_id)}" ${needsShift() || S.busy ? 'disabled' : ''}>كاش ${egp(o.total)}</button>` : ''}
            ${o.status !== 'delivered' && o.payment_status === 'unpaid' ? `<form data-form="cancel" data-id="${esc(o.id)}" class="inline"><input name="reason" placeholder="سبب الإلغاء" required minlength="3"><button class="danger">إلغاء</button></form>` : ''}</div></article>`;
        }).join('') || '<p class="hint">مفيش طلبات.</p>'}
      </section>`;
  }

  const reportsView = () => `${banner()}
    <section class="card" id="close-day"><h2>إغلاق اليوم</h2>
      <form data-form="close-day" class="inline"><input name="date" type="date" value="${esc(S.day?.date ?? S.to)}" aria-label="اليوم"><button class="primary" ${S.busy ? 'disabled' : ''}>اعرض تقرير اليوم</button>${S.day ? `<button type="button" data-act="day-step" data-to="-1" aria-label="اليوم السابق">‹</button><button type="button" data-act="day-step" data-to="1" aria-label="اليوم التالي">›</button>` : ''}</form>
      ${S.day ? `<div class="stats" id="day-report">
        <div class="stat"><b>${egp(S.day.revenue)}</b><span>إيراد اليوم</span></div><div class="stat"><b>${egp(S.day.cash_in - S.day.cash_out)}</b><span>صافي الكاش</span></div>
        <div class="stat"><b>${S.day.sessions_opened}</b><span>سيشنات اتفتحت</span></div><div class="stat"><b>${S.day.new_customers}</b><span>عملاء جدد</span></div>
        <div class="stat"><b>${egp(S.day.unpaid_amount)}</b><span>مقفول ومش متحصّل (${S.day.unpaid_closed_sessions})</span></div></div>
        ${Object.entries(S.day.by_method).map(([m, v]) => `<div class="item"><span>${m === 'cash' ? 'كاش' : 'محفظة'}</span><span class="price">${egp(v)}</span></div>`).join('')}
        ${Object.entries(S.day.by_space).map(([k, v]) => `<div class="item"><span>${esc(k === 'other' ? 'طلبات' : spaceName(k))}</span><span class="price">${egp(v)}</span></div>`).join('')}
        ${Object.entries(S.day.by_kind).map(([k, v]) => `<div class="item"><span>${esc(KIND_AR[k] ?? k)}</span><span class="price">${egp(v)}</span></div>`).join('')}
        ${S.day.sessions_still_active || S.day.open_shifts ? `<p class="banner err">لسه ${S.day.sessions_still_active} سيشن شغالة و${S.day.open_shifts} شيفت مفتوح — اقفلهم قبل ما تقفل اليوم.</p>` : '<p class="banner ok">مفيش سيشنات ولا شيفتات مفتوحة — اليوم جاهز للإقفال.</p>'}` : ''}
    </section>
    <form data-form="export" class="card"><h2>تصدير المدفوعات (Excel)</h2>
      <label>من<input name="from" type="date" value="${esc(S.from)}" required></label><label>إلى<input name="to" type="date" value="${esc(S.to)}" required></label>
      <button class="primary" ${S.busy ? 'disabled' : ''}>نزّل ملف CSV</button><p class="hint">كل المدفوعات المؤكدة في الفترة (بتوقيت القاهرة) — اسم العميل والنوع والطريقة والمبلغ والموظف والمرجع.</p></form>`;

  function transfersView() {
    const canEdit = role() === 'admin' || role() === 'owner';
    return `${banner()}${shiftGate()}
      <section class="card"><h2>تحويلات محافظ منتظرة (${S.claims.length})</h2>
        <p class="hint">افتح تطبيق المحفظة وتأكد إن التحويل وصل بنفس الرقم والمبلغ، وبعدين اكتب المبلغ اللي ظهر عندك واعتمد.</p>
        ${S.claims.map((c) => `<article class="order" data-claim="${esc(c.id)}"><div class="item"><div><b>${esc(c.customer_name)}</b> <small dir="ltr">${esc(c.customer_phone)}</small>
          <small>${esc(WALLET_LABEL[c.wallet] ?? c.wallet)} · من <span dir="ltr">${esc(c.sender_phone)}</span> · عملية <span dir="ltr">${esc(c.txn_ref)}</span> · ${esc(KIND_AR[c.kind] ?? c.kind)}</small></div><span class="price">${egp(c.amount)}</span></div>
          <form data-form="review-claim" data-id="${esc(c.id)}" class="inline"><input name="received" type="number" step="0.01" min="0" required placeholder="المبلغ اللي وصل" inputmode="decimal">
            <button class="primary" name="decision" value="approve" ${S.busy ? 'disabled' : ''}>اعتماد</button>
            <button class="danger" name="decision" value="reject" formnovalidate ${S.busy ? 'disabled' : ''}>رفض</button></form></article>`).join('') || '<p class="hint">مفيش تحويلات منتظرة.</p>'}
      </section>
      ${canEdit ? `<section class="card"><h2>أرقام استلام المحافظ</h2>
        ${S.receivers.map((r) => `<div class="item"><span>${esc(WALLET_LABEL[r.wallet] ?? r.wallet)} <b dir="ltr">${esc(r.number)}</b></span><button class="danger" data-act="drop-receiver" data-wallet="${esc(r.wallet)}" data-number="${esc(r.number)}">إيقاف</button></div>`).join('') || '<p class="hint">مفيش أرقام — العميل مش هيقدر يدفع بالتحويل.</p>'}
        <form data-form="add-receiver" class="inline"><select name="wallet">${Object.entries(WALLET_LABEL).sort(([a], [b]) => (a === 'etisalat_cash' ? -1 : b === 'etisalat_cash' ? 1 : 0)).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
          <input name="number" dir="ltr" required pattern="[0-9A-Za-z@._-]{5,40}" placeholder="الرقم / العنوان"><input name="label" placeholder="اسم (اختياري)" maxlength="40"><button class="primary">أضف</button></form></section>` : ''}`;
  }

  /** Kitchen board: only what still has to be made, oldest first, big buttons, waiting minutes. */

  function kitchenView() {
    const now = Date.now();
    const col = (st: 'new' | 'preparing' | 'ready', title: string) => {
      const rows = S.orders.filter((o) => o.status === st).sort((a, b) => a.created_at.localeCompare(b.created_at));
      return `<section class="card kcol" data-col="${st}"><h2>${title} (${rows.length})</h2>${rows.map((o) => {
        const mins = Math.max(0, Math.floor((now - new Date(o.created_at).getTime()) / 60000)), n = NEXT[o.status];
        return `<article class="order kitchen ${mins >= 10 ? 'late' : ''}" data-order="${esc(o.id)}"><div class="item"><div><b>${esc(o.customer_name)}</b><small>${esc(o.items)}</small>${o.notes ? `<small>📝 ${esc(o.notes)}</small>` : ''}</div><span class="price">${mins} د</span></div>
          ${n ? `<button class="primary big" data-act="status" data-id="${esc(o.id)}" data-to="${n.to}" ${S.busy ? 'disabled' : ''}>${n.label}</button>` : ''}</article>`;
      }).join('') || '<p class="hint">مفيش.</p>'}</section>`;
    };
    return `${banner()}<div class="kgrid">${col('new', 'جديد')}${col('preparing', 'قيد التحضير')}${col('ready', 'جاهز للتسليم')}</div>`;
  }

  // ------------------------------------------------------------------ live watcher (new orders / bookings -> alert staff)

  function shiftView() {
    if (role() === 'owner') return '<p class="banner">الأونر مش بيفتح شيفت.</p>';
    if (!hasShift()) return `${banner()}
      ${S.lastShiftClose ? `<section class="card receipt"><h2>تم قفل الشيفت</h2><p>المتوقع <b>${egp(S.lastShiftClose.expected)}</b> — المعدود <b>${egp(S.lastShiftClose.counted)}</b></p>
        <p id="shift-diff" class="${S.lastShiftClose.difference === 0 ? 'ok' : 'bad'}">الفرق: ${egp(S.lastShiftClose.difference)}</p></section>` : ''}
      <form data-form="start-shift" class="card"><h2>افتح الشيفت</h2><label>الكاش في الدرج (ج)<input name="cash" type="number" min="0" step="0.5" required inputmode="decimal"></label><button class="primary" ${S.busy ? 'disabled' : ''}>ابدأ الشيفت</button></form>`;
    const s = S.summary;
    return `${banner()}${s ? `<section class="card"><h2>الشيفت الحالي</h2><dl class="kv">
      <dt>كاش افتتاحي</dt><dd>${egp(s.opening_cash)}</dd><dt>مبيعات كاش</dt><dd id="s-in">${egp(s.cash_in)}</dd><dt>المتوقع في الدرج</dt><dd id="s-exp"><b>${egp(s.expected_cash)}</b></dd>
      <dt>سيشنات فتحتها / قفلتها</dt><dd>${s.sessions_opened} / ${s.sessions_closed}</dd><dt>طلبات</dt><dd>${s.orders_created}</dd><dt>سيشنات مقفولة بدون تحصيل</dt><dd>${s.unpaid_closed_sessions}</dd></dl></section>` : ''}
      <form data-form="close-shift" class="card"><h2>اقفل الشيفت</h2><label>الكاش المعدود فعليًا (ج)<input name="counted" type="number" min="0" step="0.5" required inputmode="decimal"></label><button class="danger" ${S.busy ? 'disabled' : ''}>قفل الشيفت</button>
      <p class="hint">أي فرق بين المتوقع والمعدود بيتسجّل ويتبلّغ للإدارة.</p></form>`;
  }

  function profileCard() {
    const p = S.profile; if (!p) return '';
    const wa = p.whatsapp ?? p.phone;
    return `<section class="card receipt" id="profile"><h2>${esc(p.name)} <span class="badge ${p.customer_type === 'student' ? '' : 's-pending'}">${p.customer_type === 'student' ? 'طالب' : 'غير طالب'}</span>${p.visits === 0 ? ' <span class="badge first">عميل جديد</span>' : ''}</h2>
      <div class="stats"><div class="stat"><b>${p.visits}</b><span>زيارة</span></div><div class="stat"><b>${egp(p.total_spent)}</b><span>إجمالي الدفع</span></div>
        <div class="stat"><b>${p.avg_minutes ? duration(p.avg_minutes) : '—'}</b><span>متوسط الزيارة</span></div><div class="stat"><b>${p.prepaid_minutes ? duration(p.prepaid_minutes) : '—'}</b><span>ساعات مدفوعة متبقية</span></div>
        ${p.unpaid_amount > 0 ? `<div class="stat"><b class="bad">${egp(p.unpaid_amount)}</b><span>مستحق</span></div>` : ''}</div>
      <p class="hint">${p.favorite_space ? `المكان المفضل: ${esc(spaceName(p.favorite_space))} · ` : ''}${p.last_visit ? `آخر زيارة: ${esc(new Date(p.last_visit).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo' }))} · ` : ''}${p.orders} طلب</p>
      <form data-form="whatsapp" data-id="${esc(p.id)}" class="inline"><input name="phone" dir="ltr" inputmode="tel" value="${esc(p.whatsapp ?? '')}" placeholder="واتساب (اختياري)" aria-label="واتساب"><button>حفظ</button>
        <a class="link" dir="ltr" href="https://wa.me/20${esc(wa.slice(1))}" target="_blank" rel="noopener noreferrer">فتح واتساب</a></form>
      <button class="link" data-act="profile-close">إغلاق</button></section>`;
  }

  function customersView() {
    return `${banner()}
      <section class="card"><h2>عميل جديد (حضوري)</h2><form data-form="add-customer" class="row">
        <label>الاسم<input name="name" required minlength="2"></label><label>الموبايل<input name="phone" dir="ltr" required inputmode="tel" placeholder="01012345678"></label>
        <label>الإيميل<input name="email" type="email" dir="ltr" required></label>
        <label>النوع<select name="type"><option value="student">طالب</option><option value="non_student">غير طالب</option></select></label><button class="primary" ${S.busy ? 'disabled' : ''}>إضافة</button></form></section>
      ${profileCard()}
      <section class="card"><h2>العملاء</h2><form data-form="search-customers" class="inline"><input name="q" value="${esc(S.q)}" placeholder="بحث" aria-label="بحث"><button>بحث</button></form>
        <p class="hint" id="customers-count">${S.found.length} عميل${S.found.length > 60 ? ' — يظهر أول 60، استخدم البحث' : ''}</p>
        ${S.found.slice(0, 60).map((c) => `<div class="item"><div class="who"><span class="avatar ${c.customer_type === 'student' ? 'st' : 'ns'}" aria-hidden="true">${esc([...c.name.trim()][0] ?? '؟')}</span>
          <div><b>${esc(c.name)}</b> <span class="badge ${c.customer_type === 'student' ? '' : 's-pending'}">${c.customer_type === 'student' ? 'طالب' : 'غير طالب'}</span>${c.email_confirmed ? '' : ' <span class="badge s-pending">غير مؤكد</span>'}<small dir="ltr">${esc(c.phone)} · ${esc(c.email)}</small></div><button class="link" data-act="profile" data-id="${esc(c.id)}">الملف</button></div>
          <form data-form="delete-customer" data-id="${esc(c.id)}" class="inline"><input name="reason" placeholder="سبب الحذف" required minlength="3"><button class="danger">حذف</button></form></div>`).join('') || '<p class="hint">مفيش نتائج.</p>'}</section>`;
  }

  function menuView() {
    return `${banner()}
      <section class="card"><h2>صنف جديد</h2><form data-form="add-item" class="row">
        <label>القسم<select name="category_id">${S.cats.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>
        <label>الاسم<input name="name" required></label><label>السعر (ج)<input name="price" type="number" min="0" step="0.5" required inputmode="decimal"></label>
        <label>وصف<input name="description"></label><button class="primary" ${S.busy ? 'disabled' : ''}>إضافة</button></form></section>
      ${S.cats.map((c) => `<section class="card"><h2>${esc(c.name)}</h2>${S.items.filter((i) => i.category_id === c.id).map((i) => `
        <div class="item"><div><b>${esc(i.name)}</b>${i.description ? `<small>${esc(i.description)}</small>` : ''}</div><div class="qty"><span class="price">${egp(i.price)}</span>
        <button data-act="toggle-item" data-id="${esc(i.id)}" data-active="${i.active}">${i.active ? 'إيقاف' : 'تفعيل'}</button></div></div>`).join('')}</section>`).join('')}`;
  }

  function teamView() {
    const owner = role() === 'owner';
    return `${banner()}
      <section class="card"><h2>الفريق (${S.team.length})</h2>
        ${S.team.map((m) => `<div class="item ${m.active ? '' : 'seen'}"><div><b>${esc(m.name)}</b><small>${m.role === 'admin' ? 'إدارة' : 'استف'}${m.active ? '' : ' · موقوف'}</small></div>
          ${owner || m.role === 'shift' ? `<button data-act="toggle-staff" data-id="${esc(m.id)}" data-active="${m.active}" ${S.busy ? 'disabled' : ''}>${m.active ? 'إيقاف' : 'تفعيل'}</button>` : ''}</div>`).join('') || '<p class="hint">مفيش أعضاء.</p>'}
      </section>
      <form data-form="add-staff" class="card row" autocomplete="off"><h2>إضافة عضو</h2>
        <label>الاسم<input name="name" required minlength="2"></label>
        <label>الإيميل<input name="email" type="email" required dir="ltr" autocomplete="off"></label>
        <label>كلمة السر (١٠ حروف على الأقل، حروف وأرقام)<input name="password" type="password" required minlength="10" autocomplete="new-password" dir="ltr"></label>
        <label>الدور<select name="role"><option value="shift">استف</option>${owner ? '<option value="admin">إدارة</option>' : ''}</select></label>
        <button class="primary" ${S.busy ? 'disabled' : ''}>إضافة</button></form>`;
  }

  function classroomView() {
    const hrs = [0.5, 1, 1.5, 2, 3, 4, 6, 8];
    return `${banner()}
      <section class="card"><h2>حجز كلاس روم لعميل</h2>
        <form data-form="search-class" class="inline"><input name="q" value="${esc(S.q)}" placeholder="رقم الموبايل أو الاسم" aria-label="بحث عن عميل"><button>بحث</button></form>
        ${S.found.map((c) => `<form data-form="book-class" data-cust="${esc(c.id)}" class="found"><span><b>${esc(c.name)}</b> <small dir="ltr">${esc(c.phone)}</small></span>
          <input name="date" type="date" required aria-label="اليوم"><input name="time" type="time" step="900" required aria-label="الساعة">
          <select name="hours" aria-label="المدة">${hrs.map((h) => `<option value="${h}">${duration(h * 60)}</option>`).join('')}</select>
          <input name="note" maxlength="200" placeholder="ملاحظة (اختياري)" aria-label="ملاحظة">
          <button class="primary" ${S.busy ? 'disabled' : ''}>احجز</button></form>`).join('')}
      </section>
      <section class="card"><h2>حجوزات الـ١٤ يوم الجاية (${S.slots.length})</h2>
        ${S.slots.map((b) => `<div class="item"><div><b>${esc(slotDay(b.starts_at))}</b><small>${esc(slotTime(b.starts_at))} – ${esc(slotTime(b.ends_at))} · ${esc(b.customer_name ?? '')}</small></div>
          <button data-act="cancel-booking" data-id="${esc(b.id)}" ${S.busy ? 'disabled' : ''}>إلغاء</button></div>`).join('') || '<p class="hint">مفيش حجوزات.</p>'}
      </section>`;
  }

  function offersView() {
    const label = { weekly: 'أسبوعي', monthly: 'شهري' } as const;
    const canEdit = role() === 'admin' || role() === 'owner';
    const live = S.offers.filter((o) => o.active);
    return `${banner()}${shiftGate()}
      <section class="card"><h2>بيع عرض كاش</h2>
        <form data-form="search-offer" class="inline"><input name="q" value="${esc(S.q)}" placeholder="رقم الموبايل أو الاسم" aria-label="بحث عن عميل"><button>بحث</button></form>
        ${S.found.map((c) => `<form data-form="sell-offer" data-cust="${esc(c.id)}" class="inline found"><span><b>${esc(c.name)}</b> <small dir="ltr">${esc(c.phone)}</small></span>
          <select name="offer" aria-label="العرض">${live.map((o) => `<option value="${esc(o.id)}">${esc(o.name)} — ${egp(o.price)}</option>`).join('')}</select>
          <button class="primary" ${live.length && !needsShift() && !S.busy ? '' : 'disabled'}>بيع كاش</button></form>`).join('')}
      </section>
      <section class="card"><h2>العروض (${S.offers.length})</h2>
        ${S.offers.map((o) => `<div class="item ${o.active ? '' : 'seen'}"><div><b>${esc(o.name)}</b><small>${esc(label[o.period])} · ${duration(o.minutes)} · صالح ${o.valid_days} يوم · ${esc(spaceName(o.space_code))}${o.active ? '' : ' · موقوف'}</small></div>
          <div class="qty"><span class="price">${egp(o.price)}</span>${canEdit ? `<button data-act="toggle-offer" data-id="${esc(o.id)}" data-active="${o.active}">${o.active ? 'إيقاف' : 'تفعيل'}</button>` : ''}</div></div>`).join('') || '<p class="hint">مفيش عروض لسه.</p>'}
      </section>
      ${canEdit ? `<form data-form="add-offer" class="card row"><h2>عرض جديد</h2>
        <label>الاسم<input name="name" required minlength="3"></label>
        <label>النوع<select name="period"><option value="weekly">أسبوعي</option><option value="monthly">شهري</option></select></label>
        <label>المكان<select name="space_code">${S.spaces.map((s) => `<option value="${esc(s.code)}" ${s.kind === 'classroom' ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        <label>عدد الساعات<input name="hours" type="number" min="0.25" step="0.25" required inputmode="decimal"></label>
        <label>السعر (ج)<input name="price" type="number" min="0" step="0.5" required inputmode="decimal"></label>
        <label>الصلاحية (يوم)<input name="valid_days" type="number" min="1" step="1" required value="7" inputmode="numeric"></label>
        <button class="primary" ${S.busy ? 'disabled' : ''}>إضافة العرض</button></form>` : ''}`;
  }

  const pricesView = () => `${banner()}<section class="card" id="hours"><h2>مواعيد العمل</h2><p class="hint">خارج المواعيد النظام بيمنع فتح سيشن جديدة (الأدمن بس يقدر)، وأي سيشن لسه شغالة بتتقفل أوتوماتيك وقت القفل. سيب الاتنين فاضيين لو اليوم إجازة.</p>
    ${S.hours.map((h) => `<form data-form="hours" data-dow="${h.dow}" class="item"><div><b>${DAY_AR[h.dow]}</b></div><div class="qty"><label>يفتح<input name="opens" type="time" value="${esc((h.opens ?? '').slice(0, 5))}"></label><label>يقفل<input name="closes" type="time" value="${esc((h.closes ?? '').slice(0, 5))}"></label><button>حفظ</button></div></form>`).join('')}</section><section class="card" id="capacity"><h2>سعة الأماكن (عدد المقاعد)</h2><p class="hint">لما المكان يمتلئ النظام يمنع فتح سيشن جديدة فيه. سيبها فاضية لو مفيش حد أقصى.</p>
    ${S.occ.map((o) => `<form data-form="capacity" data-space="${esc(o.space_code)}" class="item"><div><b>${esc(o.name)}</b><small>${o.in_use} داخل الآن</small></div><div class="qty"><label>المقاعد<input name="capacity" type="number" min="1" max="500" step="1" value="${o.capacity ?? ''}" inputmode="numeric"></label><button>حفظ</button></div></form>`).join('')}</section>
    <section class="card"><h2>الأسعار</h2>
    <p class="hint">أي تعديل بيوصل للأونر كتنبيه فورًا.</p>
    ${S.ruleRows.map((r) => `<form data-form="rule" data-id="${r.id}" class="item rule"><div><b>${esc(spaceName(r.space_code))}</b><small>${r.customer_type === 'student' ? 'طالب' : r.customer_type === 'non_student' ? 'غير طالب' : 'الكل'}</small></div>
      <div class="qty"><label>سعر الساعة<input name="hourly" type="number" min="0" step="0.5" value="${r.hourly_rate ?? ''}" inputmode="decimal"></label>
      <label>فل داي<input name="cap" type="number" min="0" step="0.5" value="${r.day_cap ?? ''}" inputmode="decimal"></label><button>حفظ</button></div></form>`).join('')}</section>`;

  function oversightView() {
    const d = S.dash;
    const open = S.alerts.filter((a) => !a.acked_at);
    const alertsCard = `<section class="card"><h2>تنبيهات (${open.length})</h2>
        ${open.length ? '<button data-act="ack-all">تم الاطلاع على الكل</button>' : ''}
        ${S.alerts.map((a) => `<div class="item alert ${a.acked_at ? 'seen' : ''}"><div><b>${ICON[a.severity] ?? ''} ${esc(TITLES[a.kind] ?? a.kind)}</b>
          <small>${esc(alertDetail(a.detail))}</small></div>
          ${a.acked_at ? '' : `<button data-act="ack" data-id="${a.id}">تم</button>`}</div>`).join('') || '<p class="hint">مفيش تنبيهات.</p>'}</section>`;
    return `${banner()}
      ${open.length ? alertsCard : ''}
      ${d ? `<section class="card"><h2>الإيرادات</h2><dl class="kv"><dt>الإجمالي</dt><dd id="d-total"><b>${egp(d.totals.paid_total)}</b></dd><dt>كاش</dt><dd id="d-cash">${egp(d.totals.cash_total)}</dd><dt>أونلاين</dt><dd id="d-online">${egp(d.totals.online_total)}</dd><dt>عدد العمليات</dt><dd>${d.totals.payments}</dd></dl></section>
      <section class="card"><h2>الشيفتات</h2><table id="shifts"><thead><tr><th>الموظف</th><th>المتوقع</th><th>المعدود</th><th>الفرق</th></tr></thead><tbody>${d.shifts.map((s) => `<tr><td>${esc(s.staff)}</td><td>${s.expected_cash == null ? '—' : egp(s.expected_cash)}</td><td>${s.counted_cash == null ? 'مفتوح' : egp(s.counted_cash)}</td><td class="${s.difference ? 'bad' : ''}">${s.difference == null ? '—' : egp(s.difference)}</td></tr>`).join('')}</tbody></table></section>
      <section class="card"><h2>مؤشرات الموظفين</h2><table id="risk"><thead><tr><th>الموظف</th><th>إلغاءات</th><th>تعديل وقت</th><th>حذف</th><th>فرق كاش</th><th>غير محصّل</th><th>النقاط</th></tr></thead><tbody>${d.staff_risk.map((r) => `<tr class="${r.score >= 3 ? 'warnrow' : ''}"><td>${esc(r.staff)}</td><td>${r.cancellations}</td><td>${r.time_adjustments}</td><td>${r.deletions}</td><td>${egp(r.cash_difference)}</td><td>${r.stale_unpaid}</td><td><b>${r.score}</b></td></tr>`).join('')}</tbody></table></section>` : ''}
      <section class="card"><h2>عرض فترة أخرى</h2><form data-form="range" class="inline"><input name="from" type="date" value="${esc(S.from)}" required><input name="to" type="date" value="${esc(S.to)}" required><button>عرض</button></form></section>
      ${open.length ? '' : alertsCard}`;
  }

  return { banner, shiftGate, loginView, sessionsView, ordersView, reportsView, transfersView, kitchenView, shiftView, profileCard, customersView, menuView, teamView, classroomView, offersView, pricesView, oversightView };
}
