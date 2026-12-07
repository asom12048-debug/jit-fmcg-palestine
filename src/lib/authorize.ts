import { auth } from "@/auth";
import type { UserRole } from "@/generated/prisma/client";
import { ZodError } from "zod";


type PrismaKnownRequestError = Error & { code: string };

function isPrismaKnownRequestError(error: unknown): error is PrismaKnownRequestError {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  );
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function requireRole(roles: UserRole[]) {
  const session = await auth();
  if (!session) throw new HttpError(401, "UNAUTHORIZED");
  if (!roles.includes(session.user.role)) throw new HttpError(403, "FORBIDDEN");
  return session;
}

export function apiError(error: unknown) {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return Response.json({ error: "VALIDATION_ERROR", details: error.flatten() }, { status: 400 });
  }
  if (isPrismaKnownRequestError(error)) {
    const status = error.code === "P2025" ? 404 : error.code === "P2002" ? 409 : 400;
    return Response.json({ error: error.code }, { status });
  }
  console.error(error);
  return Response.json({ error: "INTERNAL_ERROR" }, { status: 500 });
}
