# دليل Prisma ORM 7 في المشروع

هذا المشروع يستخدم Prisma ORM 7 مع PostgreSQL، ومولّد `prisma-client`، ومحوّل `@prisma/adapter-pg`.

## البنية المعتمدة

- مخطط البيانات: `prisma/schema.prisma`
- إعداد Prisma CLI: `prisma.config.ts`
- Prisma Client المولّد: `src/generated/prisma`
- إنشاء العميل والاتصال: `src/lib/prisma.ts`
- ملفات الترحيل: `prisma/migrations`
- بيانات البداية: `prisma/seed.ts`

## الحزم

```json
{
  "dependencies": {
    "@prisma/client": "7",
    "@prisma/adapter-pg": "7",
    "pg": "8.16.3",
    "dotenv": "17.2.3"
  },
  "devDependencies": {
    "prisma": "7",
    "@types/pg": "8.15.6"
  }
}
```

يجب إبقاء إصداري `prisma` و`@prisma/client` و`@prisma/adapter-pg` على السلسلة الرئيسية نفسها.

## ملف Schema

يستخدم المشروع المولّد ESM-first مع مسار إخراج صريح:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}
```

لا يوضع `DATABASE_URL` داخل `schema.prisma`. تتم تهيئته من ملف إعداد Prisma.

## ملف إعداد Prisma

```ts
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
```

يوفر `.env` المتغير التالي:

```dotenv
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/jit_fmcg?schema=public"
```

## إنشاء Prisma Client

```bash
npm run db:generate
```

يعادل الأمر:

```bash
prisma generate
```

يجب تشغيله بعد أي تعديل على `schema.prisma`، وبعد تثبيت الحزم في بيئة نظيفة، وقبل TypeScript أو Build.

لا تعدّل الملفات داخل `src/generated/prisma` يدويًا، ولا ترفعها إلى Git لأنها ناتج بناء.

## إنشاء Prisma Client في التطبيق

```ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");

const adapter = new PrismaPg({
  connectionString,
  connectionTimeoutMillis: 3_000,
  statement_timeout: 3_000,
  max: 10,
});

