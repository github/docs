// The printed menu (photo of the counter card). Single source for the seed SQL and the English wording; prices are what the card shows.
// The owner edits prices/items later in the staff app (المنيو tab) — this file only makes day one real.
export interface MenuSeed { cat: string; ar: string; en: string; price: number }
export const MENU_CATEGORIES: { name: string; sort: number; en: string }[] = [
  { name: 'مشروبات ساخنة', sort: 1, en: 'Hot drinks' }, { name: 'مشروبات باردة', sort: 2, en: 'Cold drinks' },
  { name: 'شاي', sort: 3, en: 'Tea' }, { name: 'أخرى', sort: 4, en: 'Other' },
];
export const MENU: MenuSeed[] = [
  { cat: 'مشروبات باردة', ar: 'آيس سبانش لاتيه', en: 'Ice Spanish Latte', price: 70 },
  { cat: 'مشروبات باردة', ar: 'آيس لاتيه', en: 'Ice Latte', price: 65 },
  { cat: 'مشروبات باردة', ar: 'آيس موكا', en: 'Ice Mocha', price: 70 },
  { cat: 'مشروبات باردة', ar: 'آيس كراميل لاتيه', en: 'Ice Caramel Latte', price: 70 },
  { cat: 'مشروبات باردة', ar: 'موهيتو', en: 'Mojito', price: 55 },
  { cat: 'مشروبات باردة', ar: 'بينا كولادا', en: 'Pina Colada', price: 50 },
  { cat: 'مشروبات باردة', ar: 'فرابيه', en: 'Frappe', price: 60 },
  { cat: 'مشروبات ساخنة', ar: 'قهوة تركي سنجل', en: 'Turkish Coffee (single)', price: 25 },
  { cat: 'مشروبات ساخنة', ar: 'قهوة تركي دبل', en: 'Turkish Coffee (double)', price: 35 },
  { cat: 'مشروبات ساخنة', ar: 'إسبريسو سنجل', en: 'Espresso (single)', price: 25 },
  { cat: 'مشروبات ساخنة', ar: 'إسبريسو دبل', en: 'Espresso (double)', price: 30 },
  { cat: 'مشروبات ساخنة', ar: 'هوت شوكليت', en: 'Hot Chocolate', price: 60 },
  { cat: 'مشروبات ساخنة', ar: 'كراميل لاتيه', en: 'Caramel Latte', price: 65 },
  { cat: 'مشروبات ساخنة', ar: 'كابتشينو', en: 'Cappuccino', price: 60 },
  { cat: 'مشروبات ساخنة', ar: 'فرنش كوفي', en: 'French Coffee', price: 40 },
  { cat: 'شاي', ar: 'شاي سادة (ينسون / كركديه / نعناع)', en: 'Plain tea (anise / hibiscus / mint)', price: 15 },
  { cat: 'شاي', ar: 'شاي أحمد', en: 'Ahmed Tea', price: 20 },
  { cat: 'أخرى', ar: 'مشروب غازي من اختيارك', en: 'Soft drink of your choice', price: 20 },
  { cat: 'أخرى', ar: 'كوب ثلج', en: 'Cup of Ice', price: 5 },
  { cat: 'أخرى', ar: 'فيوري', en: 'Fury', price: 25 },
];
