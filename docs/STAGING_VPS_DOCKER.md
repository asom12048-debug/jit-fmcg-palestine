# زوادة | Staging على VPS باستخدام Docker

> **حالة الدليل: إعداد مقترح، وليس نشرًا منفذًا.** لا تستخدم ملف `docker-compose.yml` المحلي في staging؛ يحتوي إعدادات تطوير وكلمات مرور افتراضية. لا تُدخل أسرارًا في Git أو مخرجات CI.

## المتطلبات قبل التنفيذ

- VPS محدث عليه Docker Engine وDocker Compose plugin وGit وNode.js/npm متوافقان مع المشروع، مع جدار ناري يسمح فقط بـ SSH المقيد وHTTPS وHTTP لتجديد الشهادة.
- نطاق فرعي Staging موجّه للخادم، وreverse proxy موثوق مع شهادة TLS صالحة؛ لا تعرض منفذ التطبيق 3001 للإنترنت.
- **PostgreSQL مستقل عن الإنتاج** مع TLS وشهادة موثوقة، ومستخدم runtime محدود الصلاحيات وآخر للترحيلات؛ نسخة احتياطية قابلة للاستعادة. لا تستخدم بيانات العملاء.
- حسابات ADMIN وACCOUNTANT وDRIVER وRETAILER تجريبية منفصلة؛ لا تفعّل بيانات demo في الإنتاج.

## 1. تثبيت نسخة الإصدار

اختر SHA اجتاز فحوص CI على `main`، ثم ثبته. المثال التالي يستخدم SHA الذي تمت مراجعته وقت كتابة الدليل؛ حدّثه إذا تغيّر `main`:

```bash
export RELEASE_SHA=f941e190b388050c8aaadc0e82b8589e83ff4f2e
git fetch origin main
git checkout --detach "$RELEASE_SHA"
npm ci
npm run db:generate
npm run lint
npm run typecheck
```

## 2. إنشاء ملف أسرار خارج المستودع

على VPS، أنشئ `/etc/zawada/staging.env` بصلاحيات `0600`، بملكية مسؤول النشر، مع القيم الفعلية من مدير الأسرار:

- `DATABASE_URL`: حساب runtime محدود الصلاحيات واتصال PostgreSQL بشهادة موثوقة، `sslmode=verify-full` حيث تدعمه البنية.
- `MIGRATION_DATABASE_URL`: حساب migrations مختلف، ولا يُمرر إلى حاوية التطبيق.
- `AUTH_SECRET`: قيمة عشوائية فريدة لا تقل عن 32 حرفًا.
- `AUTH_TRUST_HOST=true`، و`NODE_ENV=production`، وإعداد عنوان المصادقة العام وفق متطلبات التطبيق.

**مهم:** `deploy/staging.compose.yml` يقرأ `staging.env` إلى حاوية التطبيق. لا تضع `MIGRATION_DATABASE_URL` داخل هذا الملف؛ اجعله متاحًا فقط لعملية النشر/الترحيلات بشكل منفصل.

## 3. الترحيلات قبل النشر

نفذ على جهاز النشر بعد تحميل `DATABASE_URL` و`MIGRATION_DATABASE_URL` من مدير الأسرار، وتحقق من أن كلاهما يستهدف Staging وليس Production. احتفظ بنسخة احتياطية قبل أي ترحيل. سكربت المشروع:

```bash
bash scripts/deploy-production.sh
```

السكربت يتحقق من إعدادات البيئة ويفحص migrations قبل وبعد التطبيق. **لا تنفذه إذا لم تكن قاعدة البيانات المستهدفة مؤكدة**. لا تُرجع migrations تلقائيًا عند التراجع عن صورة التطبيق.

## 4. بناء صورة ثابتة ونشرها

```bash
export ZAWADA_IMAGE="zawada-staging:${RELEASE_SHA}"
docker build --pull -t "$ZAWADA_IMAGE" .
docker compose -f deploy/staging.compose.yml config --quiet
docker compose -f deploy/staging.compose.yml up -d --no-build
docker compose -f deploy/staging.compose.yml ps
```

يستمع التطبيق على `127.0.0.1:3001` فقط. اضبط reverse proxy ليقدم HTTPS على نطاق staging ويوجه إلى هذا المنفذ. لا تستخدم `latest` لتثبيت الإصدار. سجل image digest الفعلي في `docs/LAUNCH_EVIDENCE_PACK.md`.

## 5. اختبار الصحة والتشغيل

```bash
export STAGING_URL='https://<scrubbed-url-domain>'
bash scripts/staging-smoke.sh
```

استبدل العنوان بعنوان HTTPS الحقيقي. يجب أن يعيد كل من `/api/health?mode=live` و`/api/health` HTTP 200، وأن يثبت الثاني جاهزية قاعدة البيانات.

بعدها نفّذ رحلة طلب نقدي كاملة بحسابات وبيانات Staging، بما فيها حجز وتجهيز وتحميل وتوصيل وتسوية؛ تحقق من عدم تخطي اختبارات Playwright بسبب غياب متغيرات الاختبار. لا تُشغّل الاختبارات المدمرة على الإنتاج.

## 6. التراجع والأدلة

- احتفظ بالصورة السابقة وحدد SHA/digest لكل إصدار.
- في حال فشل readiness أو اختبارات P0، أعد تشغيل صورة التطبيق السابقة فقط بعد تقييم توافق قاعدة البيانات؛ لا تعكس migrations التاريخية تلقائيًا.
- سجّل CI، SHA، digest، URL، نتائج smoke، تجربة النسخ والاستعادة، مراقبة السجلات، ومسؤول النشر والتراجع في `docs/LAUNCH_EVIDENCE_PACK.md`.
- **قرار Staging PASS** فقط بعد تحقق الأدلة. **قرار Production GO منفصل**.