export const prisma = new PrismaClient({ adapter });
```

يحتفظ المشروع بنسخة واحدة من Prisma Client أثناء التطوير لتقليل إنشاء connection pools عند إعادة تحميل Next.js.

## الترحيلات

المشروع يطبق ملفات SQL الموجودة داخل `prisma/migrations` باستخدام runner داخلي مبني على `pg`:

```bash
npm run db:deploy
```

يسجل runner الترحيلات المطبقة في جدول `_AppMigration` ويطبق كل ملف داخل transaction.

لإضافة ترحيل جديد:

1. عدّل `prisma/schema.prisma`.
2. أنشئ مجلدًا جديدًا مرتبًا زمنيًا داخل `prisma/migrations`.
3. أضف ملف `migration.sql`.
4. راجع SQL يدويًا، خصوصًا القيود والفهارس والقيم الافتراضية.
5. شغّل `npm run db:deploy` على قاعدة اختبار.
6. شغّل `npm run db:generate` لتحديث TypeScript Client.
7. شغّل الاختبارات والبناء.

## Seed

```bash
npm run db:seed
```

السكريبت يستخدم `PrismaPg` وPrisma Client المولّد. يجب تشغيل `npm run db:generate` قبله في التثبيت النظيف.

## أوامر التطوير

```bash
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run typecheck
npm test
npm run build
```

## Docker

أثناء بناء الصورة ينفذ المشروع:

```bash
npm run db:generate
npm run typecheck
npm run test:run
npm run build
```

رابط قاعدة البيانات المستخدم أثناء Build هو رابط placeholder لغرض تحميل الإعدادات فقط. الاتصال الفعلي يمرر عند تشغيل الحاوية عبر `DATABASE_URL`.

## فحص الصحة

### Liveness

```text
GET /api/health?mode=live
```

يتحقق من أن عملية Next.js حية، دون تنفيذ استعلام قاعدة بيانات.

### Readiness

```text
GET /api/health
```

ينفذ استعلامًا ثابتًا عبر Prisma 7:

```sql
SELECT 1 AS health
```

- يعيد `200` عندما يعمل Prisma Client ويمكنه الوصول إلى PostgreSQL.
- يعيد `503` عند فشل الاتصال أو تجاوز المهلة.
- لا يعرض تفاصيل الخطأ أو بيانات الاتصال في الاستجابة.
- يستخدم `runtime = "nodejs"` لأن `@prisma/adapter-pg` يعمل مع Node.js PostgreSQL driver.

## معالجة الأخطاء

- `P2025`: مورد غير موجود، ويحوّل إلى HTTP 404.
- `P2002`: تعارض قيمة فريدة، ويحوّل إلى HTTP 409.
- أخطاء Zod: HTTP 400.
- تفاصيل الخطأ الداخلية لا ترسل إلى العميل.

## استكشاف الأخطاء

### العميل المولّد غير موجود

```bash
rm -rf src/generated/prisma
npm run db:generate
```

### اختلاف إصدارات Prisma

```bash
npm ls prisma @prisma/client @prisma/adapter-pg
```

يجب أن تكون الحزم على Prisma 7 وبإصدارات متوافقة.

### فشل الاتصال بـ PostgreSQL

تحقق من:

- صحة `DATABASE_URL`.
- أن PostgreSQL يستمع على المضيف والمنفذ الصحيحين.
- أن اسم قاعدة البيانات والمستخدم وكلمة المرور صحيحون.
- أن اسم المضيف داخل Docker Compose هو `postgres` وليس `localhost`.

### تنظيف كامل

```bash
rm -rf node_modules .next src/generated/prisma package-lock.json
npm ci
npm run db:generate
npm run typecheck
npm test
npm run build
```

## ملفات لا تُرفع إلى Git

```text
node_modules/
.next/
src/generated/prisma/
coverage/
.env
```

# جدول أكواد أخطاء Prisma

الجدول التالي مرجع سريع للأخطاء الأكثر ارتباطًا بهذا المشروع. الوصف مختصر؛ راجع رسالة الخطأ و`meta` قبل تحديد الإجراء.

| الكود | الفئة | المعنى المختصر | الاستجابة المقترحة في API | الإجراء الأول |
|---|---|---|---:|---|
| `P1000` | اتصال | فشل التحقق من بيانات دخول قاعدة البيانات | `503` | راجع المستخدم وكلمة المرور في `DATABASE_URL` |
| `P1001` | اتصال | لا يمكن الوصول إلى خادم قاعدة البيانات | `503` | افحص المضيف والمنفذ وحالة PostgreSQL |
| `P1002` | اتصال | تم الوصول إلى الخادم لكن انتهت مهلة العملية | `503` | افحص الحمل، الأقفال، والمهلات |
| `P1003` | اتصال | قاعدة البيانات المطلوبة غير موجودة | `503` | أنشئ قاعدة البيانات أو صحح اسمها |
| `P1012` | Schema | خطأ في التحقق من Prisma Schema | لا ينطبق أثناء الطلب | شغّل `npm run db:generate` واقرأ أول خطأ Schema |
| `P1017` | اتصال | أغلق الخادم الاتصال | `503` | افحص سجلات PostgreSQL والشبكة وإعادة التشغيل |
| `P2000` | بيانات | القيمة أطول من نوع العمود | `400` | قلّل طول الإدخال أو عدّل نوع العمود بترحيل |
| `P2001` | بيانات | السجل المطلوب بشرط البحث غير موجود | `404` | راجع المعرّف وشرط `where` |
| `P2002` | قيد فريد | فشل قيد uniqueness | `409` | افحص `meta.target` وعالج التكرار أو idempotency |
| `P2003` | مفتاح أجنبي | فشل قيد Foreign Key | `409` | تحقق من وجود السجل المرتبط وترتيب الحذف |
| `P2004` | قيد قاعدة | فشل Constraint في قاعدة البيانات | `400` أو `409` | راجع اسم القيد ورسالة PostgreSQL |
| `P2005` | نوع بيانات | قيمة مخزنة لا تطابق نوع حقل Prisma | `500` | افحص drift بين Schema وقاعدة البيانات |
| `P2006` | تحقق | القيمة المرسلة غير صالحة للحقل | `400` | أصلح التحقق أو نوع القيمة قبل الاستعلام |
| `P2007` | تحقق | خطأ تحقق بيانات من قاعدة البيانات | `400` | راجع تفاصيل الخطأ وقواعد PostgreSQL |
| `P2011` | Null | فشل قيد `NOT NULL` | `400` | أرسل الحقل المطلوب أو أضف قيمة افتراضية مناسبة |
| `P2012` | إدخال | قيمة مطلوبة مفقودة | `400` | راجع payload وSchema |
| `P2014` | علاقة | التغيير يخالف علاقة مطلوبة | `409` | راجع relation وسياسة الحذف والتحديث |
| `P2020` | نطاق | القيمة خارج نطاق النوع | `400` | استخدم نوعًا أوسع أو تحقق من الحدود |
| `P2021` | Schema drift | الجدول غير موجود | `500` | طبّق الترحيلات على قاعدة البيانات الصحيحة |
| `P2022` | Schema drift | العمود غير موجود | `500` | ولّد Client وطبّق الترحيلات المتطابقة |
| `P2023` | بيانات | بيانات العمود غير متسقة | `500` | افحص البيانات القديمة والتحويلات |
| `P2024` | Connection Pool | انتهت مهلة الحصول على اتصال من الـ pool | `503` | افحص `max`، مدة الاستعلام، وتسريب الاتصالات |
| `P2025` | سجل مفقود | تعتمد العملية على سجل مطلوب غير موجود | `404` | راجع المعرّف والملكية والطلبات المتزامنة |
| `P2028` | Transaction | خطأ في Transaction API | `409` أو `500` | افحص حدود المعاملة وسبب الخطأ الداخلي |
| `P2029` | استعلام | تم تجاوز حد معاملات الاستعلام | `400` | قسّم العملية إلى دفعات أصغر |
| `P2033` | رقم | الرقم لا يتسع داخل signed 64-bit | `400` | استخدم `BigInt` أو حدّد نطاق الإدخال |
| `P2034` | تزامن | تعارض كتابة أو Deadlock | `409` | أعد المعاملة بعد backoff محدود |
| `P2037` | اتصالات | عدد كبير جدًا من اتصالات قاعدة البيانات | `503` | خفّض pool وتأكد من singleton وراقب الاتصالات |

## أنواع أخطاء Prisma Client دون كود `Pxxxx`

| النوع | متى يظهر | التعامل المقترح |
|---|---|---|
| `PrismaClientKnownRequestError` | خطأ معروف يحمل `code` و`meta` | طابق `error.code` وحوّله إلى HTTP مناسب |
| `PrismaClientUnknownRequestError` | فشل طلب لا يملك كودًا معروفًا | سجّل معرف تتبع وأعد `500` دون كشف التفاصيل |
| `PrismaClientInitializationError` | فشل بدء العميل أو إنشاء الاتصال | أعد `503` وافحص `DATABASE_URL` وPostgreSQL |
| `PrismaClientValidationError` | payload أو نوع حقل غير صحيح قبل التنفيذ | أعد `400` وحسّن التحقق بـ Zod |

### سياسة المعالجة في هذا المشروع

- لا تعتمد على نص `message` لاتخاذ القرار عندما يتوفر `code`.
- لا ترسل `meta` كاملة إلى العميل لأنها قد تكشف أسماء حقول أو تفاصيل داخلية.
- أخطاء الاتصال والـ pool تعيد `503` مع إمكانية إعادة المحاولة.
- تعارض القيم الفريدة والعلاقات يعيد `409`.
- أخطاء الإدخال تعيد `400`، والسجل المفقود يعيد `404`.
- `P2034` يحتاج إعادة محاولة محدودة مع تأخير متزايد، وليس حلقة غير محدودة.
- سجّل الكود، العملية، معرف التتبع، والزمن دون بيانات اعتماد أو بيانات شخصية حساسة.

# أمثلة TypeScript لمعالجة أخطاء Prisma

تستخدم أمثلة Prisma 7 مساحة الأسماء `Prisma` من العميل المولّد، ثم تتحقق من نوع الخطأ باستخدام `instanceof` قبل قراءة `code`.

## محوّل مركزي من Prisma إلى HTTP

```ts
import { Prisma } from "@/generated/prisma/client";

