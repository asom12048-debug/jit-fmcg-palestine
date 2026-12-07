# JIT FMCG Palestine MVP

[![حالة البناء](https://github.com/QOUSI/jit-fmcg-palestine-mvp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/QOUSI/jit-fmcg-palestine-mvp/actions/workflows/ci.yml?query=branch%3Amain) [![تغطية الاختبارات 75 بالمئة أو أكثر](https://img.shields.io/badge/Coverage-%E2%89%A575%25-brightgreen.svg?style=flat-square&logo=vitest&logoColor=white)](https://github.com/QOUSI/jit-fmcg-palestine-mvp/actions/workflows/ci.yml?query=branch%3Amain) [![Prisma 7.10.1](https://img.shields.io/badge/Prisma-7.10.1-2D3748.svg?style=flat-square&logo=prisma&logoColor=white)](https://www.npmjs.com/package/prisma/v/7.10.1) [![Node.js 22](https://img.shields.io/badge/Node.js-22-339933.svg?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/download/release/latest-v22.x/) [![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1.svg?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/docs/16/)

[عرض تشغيلات CI وتنزيل تقرير التغطية](https://github.com/QOUSI/jit-fmcg-palestine-mvp/actions/workflows/ci.yml)

منصة Next.js + Prisma + PostgreSQL باللغة العربية RTL.

## توافق الإصدارات

> هذا هو تركيب الإصدارات المقفل والمستخدم في المشروع وCI، وليس مصفوفة توافق عامة لكل الإصدارات الممكنة.

| المكوّن | الإصدار المعتمد | مصدر التثبيت أو التحقق | الحالة في المشروع |
|---|---:|---|---|
| Node.js | 22 | [Workflow الرئيسي](.github/workflows/ci.yml) · [أرشيف Node.js 22](https://nodejs.org/en/download/archive/v22) | بيئة البناء والاختبار الرئيسية |
| Node.js | 24 | [Workflow PostgreSQL](.github/workflows/p2034-postgres.yml) · [أرشيف Node.js 24](https://nodejs.org/en/download/archive/v24) · [متطلبات Prisma 7](https://www.prisma.io/docs/orm/v7/reference/system-requirements) | تحقق إضافي لاختبارات PostgreSQL |
| Prisma CLI | 7.10.1 | [ملف القفل](package-lock.json) · [حزمة Prisma](https://www.npmjs.com/package/prisma/v/7.10.1) | مطابق لـPrisma Client |
| Prisma Client | 7.10.1 | [ملف القفل](package-lock.json) · [حزمة Prisma Client](https://www.npmjs.com/package/@prisma/client?activeTab=dependents) | يُفحص تطابقه بالبصمة في CI |
| TypeScript | 5.9.3 | [ملف القفل](package-lock.json) · [حزمة TypeScript](https://www.npmjs.com/package/typescript/v/5.9.3) | ضمن متطلبات Prisma 7 |
| PostgreSQL | 16 | [Docker Compose](docker-compose.yml) · [وثائق PostgreSQL 16](https://www.postgresql.org/docs/16/) | موحّد في Docker ومساري CI |
| Next.js | 15.5.7 | [ملف القفل](package-lock.json) · [مرجع Next.js 15.5.7](https://nextjs.org/blog/CVE-2025-66478) | إطار التطبيق |
| React | 19.1.1 | [ملف القفل](package-lock.json) · [حزمة React](https://www.npmjs.com/package/react/v/19.1.1?activeTab=dependents) | واجهة التطبيق |
| Vitest | 3.2.4 | [ملف القفل](package-lock.json) · [حزمة Vitest](https://www.npmjs.com/package/vitest/v/3.2.4) | الاختبارات وتقارير التغطية |
| pg | 8.16.3 | [ملف القفل](package-lock.json) · [حزمة pg](https://www.npmjs.com/package/pg/v/8.16.3?activeTab=versions) | مشغّل PostgreSQL المستخدم مع Adapter |

## التشغيل

1. انسخ `.env.example` إلى `.env`.
2. شغّل PostgreSQL: `docker compose up -d`.
3. ثبّت الحزم تثبيتًا حتميًا من ملف القفل: `npm ci`.
4. طبّق قاعدة البيانات: `npm run db:deploy`.
5. أدخل البيانات: `npm run db:seed`.
6. شغّل التطبيق: `npm run dev`.

## الحسابات

- admin@jit.ps
- accountant@jit.ps
- driver@jit.ps
- retailer@jit.ps

كلمة المرور للجميع: `678`

> غيّر AUTH_SECRET وكلمات المرور قبل أي نشر فعلي.

## الاختبارات التلقائية

```bash
npm run test:run
npm run test:coverage
npm run verify
```

- `test:run`: اختبارات الوحدة ومسارات API مرة واحدة.
- `test:coverage`: الاختبارات مع تقرير تغطية V8.
- `verify`: توليد Prisma ثم TypeScript ثم الاختبارات ثم production build.
- GitHub Actions يشغّل PostgreSQL، migrations، الاختبارات والبناء عند push أو pull request.


لتشغيل الاختبارات مع PostgreSQL تلقائيًا عبر Docker:

```bash
npm run test:db
```

يتضمن ذلك اختبار تكامل حقيقي لتعارض معاملتين `Serializable` والتحقق من `P2034` ثم نجاح retry المحدود. ويغطي أيضًا حالة استمرار `P2034` حتى نفاد جميع المحاولات وإعادة آخر خطأ.

## التحقق النهائي من البناء

على بيئة نظيفة تحتوي Node.js 22 واتصال NPM:

```bash
npm run verify:build
```


## Prisma ORM 7

المشروع يستخدم Prisma ORM 7 مع PostgreSQL و`@prisma/adapter-pg`. التوثيق التفصيلي للإعداد، التوليد، الترحيلات، فحص الصحة، Docker، واستكشاف الأخطاء موجود في [`docs/PRISMA7.md`](docs/PRISMA7.md). يتضمن الدليل قسمًا عمليًا لاستكشاف أعطال التوليد، PostgreSQL، الترحيلات، Seed، Docker، ونقاط الصحة. ويحتوي أيضًا جدولًا مرجعيًا لأكواد أخطاء Prisma الشائعة وربطها باستجابات HTTP المقترحة. ويضم أمثلة TypeScript للمحوّل المركزي، و`P2002`، وإعادة محاولة `P2034`، وأخطاء التهيئة، واختبارات Vitest. كما يتضمن اختبار Vitest مخصصًا لـ`P2034` يغطي النجاح بعد retry، ونفاد المحاولات، وعدم إعادة المحاولة للأكواد الأخرى.

الأوامر الأساسية:

```bash
npm run db:generate
npm run db:deploy
npm run db:seed
```

### الفحص المبكر لبيئة Prisma والمرآة الداخلية

عند استخدام مرآة داخلية لمحركات Prisma، اضبط `PRISMA_ENGINES_MIRROR` على عنوان المرآة الحقيقي قبل توليد العميل. يمكن البدء من ملف المثال `.env.prisma-mirror.example`، لكن يجب استبدال اسم النطاق التجريبي بعنوان فعلي.

```bash
export PRISMA_ENGINES_MIRROR="https://prisma-engines.internal.example"
export PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING=1
```

> القيمة أعلاه مثال فقط. يرفض الفحص أسماء النطاقات التجريبية مثل `*.example` حتى لا يبدأ التوليد بإعداد غير صالح. استخدم عنوان المرآة الداخلية الفعلي.

لتشغيل الفحص دون توليد Prisma Client:

```bash
npm run env:check:prisma
```

لتشغيل اختبارات الفحص المبكر المعزولة:

```bash
npm run test:prisma-preflight
```

تستخدم الاختبارات خادم HTTP محليًا يحاكي المرآة، وتغطي غياب متغير المرآة، ورفض اسم النطاق التجريبي، واستجابة `403`، وحالة النجاح، والوضع التجريبي، وتطابق مسار استيراد `seed`. لا تتطلب الاختبارات اتصالًا بمرآة خارجية.

#### اختبار مسار استيراد seed

يقرأ الاختبار `prisma/seed.ts` و`prisma/schema.prisma` مباشرة، ثم يتحقق من الآتي:

- وجود استيراد لـ Prisma Client داخل ملف `seed`.
- أن نص مسار الاستيراد هو `../src/generated/prisma/client`.
- وجود `generator client.output` في Prisma Schema.
- أن حل مسار الاستيراد نسبةً إلى `prisma/seed.ts` يطابق حل `generator client.output` نسبةً إلى `prisma/schema.prisma`، مع إضافة نقطة الدخول `client`.
- عدم الاعتماد على وجود ملفات Prisma Client المولّدة مسبقًا، لذلك يمكن تشغيل الاختبار قبل `prisma generate`.

##### أخطاء استيراد seed

قد تظهر الأخطاء التالية عند تشغيل اختبار الفحص المبكر أو فحص TypeScript أو `db:seed`:

- `يجب أن يستورد seed ملف Prisma Client المولّد`: لا يحتوي `prisma/seed.ts` على استيراد يطابق نقطة دخول Prisma Client تحت `generated/prisma/client`. أعد الاستيراد إلى `../src/generated/prisma/client`.
- فشل المقارنة مع `../src/generated/prisma/client`: وُجد استيراد، لكن نص المسار مختلف عن المسار المعتمد في المشروع. حدّث الاستيراد، أو حدّث الاختبار وإعداد الإخراج معًا إذا كان تغيير البنية مقصودًا.
- `يجب تعريف generator client.output في schema`: لا يحتوي مقطع `generator client` في `prisma/schema.prisma` على خاصية `output`. أعد تعريفها لتشير إلى `../src/generated/prisma`.
- فشل مقارنة المسارين النهائيين: مسار الاستيراد في `seed.ts` لا يصل إلى المجلد نفسه الذي تحدده `generator client.output`. يحدث ذلك عادةً بعد نقل `seed.ts`، أو تغيير `output`، أو تعديل عدد مقاطع `../` في الاستيراد.
- `Cannot find module '../src/generated/prisma/client'`: المسار مضبوط، لكن Prisma Client لم يُولّد بعد أو أن مخرجاته غير موجودة. شغّل التوليد الفعلي باستخدام المرآة الصالحة قبل فحص TypeScript أو تشغيل seed.
- `Module has no exported member 'PrismaClient'` أو خطأ مشابه لاسم enum مثل `UserRole`: ملفات العميل المولّدة قديمة أو لا تطابق Prisma Schema الحالية. أعد توليد Prisma Client ثم أعد تشغيل الفحص.

للتشخيص دون تنزيل المحركات أو تعديل الملفات:

```bash
npm run db:generate:dry-run
```

يعرض الوضع التجريبي مسار الإخراج، ومسار استيراد التطبيق، ومسار استيراد `seed`. ثم شغّل الاختبار المعزول:

```bash
npm run test:prisma-preflight
```

يحمي هذا الاختبار من تغيير مجلد إخراج Prisma Client أو نقل ملف `seed` أو تعديل مسار الاستيراد بطريقة تجعل `db:seed` يشير إلى موقع مختلف عن موقع العميل المولّد. ويعمل ضمن مجموعة الفحص المبكر نفسها:

```bash
npm run test:prisma-preflight
```

#### حاجز فحص TypeScript عند غياب Prisma Client

يستخدم الأمران `npm run typecheck` و`npm run lint` السكربت `scripts/typecheck-with-prisma-client.mjs` قبل تشغيل TypeScript. يتحقق الحاجز أولًا من وجود نقطة الدخول `src/generated/prisma/client.ts` وقابليتها للقراءة.

إذا كان Prisma Client مفقودًا:

- لا يبدأ `tsc --noEmit`.
- يتوقف الأمر برمز خروج `2`.
- تظهر رسالة تحدد المسار المفقود بدل عرض سلسلة أخطاء `TS2307` وأخطاء `implicit any` التابعة لها.
- تقترح الرسالة توليد العميل بواسطة `npm run db:generate` أو تشغيل المسار الكامل `npm run typecheck:generated`.

```text
TypeScript check blocked: Prisma Client is missing at src/generated/prisma/client.ts.
Generate Prisma Client first with npm run db:generate or npm run typecheck:generated.
```

إذا كان الملف موجودًا وقابلًا للقراءة، يمرر الحاجز التنفيذ إلى TypeScript باستخدام `tsc --noEmit` ويحافظ على رمز خروجه. هذا الفحص يتحقق من وجود نقطة الدخول فقط؛ أما تطابق العميل المولّد مع Schema فيتحقق منه الأمر `npm run db:check-client`.

لتوليد العميل عبر فحص المرآة ثم تشغيل TypeScript:

```bash
npm run typecheck:generated
```

ولاختبار سلوك الحاجز المعزول ضمن مجموعة الفحص المبكر:

```bash
npm run test:prisma-preflight
```

#### سيناريو فشل توليد Prisma Client

تغطي اختبارات الفحص المبكر الحالة التي ينجح فيها فحص البيئة والمرآة، ثم يفشل أمر توليد Prisma Client نفسه. يستخدم الاختبار ملف محاكاة محليًا يعيد رمز الخروج `17` بدل تشغيل توليد حقيقي، ولذلك لا ينزّل محركات ولا يغير الملفات المولّدة.

يتحقق السيناريو من التسلسل التالي:

1. نجاح فحص حزم Prisma والإصدارات وملفات الإعداد ومسارات Prisma Client.
2. نجاح طلب `HEAD` إلى مرآة HTTP المحلية ووصول ملف المحرك المتوقع.
3. تشغيل أمر التوليد المحاكى بعد اجتياز الفحص المبكر.
4. ظهور رسالة الخطأ `Simulated Prisma generation failure.`.
5. ظهور الرسالة `Prisma Client generation failed with exit code 17.`.
6. تمرير رمز الخروج `17` من أمر التوليد إلى السكربت المستدعي دون تحويله إلى نجاح أو رمز عام.

تعمل المحاكاة فقط عندما تكون `NODE_ENV=test` ويكون `PRISMA_GENERATE_TEST_SCRIPT` معرفًا. في التشغيل العادي يتجاهل السكربت مسار المحاكاة ويشغل Prisma CLI الفعلي. لا ينبغي استخدام متغير المحاكاة خارج الاختبارات.

لتشغيل السيناريو ضمن مجموعة الفحص المبكر:

```bash
npm run test:prisma-preflight
```

إذا فشل التوليد الفعلي، يعرض السكربت رمز الخروج ويحافظ عليه، مما يسمح لـ CI و`npm test` بإيقاف التنفيذ بدل متابعة الاختبارات باستخدام Prisma Client مفقود أو قديم.

يتحقق الفحص من:

- وجود المتغير `PRISMA_ENGINES_MIRROR` وصحة عنوانه واستخدامه `http` أو `https`.
- عدم استخدام اسم نطاق تجريبي.
- تثبيت `prisma` و`@prisma/client` و`@prisma/engines-version`.
- تطابق إصدار Prisma CLI مع إصدار Prisma Client.
- توفر `prisma/schema.prisma` و`prisma.config.ts` للقراءة.
- تطابق `generator client.output` مع `src/generated/prisma`، وصحة alias ‏`@/*` في `tsconfig.json`، ومساري الاستيراد `@/generated/prisma/client` و`../src/generated/prisma/client`.
- تحديد بصمة إصدار محركات Prisma من `@prisma/engines-version`.
- إمكانية الوصول إلى ملف `schema-engine.gz` الموافق للإصدار والمنصة داخل المرآة.

مهلة اختبار المرآة الافتراضية 10 ثوانٍ. يمكن تغييرها بالميلي ثانية:

```bash
export PRISMA_MIRROR_CHECK_TIMEOUT_MS=20000
npm run env:check:prisma
```

عند فشل أي شرط، يتوقف الفحص مبكرًا برمز خروج `2` ورسالة توضح السبب، ولا يبدأ تنزيل المحرك أو توليد العميل.

لتجربة خطة التوليد دون تنزيل المحركات أو تشغيل `prisma generate` أو تعديل الملفات المولّدة:

```bash
npm run db:generate:dry-run
```

هذا وضع تجريبي خاص بالمشروع، وليس خيارًا أصليًا في أمر `prisma generate`. يتحقق من الحزم والإصدارات وملفات Prisma، ويعرض بصمة المحرك. إذا كان `PRISMA_ENGINES_MIRROR` معرفًا، يعرض أيضًا رابط ملف المحرك المخطط له دون إرسال طلب شبكة. وإذا لم يكن معرفًا، ينهي الفحص بنجاح مع تحذير واضح.

يمكن تشغيل الوضع نفسه عبر المتغير التالي:

```bash
PRISMA_GENERATE_DRY_RUN=1 npm run db:generate:mirror
```

لتشغيل الفحص ثم توليد Prisma Client:

```bash
npm run db:generate:mirror
```

لتشغيل الفحص والتوليد ثم فحص TypeScript الكامل:

```bash
npm run typecheck:generated
```

يستدعي `db:generate:mirror` الفحص تلقائيًا قبل `prisma generate`. إذا كانت المرآة لا تنشر ملفات `.sha256`، يمكن إبقاء `PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING=1`. هذا الخيار لا يتجاوز غياب ملف المحرك نفسه.

#### استكشاف الأخطاء

- `PRISMA_ENGINES_MIRROR is not set`: لم يُعرّف عنوان المرآة في البيئة الحالية.
- `still contains an example hostname`: ما زال عنوان المثال مستخدمًا بدل عنوان المرآة الحقيقي.
- `versions do not match`: إصدارات `prisma` و`@prisma/client` غير متطابقة.
- `mirror probe returned HTTP 403`: الوكيل أو المرآة يرفض الوصول إلى ملف المحرك.
- `cannot reach the Prisma mirror`: تعذر الاتصال أو انتهت مهلة الفحص.

المسار المتوقع لملف المحرك داخل المرآة يتبع بنية Prisma نفسها:

```text
all_commits/<engine-commit>/<platform>/schema-engine.gz
```

## بناء Docker مقاوم لمشاكل الشبكة

البناء المعتاد يستخدم BuildKit وذاكرة npm مؤقتة دائمة مع إعادة المحاولة:

```bash
npm run docker:build
```

لاستخدام سجل npm داخلي أو mirror:

```bash
NPM_REGISTRY=https://your-registry.example/npm/ npm run docker:build
```

أول بناء يحتاج وصولًا إلى سجل الحزم وصورة Node. بعد امتلاء BuildKit cache، يعاد استخدام الحزم المحمّلة. يمكن تصدير الكاش المحلي ومشاركته عبر `.buildx-cache`.

لإنشاء حزمة بناء تعمل دون اتصال لاحقًا، شغّل مرة واحدة على جهاز متصل:

```bash
npm run docker:offline:prepare
docker build -f Dockerfile.offline -t jit-fmcg-palestine:offline .
```

ملف `Dockerfile.offline` يستخدم `npm ci --offline` ويتطلب `package-lock.json` ومجلد `.npm-cache` الناتجين عن خطوة التحضير.

## فحص صحة الحاوية

نقطة الفحص:

```text
GET /api/health
```

تعيد `200` عندما يعمل التطبيق ويمكنه الاتصال بـ PostgreSQL، وتعيد `503` إذا كانت قاعدة البيانات غير متاحة. لا يتم تخزين الاستجابة مؤقتًا.

بعد تشغيل Compose:

```bash
docker compose up -d
docker compose ps
docker inspect --format='{{json .State.Health}}' jit-fmcg-app
```

تستخدم صورة التطبيق فحصًا كل 30 ثانية، بمهلة 5 ثوانٍ، وفترة بدء 20 ثانية، وثلاث محاولات قبل إعلان الحاوية `unhealthy`. يعتمد تشغيل التطبيق في Compose على وصول PostgreSQL إلى حالة `healthy`.


## CI لاختبار P2034

يشغّل `.github/workflows/p2034-postgres.yml` اختبار التعارض وإعادة المحاولة ضد PostgreSQL 16 حقيقيًا على GitHub Actions، ويعرض سجلات PostgreSQL عند الفشل. يستخدم Workflow كاش `~/.npm` لتقليل إعادة تنزيل الحزم بين التشغيلات. ويخزن كذلك Prisma Client المولّد في `src/generated/prisma`، ويعيد توليده فقط عند تغيّر Schema أو إعداد Prisma أو الاعتماديات أو TypeScript.

### فحص تطابق Prisma Client

```bash
npm run db:check-client
```

يتحقق من تطابق Prisma Client المولّد مع Schema وإعداد Prisma والاعتماديات وإصدار Prisma، ومن سلامة ملفات المخرجات.

يغطي `tests/prisma-client-fingerprint.test.ts` فشل الفحص عند تعديل ملفات Prisma Client المولّدة أو تغيير Schema بعد إنشاء Manifest.

يشغّل CI اختبار فشل بصمة Prisma Client صراحةً قبل استعادة أو توليد العميل، ويعرض نتائج الحالتين السلبية بتقرير Vitest مفصل.

يغطي اختبار البصمة أيضًا اختلاف إصدار Prisma بين وقت توليد العميل ووقت فحصه، ويعرض الإصدارين في رسالة الخطأ.

لتوليد تقرير تغطية مخصص لمنطق بصمة Prisma Client:

```bash
npm run test:coverage:prisma-fingerprint
```

يُحفظ تقرير HTML وملخص JSON تحت `coverage/prisma-fingerprint`، ويرفعه CI كـArtifact.

يفرض تقرير بصمة Prisma Client حدًا أدنى للتغطية: 75٪ للأسطر والعبارات، و70٪ للدوال والفروع. يفشل CI تلقائيًا إذا انخفضت النسب.

للتحقق من أن CI يفشل فعلًا عند كسر حد التغطية:

```bash
npm run test:coverage:threshold-failure
```

يفرض هذا الاختبار 100٪ مؤقتًا ويتحقق من رفض Vitest للتغطية الأقل، دون تغيير الحدود الأساسية للمشروع.

إعدادات التغطية المشتركة والحدود ومسارات التقارير موحّدة في `coverage.config.mjs`، وتستخدمها إعدادات Vitest واختبار فشل حد التغطية.
