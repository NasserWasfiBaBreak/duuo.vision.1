import type { QuoteData } from '../types/quote';
import { initialQuoteData } from '../types/quote';

export type Plan = 'basic' | 'recommended' | 'premium' | 'custom';

export const PLAN_NAMES: Record<Plan, string> = {
  basic: 'Basic',
  recommended: 'Recommended',
  premium: 'Premium',
  custom: 'Custom',
};

export interface DrivingRecord {
  claims: Array<{ date: string; type: string; amount: string }>;
  violations: Array<{ date: string; type: string; points: number }>;
  suspensions: Array<{ date: string; reason: string; duration: string }>;
  isLoaded: boolean;
}

export interface SavedQuote {
  savedAt: string;
  // Where the client left off: filling in the form, viewing their quote, or at checkout.
  stage: 'quote' | 'summary' | 'checkout';
  quoteData: QuoteData;
  currentStep?: number;
  // The driving record as the client left it, including any changes they made.
  drivingRecord?: DrivingRecord;
  isRecordManual?: boolean;
  selectedPlan?: Plan;
  quote?: number | null;
}

const storageKey = 'duuo-saved-quote';
// Saved quotes hold personal details, so they're removed after 30 days.
export const SAVED_QUOTE_DAYS = 30;
const maxAgeMs = SAVED_QUOTE_DAYS * 24 * 60 * 60 * 1000;

function isSavedQuoteExpired(savedQuote: SavedQuote) {
  return !(Date.now() - Date.parse(savedQuote.savedAt) <= maxAgeMs);
}

// Kept in this browser, so the client can come back to it on this device.
export function saveQuote(quote: Omit<SavedQuote, 'savedAt'>) {
  const savedQuote: SavedQuote = { ...quote, savedAt: new Date().toISOString() };
  localStorage.setItem(storageKey, JSON.stringify(savedQuote));
}

export function loadSavedQuote(): SavedQuote | null {
  try {
    const savedQuote = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as SavedQuote | null;
    if (!savedQuote?.quoteData) return null;
    if (isSavedQuoteExpired(savedQuote)) {
      clearSavedQuote();
      return null;
    }
    return { ...savedQuote, quoteData: { ...initialQuoteData, ...savedQuote.quoteData } };
  } catch {
    return null;
  }
}

export function clearSavedQuote() {
  localStorage.removeItem(storageKey);
}

export function getResumeRoute(savedQuote: SavedQuote) {
  const { quoteData, selectedPlan, quote, drivingRecord } = savedQuote;
  if (savedQuote.stage === 'checkout' && selectedPlan && quote) {
    return { path: '/checkout', state: { quoteData, selectedPlan, quote, drivingRecord } };
  }
  if (savedQuote.stage === 'summary' || savedQuote.stage === 'checkout') {
    return { path: '/summary', state: { quoteData, selectedPlan, drivingRecord } };
  }
  return { path: '/quote', state: { savedQuote } };
}

export function describeProgress(savedQuote: SavedQuote) {
  if (savedQuote.stage === 'checkout') return 'Ready for checkout';
  if (savedQuote.stage === 'summary') return 'Your quote is ready';
  return `Step ${savedQuote.currentStep ?? 1} of 3`;
}
