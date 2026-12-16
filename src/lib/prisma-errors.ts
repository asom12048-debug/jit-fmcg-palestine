const sleep = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

export function isPrismaCode(error: unknown, code: string): boolean {
  if (!(error instanceof Error)) return false;
  if ("code" in error && (error as { code?: unknown }).code === code) return true;
  // Prisma 7's PostgreSQL adapter can surface serialization failures through
  // a nested driverAdapterError rather than a top-level P2034 code.
  if (code !== "P2034") return false;
  const candidate = error as Error & {
    meta?: { driverAdapterError?: { cause?: { originalCode?: unknown; kind?: unknown } } };
    cause?: { originalCode?: unknown; kind?: unknown };
  };
  const driverCause = candidate.meta?.driverAdapterError?.cause ?? candidate.cause;
  return driverCause?.originalCode === "40001" && driverCause?.kind === "TransactionWriteConflict";
}

export async function withTransactionRetry<T>(
  operation: () => Promise<T>,
  options: {
    maxAttempts?: number;
    baseDelayMs?: number;
    jitterMs?: number;
  } = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 50;
  const jitterMs = options.jitterMs ?? 50;

  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError("maxAttempts must be a positive integer");
  }

  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isPrismaCode(error, "P2034") || attempt >= maxAttempts) {
        throw error;
      }

      const exponentialDelay = baseDelayMs * 2 ** (attempt - 1);
      const jitter = jitterMs > 0 ? Math.floor(Math.random() * jitterMs) : 0;
      await sleep(exponentialDelay + jitter);
    }
  }
}