type ApiErrorBody = {
  error: string;
  retryable?: boolean;
};

type ApiErrorResult = {
  status: number;
  body: ApiErrorBody;
};

const prismaHttpMap: Record<string, ApiErrorResult> = {
  P1000: { status: 503, body: { error: "DATABASE_AUTH_FAILED", retryable: false } },
  P1001: { status: 503, body: { error: "DATABASE_UNREACHABLE", retryable: true } },
  P1002: { status: 503, body: { error: "DATABASE_TIMEOUT", retryable: true } },
  P2000: { status: 400, body: { error: "VALUE_TOO_LONG" } },
  P2002: { status: 409, body: { error: "UNIQUE_CONSTRAINT" } },
  P2003: { status: 409, body: { error: "FOREIGN_KEY_CONSTRAINT" } },
  P2011: { status: 400, body: { error: "NULL_CONSTRAINT" } },
  P2021: { status: 500, body: { error: "DATABASE_SCHEMA_MISMATCH" } },
  P2022: { status: 500, body: { error: "DATABASE_SCHEMA_MISMATCH" } },
  P2024: { status: 503, body: { error: "DATABASE_POOL_TIMEOUT", retryable: true } },
  P2025: { status: 404, body: { error: "RESOURCE_NOT_FOUND" } },
  P2034: { status: 409, body: { error: "TRANSACTION_CONFLICT", retryable: true } },
  P2037: { status: 503, body: { error: "DATABASE_CONNECTION_LIMIT", retryable: true } },
};

export function mapPrismaError(error: unknown): ApiErrorResult | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return prismaHttpMap[error.code] ?? {
      status: 500,
      body: { error: "DATABASE_REQUEST_FAILED" },
    };
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    return { status: 400, body: { error: "INVALID_DATABASE_INPUT" } };
  }

  if (error instanceof Prisma.PrismaClientInitializationError) {
    return {
      status: 503,
      body: { error: "DATABASE_NOT_READY", retryable: true },
    };
  }

  if (error instanceof Prisma.PrismaClientUnknownRequestError) {
    return { status: 500, body: { error: "DATABASE_REQUEST_FAILED" } };
  }

  return null;
}
```

لا ترسل `error.message` أو `error.meta` مباشرةً في الاستجابة العامة. احتفظ بالتفاصيل في سجل الخادم بعد تنقيحها.

## استخدام المحوّل داخل Route Handler

```ts
import { mapPrismaError } from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const product = await prisma.product.findUniqueOrThrow({
      where: { id },
    });

    return Response.json(product);
  } catch (error) {
    const mapped = mapPrismaError(error);
    if (mapped) {
      return Response.json(mapped.body, { status: mapped.status });
    }

    console.error("Unhandled product error", error);
    return Response.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
```

في هذا المثال يتحول `P2025` الناتج من `findUniqueOrThrow` إلى `404`.

## معالجة `P2002` مع قراءة `meta.target` بأمان

```ts
import { Prisma } from "@/generated/prisma/client";

function uniqueFields(error: Prisma.PrismaClientKnownRequestError): string[] {
  const target = error.meta?.target;
  return Array.isArray(target)
    ? target.filter((value): value is string => typeof value === "string")
    : [];
}

try {
  await prisma.user.create({
    data: { email, name, passwordHash },
  });
} catch (error) {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    const fields = uniqueFields(error);
    const publicCode = fields.includes("email")
      ? "EMAIL_ALREADY_EXISTS"
      : "UNIQUE_CONSTRAINT";

    return Response.json({ error: publicCode }, { status: 409 });
  }

  throw error;
}
```

لا تعتمد على ترتيب `meta.target`، ولا تعد أسماء القيود الداخلية جزءًا ثابتًا من عقد API.

## إعادة محاولة `P2034` مع Backoff محدود

تعارضات الكتابة والـ deadlocks قد تكون مؤقتة. أعد المعاملة فقط، وليس الطلبات الخارجية أو العمليات غير القابلة للتكرار.

```ts
import { Prisma } from "@/generated/prisma/client";

const sleep = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export async function withTransactionRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034";

      if (!retryable || attempt === maxAttempts) {
        throw error;
      }

      const delayMs = 50 * 2 ** (attempt - 1) + Math.floor(Math.random() * 50);
      await sleep(delayMs);
    }
  }

  throw lastError;
}

