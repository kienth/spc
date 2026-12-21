import type { WaterVendoTransaction } from "@/types/business";

/**
 * Fallback transactions when no Apps Script Web App URL is connected yet.
 * Kept empty so private business numbers are never exposed in public repositories.
 */
export const WATER_VENDO_SEED_TRANSACTIONS: WaterVendoTransaction[] = [];
