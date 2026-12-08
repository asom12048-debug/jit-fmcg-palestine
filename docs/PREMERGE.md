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

> السكربت لا يشغّل `db:seed`. يستخدم قاعدة PostgreSQL المحلية المحددة في `DATABASE_URL`، ويجب عدم توجيهه مطلقًا إلى قاعدة بيانات إنتاج.
