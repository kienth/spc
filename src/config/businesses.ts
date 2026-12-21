export type BusinessId = "water-vendo";

export interface BusinessDefinition {
  id: BusinessId;
  name: string;
  shortDescription: string;
  badge?: string;
  accentColor: string;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  active: boolean;
}

export const BUSINESSES: BusinessDefinition[] = [
  {
    id: "water-vendo",
    name: "Water Vendo",
    shortDescription: "Daily sales, gallon inventory & 40/60 profit sharing",
    badge: "Active",
    accentColor: "sky",
    spreadsheetId: "1EegDYeVXwDKzxnYz1DZzAxCQbRO7sGQYsbe7AG-ig5k",
    spreadsheetUrl:
      "https://docs.google.com/spreadsheets/d/1EegDYeVXwDKzxnYz1DZzAxCQbRO7sGQYsbe7AG-ig5k/edit",
    active: true,
  },
];

export interface UpcomingBusinessSlot {
  id: string;
  name: string;
  description: string;
}

export const UPCOMING_BUSINESS_SLOTS: UpcomingBusinessSlot[] = [
  {
    id: "future-business",
    name: "Add Business Unit",
    description: "Register new business tabs in src/config/businesses.ts",
  },
];
