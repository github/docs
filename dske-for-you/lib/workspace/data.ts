export type Language = "ar" | "en";
export type CustomerType = "student" | "non_student";
export type DayPassSpace = "floor1" | "floor2";

export const WALLET_RECEIVER_PHONE = "01158395709";

export type SpaceKind = "floor" | "room" | "classroom";

export interface Space {
  code: string;
  nameAr: string;
  nameEn: string;
  kind: SpaceKind;
}

export interface PricingRule {
  spaceCode: string;
  customerType: CustomerType | null;
  hourlyRate: number | null;
  dayCap: number | null;
}

export interface MenuCategory {
  id: string;
  nameAr: string;
  nameEn: string;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  price: number;
}

export interface WorkspaceSession {
  id: string;
  spaceCode: string;
  openedAt: string;
}

export type OrderStatus = "new" | "preparing" | "ready" | "delivered" | "cancelled";

export interface WorkspaceOrder {
  id: string;
  total: number;
  itemCount: number;
  status: OrderStatus;
  createdAt: string;
}

export interface DayPass {
  id: string;
  spaceCode: DayPassSpace;
  customerType: CustomerType;
  serviceDate: string;
  amount: number;
  status: "awaiting_cash" | "active" | "cancelled" | "expired";
}

export interface CashCheckout {
  id: string;
  barcode: string;
  total: number;
  lines: string[];
  status: "awaiting_cash" | "paid" | "cancelled";
}

export interface WorkspaceProfile {
  name: string;
  phone: string;
  email: string;
  customerType: CustomerType;
}

export interface Booking {
  id: string;
  startsAt: string;
  endsAt: string;
  status: "booked" | "cancelled";
}

export const WORKSPACE_SPACES: Space[] = [
  { code: "floor1", nameAr: "الدور الأول — منطقة عامة", nameEn: "Floor 1 — Open area", kind: "floor" },
  { code: "floor2", nameAr: "الدور الثاني — بزنس", nameEn: "Floor 2 — Business", kind: "floor" },
  // The three classrooms are bookable rooms in Business (floor 2), billed per hour (owner decision, 2026-11-28).
  { code: "room_small", nameAr: "كلاس روم صغيرة — الدور الثاني", nameEn: "Small classroom — Floor 2", kind: "room" },
  { code: "room_medium", nameAr: "كلاس روم متوسطة — الدور الثاني", nameEn: "Medium classroom — Floor 2", kind: "room" },
  { code: "room_large", nameAr: "كلاس روم كبيرة — الدور الثاني", nameEn: "Large classroom — Floor 2", kind: "room" },
];
export const BOOKABLE_ROOMS = ["room_small", "room_medium", "room_large"] as const;
export type BookableRoom = (typeof BOOKABLE_ROOMS)[number];

export const PRICING_RULES: PricingRule[] = [
  { spaceCode: "floor1", customerType: "student", hourlyRate: 15, dayCap: 60 },
  { spaceCode: "floor1", customerType: "non_student", hourlyRate: 20, dayCap: 80 },
  { spaceCode: "floor2", customerType: "student", hourlyRate: 20, dayCap: 80 },
  { spaceCode: "floor2", customerType: "non_student", hourlyRate: 25, dayCap: 120 },
  { spaceCode: "room_small", customerType: null, hourlyRate: 100, dayCap: null },
  { spaceCode: "room_medium", customerType: null, hourlyRate: 120, dayCap: null },
  { spaceCode: "room_large", customerType: null, hourlyRate: 180, dayCap: null },
];                                      

export const DAY_PASS_SPACES: DayPassSpace[] = ["floor1", "floor2"];

export const MENU_CATEGORIES: MenuCategory[] = [
  { id: "cold", nameAr: "مشروبات باردة", nameEn: "Cold drinks" },
  { id: "hot", nameAr: "مشروبات ساخنة", nameEn: "Hot drinks" },
  { id: "tea", nameAr: "شاي", nameEn: "Tea" },
  { id: "other", nameAr: "أخرى", nameEn: "Other" },
];

