import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { withTransactionRetry } from "@/lib/prisma-errors";

const run = process.env.RUN_DB_TESTS === "true";
const describeDb = run ? describe : describe.skip;
const connectionString = process.env.DATABASE_URL ?? "postgresql://invalid";
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString, max: 8 }),
});

const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
let ownerId = "";
let storeId = "";

describeDb("PostgreSQL Serializable transaction integration", () => {
  beforeAll(async () => {
    await db.$queryRaw`SELECT 1`;
    const owner = await db.user.create({
      data: {
        email: `p2034-${suffix}@jit.ps`,
        name: "اختبار تعارض PostgreSQL",
        passwordHash: "not-used",
        role: "RETAILER",
      },
    });
    ownerId = owner.id;
    const store = await db.retailerStore.create({
      data: {
        ownerId,
        shopName: "متجر اختبار P2034",
        city: "نابلس",
        zone: "اختبار",
        cashbackBalance: 0,
      },
    });
    storeId = store.id;
  });

  afterAll(async () => {
    if (storeId) await db.retailerStore.deleteMany({ where: { id: storeId } });
    if (ownerId) await db.user.deleteMany({ where: { id: ownerId } });
    await db.$disconnect();
  });

  it("ينتج P2034 فعليًا عند تعارض معاملتين Serializable", async () => {
    await db.retailerStore.update({
      where: { id: storeId },
      data: { cashbackBalance: 0 },
    });

    let reads = 0;
    let releaseReads!: () => void;
    const bothRead = new Promise<void>((resolve) => {
      releaseReads = resolve;
    });

    const conflictingTransaction = () =>
      db.$transaction(
        async (tx) => {
          const store = await tx.retailerStore.findUniqueOrThrow({
            where: { id: storeId },
          });
          reads += 1;
          if (reads === 2) releaseReads();
          await bothRead;
          return tx.retailerStore.update({
            where: { id: storeId },
            data: { cashbackBalance: store.cashbackBalance.add(1) },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5_000,
          timeout: 10_000,
        },
      );

    const results = await Promise.allSettled([
      conflictingTransaction(),
      conflictingTransaction(),
    ]);
    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    const fulfilled = results.filter((result) => result.status === "fulfilled");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toBeInstanceOf(
      Prisma.PrismaClientKnownRequestError,
    );
    expect(rejected[0]?.reason).toMatchObject({ code: "P2034" });
  });

  it("يفشل بكل المحاولات عندما يتكرر P2034 في كل معاملة", async () => {
    await db.retailerStore.update({
      where: { id: storeId },
      data: { cashbackBalance: 0 },
    });

    let attempts = 0;
    const operation = () => {
      attempts += 1;
      return db.$transaction(
        async (tx) => {
          const snapshot = await tx.retailerStore.findUniqueOrThrow({
            where: { id: storeId },
          });

          // يكتب اتصال آخر بعد قراءة المعاملة الحالية، ما يجعل snapshot قديمًا.
          await db.retailerStore.update({
            where: { id: storeId },
            data: { cashbackBalance: { increment: 10 } },
          });

          // عند Serializable يجب أن تفشل هذه الكتابة بتعارض P2034.
          return tx.retailerStore.update({
            where: { id: storeId },
            data: { cashbackBalance: snapshot.cashbackBalance.add(1) },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5_000,
          timeout: 10_000,
        },
      );
    };

    await expect(
      withTransactionRetry(operation, {
        maxAttempts: 3,
        baseDelayMs: 5,
        jitterMs: 0,
      }),
    ).rejects.toMatchObject({ code: "P2034" });

    expect(attempts).toBe(3);

    const store = await db.retailerStore.findUniqueOrThrow({
      where: { id: storeId },
    });
    expect(store.cashbackBalance.toString()).toBe("30");
  });

  it("يعيد P2034 ثم تنجح المعاملتان عبر retry محدود", async () => {
    await db.retailerStore.update({
      where: { id: storeId },
      data: { cashbackBalance: 0 },
    });

    let initialReads = 0;
    let releaseInitialReads!: () => void;
    const bothInitialTransactionsRead = new Promise<void>((resolve) => {
      releaseInitialReads = resolve;
    });

    const incrementWithPossibleConflict = () => {
      let localAttempt = 0;
      return withTransactionRetry(
        () => {
          localAttempt += 1;
          return db.$transaction(
            async (tx) => {
              const store = await tx.retailerStore.findUniqueOrThrow({
                where: { id: storeId },
              });

              if (localAttempt === 1) {
                initialReads += 1;
                if (initialReads === 2) releaseInitialReads();
                await bothInitialTransactionsRead;
              }

              return tx.retailerStore.update({
                where: { id: storeId },
                data: { cashbackBalance: store.cashbackBalance.add(1) },
              });
            },
            {
              isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
              maxWait: 5_000,
              timeout: 10_000,
            },
          );
        },
        { maxAttempts: 3, baseDelayMs: 5, jitterMs: 0 },
      );
    };

    await Promise.all([
      incrementWithPossibleConflict(),
      incrementWithPossibleConflict(),
    ]);

    const store = await db.retailerStore.findUniqueOrThrow({
      where: { id: storeId },
    });
    expect(store.cashbackBalance.toString()).toBe("2");
  });
});
