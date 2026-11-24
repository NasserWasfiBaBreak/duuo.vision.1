import type { QuoteData } from '../types/quote';
import type { Plan } from './savedQuote';

// A record of quotes, purchases and claims made in this browser, for the broker view and claims.
// It stays on this device; a real product would keep it on a server.
const storageKey = 'duuo-activity';
const maxEntries = 100;

export interface Policy {
  policyNumber: string;
  name: string;
  email: string;
  vehicles: string[];
  vin: string;
  plan: Plan;
  amountPaid: number;
  startDate: string;
  endDate: string;
}

export type ActivityEntry =
  | { type: 'quote'; at: string; name: string; vehicle: string; province: string; price: number }
  | { type: 'purchase'; at: string; policy: Policy }
  | { type: 'claim'; at: string; claimNumber: string; policyNumber: string; name: string; kind: string; photos: number };

export function loadActivity(): ActivityEntry[] {
  try {
    const entries = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(entries) ? entries : [];
  } catch {
    return [];
  }
}

export function recordActivity(entry: ActivityEntry) {
  try {
    const entries = loadActivity();
    // React can run an effect twice in development, so skip exact repeats.
    if (entries.some((existing) => JSON.stringify(existing) === JSON.stringify(entry))) return;
    localStorage.setItem(storageKey, JSON.stringify([entry, ...entries].slice(0, maxEntries)));
  } catch {
    // Storage can be blocked; the page still works without the record.
  }
}

export function clearActivity() {
  localStorage.removeItem(storageKey);
}

export function loadPolicies() {
  return loadActivity().flatMap((entry) => (entry.type === 'purchase' ? [entry.policy] : []));
}

export const describeVehicle = (data: Pick<QuoteData, 'vehicleYear' | 'vehicleMake' | 'vehicleModel'>) =>
  [data.vehicleYear, data.vehicleMake, data.vehicleModel].filter(Boolean).join(' ');
