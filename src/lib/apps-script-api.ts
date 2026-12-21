import type {
  PayoutBatch,
  PayoutBatchFormInput,
  TransactionFormInput,
  WaterVendoPayload,
} from "@/types/business";

const STORAGE_KEY_API_URL = "spc_apps_script_url";
const STORAGE_KEY_API_PIN = "spc_apps_script_pin";
const STORAGE_KEY_LOCAL_BATCHES = "spc_water_vendo_batches";

export class PinRequiredError extends Error {
  constructor(message = "Invalid or missing PIN") {
    super(message);
    this.name = "PinRequiredError";
  }
}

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

export function getSavedApiPin(): string {
  if (typeof window !== "undefined") {
    return (window.localStorage.getItem(STORAGE_KEY_API_PIN) || "").trim();
  }
  return "";
}

export function saveApiPin(pin: string): void {
  if (typeof window !== "undefined") {
    const trimmed = pin.trim();
    if (trimmed) {
      window.localStorage.setItem(STORAGE_KEY_API_PIN, trimmed);
    } else {
      window.localStorage.removeItem(STORAGE_KEY_API_PIN);
    }
  }
}

function buildGetUrl(apiUrl: string, action: string, pin?: string): string {
  const separator = apiUrl.includes("?") ? "&" : "?";
  const pinParam = pin ? `&pin=${encodeURIComponent(pin)}` : "";
  return `${apiUrl}${separator}action=${encodeURIComponent(action)}${pinParam}`;
}

export async function fetchWaterVendoData(
  apiUrl: string,
  pin?: string
): Promise<WaterVendoPayload> {
  const res = await fetch(buildGetUrl(apiUrl, "getWaterVendo", pin), {
    method: "GET",
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(`Apps Script returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as WaterVendoPayload & {
    unauthorized?: boolean;
  };
  if (data.unauthorized) {
    throw new PinRequiredError(data.error || "Invalid or missing PIN");
  }
  if (!data.ok) {
    throw new Error(data.error || "Apps Script returned an error");
  }
  return data;
}

export async function testAppsScriptHealth(
  apiUrl: string,
  pin?: string
): Promise<{
  ok: boolean;
  unauthorized?: boolean;
  pinRequired?: boolean;
  spreadsheetName?: string;
  sheets?: string[];
  error?: string;
}> {
  const res = await fetch(buildGetUrl(apiUrl, "health", pin), {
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
  body: Record<string, unknown>,
  pin?: string
): Promise<WaterVendoPayload> {
  // Using text/plain avoids CORS preflight OPTIONS requests on Google Apps Script Web Apps
  const res = await fetch(apiUrl, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify({ ...body, pin: pin || "" }),
  });
  if (!res.ok) {
    throw new Error(`Apps Script returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as WaterVendoPayload & {
    unauthorized?: boolean;
  };
  if (data.unauthorized) {
    throw new PinRequiredError(data.error || "Invalid or missing PIN");
  }
  if (!data.ok) {
    throw new Error(data.error || "Apps Script mutation failed");
  }
  return data;
}

export async function createRemoteTransaction(
  apiUrl: string,
  transaction: TransactionFormInput,
  pin?: string
): Promise<WaterVendoPayload> {
  return postToAppsScript(
    apiUrl,
    {
      action: "addTransaction",
      transaction,
    },
    pin
  );
}

export async function createRemoteTransactionsBulk(
  apiUrl: string,
  transactions: TransactionFormInput[],
  pin?: string
): Promise<WaterVendoPayload> {
  return postToAppsScript(
    apiUrl,
    {
      action: "addTransactionsBulk",
      transactions,
    },
    pin
  );
}

export async function updateRemoteTransaction(
  apiUrl: string,
  rowIndex: number,
  transaction: TransactionFormInput,
  pin?: string
): Promise<WaterVendoPayload> {
  return postToAppsScript(
    apiUrl,
    {
      action: "updateTransaction",
      rowIndex,
      transaction,
    },
    pin
  );
}

export async function deleteRemoteTransaction(
  apiUrl: string,
  rowIndex: number,
  pin?: string
): Promise<WaterVendoPayload> {
  return postToAppsScript(
    apiUrl,
    {
      action: "deleteTransaction",
      rowIndex,
    },
    pin
  );
}

export async function createRemoteBatch(
  apiUrl: string,
  batch: PayoutBatchFormInput,
  pin?: string
): Promise<WaterVendoPayload> {
  return postToAppsScript(
    apiUrl,
    {
      action: "addBatch",
      batch,
    },
    pin
  );
}

export async function updateRemoteBatchPayment(
  apiUrl: string,
  batchId: string,
  updates: { spcPaid?: boolean; partnerPaid?: boolean; markAllPaid?: boolean },
  pin?: string
): Promise<WaterVendoPayload> {
  return postToAppsScript(
    apiUrl,
    {
      action: "updateBatchPayment",
      id: batchId,
      ...updates,
    },
    pin
  );
}

export async function deleteRemoteBatch(
  apiUrl: string,
  batchId: string,
  pin?: string
): Promise<WaterVendoPayload> {
  return postToAppsScript(
    apiUrl,
    {
      action: "deleteBatch",
      id: batchId,
    },
    pin
  );
}
