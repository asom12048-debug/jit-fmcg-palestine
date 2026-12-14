# تشغيل النسخة المحلية للتجربة

## المتطلبات

- Node.js 22
- Docker مع Docker Compose
- اتصال بالإنترنت عند أول `npm ci`

## التشغيل لأول مرة

1. انسخ `.env.example` إلى `.env`.
2. استبدل `AUTH_SECRET` بقيمة محلية عشوائية طويلة.
3. ثبّت الحزم:

```bash
npm ci
```

4. شغّل تجهيز قاعدة البيانات والـmigrations وبيانات العرض:

```bash
npm run local:setup
```

5. شغّل التطبيق:

```bash
npm run dev
```

6. افتح `<scrubbed-url-domain> في المتصفح.

## حسابات العرض

- `admin@jit.ps`
- `accountant@jit.ps`
- `driver@jit.ps`
- `retailer@jit.ps`

تستخدم الحسابات قيمة `DEMO_SEED_PASSWORD` الموجودة في ملف `.env` المحلي. لا تستخدم كلمة مرور العرض أو قاعدة بيانات العرض في staging أو production.

## التوقف وإعادة التشغيل

لإيقاف الخدمات:

```bash
npm run local:stop
```

عند التشغيل لاحقًا، شغّل PostgreSQL ثم التطبيق:

```bash
npm run local:start-db
npm run dev
```

## فحص الصحة

بعد تشغيل التطبيق، افتح `http://<scrubbed-url-domain>/api/health%60. تعني استجابة HTTP 200 أن التطبيق متصل بقاعدة البيانات.

## ملاحظات الأمان

- seed يرفض العمل في `NODE_ENV=production`.
- seed يرفض أي قاعدة بيانات ليست على `localhost` أو `127.0.0.1` أو `::1`.
- يلزم `ALLOW_DEMO_SEED=true` صراحة.
- لا تُرفع `.env` إلى GitHub.
