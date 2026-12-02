// Limits and formats shared by the site's forms. Patterns are HTML pattern attributes, which
// browsers check with the regular expression "v" flag, so hyphens in character classes are escaped.

const isoDate = (date: Date) => date.toLocaleDateString('en-CA');
const yearsAgo = (years: number) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return isoDate(date);
};

export const TODAY = isoDate(new Date());
export const MIN_DRIVER_AGE = 16;

export const FIELD_RULES = {
  name: { pattern: "[A-Za-zÀ-ÿ' .\\-]+", maxLength: 50, hint: 'Use letters only.' },
  email: { pattern: '[^@\\s]+@[^@\\s]+\\.[A-Za-z]{2,}', maxLength: 100, hint: 'Enter an email like name@example.com.' },
  phone: { pattern: '\\d{3}-\\d{3}-\\d{4}', maxLength: 12, hint: 'Enter a 10-digit phone number, like 416-555-0182.' },
  address: { minLength: 3, maxLength: 100 },
  city: { pattern: "[A-Za-zÀ-ÿ' .\\-]+", maxLength: 50, hint: 'Use letters only.' },
  // Canadian postal codes never use D, F, I, O, Q or U, and don't start with W or Z.
  postalCode: { pattern: '[ABCEGHJ-NPRSTVXY]\\d[ABCEGHJ-NPRSTV-Z] ?\\d[ABCEGHJ-NPRSTV-Z]\\d', maxLength: 7, hint: 'Enter a postal code like A1A 1A1.' },
  licenseNumber: { pattern: '[A-Za-z0-9\\- ]{5,20}', maxLength: 20, hint: 'Use 5 to 20 letters and numbers.' },
  vin: { pattern: '[A-HJ-NPR-Z0-9]{17}', maxLength: 17, hint: 'A VIN has 17 letters and numbers, without I, O or Q.' },
  vehicleText: { maxLength: 40 },
  shortText: { maxLength: 60 },
  amount: { pattern: '\\$?[\\d,]{1,9}(\\.\\d{2})?', maxLength: 12, hint: 'Enter an amount like $3,200.' },
  birthDate: { min: yearsAgo(100), max: yearsAgo(MIN_DRIVER_AGE) },
  pastDate: { min: yearsAgo(30), max: TODAY },
};

// Writes a phone number in sections, 416-555-0182, as the client types. A dash only appears
// once a digit follows it, so deleting back through the number never gets stuck on one.
export function formatPhone(value: string) {
  let digits = value.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  digits = digits.slice(0, 10);
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join('-');
}

// Cleans up what the client types: capitals for postal codes and VINs, no digits in names.
export function normalizeField(name: string, value: string) {
  switch (name) {
    case 'firstName':
    case 'lastName':
    case 'city':
      return value.replace(/[0-9]/g, '');
    case 'postalCode':
      return value.toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 7);
    case 'vin':
      return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17);
    case 'phone':
      return formatPhone(value);
    case 'email':
      return value.trim();
    default:
      return value;
  }
}

// Years licensed can't be more than the years since the driver could first get a license.
export function checkYearsLicensed(dateOfBirth: string, yearsLicensed: string) {
  const birth = new Date(dateOfBirth);
  const years = Number(yearsLicensed);
  if (!dateOfBirth || Number.isNaN(birth.getTime()) || yearsLicensed === '' || Number.isNaN(years)) return '';
  const age = Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  const maximum = Math.max(age - MIN_DRIVER_AGE, 0);
  return years > maximum ? `This can't be more than ${maximum} years for your age.` : '';
}
