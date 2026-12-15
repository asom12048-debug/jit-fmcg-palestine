import { getServerSession } from "next-auth";
import { authOptions } from "@/auth";
import type { UserRole } from "@/generated/prisma/client";
import { apiErrorResponse } from "@/lib/api-response";
import { ZodError } from "zod";

type PrismaKnownRequestError = Error & { code: string };
function isPrismaKnownRequestError(error: unknown): error is PrismaKnownRequestError { return error instanceof Error && "code" in error && typeof (error as { code?: unknown }).code === "string"; }

export class HttpError extends Error { constructor(public status: number, message: string, public details?: unknown) { super(message); } }

export async function requireRole(roles: UserRole[]) {
  const session = await getServerSession(authOptions);
  if (!session?.user) throw new HttpError(401, "UNAUTHORIZED");
  if (!roles.includes(session.user.role)) throw new HttpError(403, "FORBIDDEN");
  return session;
}

export function apiError(error: unknown, request?: Request) {
  if (error instanceof HttpError) return apiErrorResponse(error.status, error.message, { details: error.details, request });
  if (error instanceof ZodError) return apiErrorResponse(400, "VALIDATION_ERROR", { details: error.flatten(), request });
  if (isPrismaKnownRequestError(error)) {
    const status = error.code === "P2025" ? 404 : error.code === "P2002" ? 409 : 400;
    return apiErrorResponse(status, error.code, { request });
  }
  const id = crypto.randomUUID();
  console.error(`[${id}]`, error);
  return apiErrorResponse(500, "INTERNAL_ERROR", { id });
}
