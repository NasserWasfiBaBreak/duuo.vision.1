export interface QuoteData {
  // Personal Information
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  email: string;
  phone: string;

  // Address
  address: string;
  city: string;
  province: string;
  postalCode: string;

  // Driver Information
  licenseNumber: string;
  licenseClass: string;
  yearsLicensed: string;

  // Vehicle Information
  vehicleYear: string;
  vehicleMake: string;
  vehicleModel: string;
  vin: string;

  // Usage Information
  primaryUse: string;
  annualKilometers: string;
  parkingLocation: string;

  // Coverage
  coverageType: string;
  deductible: string;

  // Chosen on the summary page
  winterTires?: boolean;
  homeBundle?: boolean;
  customPlan?: CustomPlan;
  additionalDrivers?: AdditionalDriver[];
  additionalVehicles?: AdditionalVehicle[];
}

// The client's own mix of coverage for the build-your-own plan.
export interface CustomPlan {
  liability: '1000000' | '2000000' | '5000000';
  collision: boolean;
  comprehensive: boolean;
  roadside: 'none' | 'standard' | 'premium';
  rentalCar: boolean;
  accidentForgiveness: boolean;
  // The plan the client started from. Its price is the starting point, and each change adds or
  // takes off that part's cost.
  basedOn?: 'basic' | 'recommended' | 'premium';
}

export interface AdditionalDriver {
  firstName: string;
  dateOfBirth: string;
  yearsLicensed: string;
}

export interface AdditionalVehicle {
  vehicleYear: string;
  vehicleMake: string;
  vehicleModel: string;
  vin: string;
}

export const initialQuoteData: QuoteData = {
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  province: '',
  postalCode: '',
  licenseNumber: '',
  licenseClass: '',
  yearsLicensed: '',
  vehicleYear: '',
  vehicleMake: '',
  vehicleModel: '',
  vin: '',
  primaryUse: '',
  annualKilometers: '',
  parkingLocation: '',
  coverageType: '',
  deductible: '',
};
