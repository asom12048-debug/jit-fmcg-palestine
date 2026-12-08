import { requestId } from "@/lib/api-response";

type AuditEvent = {
  action: string;
  result: "SUCCESS" | "DENIED" | "FAILURE" | "REPLAY";
  actorId?: string;
  actorRole?: string;
  resourceType?: string;
  resourceId?: string;
  reason?: string;
  metadata?: Record<string, string | number | boolean | null>;
};

export function securityAudit(request: Request | undefined, event: AuditEvent) {
  const entry = { timestamp: new Date().toISOString(), requestId: requestId(request), category: "SECURITY_AUDIT", ...event };
  console.info(JSON.stringify(entry));
  return entry.requestId;
}