const order = await withTransactionRetry(() =>
  prisma.$transaction(
    async (tx) => {
      // اقرأ الأسعار والرصيد وأنشئ الطلب داخل المعاملة نفسها.
      return tx.order.create({ data: orderData });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  ),
);
```

يجب أن يمتلك الطلب `idempotencyKey` فريدًا حتى لا تؤدي إعادة المحاولة إلى إنشاء طلب مكرر.

## مثال Vitest لاختبار إعادة محاولة `P2034`

يفصل الاختبار بين ثلاثة سلوكيات مهمة: إعادة المحاولة عند `P2034`، النجاح بعد تعارض مؤقت، وعدم إعادة المحاولة لأكواد أخرى.

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { withTransactionRetry } from "@/lib/prisma-errors";

function knownPrismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError(
    `Prisma test error: ${code}`,
    {
      code,
      clientVersion: "7.0.0-test",
    },
  );
}

describe("withTransactionRetry", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("يعيد المحاولة بعد P2034 ثم يعيد النتيجة عند النجاح", async () => {
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(knownPrismaError("P2034"))
      .mockRejectedValueOnce(knownPrismaError("P2034"))
      .mockResolvedValue("order-created");

    const resultPromise = withTransactionRetry(operation, 3);

    await vi.runAllTimersAsync();

    await expect(resultPromise).resolves.toBe("order-created");
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it("يتوقف بعد الحد الأقصى لمحاولات P2034", async () => {
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(knownPrismaError("P2034"));

    const resultPromise = withTransactionRetry(operation, 3);
    const assertion = expect(resultPromise).rejects.toMatchObject({
      code: "P2034",
    });

    await vi.runAllTimersAsync();
    await assertion;

    expect(operation).toHaveBeenCalledTimes(3);
  });

  it("لا يعيد المحاولة لخطأ غير P2034", async () => {
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(knownPrismaError("P2002"));

    await expect(withTransactionRetry(operation, 3)).rejects.toMatchObject({
      code: "P2002",
    });

    expect(operation).toHaveBeenCalledTimes(1);
  });
});
```

ملاحظات الاختبار:

- تستخدم `vi.useFakeTimers()` و`vi.runAllTimersAsync()` حتى لا ينتظر الاختبار تأخيرات backoff الحقيقية.
- يبدأ assertion الخاص بالرفض قبل تشغيل المؤقتات لتجنب unhandled rejection أثناء الاختبار.
- لا يحتاج هذا الاختبار إلى PostgreSQL لأنه يختبر سياسة retry كوحدة مستقلة.
- يجب أن يغطي اختبار تكامل منفصل المعاملة الفعلية مع PostgreSQL و`Serializable`.
- إذا تغير constructor الخاص بخطأ Prisma في إصدار فرعي، استخدم factory داخل الاختبارات أو حرّك تصنيف `code` إلى دالة صغيرة مستقلة يسهل اختبارها.

## معالجة أخطاء التهيئة والاتصال

```ts
import { Prisma } from "@/generated/prisma/client";

export async function checkDatabaseReadiness() {
  try {
    await prisma.$queryRaw`SELECT 1 AS health`;
    return { ok: true as const };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientInitializationError) {
      console.error("Prisma initialization failed", {
        code: error.errorCode,
        clientVersion: error.clientVersion,
      });
      return { ok: false as const, reason: "DATABASE_NOT_READY" };
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P1000", "P1001", "P1002", "P2024", "P2037"].includes(error.code)
    ) {
      console.error("Database readiness failed", { code: error.code });
      return { ok: false as const, reason: "DATABASE_UNAVAILABLE" };
    }

    console.error("Unexpected readiness error");
    return { ok: false as const, reason: "DATABASE_CHECK_FAILED" };
  }
}
```

لا تسجل `DATABASE_URL` أو رسالة الخطأ كاملة إذا كانت قد تحتوي اسم مستخدم أو مضيفًا داخليًا.

## تمييز Validation Error عن أخطاء قاعدة البيانات

```ts
import { Prisma } from "@/generated/prisma/client";
import { ZodError } from "zod";

export function apiError(error: unknown) {
  if (error instanceof ZodError) {
    return Response.json(
      { error: "VALIDATION_ERROR", details: error.flatten() },
      { status: 400 },
    );
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    return Response.json(
      { error: "INVALID_DATABASE_INPUT" },
      { status: 400 },
    );
  }

  const mapped = mapPrismaError(error);
  if (mapped) {
    return Response.json(mapped.body, { status: mapped.status });
  }

  console.error("Unhandled API error", error);
  return Response.json({ error: "INTERNAL_ERROR" }, { status: 500 });
}
```

يفضل أن تلتقط Zod الأخطاء المتوقعة قبل الوصول إلى Prisma، وأن يبقى `PrismaClientValidationError` شبكة أمان لا بديلًا عن التحقق على حدود API.

## اختبار المحوّل باستخدام Vitest

```ts
import { describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { mapPrismaError } from "@/lib/prisma-errors";

describe("mapPrismaError", () => {
  it("maps P2002 to 409", () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      "Unique constraint failed",
      {
        code: "P2002",
        clientVersion: "7.0.0",
        meta: { target: ["email"] },
      },
    );

    expect(mapPrismaError(error)).toEqual({
      status: 409,
      body: { error: "UNIQUE_CONSTRAINT" },
    });
  });

  it("maps P2024 to retryable 503", () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      "Connection pool timeout",
      { code: "P2024", clientVersion: "7.0.0" },
    );

    expect(mapPrismaError(error)).toEqual({
      status: 503,
      body: { error: "DATABASE_POOL_TIMEOUT", retryable: true },
    });
  });
});
```

إذا تغير constructor في إصدار فرعي، استخدم اختبارات تكامل تولّد الخطأ فعليًا أو اختبر دالة mapping بمدخل داخلي بسيط بدل ربط اختبار الوحدة بتفاصيل constructor.

# استكشاف الأعطال

ابدأ دائمًا بجمع الحالة قبل تغيير الملفات:

```bash
node --version
npm --version
npm ls prisma @prisma/client @prisma/adapter-pg pg
npm run db:generate
npm run typecheck
```

وعند التشغيل عبر Docker:

```bash
docker compose ps
docker compose logs --tail=200 app
docker compose logs --tail=200 postgres
docker inspect --format='{{json .State.Health}}' jit-fmcg-app
```

## `Cannot find module '@/generated/prisma/client'`

**السبب المحتمل:** Prisma Client لم يُولّد، أو تم حذف `src/generated/prisma`، أو فشل تثبيت الحزم.

**الإصلاح:**

```bash
npm ci
npm run db:generate
npm run typecheck
```

تحقق بعدها من وجود:

```text
src/generated/prisma/client.ts
```

لا تنشئ هذا الملف يدويًا.

## `Cannot find package 'prisma/config'`

**السبب المحتمل:** إصدار `prisma` قديم أو التثبيت غير مكتمل.

**التشخيص:**

```bash
npm ls prisma
node -p "require('./node_modules/prisma/package.json').version"
```

**الإصلاح:**

```bash
rm -rf node_modules package-lock.json
npm ci
npm run db:generate
```

يجب أن تكون حزم `prisma` و`@prisma/client` و`@prisma/adapter-pg` على Prisma 7 وبإصدارات متوافقة.

## خطأ `P1000`: بيانات دخول PostgreSQL غير صحيحة

راجع المستخدم وكلمة المرور واسم قاعدة البيانات داخل `DATABASE_URL`:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
```

اختبر الاتصال من حاوية PostgreSQL:

```bash
docker compose exec postgres psql -U postgres -d jit_fmcg -c "SELECT 1"
```

## خطأ `P1001`: لا يمكن الوصول إلى PostgreSQL

**داخل الجهاز المحلي:** استخدم عادةً `localhost` إذا كانت قاعدة البيانات منشورة على المنفذ 5432.

**داخل Docker Compose:** استخدم اسم الخدمة `postgres`، وليس `localhost`:

```dotenv
DATABASE_URL="postgresql://postgres:postgres@postgres:5432/jit_fmcg?schema=public"
```

افحص حالة قاعدة البيانات:

```bash
docker compose ps postgres
docker compose logs --tail=200 postgres
docker compose exec postgres pg_isready -U postgres -d jit_fmcg
```

## خطأ `P2025`: السجل غير موجود

يعني أن عملية مثل update أو delete استهدفت سجلًا غير موجود. في API يحوّل المشروع هذا الخطأ إلى HTTP 404.

تحقق من:

- المعرّف المرسل في المسار.
- ملكية السجل للمستخدم الحالي.
- عدم حذف السجل في طلب متزامن.
- ترتيب خطوات سير العمل.

## خطأ `P2002`: تعارض قيمة فريدة

يحوّل المشروع هذا الخطأ إلى HTTP 409. أكثر الحالات المتوقعة:

- بريد مستخدم مكرر.
- SKU مكرر.
- `idempotencyKey` مستخدم سابقًا.
- قيد Cashback مكرر للطلب نفسه.

في حالة إعادة إرسال طلب بنفس `idempotencyKey`، يجب أن يعيد API الطلب الموجود بدل إنشاء طلب جديد.

## `DATABASE_URL is required`

المتغير غير موجود عند تشغيل التطبيق أو الاختبارات أو Seed.

تحقق محليًا:

```bash
node -e "console.log(Boolean(process.env.DATABASE_URL))"
```

عند استخدام `.env` تأكد من وجود الملف في جذر المشروع. وعند Docker مرر المتغير في `docker-compose.yml` أو `--env-file`.

لا تطبع قيمة `DATABASE_URL` كاملة في السجلات لأنها قد تحتوي بيانات اعتماد.

## فشل `npm run db:generate`

نفّذ بالتسلسل:

```bash
npm ls prisma @prisma/client @prisma/adapter-pg
cat prisma.config.ts
npm run db:generate
```

تحقق من أن:

- `prisma.config.ts` في جذر المشروع.
- `schema` يشير إلى `prisma/schema.prisma`.
- `provider = "prisma-client"` مستخدم.
- `output = "../src/generated/prisma"` موجود.
- لا يوجد `url = env("DATABASE_URL")` داخل datasource في Schema، لأن الرابط موجود في ملف إعداد Prisma 7.

## فشل الترحيلات

اعرض ملفات الترحيل بالترتيب:

```bash
find prisma/migrations -maxdepth 2 -name migration.sql -print | sort
```

اعرض سجل التطبيق الداخلي:

```sql
SELECT "name", "appliedAt"
FROM "_AppMigration"
ORDER BY "appliedAt";
```

إذا فشل ترحيل:

1. لا تسجل الترحيل يدويًا على أنه ناجح.
2. اقرأ أول خطأ SQL في السجل.
3. افحص وجود الجدول أو العمود أو الفهرس مسبقًا.
4. جرّب الترحيل على نسخة اختبار من قاعدة البيانات.
5. أصلح SQL بترحيل تصحيحي واضح بدل حذف تاريخ الإنتاج.

## فشل Seed

```bash
npm run db:generate
npm run db:deploy
npm run db:seed
```

إذا فشل Seed بقيد فريد، تحقق من أن عمليات الإدخال تستخدم `upsert` وأن القيم الثابتة مثل البريد وSKU لم تتغير بطريقة تنشئ تعارضًا.

## نقطة الصحة تعيد `503`

اختبر الفصل بين Liveness وReadiness:

```bash
curl -i "http://localhost:3000/api/health?mode=live"
curl -i "http://localhost:3000/api/health"
```

- نجاح Liveness وفشل Readiness يعني أن Next.js يعمل لكن PostgreSQL أو Prisma غير جاهز.
- فشل الاثنين يعني أن التطبيق نفسه لا يستجيب أو لم يبدأ.

راجع:

```bash
docker compose logs --tail=200 app
docker compose logs --tail=200 postgres
docker compose exec postgres pg_isready -U postgres -d jit_fmcg
```

## الحاوية في حالة `unhealthy`

```bash
docker inspect --format='{{json .State.Health}}' jit-fmcg-app
docker compose logs --tail=200 app
```

تحقق من:

- أن التطبيق يستمع على `0.0.0.0:3000`.
- أن `/api/health` يعيد 200 داخل الحاوية.
- أن PostgreSQL أصبح `healthy`.
- أن `DATABASE_URL` يستخدم المضيف `postgres`.
- أن مهلة فحص الصحة ليست أقصر من مهلة الاتصال الفعلية.

## فشل `npm run build`

شغّل المراحل منفصلة لتحديد موضع الفشل:

```bash
npm run db:generate
npm run typecheck
npm test
npx next build
```

إذا فشل التوليد، عالج Prisma أولًا. إذا فشل TypeScript، لا تتجاوز الخطأ باستخدام تعطيل الفحص. إذا فشلت الاختبارات، أصلح أول اختبار فاشل قبل إعادة البناء.

## مشكلة تثبيت npm أو Registry

اعرض السجل المستخدم:

```bash
npm config get registry
npm ping
```

لبناء Docker مع سجل داخلي:

```bash
NPM_REGISTRY=https://your-registry.example/npm/ npm run docker:build
```

للبناء دون شبكة بعد إعداد الكاش على جهاز متصل:

```bash
npm run docker:offline:prepare
docker build -f Dockerfile.offline -t jit-fmcg-palestine:offline .
```

أول إعداد للكاش يحتاج وصولًا إلى سجل الحزم وصورة Node.

## تنظيف آمن من الصفر

لا تستخدم هذا في بيئة الإنتاج أثناء التشغيل. على جهاز التطوير أو CI:

```bash
rm -rf node_modules .next coverage src/generated/prisma package-lock.json
npm cache verify
npm ci
npm run db:generate
npm run typecheck
npm test
npm run build
```

## معلومات مفيدة عند فتح بلاغ

أرفق دون أسرار:

```bash
node --version
npm --version
npm ls prisma @prisma/client @prisma/adapter-pg pg
npm config get registry
docker compose version
docker compose ps
```

وأرفق:

- أول رسالة خطأ كاملة، لا آخر سطر فقط.
- الأمر الذي فشل.
- هل التشغيل محلي أم داخل Docker.
- هل يفشل Liveness أم Readiness.
- اسم نظام التشغيل ومعمارية المعالج.

احذف كلمات المرور، `AUTH_SECRET`، ورابط قاعدة البيانات الكامل قبل مشاركة السجلات.

## اختبار تكامل `P2034` مع PostgreSQL

يوجد الاختبار الفعلي في:

```text
tests/integration/p2034-postgres.test.ts
```

ويغطي حالتين ضد PostgreSQL حقيقي:

1. تشغيل معاملتين متزامنتين بمستوى `Serializable` تقرآن الرصيد نفسه، ثم التحقق من نجاح معاملة واحدة ورفض الأخرى بكود `P2034`.
2. إجبار كل محاولة على تعارض `P2034` والتحقق من توقف `withTransactionRetry` بعد ثلاث محاولات وإعادة آخر خطأ.
3. تشغيل المعاملتين عبر `withTransactionRetry` والتحقق من نجاحهما في النهاية ووصول الرصيد إلى `2` دون فقدان تحديث.

لتشغيل جميع اختبارات التكامل مع PostgreSQL معزول داخل Docker:

```bash
npm run test:db
```

السكريبت يشغّل PostgreSQL، ينتظر `pg_isready`، يطبق الترحيلات وSeed، يشغّل الاختبارات مع `RUN_DB_TESTS=true`، ثم يحذف الحاوية وvolume عند الانتهاء.

لتشغيل الملف وحده إذا كانت قاعدة PostgreSQL جاهزة ومطبقة عليها الترحيلات:

```bash
RUN_DB_TESTS=true npx vitest run tests/integration/p2034-postgres.test.ts
```

لا تشغّل اختبار التعارض على قاعدة إنتاج. الاختبار ينشئ مستخدمًا ومتجرًا مؤقتين وينظفهما في `afterAll`.


## CI لاختبار PostgreSQL و`P2034`

يوجد Workflow مستقل في:

```text
.github/workflows/p2034-postgres.yml
```

يعمل عند التغييرات المرتبطة بالاختبار أو Prisma على push إلى `main` وpull requests، ويمكن تشغيله يدويًا عبر `workflow_dispatch`.

ينشئ PostgreSQL 16 كـservice container مع `pg_isready`، ثم ينفذ:

```bash
npm ci --prefer-offline --no-audit --no-fund
npm run db:generate
npm run db:deploy
npx vitest run tests/integration/p2034-postgres.test.ts --reporter=verbose
```

يستخدم قاعدة بيانات CI منفصلة، و`RUN_DB_TESTS=true`، ويلغي التشغيل السابق لنفس الفرع عند وصول commit أحدث. عند الفشل يطبع سجل حاوية PostgreSQL للمساعدة في التشخيص. كما يستخدم `actions/cache@v4` لحفظ npm download cache في `~/.npm` بمفتاح يعتمد على نظام التشغيل وNode.js 24 وhash ملفات `package-lock.json` و`package.json`. يستخدم التثبيت `--prefer-offline` للاستفادة من الكاش مع الاستمرار في التحقق من الاعتماديات عبر npm. ويخزن أيضًا Prisma Client المولّد في `src/generated/prisma` بمفتاح مستقل يعتمد على نظام التشغيل وNode.js 24 وhash ملفات Schema وإعداد Prisma والاعتماديات وTypeScript. عند cache miss فقط يشغّل `npm run db:generate`، ثم يتحقق دائمًا من وجود `client.ts` قبل الترحيلات والاختبار.

### استخدام `npm ci` في CI والبناء

جميع مسارات CI والبناء المتكرر تستخدم `npm ci` بدل `npm install`. يتطلب ذلك وجود `package-lock.json` متوافق مع `package.json`، ويجعل التثبيت يفشل عند وجود اختلاف بدل تعديل ملف القفل تلقائيًا. يحتفظ Workflow بكاش التنزيل `~/.npm` ويستخدم `--prefer-offline`، بينما تبقى شجرة الاعتماديات محددة بواسطة ملف القفل.

لتحديث اعتماديات المشروع عمدًا، استخدم `npm install` محليًا، راجع تغيير `package-lock.json`، ثم ارفع `package.json` و`package-lock.json` معًا. بعد ذلك استخدم `npm ci` للتحقق من التثبيت النظيف.

## فحص تطابق Prisma Client

يولّد `npm run db:generate` ملفًا داخليًا باسم `src/generated/prisma/.client-manifest.json`. يحتوي الملف على إصدار Prisma وبصمة SHA-256 لمدخلات التوليد وبصمة لمخرجات Prisma Client.

شغّل الفحص دون إعادة التوليد:

```bash
npm run db:check-client
```

يفشل الفحص إذا تغيّر أي من `schema.prisma` أو `prisma.config.ts` أو `package.json` أو `package-lock.json` أو `tsconfig.json`، أو إذا اختلف إصدار Prisma المثبت، أو تغير ملف داخل Prisma Client المولّد. يشغّل CI هذا الفحص بعد استعادة كاش Prisma Client أو بعد التوليد، ولذلك لا يكفي وجود `client.ts` فقط لقبول الكاش.

### اختبار فشل بصمة Prisma Client

يوجد اختبار الوحدة في `tests/prisma-client-fingerprint.test.ts`. ينشئ Fixture مؤقتًا وManifest صالحًا، ثم يغطي حالتين سلبيتين:

1. تعديل ملف داخل Prisma Client المولّد، والتأكد من فشل `db:check-client` بسبب اختلاف بصمة المخرجات.
2. تعديل `schema.prisma` بعد إنشاء Manifest، والتأكد من فشل الفحص بسبب اختلاف بصمة المدخلات.

لا يغيّر الاختبار ملفات المشروع الفعلية ولا يحتاج قاعدة بيانات، وينظف المجلدات المؤقتة بعد كل حالة.

### تشغيل اختبار فشل البصمة في CI

يشغّل كل من `.github/workflows/ci.yml` و`.github/workflows/p2034-postgres.yml` اختبار فشل البصمة صراحةً بعد `npm ci`:

```bash
npx vitest run tests/prisma-client-fingerprint.test.ts --reporter=verbose
```

أضيف ملف الاختبار و`scripts/prisma-client.mjs` إلى Path Filters الخاصة بـWorkflow اختبار PostgreSQL، لذلك يعمل CI المخصص عند تغيير منطق البصمة أو اختباراته حتى إن لم تتغير ملفات `P2034`.

### تغطية اختلاف إصدار Prisma

أضيفت حالة ثالثة إلى `tests/prisma-client-fingerprint.test.ts`: ينشئ الاختبار Manifest باستخدام Prisma `7.0.0-test`، ثم يغيّر الإصدار المثبت في الـFixture إلى `7.1.0-test`. يجب أن يفشل الفحص برسالة تعرض الإصدار الذي وُلّد به العميل والإصدار المثبت حاليًا. بهذه الطريقة يُرفض كاش Prisma Client إذا أُعيد استخدامه مع إصدار CLI مختلف، حتى لو لم تتغير ملفات Schema.

### تقرير تغطية اختبار البصمة

شغّل التقرير محليًا بالأمر:

```bash
npm run test:coverage:prisma-fingerprint
```

يستخدم الإعداد `vitest.fingerprint.config.ts` مع مزود V8، ويقصر التغطية على `scripts/prisma-client.mjs`. ينتج تقريرًا نصيًا و`coverage-summary.json` وتقرير HTML داخل `coverage/prisma-fingerprint`. يستورد الاختبار دوال الفحص مباشرةً حتى تحسب التغطية لمنطق البصمة نفسه، وليس لملف الاختبار فقط.

يرفع مسارا CI المجلد نفسه كـArtifact باسم يبدأ بـ`prisma-fingerprint-coverage-` حتى عند فشل الاختبار، مع مدة احتفاظ 14 يومًا.

### الحد الأدنى لتغطية منطق البصمة

يفشل `npm run test:coverage:prisma-fingerprint` وCI إذا انخفضت تغطية `scripts/prisma-client.mjs` عن الحدود التالية:

- الأسطر: 75٪.
- العبارات: 75٪.
- الدوال: 70٪.
- الفروع: 70٪.

يظل `reportOnFailure` مفعلًا حتى يُنتج التقرير ويُرفع كـArtifact عند فشل الحد الأدنى، ما يساعد على تحديد الأجزاء غير المغطاة بدل الاكتفاء بكود خروج فاشل.

### شارة التغطية في README

أضيفت شارة مباشرة أسفل عنوان README تعرض أن حد تغطية بصمة Prisma Client هو 75٪ على الأقل. الشارة ثابتة وتصف الحد المفروض في `vitest.fingerprint.config.ts`، وليست ادعاءً بنسبة التغطية الفعلية لآخر تشغيل. النسبة الفعلية تبقى متاحة في Artifact تقرير التغطية داخل GitHub Actions.

### اختبار فشل حد التغطية

يتحقق الأمر التالي من أن Vitest يفرض حدود التغطية فعليًا:

```bash
npm run test:coverage:threshold-failure
```

يشغّل السكربت اختبار البصمة بحدود مؤقتة قدرها 100٪ للأسطر والعبارات والدوال والفروع، ويتوقع خروج Vitest بحالة فشل ورسالة مرتبطة بالتغطية. ينجح الاختبار الوقائي فقط عند اكتشاف هذا الفشل المتوقع، ويفشل إذا مر حد 100٪ أو إذا تعطل الأمر لسبب لا يتعلق بالتغطية. لا يغيّر هذا الاختبار الحدود الأساسية للمشروع، وهي 75٪ للأسطر والعبارات و70٪ للدوال والفروع.

يشغّل مسارا CI هذا الاختبار بعد تقرير التغطية الأساسي، ويُحفظ تقرير تشغيل الحد القسري في `coverage/prisma-fingerprint-threshold-failure`.

### توحيد إعدادات التغطية

نُقلت إعدادات التغطية المشتركة إلى `coverage.config.mjs` لتكون المصدر الوحيد للقيم التالية:

- مزود التغطية `v8`.
- أنواع التقارير النصية وJSON Summary وHTML.
- `reportOnFailure`.
- حدود تغطية بصمة Prisma Client.
- حدود 100٪ المستخدمة في اختبار فشل الحد.
- مجلدات تقارير التغطية العامة والبصمة واختبار الفشل.

يستورد كل من `vitest.config.ts` و`vitest.fingerprint.config.ts` الإعدادات المشتركة، بينما يستورد سكربت اختبار فشل الحد القيم نفسها لبناء معاملات CLI. تبقى قوائم الملفات المغطاة خاصة بكل مجموعة اختبارات لأنها تختلف بحسب الغرض.

### رابط تقرير CI في README

أضيف أسفل شارة التغطية رابط نسبي إلى صفحة Workflow الرئيسية في GitHub Actions:

```text
../../actions/workflows/ci.yml
```

يبقى الرابط صالحًا عند تغيير مالك المستودع أو اسمه لأنه لا يتضمن `QOUSI/jit-fmcg-palestine-mvp`. من صفحة التشغيل الناجح أو الفاشل يمكن فتح تفاصيل خطوة التغطية وتنزيل Artifact الذي يبدأ اسمه بـ`prisma-fingerprint-coverage-`.

### نتيجة التحقق من رابط CI

تم التحقق من الرابط النسبي الموجود في README مقابل مسار العرض القياسي لملف README على GitHub:

```text
https://github.com/QOUSI/jit-fmcg-palestine-mvp/blob/main/README.md
+ ../../actions/workflows/ci.yml
= https://github.com/QOUSI/jit-fmcg-palestine-mvp/actions/workflows/ci.yml
```

كما تم التأكد من وجود `.github/workflows/ci.yml` ومن وجود خطوة رفع Artifact للتغطية داخله. صلاحية الرابط هنا تخص README عند عرضه داخل واجهة GitHub؛ لا يُتوقع أن يفتح كرابط ويب صحيح من عارض Markdown محلي لأنه يعتمد على مسار GitHub الحالي. لا يمكن إجراء فحص HTTP حي قبل ربط المشروع بمستودع GitHub فعلي ذي `QOUSI/jit-fmcg-palestine-mvp` معروفين.

### شارة حالة البناء

أضيفت إلى README شارة حالة ديناميكية لـWorkflow الرئيسي `ci.yml` على فرع `main`. تستخدم الشارة مسار GitHub النسبي التالي للصورة:

```text
../../actions/workflows/ci.yml/badge.svg?branch=main
```

ويرتبط النقر عليها بصفحة تشغيلات Workflow المفلترة على `main`. استخدام المسارات النسبية يتجنب تثبيت اسم مالك المستودع أو اسم المشروع داخل README.

### شارة إصدار Prisma

أضيفت إلى README شارة ثابتة تعرض الإصدار المثبت فعليًا في `package-lock.json`: Prisma `7.10.1`. ترتبط الشارة بصفحة الإصدار نفسه على npm، بدل عرض أحدث إصدار عام قد يختلف عن الإصدار المقفل في المشروع. يجب تحديث الشارة عند ترقية `prisma` و`@prisma/client` وملف القفل.

### شارة إصدار Node.js

أضيفت إلى README شارة `Node.js 22`، وهي تعكس إصدار Node.js المستخدم في Workflow الرئيسي `.github/workflows/ci.yml` وتعليمات البيئة النظيفة في README. ترتبط الشارة بصفحة أحدث إصدار ضمن سلسلة Node.js 22. يبقى Workflow PostgreSQL المخصص على Node.js 24 كما هو، لأنه مسار تحقق إضافي وليس إصدار البناء الرئيسي المعروض في الشارة.

### شارة إصدار قاعدة البيانات

أضيفت إلى README شارة `PostgreSQL 16`. تعكس الشارة الصورة `postgres:16-alpine` المستخدمة في `docker-compose.yml` وفي خدمتي PostgreSQL داخل مساري CI. ترتبط الشارة بوثائق PostgreSQL 16 الرسمية.

### توحيد تنسيق الشارات

وُحّدت شارات README في صف واحد وبصياغة إنجليزية مختصرة للملصقات: `Build` و`Coverage` و`Prisma` و`Node.js` و`PostgreSQL`. تستخدم الشارات التقنية نمط `flat-square`، وأصبح لكل شارة رابط هدف. ترتبط شارة التغطية بصفحة تشغيلات CI مثل شارة البناء، بينما تظل شارات الإصدارات مرتبطة بصفحات الإصدار أو الوثائق المناسبة.

### جدول توافق الإصدارات

أضيف إلى README جدول يصف تركيب الإصدارات المقفل والمستخدم فعليًا في المشروع وCI. يميّز الجدول بين Node.js 22 بوصفه بيئة البناء الرئيسية وNode.js 24 بوصفه مسار تحقق إضافيًا لاختبارات PostgreSQL، ويعرض إصدارات Prisma CLI وPrisma Client وTypeScript وPostgreSQL وNext.js وReact وVitest و`pg` مع مصدر كل قيمة وحالتها في المشروع. الجدول موصوف صراحةً بأنه تركيب المشروع المختبر، وليس ادعاءً بالتوافق العام بين كل إصدارات هذه الأدوات.

### روابط مصادر الإصدارات

أصبحت خانة المصدر في جدول توافق الإصدارات قابلة للنقر. تربط قيم المشروع بملفاتها المحلية الأساسية مثل `package-lock.json` وملفي Workflow و`docker-compose.yml`، وتضيف مرجعًا خارجيًا مناسبًا لكل مكوّن مثل أرشيف Node.js، ومتطلبات Prisma 7، وصفحات حزم npm، ووثائق PostgreSQL، ومرجع Next.js للإصدار المستخدم.

### رابط إصدارات Node.js 24

أضيف إلى صف Node.js 24 في جدول توافق الإصدارات رابط مباشر إلى أرشيف سلسلة Node.js 24 الرسمي، إلى جانب رابط Workflow الذي يستخدمها ورابط متطلبات Prisma 7. يعرض الأرشيف إصدارات السلسلة 24 وروابط التنزيل والتوثيق وسجل التغييرات الخاصة بها.

### تصحيح Markdown للشارات

حُوّل صف الشارات في README إلى صيغة Markdown المرجعية، بحيث يفصل النص المرئي عن روابط الصور والوجهات. تستخدم كل شارة مرجع صورة مستقلًا ومرجع رابط مستقلًا، ما يجعل الصياغة أوضح ويمنع التباس الأقواس والروابط المتداخلة عند المعاينة أو الصيانة.

### روابط الشارات المطلقة

حُوّلت روابط صور الشارات ووجهاتها إلى روابط HTTPS مطلقة. لعدم وجود `remote.origin.url` أو قيمة `repository` في `package.json`، تستخدم روابط GitHub القيمتين الصريحتين `QOUSI/jit-fmcg-palestine-mvp`. يجب استبدالهما بمالك المستودع واسمه عند ربط المشروع بمستودع GitHub فعلي؛ أما روابط Shields.io وnpm وNode.js وPostgreSQL فهي مطلقة وجاهزة كما هي.
