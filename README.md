# رحلاتنا

تطبيق خاص لتخطيط رحلاتنا: عدّاد ليوم السفر، بطاقات أماكن لكل مدينة (صور، روابط، ملاحظات، «ما نفوّته / إذا تيسّر»)، وخطة كل يوم.

- الواجهة: ملفات ثابتة (`index.html`, `app.js`) تنزل على https://rehlatna-sa.web.app مع كل دمج في `main` (`.github/workflows/deploy.yml`, يحتاج سر `FIREBASE_SERVICE_ACCOUNT`). أي ملف جديد يحتاجه التطبيق ينضاف في خطوة النسخ هناك.
- التصميم: `ux-kit/` (نفس كِت «مصاريفي»، ينسخ كما هو) + `rehlatna.css` و`rehlatna-ux.js` للخاص بالتطبيق. الدليل: `ux-kit/UX-GUIDE.md`.
- البيانات تمر عبر `db.js`: Firebase الحقيقي، أو `demo-fb.js` (رحلة وهمية بالذاكرة) لما يكون «وضع العرض» شغّال.
- البيانات: Firestore في مشروع `masareef-f1069` تحت `trips/main` (+ `places`, `photos`)، والدخول بحساب Google.
- الصور: تتصغر في الجهاز وتنحفظ داخل Firestore (بدون Cloud Storage اللي يحتاج خطة Blaze).
- بدون نت: `sw.js` يحفظ ملفات الموقع، وذاكرة Firestore المحلية تحفظ البيانات والتعديلات لين يرجع النت.
- الصلاحية: `firestore-trips.rules` (القاعدة الفعلية في Firebase Console مع الإيميلات).
