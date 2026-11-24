import type { QuoteData } from '../types/quote';

// VINs never use I, O or Q, so they can't be confused with 1 and 0.
const VIN_PATTERN_ONE = /^[A-HJ-NPR-Z0-9]{17}$/;
const TRANSLITERATION: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

// Vehicles sold in Canada and the US carry a check digit in position 9.
export function hasValidCheckDigit(vin: string) {
  const total = [...vin].reduce((sum, character, index) => {
    const value = /\d/.test(character) ? Number(character) : TRANSLITERATION[character] ?? 0;
    return sum + value * WEIGHTS[index];
  }, 0);
  const remainder = total % 11;
  return vin[8] === (remainder === 10 ? 'X' : String(remainder));
}

// Finds a VIN in any barcode: the door-frame sticker, the windshield plate or a registration.
// Door-frame Code 39 barcodes often add a leading "I", which the pattern skips.
export function extractVin(barcodeText: string) {
  const upper = barcodeText.toUpperCase();
  // Whole 17-character words, e.g. "VIN: 1FTFW1E50LFA12345" on a registration.
  const words = (upper.match(/[A-Z0-9]+/g) ?? []).map((word) => (word.length === 18 && word.startsWith('I') ? word.slice(1) : word));
  const wholeWords = words.filter((word) => VIN_PATTERN_ONE.test(word));
  // A VIN joined to other text, e.g. inside a registration barcode. Only trusted with a valid check digit.
  const compact = upper.replace(/[^A-Z0-9]/g, '');
  const embedded: string[] = [];
  for (let start = 0; start + 17 <= compact.length; start += 1) {
    const candidate = compact.slice(start, start + 17);
    if (VIN_PATTERN_ONE.test(candidate)) embedded.push(candidate);
  }
  return wholeWords.find(hasValidCheckDigit) ?? embedded.find(hasValidCheckDigit) ?? wholeWords[0] ?? null;
}

export function isVin(value: string) {
  return VIN_PATTERN_ONE.test(value.toUpperCase());
}

type VehicleDetails = Pick<QuoteData, 'vehicleYear' | 'vehicleMake' | 'vehicleModel'>;

const toTitleCase = (text: string) => text.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

// Looks the VIN up in the free US government vehicle database, which covers vehicles sold in Canada.
export async function decodeVin(vin: string): Promise<VehicleDetails | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`,
      { signal: controller.signal },
    );
    if (!response.ok) return null;
    const { Results } = await response.json();
    const result = Results?.[0];
    if (!result?.ModelYear || !result?.Make) return null;
    const model = [result.Model, result.Trim].filter(Boolean).join(' ');
    return {
      vehicleYear: String(result.ModelYear),
      vehicleMake: toTitleCase(result.Make),
      vehicleModel: model,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
