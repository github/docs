// The exact column lists and payload shapes the PWA sends to the database.
// SupabaseApi imports these, and tests/contract.test.ts runs the SAME strings against the real SQL schema,
// so a renamed column or a wrong JSON key fails a test instead of failing in front of a customer.
export const COLS = {
  customer: 'id,name,phone,email,customer_type,email_confirmed',
  spaces: 'code,name,kind',
  hours: 'dow,opens,closes',
  rules: 'space_code,customer_type,hourly_rate,day_cap',
  activeSession: 'id,space_code,opened_at',
  closedSessions: 'amount,opened_at',
  packs: 'space_code,minutes_left,expires_at',
  dayPass: 'space_code',
  offers: 'id,name,period,space_code,minutes,price,valid_days',
  bookings: 'id,starts_at,ends_at,status,note',
  menuCats: 'id,name,sort_order',
  menuItems: 'id,category_id,name,description,price',
  myOrders: 'id,status,payment_status,total,created_at',
  payments: 'id,kind,method,status,amount,created_at',
} as const;

/** book_classroom(p_start, p_end) / classroom_calendar(p_from, p_to) — named arguments. */
export const bookArgs = (startIso: string, endIso: string) => ({ p_start: startIso, p_end: endIso });
export const calendarArgs = (fromIso: string, toIso: string) => ({ p_from: fromIso, p_to: toIso });
export const cancelArgs = (id: string) => ({ p_id: id, p_reason: null });

/** create_order(p_items): SQL reads `item_id` + `qty`; unit prices are never sent. */
export const orderPayload = (items: { item: string; qty: number }[]) => items.map((i) => ({ item_id: i.item, qty: i.qty }));
