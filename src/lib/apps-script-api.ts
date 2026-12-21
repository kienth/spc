import type {
  PayoutBatch,
  PayoutBatchFormInput,
  TransactionFormInput,
  WaterVendoPayload,
} from "@/types/business";

const STORAGE_KEY_API_URL = "spc_apps_script_url";
const STORAGE_KEY_LOCAL_BATCHES = "spc_water_vendo_batches";

export function loadLocalBatches(fallback: PayoutBatch[]): PayoutBatch[] {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_LOCAL_BATCHES);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as PayoutBatch[];
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveLocalBatches(batches: PayoutBatch[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY_LOCAL_BATCHES,
      JSON.stringify(batches)
    );
  } catch {
    // ignore quota errors
  }
}

export function getSavedAppsScriptUrl(): string {
  if (typeof window !== "undefined") {
    const stored = window.localStorage.getItem(STORAGE_KEY_API_URL);
    if (stored && stored.trim()) {
      return stored.trim();
    }
  }
  return (process.env.NEXT_PUBLIC_APPS_SCRIPT_URL || "").trim();
}

export function saveAppsScriptUrl(url: string): void {
  if (typeof window !== "undefined") {
    const trimmed = url.trim();
    if (trimmed) {
      window.localStorage.setItem(STORAGE_KEY_API_URL, trimmed);
    } else {
      window.localStorage.removeItem(STORAGE_KEY_API_URL);
    }
  }
}

export async function fetchWaterVendoData(
  apiUrl: string
): Promise<WaterVendoPayload> {
  const separator = apiUrl.includes("?") ? "&" : "?";
  const res = await fetch(`${apiUrl}${separator}action=getWaterVendo`, {
    method: "GET",
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(`Apps Script returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as WaterVendoPayload;
  if (!data.ok) {
    throw new Error(data.error || "Apps Script returned an error");
  }
  return data;
}

export async function testAppsScriptHealth(
  apiUrl: string
): Promise<{ ok: boolean; spreadsheetName?: string; sheets?: string[]; error?: string }> {
  const separator = apiUrl.includes("?") ? "&" : "?";
  const res = await fetch(`${apiUrl}${separator}action=health`, {
    method: "GET",
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

async function postToAppsScript(
  apiUrl: string,
  body: Record<string, unknown>
): Promise<WaterVendoPayload> {
  // Using text/plain avoids CORS preflight OPTIONS requests on Google Apps Script Web Apps
  const res = await fetch(apiUrl, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Apps Script returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as WaterVendoPayload;
  if (!data.ok) {
    throw new Error(data.error || "Apps Script mutation failed");
  }
  return data;
}

export async function createRemoteTransaction(
  apiUrl: string,
  transaction: TransactionFormInput
): Promise<WaterVendoPayload> {
  return postToAppsScript(apiUrl, {
    action: "addTransaction",
    transaction,
  });
}

export async function updateRemoteTransaction(
  apiUrl: string,
  rowIndex: number,
  transaction: TransactionFormInput
): Promise<WaterVendoPayload> {
  return postToAppsScript(apiUrl, {
    action: "updateTransaction",
    rowIndex,
    transaction,
  });
}

export async function deleteRemoteTransaction(
  apiUrl: string,
  rowIndex: number
): Promise<WaterVendoPayload> {
  return postToAppsScript(apiUrl, {
    action: "deleteTransaction",
    rowIndex,
  });
}

export async function createRemoteBatch(
  apiUrl: string,
  batch: PayoutBatchFormInput
): Promise<WaterVendoPayload> {
  return postToAppsScript(apiUrl, {
    action: "addBatch",
    batch,
  });
}

export async function updateRemoteBatchPayment(
  apiUrl: string,
  batchId: string,
  updates: { spcPaid?: boolean; partnerPaid?: boolean; markAllPaid?: boolean }
): Promise<WaterVendoPayload> {
  return postToAppsScript(apiUrl, {
    action: "updateBatchPayment",
    id: batchId,
    ...updates,
  });
}

export async function deleteRemoteBatch(
  apiUrl: string,
  batchId: string
): Promise<WaterVendoPayload> {
  return postToAppsScript(apiUrl, {
    action: "deleteBatch",
    id: batchId,
  });
}
