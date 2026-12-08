"use client";
import { useActionState } from "react";
import { unlockReward } from "@/app/(retailer)/retailer/reward-actions";
export function RewardUnlockForm({ requestId, canUnlock }: { requestId: string; canUnlock: boolean }) {
  const [message, action, pending] = useActionState(unlockReward, "");
  return <form action={action}><input type="hidden" name="requestId" value={requestId} /><button className="btn btn-primary" type="submit" disabled={pending || !canUnlock}>{pending ? "جارٍ التحويل…" : "حوّل المكافآت إلى رصيد شراء"}</button><p role="status">{message}</p></form>;
}