export const MENU_ITEMS: MenuItem[] = [
  { id: "cold-1", categoryId: "cold", nameAr: "آيس سبانش لاتيه", nameEn: "Ice Spanish Latte", descriptionAr: "", descriptionEn: "", price: 70 },
  { id: "cold-2", categoryId: "cold", nameAr: "آيس لاتيه", nameEn: "Ice Latte", descriptionAr: "", descriptionEn: "", price: 65 },
  { id: "cold-3", categoryId: "cold", nameAr: "آيس موكا", nameEn: "Ice Mocha", descriptionAr: "", descriptionEn: "", price: 70 },
  { id: "cold-4", categoryId: "cold", nameAr: "آيس كراميل لاتيه", nameEn: "Ice Caramel Latte", descriptionAr: "", descriptionEn: "", price: 70 },
  { id: "cold-5", categoryId: "cold", nameAr: "موهيتو", nameEn: "Mojito", descriptionAr: "", descriptionEn: "", price: 55 },
  { id: "cold-6", categoryId: "cold", nameAr: "بينا كولادا", nameEn: "Pina Colada", descriptionAr: "", descriptionEn: "", price: 50 },
  { id: "cold-7", categoryId: "cold", nameAr: "فرابيه", nameEn: "Frappe", descriptionAr: "", descriptionEn: "", price: 60 },
  { id: "hot-1", categoryId: "hot", nameAr: "قهوة تركي سنجل", nameEn: "Turkish Coffee (single)", descriptionAr: "", descriptionEn: "", price: 25 },
  { id: "hot-2", categoryId: "hot", nameAr: "قهوة تركي دبل", nameEn: "Turkish Coffee (double)", descriptionAr: "", descriptionEn: "", price: 35 },
  { id: "hot-3", categoryId: "hot", nameAr: "إسبريسو سنجل", nameEn: "Espresso (single)", descriptionAr: "", descriptionEn: "", price: 25 },
  { id: "hot-4", categoryId: "hot", nameAr: "إسبريسو دبل", nameEn: "Espresso (double)", descriptionAr: "", descriptionEn: "", price: 30 },
  { id: "hot-5", categoryId: "hot", nameAr: "هوت شوكليت", nameEn: "Hot Chocolate", descriptionAr: "", descriptionEn: "", price: 60 },
  { id: "hot-6", categoryId: "hot", nameAr: "كراميل لاتيه", nameEn: "Caramel Latte", descriptionAr: "", descriptionEn: "", price: 65 },
  { id: "hot-7", categoryId: "hot", nameAr: "كابتشينو", nameEn: "Cappuccino", descriptionAr: "", descriptionEn: "", price: 60 },
  { id: "hot-8", categoryId: "hot", nameAr: "فرنش كوفي", nameEn: "French Coffee", descriptionAr: "", descriptionEn: "", price: 40 },
  { id: "tea-1", categoryId: "tea", nameAr: "شاي سادة (ينسون / كركديه / نعناع)", nameEn: "Plain tea (anise / hibiscus / mint)", descriptionAr: "", descriptionEn: "", price: 15 },
  { id: "tea-2", categoryId: "tea", nameAr: "شاي أحمد", nameEn: "Ahmed Tea", descriptionAr: "", descriptionEn: "", price: 20 },
  { id: "other-1", categoryId: "other", nameAr: "مشروب غازي من اختيارك", nameEn: "Soft drink of your choice", descriptionAr: "", descriptionEn: "", price: 20 },
  { id: "other-2", categoryId: "other", nameAr: "كوب ثلج", nameEn: "Cup of Ice", descriptionAr: "", descriptionEn: "", price: 5 },
  { id: "other-3", categoryId: "other", nameAr: "فيوري", nameEn: "Fury", descriptionAr: "", descriptionEn: "", price: 25 },
];

export const DEMO_PROFILE: WorkspaceProfile = {
  name: "زائر مساحة العمل",
  phone: "01000000000",
  email: "demo@workspace.invalid",
  customerType: "student",
};

export const EGP = (amount: number, language: Language = "ar") => {
  const rounded = Math.round(amount * 100) / 100;
  const value = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return language === "ar" ? `${value} ج` : `EGP ${value}`;
};

export const durationLabel = (minutes: number, language: Language = "ar") => {
  const total = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (language === "en") {
    if (hours && rest) return `${hours}h ${rest}m`;
    return hours ? `${hours}h` : `${rest}m`;
  }
  if (hours && rest) return `${hours} س و ${rest} د`;
  return hours ? `${hours} س` : `${rest} د`;
};
