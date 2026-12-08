# إجراء Staging والإطلاق

## حدود الأمان

- لا تستخدم بيانات إنتاج حقيقية في staging.
- لا تضع أسرارًا أو كلمات مرور في المستودع أو الأدلة.
- لا تستخدم demo seed في production.
- لا تنفذ rollback عبر عكس migrations التاريخية.
- لا توجّه حركة العملاء قبل نجاح readiness وsmoke tests.

## Staging

1. اختر commit مدمجًا في `main` وimage digest غير قابل للتغيير.
2. حقن `AUTH_SECRET`, `DATABASE_URL`, و`MIGRATION_DATABASE_URL` من secret manager.
3. تأكد أن runtime role وmigration role منفصلان وأن TLS يتحقق من hostname.
4. شغل `node scripts/validate-production-env.mjs` داخل artifact.
5. شغل `node scripts/migration-preflight.mjs` باستخدام migration URL.
6. شغل `bash scripts/deploy-production.sh` من نفس artifact.
7. انشر image digest نفسه إلى staging دون إعادة بناء.
8. انتظر نجاح liveness ثم readiness.
9. نفذ رحلات الأدوار الحرجة وسجل الأدلة في `docs/LAUNCH_EVIDENCE_PACK.md`.
10. نفذ اختبار الحمل وتمرين rollback وrestore drill في بيئات معزولة.

## Production

1. عقد مراجعة GO/NO-GO باستخدام حزمة الأدلة.
2. أكد نجاح جميع required checks على commit الإصدار.
3. أكد أن staging يستخدم image digest نفسه.
4. شغل preflight ثم migrations بدور migrations فقط.
5. انشر image digest دون إعادة بناء.
6. انتظر readiness قبل تحويل الحركة.
7. نفذ smoke tests غير مدمرة.
8. راقب الأخطاء والكمون وقاعدة البيانات والمصادقة والعمليات المالية.
9. سجل commit وdigest والوقت والمشغل ومخرجات migrations.

## شروط الإيقاف

أوقف الإطلاق إذا فشل أي مما يلي:

- environment validation.
- migration preflight أو deployment.
- liveness أو readiness.
- authorization boundary.
- critical role journey.
- backup/restore evidence.
- required monitoring or alerting.

## التراجع

- أوقف ترقية الحركة.
- أعد image digest السابق فقط عندما تكون migrations متوافقة خلفيًا.
- استخدم forward-fix migration أو restore procedure معتمد عند الحاجة.
- احتفظ بالسجلات والمخرجات للتحليل اللاحق.
