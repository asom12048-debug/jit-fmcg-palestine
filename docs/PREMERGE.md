# التحقق المحلي قبل الدمج

يشغّل الأمر التالي سلسلة التحقق المحلية الكاملة على Node.js 22، بما فيها PostgreSQL عبر Docker Compose، اختبارات الوحدة والتكامل والتغطية، البناء، Playwright، فحوص HTTP الأمنية، وبناء صورة Docker:

```bash
npm run premerge:check
```

يمكن تعطيل Playwright وبناء صورة Docker عند الحاجة إلى دورة محلية أسرع:

```bash
RUN_E2E=0 RUN_DOCKER_BUILD=0 npm run premerge:check
```

لإلزام تثبيت Gitleaks محليًا بدل الاكتفاء بفحص CI:

```bash
REQUIRE_GITLEAKS=1 npm run premerge:check
```

الفرع المتوقع افتراضيًا هو `feature/security-contract-hardening`. للتحقق من فرع آخر:

```bash
EXPECTED_BRANCH=my-branch npm run premerge:check
```

## تشغيل اختبارات حالات الفشل محليًا

من جذر المستودع وعلى working tree نظيفة، شغّل:

```bash
bash scripts/test-premerge-failures.sh
```

ينشئ الاختبار نسخ Git مؤقتة وآمنة تحت مجلد ينشئه `mktemp`، ثم يتحقق من توقف `premerge-check.sh` برسالة واضحة في الحالات التالية:

- اختلاف الفرع الحالي عن `EXPECTED_BRANCH`.
- وجود تغييرات غير ملتزم بها في working tree.
- استخدام إصدار Node.js رئيسي غير 22.

يُحذف المجلد المؤقت تلقائيًا عند انتهاء الاختبار. النجاح المتوقع ينتهي برسالة مشابهة:

```text
SUCCESS: 3 pre-merge failure scenarios passed.
```

لا يشغّل هذا الاختبار سلسلة البناء أو اختبارات التطبيق أو Docker Compose؛ فهو يستخدم `PREMERGE_SMOKE=1` لاختبار حواجز الفشل المبكرة فقط. يتطلب وجود `git` وBash وNode.js 22 و`npm` وDocker و`curl` لأن سكربت التحقق يتأكد من توفرها قبل تشغيل الحواجز.

> السكربت لا يشغّل `db:seed`. يستخدم قاعدة PostgreSQL المحلية المحددة في `DATABASE_URL`، ويجب عدم توجيهه مطلقًا إلى قاعدة بيانات إنتاج.
