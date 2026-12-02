import type { AdditionalDriver, CustomPlan, QuoteData } from '../types/quote';
import type { DrivingRecord, Plan } from './savedQuote';

// A demo rating model: a base rate adjusted by clear, named factors, so clients can see
// what drives their price and what they can change.
export const BASE_PRICE = 1200;
const MULTI_VEHICLE_DISCOUNT = 0.1;
const WINTER_TIRE_MULTIPLIER = 0.95;
export const HOME_BUNDLE_DISCOUNT = 0.15;

export const PLAN_MULTIPLIERS: Record<Exclude<Plan, 'custom'>, number> = { basic: 0.75, recommended: 1, premium: 1.35 };

export interface PriceFactor {
  label: string;
  detail: string;
  amount: number; // dollars added (positive) or saved (negative)
}

export interface PriceBreakdown {
  total: number; // yearly price of the Recommended plan
  factors: PriceFactor[];
}

const yearsSince = (date: string) => {
  const then = new Date(date);
  if (!date || Number.isNaN(then.getTime())) return null;
  return Math.floor((Date.now() - then.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
};

function ageFactor(dateOfBirth: string) {
  const age = yearsSince(dateOfBirth);
  if (age === null) return { multiplier: 1, detail: 'Age not given' };
  if (age < 25) return { multiplier: 1.5, detail: `Age ${age}: drivers under 25 have more claims` };
  if (age < 35) return { multiplier: 1, detail: `Age ${age}` };
  if (age < 50) return { multiplier: 0.9, detail: `Age ${age}: experienced driver` };
  return { multiplier: 0.85, detail: `Age ${age}: experienced driver` };
}

function experienceFactor(yearsLicensed: string) {
  const years = Number(yearsLicensed);
  if (!yearsLicensed || Number.isNaN(years)) return { multiplier: 1, detail: 'Not given' };
  if (years < 3) return { multiplier: 1.15, detail: `${years} years licensed: new driver` };
  if (years < 10) return { multiplier: 1, detail: `${years} years licensed` };
  return { multiplier: 0.92, detail: `${years} years licensed` };
}

function vehicleFactor(vehicleYear: string) {
  const age = new Date().getFullYear() - Number(vehicleYear);
  if (!vehicleYear || Number.isNaN(age)) return { multiplier: 1, detail: 'Year not given' };
  if (age < 3) return { multiplier: 1.2, detail: `${vehicleYear}: newer cars cost more to repair` };
  if (age < 7) return { multiplier: 1, detail: vehicleYear };
  return { multiplier: 0.9, detail: `${vehicleYear}: older car, lower repair value` };
}

export const KM_MULTIPLIERS: Record<string, number> = {
  '0-5000': 0.85,
  '5000-10000': 0.92,
  '10000-15000': 1,
  '15000-20000': 1.15,
  '20000+': 1.3,
};

export const DEDUCTIBLE_MULTIPLIERS: Record<string, number> = {
  '250': 1.1,
  '500': 1,
  '1000': 0.92,
  '2500': 0.82,
};

const COVERAGE_MULTIPLIERS: Record<string, number> = {
  liability: 0.8,
  collision: 1.1,
  comprehensive: 1.3,
  full: 1.5,
};

const PARKING_MULTIPLIERS: Record<string, number> = {
  garage: 0.95,
  driveway: 1,
  'parking-lot': 1.03,
  street: 1.05,
};

function recordFactor(record?: DrivingRecord) {
  if (!record?.isLoaded) return { multiplier: 1, detail: 'Not checked' };
  const points = record.violations.reduce((sum, violation) => sum + Number(violation.points || 0), 0);
  const multiplier = 1 + record.claims.length * 0.12 + Math.min(points, 15) * 0.04 + record.suspensions.length * 0.3;
  if (multiplier === 1) return { multiplier, detail: 'Clean record' };
  const parts = [
    `${record.claims.length} claim${record.claims.length === 1 ? '' : 's'}`,
    `${points} demerit point${points === 1 ? '' : 's'}`,
  ];
  if (record.suspensions.length) parts.push(`${record.suspensions.length} suspension${record.suspensions.length === 1 ? '' : 's'}`);
  return { multiplier, detail: parts.join(', ') };
}

// An extra driver adds part of a policy's cost, more for young or new drivers.
function extraDriverShare(driver: AdditionalDriver) {
  const age = yearsSince(driver.dateOfBirth);
  const years = Number(driver.yearsLicensed);
  let share = 0.12;
  if (age !== null && age < 25) share += 0.2;
  if (driver.yearsLicensed && !Number.isNaN(years) && years < 3) share += 0.08;
  return share;
}

export function calculatePrice(quoteData: QuoteData, drivingRecord?: DrivingRecord): PriceBreakdown {
  const steps: Array<{ label: string; detail: string; multiplier: number }> = [
    { label: 'Driver age', ...ageFactor(quoteData.dateOfBirth) },
    { label: 'Driving experience', ...experienceFactor(quoteData.yearsLicensed) },
    { label: 'Driving record', ...recordFactor(drivingRecord) },
    { label: 'Vehicle', ...vehicleFactor(quoteData.vehicleYear) },
    {
      label: 'Kilometres a year',
      detail: quoteData.annualKilometers
        ? `${quoteData.annualKilometers.replace(/\d+/g, (number) => Number(number).toLocaleString()).replace('-', '–')} km`
        : 'Not given',
      multiplier: KM_MULTIPLIERS[quoteData.annualKilometers] ?? 1,
    },
    {
      label: 'Parking',
      detail: quoteData.parkingLocation ? quoteData.parkingLocation.replace('-', ' ') : 'Not given',
      multiplier: PARKING_MULTIPLIERS[quoteData.parkingLocation] ?? 1,
    },
    {
      label: 'Coverage',
      detail: quoteData.coverageType ? `${quoteData.coverageType} coverage` : 'Not chosen',
      multiplier: COVERAGE_MULTIPLIERS[quoteData.coverageType] ?? 1,
    },
    {
      label: 'Deductible',
      detail: quoteData.deductible ? `$${Number(quoteData.deductible).toLocaleString()} per claim` : 'Not chosen',
      multiplier: DEDUCTIBLE_MULTIPLIERS[quoteData.deductible] ?? 1,
    },
  ];
  if (quoteData.winterTires) {
    steps.push({ label: 'Winter tires', detail: 'Discount for winter tires', multiplier: WINTER_TIRE_MULTIPLIER });
  }

  const factors: PriceFactor[] = [];
  let running = BASE_PRICE;
  for (const step of steps) {
    const next = running * step.multiplier;
    factors.push({ label: step.label, detail: step.detail, amount: Math.round(next - running) });
    running = next;
  }
  const mainCarPrice = running;

  for (const driver of quoteData.additionalDrivers ?? []) {
    const amount = mainCarPrice * extraDriverShare(driver);
    factors.push({ label: `Driver: ${driver.firstName || 'additional driver'}`, detail: 'Added to the policy', amount: Math.round(amount) });
    running += amount;
  }

  const extraVehicles = quoteData.additionalVehicles ?? [];
  for (const vehicle of extraVehicles) {
    const amount = mainCarPrice * vehicleFactor(vehicle.vehicleYear).multiplier * 0.85;
    const name = [vehicle.vehicleYear, vehicle.vehicleMake, vehicle.vehicleModel].filter(Boolean).join(' ');
    factors.push({ label: `Car: ${name || 'second car'}`, detail: 'Added to the policy', amount: Math.round(amount) });
    running += amount;
  }
  if (quoteData.homeBundle) {
    const discount = running * HOME_BUNDLE_DISCOUNT;
    factors.push({
      label: 'Home insurance bundle',
      detail: `${HOME_BUNDLE_DISCOUNT * 100}% off when your home is insured with us too`,
      amount: -Math.round(discount),
    });
    running -= discount;
  }

  if (extraVehicles.length) {
    const discount = running * MULTI_VEHICLE_DISCOUNT;
    factors.push({
      label: 'Multi-car discount',
      detail: `${MULTI_VEHICLE_DISCOUNT * 100}% off for insuring more than one car`,
      amount: -Math.round(discount),
    });
    running -= discount;
  }

  return { total: Math.round(running), factors };
}

// The build-your-own plan: each part of the coverage is a share of the Recommended plan's price.
// The default choices add up to exactly the Recommended plan.
export const DEFAULT_CUSTOM_PLAN: CustomPlan = {
  liability: '2000000',
  collision: true,
  comprehensive: true,
  roadside: 'premium',
  rentalCar: true,
  accidentForgiveness: true,
};

const CUSTOM_PLAN_BASE = 0.5;
export const CUSTOM_PLAN_SHARES = {
  liability: { '1000000': 0, '2000000': 0.04, '5000000': 0.1 },
  collision: 0.2,
  comprehensive: 0.12,
  roadside: { none: 0, standard: 0.02, premium: 0.04 },
  rentalCar: 0.04,
  accidentForgiveness: 0.06,
};

export function customPlanShare(plan: CustomPlan) {
  return (
    CUSTOM_PLAN_BASE
    + CUSTOM_PLAN_SHARES.liability[plan.liability]
    + (plan.collision ? CUSTOM_PLAN_SHARES.collision : 0)
    + (plan.comprehensive ? CUSTOM_PLAN_SHARES.comprehensive : 0)
    + CUSTOM_PLAN_SHARES.roadside[plan.roadside]
    + (plan.rentalCar ? CUSTOM_PLAN_SHARES.rentalCar : 0)
    + (plan.accidentForgiveness ? CUSTOM_PLAN_SHARES.accidentForgiveness : 0)
  );
}

// Each fixed plan's coverage, as the starting point of the build-your-own plan.
export const PLAN_PRESETS: Record<Exclude<Plan, 'custom'>, CustomPlan> = {
  basic: { liability: '1000000', collision: true, comprehensive: true, roadside: 'standard', rentalCar: false, accidentForgiveness: false, basedOn: 'basic' },
  recommended: { ...DEFAULT_CUSTOM_PLAN, basedOn: 'recommended' },
  premium: { liability: '5000000', collision: true, comprehensive: true, roadside: 'premium', rentalCar: true, accidentForgiveness: true, basedOn: 'premium' },
};

export function planPrice(total: number, plan: Plan, customPlan: CustomPlan = DEFAULT_CUSTOM_PLAN) {
  if (plan === 'custom') {
    // Start at the price of the plan the client began from, then add or take off each change,
    // so an unchanged custom plan costs exactly the same as that plan.
    const basedOn = customPlan.basedOn ?? 'recommended';
    const changes = customPlanShare(customPlan) - customPlanShare(PLAN_PRESETS[basedOn]);
    return Math.round(total * (PLAN_MULTIPLIERS[basedOn] + changes));
  }
  return Math.round(total * PLAN_MULTIPLIERS[plan]);
}
