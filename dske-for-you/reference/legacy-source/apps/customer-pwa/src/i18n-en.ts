// English wording for every Arabic string the customer app can show (see apps/shared/i18n.ts for the rules).
// Numbers, EGP/h/min units and AM/PM are converted by rule. Seeded space/menu names are included; names an admin
// types later stay exactly as typed (admins can enter them in English if they want).
const UI: Record<string, string> = {
  // shell / offline
  'مساحة العمل': 'the workspace', 'التطبيق محتاج JavaScript.': 'This app needs JavaScript.', 'جاري التحميل…': 'Loading…',
  'تبديل المظهر': 'Toggle theme', 'التبديل إلى المظهر الداكن': 'Switch to dark theme', 'التبديل إلى المظهر الفاتح': 'Switch to light theme',
  'مفيش إنترنت': 'No internet', 'اتأكد من الواي فاي أو الداتا وجرّب تاني. الصفحة هتتحدّث لوحدها أول ما النت يرجع.': 'Check your Wi-Fi or data and try again. The page refreshes on its own once you are back online.', 'جرّب تاني': 'Try again',
  // auth
  'أهلاً بيك في مساحة العمل': 'Welcome to the workspace', 'سجّل مرة واحدة، وبعد كده الدخول برقم موبايلك بس.': 'Register once, then sign in with just your phone number.',
  'دخول': 'Sign in', 'تسجيل جديد': 'New account', 'تسجيل': 'Register', 'رقم الموبايل': 'Mobile number', 'الاسم': 'Name', 'الإيميل': 'Email', 'النوع': 'Type',
  'لو ده جهازك المعتاد هتدخل مباشرة. لو جهاز جديد هيوصلك رابط على إيميلك المسجل.': 'On your usual device you get in right away. On a new device we email you a link.',
  'هنبعتلك رابط تأكيد على الإيميل. التسجيل مرة واحدة فقط.': 'We will email you a confirmation link. You only register once.',
  'شوف إيميلك': 'Check your email', '📧': '📧', 'لو البيانات صحيحة هيوصلك رابط على الإيميل المسجل. افتحه من نفس الموبايل وهتدخل تلقائيًا.': 'If the details are right, a link is on its way to your registered email. Open it on this phone and you will be signed in automatically.',
  'رجوع': 'Back', 'أكّد إيميلك الأول': 'Confirm your email first', 'لسه ماأكدتش الإيميل': 'Email not confirmed yet', 'افتح الرابط اللي وصلك وبعدين اضغط تحديث.': 'Open the link we sent you, then tap refresh.',
  'أكدت — تحديث': 'Confirmed — refresh', 'ابعت الرابط تاني': 'Resend the link', 'خروج': 'Sign out', 'طالب': 'Student', 'طالب / طالبة': 'Student', 'غير طالب': 'Non-student',
  'تم ربط جهازك بالواي فاي ✓': 'Your device is connected to the Wi-Fi ✓',
  // home / session
  'أهلاً': 'Hello,', 'بالباقات والعروض': 'with packs and offers', 'ساعة': 'hour', '/ساعة': '/hr', 'فل داي': 'Full day', 'يوم': 'days', 'صالح': 'valid',
  'سيشن شغالة': 'Session running', 'التكلفة الحالية:': 'Current cost:', 'إنهاء السيشن': 'End session', 'الإنترنت بيشتغل طول ما السيشن شغالة، وبيتقطع تلقائيًا بعد الإنهاء.': 'The internet works while your session is running and is cut automatically once it ends.',
  'تم إنهاء السيشن': 'Session ended', 'المدة المحسوبة:': 'Billed time:', 'الإجمالي:': 'Total:', 'مغطاة بالفل داي': 'Covered by your full-day pass', 'بيتخصم أول': 'The first', 'من رصيدك': 'comes off your balance', 'بالباقة': 'Included in pack',
  'ادفع بالمحفظة': 'Pay by wallet', 'نسخ الرقم': 'Copy number', 'اتنسخ ✓': 'Copied ✓', 'اضغط مطوّلًا للنسخ': 'Press and hold to copy', 'على': 'to', 'رقم:': 'number:', 'بالظبط': 'exactly', 'أو ادفع كاش عند الكاشير.': 'Or pay cash at the cashier.', 'أو ادفع كاش للكاشير.': 'Or pay cash at the cashier.', 'تمام': 'OK',
  'كود الدخول السريع': 'Quick check-in code', 'كود الدخول': 'Check-in code', 'وري الكود ده للاستف علشان يفتح لك السيشن من غير ما تكتب رقمك.': 'Show this code to the staff so they can open your session without typing your number.',
  'ابدأ سيشن': 'Start session', 'معاك فل داي النهاردة': 'You have a full-day pass today', 'اشتري وقت': 'Buy time', 'المكان': 'Place', 'الساعات': 'Hours', 'اشتري': 'Buy', 'اشترِ': 'Buy', 'رصيدك:': 'Your balance:', 'الرئيسية': 'Home',
  'مفتوح لحد': 'Open until', 'مقفول — بنفتح النهارده': 'Closed — opens today at', 'مقفول — بنفتح': 'Closed — opens', 'بكرة': 'tomorrow', 'مقفول': 'Closed',
  'الأحد': 'Sunday', 'الاثنين': 'Monday', 'الثلاثاء': 'Tuesday', 'الأربعاء': 'Wednesday', 'الخميس': 'Thursday', 'الجمعة': 'Friday', 'السبت': 'Saturday',
  'يناير': 'January', 'فبراير': 'February', 'مارس': 'March', 'أبريل': 'April', 'مايو': 'May', 'يونيو': 'June', 'يوليو': 'July', 'أغسطس': 'August', 'سبتمبر': 'September', 'أكتوبر': 'October', 'نوفمبر': 'November', 'ديسمبر': 'December',
  // menu / orders
  'المنيو': 'Menu', 'دوّر في المنيو': 'Search the menu', 'بحث في المنيو': 'Search the menu', 'بحث': 'Search', 'الأقسام': 'Categories', 'الكل': 'All', 'مفيش صنف بالاسم ده.': 'No item with that name.',
  'أقل': 'Less', 'أكتر': 'More', 'صنف —': 'item —', 'صنف': 'item', 'اطلب': 'Order', 'تم إرسال طلبك ✓': 'Your order was sent ✓', 'لازم تبدأ سيشن الأول علشان تطلب.': 'Start a session first to place an order.',
  'طلباتك': 'Your orders', 'اتبعت للمطبخ': 'Sent to the kitchen', 'بيتحضّر': 'Being prepared', 'جاهز — استلمه من الكاشير ✓': 'Ready — pick it up at the cashier ✓', 'طلبك جاهز ✓ استلمه من الكاشير': 'Your order is ready ✓ pick it up at the cashier',
  'طازج': 'Fresh', 'مشروبات ساخنة': 'Hot drinks', 'مأكولات': 'Food', 'شاي أسود': 'Black tea', 'شاي': 'Tea', 'قهوة تركي': 'Turkish coffee', 'ساندويتش جبنة': 'Cheese sandwich',
  // invoices / payments
  'فواتيري': 'My invoices', 'مفيش فواتير لسه.': 'No invoices yet.', 'سيشن': 'Session', 'طلب مشروبات': 'Drinks order', 'ساعات مسبقة': 'Prepaid hours', 'عرض': 'Offer',
  'قيد الدفع': 'Awaiting payment', 'مدفوع': 'Paid', 'فشل': 'Failed', 'مسترد': 'Refunded',
  'ادفع بتحويل محفظة': 'Pay by wallet transfer', 'حوّل': 'Transfer', 'بالظبط على واحد من الأرقام دي، وبعدين اكتب بيانات التحويل:': 'exactly to one of these numbers, then enter the transfer details:',
  'حوّلت من أنهي محفظة': 'Which wallet did you transfer from', 'رقم موبايلك اللي حوّلت منه': 'The mobile number you transferred from', 'رقم العملية (من رسالة التحويل)': 'Transaction number (from the transfer message)',
  'أكدت التحويل': 'I made the transfer', 'الموظف بيراجع التحويل وبيتفعّل طلبك بعد التأكد (دقايق).': 'Staff will check the transfer and your order is activated after confirmation (a few minutes).', 'إلغاء': 'Cancel',
  'أورنج كاش': 'Orange Cash', 'فودافون كاش': 'Vodafone Cash', 'اتصالات كاش': 'Etisalat Cash', 'إنستا باي': 'InstaPay', 'أورنج': 'Orange',
  // offers / bookings
  'العروض': 'Offers', 'عروض': 'Offers', 'أسبوعي': 'Weekly', 'شهري': 'Monthly', 'مفيش عروض متاحة حاليًا.': 'No offers available right now.',
  'كلاس روم': 'Classroom', 'الدور الأول': 'Floor 1', 'الدور الثاني': 'Floor 2', 'منطقة عامة': 'Open area', 'بزنس': 'Business', 'غرفة خاصة صغيرة': 'Small private room', 'غرفة خاصة متوسطة': 'Medium private room', 'غرفة خاصة كبيرة': 'Large private room',
  'الحجز': 'Booking', 'حجز الكلاس روم': 'Book the classroom', 'حجز جديد': 'New booking', 'اليوم': 'Day', 'الساعة': 'Time', 'المدة': 'Duration', 'احجز': 'Book', 'محجوز:': 'Booked:', 'متاح للحجز:': 'Available to book:',
  'محتاج عرض أسبوعي أو شهري الأول عشان تحجز — شوف تبويب العروض.': 'You need a weekly or monthly offer before you can book — see the Offers tab.',
  'حجوزاتي': 'My bookings', 'مفيش حجوزات جاية.': 'No upcoming bookings.', 'الأوقات المشغولة (14 يوم)': 'Busy times (14 days)', 'الكلاس فاضي الأيام الجاية.': 'The classroom is free in the coming days.', 'حجزك': 'your booking',
  'س و': 'h and',
  // toasts
  'تم الحجز': 'Booked', 'اتسجّل التحويل — الموظف هيراجعه ويفعّل طلبك.': 'Transfer recorded — staff will check it and activate your order.', 'بعتنالك الرابط تاني.': 'We sent you the link again.', 'تم إلغاء الحجز': 'Booking cancelled',
  // errors (api.ts arabicError)
  'المكان مقفول دلوقتي — راجع مواعيد العمل.': 'The place is closed right now — check the opening hours.', 'المكان ده مكتمل دلوقتي — جرّب مكان تاني أو ارجع بعد شوية.': 'This place is full right now — try another place or come back later.',
  'لازم تأكد الإيميل الأول من الرابط اللي وصلك.': 'Please confirm your email first using the link we sent.', 'رقم الهاتف ده مسجل قبل كده — استخدم "دخول".': 'This phone number is already registered — use "Sign in".', 'الإيميل ده مسجل قبل كده — استخدم "دخول".': 'This email is already registered — use "Sign in".',
  'عندك سيشن شغالة بالفعل.': 'You already have a running session.', 'لازم يكون عندك سيشن شغالة الأول.': 'You need a running session first.', 'محاولات كتير — جرّب بعد شوية.': 'Too many attempts — try again in a bit.', 'رقم الهاتف غير صحيح.': 'The phone number is not valid.',
  'مفيش مبلغ مطلوب دفعه.': 'There is nothing to pay.', 'معاك فل داي النهاردة بالفعل.': 'You already have a full-day pass today.', 'الخدمة دي غير متاحة لنوع حسابك.': 'This service is not available for your account type.', 'الفاتورة دي اتدفعت قبل كده.': 'This invoice has already been paid.',
  'عدد الساعات غير صحيح.': 'The number of hours is not valid.', 'وصلت للحد الأقصى من الأجهزة (3).': 'You reached the maximum number of devices (3).', 'الجهاز ده مربوط بحساب تاني.': 'This device is linked to another account.',
  'الميعاد ده محجوز — اختار وقت تاني.': 'That time is already booked — choose another time.', 'رصيد ساعات الكلاس روم مش كفاية (أو العرض هينتهي قبل الميعاد).': 'Not enough classroom hours left (or the offer ends before that time).', 'الميعاد لازم يبدأ وينتهي على ربع ساعة.': 'The booking must start and end on a quarter hour.',
  'مدة الحجز من نص ساعة لحد 8 ساعات.': 'A booking lasts from half an hour up to 8 hours.', 'مينفعش تحجز في وقت عدّى.': 'You cannot book a time in the past.', 'الحجز متاح لحد 60 يوم قدام بس.': 'You can only book up to 60 days ahead.', 'مينفعش تلغي قبل الميعاد بأقل من ساعتين.': 'You cannot cancel less than 2 hours before the booking.',
  'الحجز ده مش موجود.': 'This booking does not exist.', 'المحفظة دي مش مقبولة — اختار من المتاحة.': 'This wallet is not accepted — choose one of the available ones.', 'التحويل ده اتسجّل قبل كده (أو رقم العملية مستخدم).': 'This transfer was already recorded (or the transaction number is already used).',
  'عملية الدفع مش موجودة.': 'The payment does not exist.', 'عملية الدفع دي اتقفلت قبل كده.': 'This payment was already closed.', 'راجع رقم الموبايل ورقم العملية (6 حروف/أرقام على الأقل).': 'Check the mobile number and the transaction number (at least 6 letters/digits).',
  'الدفع الإلكتروني مش مفعّل دلوقتي.': 'Online payment is not enabled right now.', 'العرض ده مش متاح دلوقتي.': 'This offer is not available right now.', 'مفيش اتصال بالإنترنت — جرّب تاني.': 'No internet connection — try again.', 'انتهت الجلسة — ادخل تاني.': 'Your session expired — sign in again.', 'حصل خطأ غير متوقع، حاول مرة تانية.': 'Something went wrong, please try again.',
};
import { MENU, MENU_CATEGORIES } from '../../shared/menu-data';
// the real menu: Arabic item/category names -> the English names printed on the card
const MENU_EN: Record<string, string> = { ...Object.fromEntries(MENU.map((m) => [m.ar, m.en])), ...Object.fromEntries(MENU_CATEGORIES.map((c) => [c.name, c.en])) };
export const EN_DICT: Record<string, string> = { ...UI, ...MENU_EN };
