# DOC-053 — إغلاق الموجة السيادية `BRK-134 ← BRK-144` (امتداد `a209e17`)

## 1. ما أُنجز في هذه الموجة

| المهمة | الالتزام | البوابات |
|---|---|---|
| BRK-142 (PROP-06/OBS-09) | `d0c3693` تقريب نقدي `HALF_UP` للدينار عند `all_cash` + حزمة 300 بمضاعفات `5 DZD` صفر سنتيم | typecheck 0 · lint 0 · build ✓ · vitest 126/1136 · Rust workspace `EXIT:0` (91) |
| BRK-143 (PROP-05: OBS-05/06/08) | `40b5dbf` لا وميض `0 produits` + تأكيد الصندوق الصفري + شرائح `Alt+N` قابلة للتثبيت | typecheck 0 · lint 0 · build ✓ 6.10s · vitest 127/1144 · تحقق حي بلقطات |
| BRK-144 (PROP-03/OBS-11) | `e71df7d` تفكيك `i18n.ts` (3225 ← 57 سطراً برميلاً + `fr.ts`/`ar.ts`) وتهذيب `CatalogModule` (1147 ← 975) و`PrinterSettingsTab` (1038 ← 900) و`CheckoutModal` (899 ← 803) باستخراج حرفي | typecheck 0 · lint 0 · build ✓ 6.34s · vitest 128 ملفاً `exit 0` |
| DOC-053 (صيانة origin) | `origin` → `https://github.com/notoxrious34-prog/Baraka-UltraPOS.git` + `git fetch origin` — `HEAD/master/origin/master` متطابقة | `git status -sb`: `## master...origin/master` بلا ahead/behind |

## 2. حسم البنود المعلقة في §4 (القرار السيادي)

- **OBS-09 / PROP-06 (أسعار كسرية `542,86 DZD`):** محل محسوم — كل `TTC` في الحزمة مضاعفات `5,00 DZD` بصفر سنتيم (`NON_CLEAN:0`، شريط الهامش 15–40% محفوظ)؛ التقريب النقدي `ROUND_HALF_UP` للدينار فقط عند الدفع الكامل نقداً (`cash_rounding ∈ [-50,+50]` مسجل لا مخفي، النواة `i64` سنتيم).
- **OBS-05:** شارة الكتالوج تعرض `Chargement du catalogue…` بدل `0 produits` أثناء القراءة الأولى.
- **OBS-06:** `Confirmer l'ouverture avec un fond de caisse à 0,00 DZD ?` — خانة تأكيد صريحة (`BigInt` لا `parseFloat`) قبل تفعيل `Confirmer`.
- **OBS-08:** الشرائح الفارغة `Alt+N · + Épingler` تفتح المنتقي على نفس الخانة (`configSlot`) بدل شريحة ميتة `disabled`.
- **PROP-03 / OBS-11/12:** `i18n.ts` برميل 57 سطراً (`I18nKey/t/aboutVersionLine/translateBackendError` محفوظة 100%، تطابق المفاتيح 1446/1446)؛ العقود الدبوسية الـ38 حُدّثت جذرياً لقراءة الوحدات الجديدة (نية الاختبار محفوظة، لا تليين).
- **بند 3 (§4):** `origin` موحّد على HTTPS ومُزامَن.

## 3. الضمانات المحفوظة

صفر `float` مالي · ذرية البيع · `probe_newer_database` · الإنتاج `v1.2.1` وبيانات المالك لم تُمسّ (عزل `BARAKA_DATA_DIR`) · الترحيلات `0001–0019` غير ممسوسة · `.gitattributes * -text` (ملفات `i18n` الجديدة CRLF مثل الأصل) · لا مفاتيح في المستودع.

## 4. تحقق حي

- BRK-143 (`brk143-check`، `audit/ADMIN`): 8 شرائح `Alt+1 · + Épingler` … `Alt+8` + نافذة `Ouvrir la session` بمربع التأكيد الصريح و`Confirmer` معطّل — لقطات محفوظة في سجل الجلسة.
- BRK-144: إعادة هيكلة استيرادات فقط — التغطية `build ✓ + vitest 128/exit 0 + typecheck/lint 0`؛ بدء التشغيل الحي بعد الدمج يؤكد عدم انكسار الرسم البياني للاستيرادات.

`NEXT READY: YES` — الموجة مغلقة رسمياً.
