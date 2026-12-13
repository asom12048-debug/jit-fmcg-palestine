import { randomUUID } from "node:crypto";
import { compare, hash } from "bcryptjs";
import { describe, expect, it } from "vitest";
import { digestResetValue } from "@/lib/password-reset-policy";

const describeDb = process.env.RUN_DB_TESTS === "true" ? describe : describe.skip;

describeDb("PostgreSQL password recovery", () => {
  it("rejects expiry and permits only one concurrent redemption", async () => {
    const [{ prisma }, { consumePasswordReset, issuePasswordReset }] =
      await Promise.all([
        import("@/lib/prisma"),
        import("@/lib/password-reset-store"),
      ]);

    const email = `password-reset-${randomUUID()}@example.test`;
    const oldPassword = randomUUID();
    const nextPassword = randomUUID();
    const oldHash = await hash(oldPassword, 4);

    const user = await prisma.user.create({
      data: {
        email,
        name: "Password recovery test",
        role: "RETAILER",
        passwordHash: oldHash,
      },
    });

    try {
      expect(await issuePasswordReset(`missing-${email}`)).toBeNull();

      const first = await issuePasswordReset(email);
      if (!first) throw new Error("Expected a reset token for the fixture");

      const stored = await prisma.$queryRaw<{ tokenHash: string }[]>`
        SELECT "tokenHash"
        FROM "PasswordReset"
        WHERE "userId" = ${user.id}
      `;

      expect(stored[0]?.tokenHash).toBe(digestResetValue(first));
      expect(await issuePasswordReset(email)).toBeNull();

      await prisma.$executeRaw`
        UPDATE "PasswordReset"
        SET
          "issuedAt" = CURRENT_TIMESTAMP - interval '30 minutes',
          "expiresAt" = CURRENT_TIMESTAMP - interval '10 minutes'
        WHERE "userId" = ${user.id}
      `;

      expect(await consumePasswordReset(first, nextPassword)).toBeNull();

      const second = await issuePasswordReset(email);
      if (!second) throw new Error("Expected a replacement reset token");

      const results = await Promise.all([
        consumePasswordReset(second, nextPassword),
        consumePasswordReset(second, nextPassword),
      ]);

      expect(results.filter(result => result === email)).toHaveLength(1);
      expect(await consumePasswordReset(second, nextPassword)).toBeNull();

      const updated = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });

      expect(await compare(nextPassword, updated.passwordHash)).toBe(true);
      expect(await compare(oldPassword, updated.passwordHash)).toBe(false);
      expect(updated.passwordHash).not.toBe(oldHash);
    } finally {
      await prisma.user.delete({ where: { id: user.id } });
    }
  }, 20_000);
});