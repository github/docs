# Workspace App — النسخة المدمجة (v7: native assets)

الهيكل كما في الحزمة الأصلية: الطبقة A في الجذر، والطبقة B داخل `legacy-source/` (وهو جذر الاختبارات والـ packaging).

## ما أُضيف في هذه النسخة (مُتحقَّق منه)
- أيقونات PWA الثمانية: `legacy-source/apps/{customer-pwa,staff-app}/*.png` (مولّدة بـ `scripts/make-icons.mjs`).
- أيقونات أندرويد للتطبيقين + `ic_launcher_background.xml`، وأيقونة iOS 1024 بدون alpha + `Contents.json` (مولّدة بـ `scripts/make-native-icons.mjs`).
- ملفات staff لأندرويد (gradle الجذرية، capacitor.build.gradle، proguard-rules.pro) ولـ iOS (AppDelegate, Podfile, storyboards, config.xml): مشتقة من customer بعد إثبات التطابق بـ diff.
- `legacy-source/scripts/finish-native.mjs` + `npm run finish:native`: ينهي الخطوات الشبكية بأمر واحد.

## ما تبقّى (يحتاج إنترنت + مفاتيحك — لا يمكن تنفيذه داخل بيئة بلا شبكة)
```
cd legacy-source
SUPABASE_URL=https://<project-ref>.supabase.co SUPABASE_ANON_KEY=<anon-key> npm run finish:native
```
ينتج: 4 × package-lock.json، project.pbxproj، gradle-wrapper.jar، بقية res للأندرويد، ونسخ الويب داخل assets/public و App/public، ثم يشغّل اختبارات الحزم.
- أنشئ الملفات الحاصلة ثم اعمل commit لها. لا يستبدل أي ملف موجود (الملفات الموجودة تتغلّب على المولَّدة).
- iOS على Linux/Windows قد يفشل؛ عندها السكربت يعيد ملفاتك سليمة: شغّله على Mac أو استخدم `--skip-ios` ثم workflow `native-ios`.
- الأمر `finish:native` لم يُجرَّب مع الشبكة (جُرّب `--dry-run` فقط).

## نتائج التدقيق قبل التسليم
- packaging.test.ts: 5 من 7 ناجحة؛ الساقطان = project.pbxproj ونسخة الويب (البندان أعلاه).
- design.test.ts: 5 من 6؛ الساقط يحتاج خطوط @fontsource (npm install).
- design/edge/router-config/shared-assets: ناجحة. بقية الاختبارات تحتاج حزماً (pglite, jsqr, esbuild, playwright) تُثبَّت بـ npm install.
