// Column lists / argument shapes the staff app sends. tests/staff-contract.test.ts runs these against the real SQL schema.
export const COLS = {
  spaces: 'code,name,kind',
  rules: 'space_code,customer_type,hourly_rate,day_cap',
  customers: 'id,name,phone,email,customer_type,email_confirmed',
  liveSessions: 'id,customer_id,space_code,opened_at',
  unpaidSessions: 'id,customer_id,space_code,amount,closed_at',
  orders: 'id,customer_id,status,payment_status,total,notes,created_at',
  orderItems: 'order_id,name,qty',
  menuCats: 'id,name,sort_order',
  menuItems: 'id,category_id,name,description,price,active',
  staff: 'id,name,role,active',
  offers: 'id,name,period,space_code,minutes,price,valid_days,active',
  hours: 'dow,opens,closes',
  ruleRows: 'id,space_code,customer_type,hourly_rate,day_cap',
  alerts: 'id,at,kind,severity,detail,acked_at',
} as const;

export const calendarArgs = (fromIso: string, toIso: string) => ({ p_from: fromIso, p_to: toIso });
export const bookForArgs = (customer: string, startIso: string, endIso: string, note?: string) => ({ p_customer: customer, p_start: startIso, p_end: endIso, p_note: note ?? null });
export const cancelBookingArgs = (id: string, reason: string) => ({ p_id: id, p_reason: reason });

export const staffActiveArgs = (id: string, active: boolean) => ({ p_staff: id, p_active: active });

export const orderPayload = (items: { item: string; qty: number }[]) => items.map((i) => ({ item_id: i.item, qty: i.qty }));

/** record_cash_sale(p_customer, p_kind, p_session, p_order, p_space, p_hours, p_offer) — named arguments. */
export function cashSaleArgs(r: { kind: string; customer: string; session?: string; order?: string; space?: string; hours?: number; offer?: string }) {
  return { p_customer: r.customer, p_kind: r.kind, p_session: r.session ?? null, p_order: r.order ?? null, p_space: r.space ?? null, p_hours: r.hours ?? null, p_offer: r.offer ?? null };
}

export const groupPayArgs = (ids: string[]) => ({ p_sessions: ids });
export const profileArgs = (id: string) => ({ p_customer: id });
export const whatsappArgs = (id: string, phone: string | null) => ({ p_customer: id, p_phone: phone });
export const codeArgs = (code: string) => ({ p_code: code });
export const hoursArgs = (dow: number, opens: string | null, closes: string | null) => ({ p_dow: dow, p_opens: opens, p_closes: closes });
export const capacityArgs = (space: string, capacity: number | null) => ({ p_space: space, p_capacity: capacity });
export const closeDayArgs = (date: string | null) => ({ p_date: date });
export const exportArgs = (from: string, to: string) => ({ p_from: from, p_to: to });
export const reviewClaimArgs = (id: string, approve: boolean, received: number | null, note?: string) => ({ p_claim: id, p_approve: approve, p_received_amount: received, p_note: note ?? null });
export const receiverArgs = (wallet: string, number: string, label: string, active: boolean) => ({ p_wallet: wallet, p_number: number, p_label: label || null, p_active: active });
