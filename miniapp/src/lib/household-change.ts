import type { HouseholdChangeRequest, HouseholdChangeResult } from "../api/types";

export type SavedHouseholdChange = { requestId: string; request: HouseholdChangeRequest };
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const key = (userId: string, householdId: string) => `salim.householdChange.v1:${userId}:${householdId}`;

export function readHouseholdChange(userId: string, householdId: string): SavedHouseholdChange | null {
  const raw = localStorage.getItem(key(userId, householdId));
  if (!raw) return null;
  const saved = JSON.parse(raw) as SavedHouseholdChange;
  const r = saved?.request;
  if (!uuid.test(saved?.requestId) || r?.householdId !== householdId ||
      !(r.kind === "CHANGE_TYPE" && ["SINGLE", "FAMILY"].includes(r.householdType) ||
        r.kind === "START_SINGLE" && typeof r.name === "string" && r.name.trim().length > 0 && r.name.length <= 100 &&
        typeof r.nickname === "string" && r.nickname.trim().length > 0 && r.nickname.length <= 20 &&
        (r.newOwnerUserId === null || uuid.test(r.newOwnerUserId)))) {
    throw new Error("Invalid saved household change");
  }
  return saved;
}

export function saveHouseholdChange(userId: string, saved: SavedHouseholdChange): void {
  const existing = readHouseholdChange(userId, saved.request.householdId);
  if (existing && existing.requestId !== saved.requestId) throw new Error("A household change is already pending");
  localStorage.setItem(key(userId, saved.request.householdId), JSON.stringify(saved));
}

export function clearHouseholdChange(userId: string, householdId: string, requestId: string): void {
  const saved = readHouseholdChange(userId, householdId);
  if (saved?.requestId === requestId) localStorage.removeItem(key(userId, householdId));
}

export function validateHouseholdChange(saved: SavedHouseholdChange, value: HouseholdChangeResult): HouseholdChangeResult {
  const split = saved.request.kind === "START_SINGLE";
  if (!value || value.requestId !== saved.requestId || value.sourceHouseholdId !== saved.request.householdId ||
      value.kind !== saved.request.kind || value.departed !== split || !uuid.test(value.householdId) ||
      (split ? value.householdId === value.sourceHouseholdId : value.householdId !== value.sourceHouseholdId) ||
      value.householdType !== (split ? "SINGLE" : saved.request.kind === "CHANGE_TYPE" ? saved.request.householdType : null) ||
      value.myRole !== "OWNER" || typeof value.householdName !== "string" || !value.householdName.trim() ||
      typeof value.myNickname !== "string" || !value.myNickname.trim() ||
      !(value.recipientNickname === null || typeof value.recipientNickname === "string") ||
      typeof value.completedAt !== "string" || !Number.isFinite(Date.parse(value.completedAt))) {
    throw new Error("Invalid household change result");
  }
  return value;
}
