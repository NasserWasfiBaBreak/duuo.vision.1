import { useState, type FormEvent } from 'react';
import type { AdditionalDriver, AdditionalVehicle, QuoteData } from '../types/quote';
import { decodeVin, isVin } from '../lib/vin';
import { checkYearsLicensed, FIELD_RULES, normalizeField } from '../lib/fieldRules';

interface HouseholdPanelProps {
  quoteData: QuoteData;
  total: number; // yearly Recommended plan price, including the household
  onChange: (changes: Partial<QuoteData>) => void;
}

const emptyDriver: AdditionalDriver = { firstName: '', dateOfBirth: '', yearsLicensed: '' };
const emptyVehicle: AdditionalVehicle = { vehicleYear: '', vehicleMake: '', vehicleModel: '', vin: '' };

const inputClass =
  'w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-transparent focus:ring-2 focus:ring-ford-blue';

// Adds other drivers and cars in the household to the same policy.
export default function HouseholdPanel({ quoteData, total, onChange: saveChanges }: HouseholdPanelProps) {
  // The price before the last change, to show how much a driver or car added or saved.
  const [previousTotal, setPreviousTotal] = useState<number | null>(null);
  const change = previousTotal === null ? 0 : total - previousTotal;
  const onChange = (changes: Partial<QuoteData>) => {
    setPreviousTotal(total);
    saveChanges(changes);
  };
  const drivers = quoteData.additionalDrivers ?? [];
  const vehicles = quoteData.additionalVehicles ?? [];
  const [openForm, setOpenForm] = useState<'driver' | 'vehicle' | null>(null);
  const [driver, setDriver] = useState(emptyDriver);
  const [vehicle, setVehicle] = useState(emptyVehicle);
  const [vinStatus, setVinStatus] = useState('');

  const addDriver = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const yearsField = event.currentTarget.elements.namedItem('extraYearsLicensed') as HTMLInputElement;
    yearsField.setCustomValidity(checkYearsLicensed(driver.dateOfBirth, driver.yearsLicensed));
    if (!yearsField.reportValidity()) return;
    onChange({ additionalDrivers: [...drivers, driver] });
    setDriver(emptyDriver);
    setOpenForm(null);
  };

  const addVehicle = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onChange({ additionalVehicles: [...vehicles, vehicle] });
    setVehicle(emptyVehicle);
    setVinStatus('');
    setOpenForm(null);
  };

  const lookUpVin = async () => {
    const vin = vehicle.vin.trim().toUpperCase();
    if (!isVin(vin)) {
      setVinStatus('A VIN has 17 letters and numbers, without I, O or Q.');
      return;
    }
    setVinStatus('Looking up…');
    const details = await decodeVin(vin);
    if (details) {
      setVehicle((previous) => ({ ...previous, ...details, vin }));
      setVinStatus('Found it. Check the details below.');
    } else {
      setVinStatus("We couldn't find that VIN. Enter the details yourself.");
    }
  };

  return (
    <section className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-md" aria-labelledby="household-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="household-heading" className="text-xl font-bold text-gray-800">Your household</h3>
          <p className="mt-1 text-sm text-gray-600">
            Add other drivers or cars to the same policy. A second car saves 10% on the whole policy.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setOpenForm(openForm === 'driver' ? null : 'driver')}
            aria-expanded={openForm === 'driver'}
            className="rounded-lg border-2 border-ford-blue px-4 py-2 text-sm font-semibold text-ford-blue hover:bg-gray-50"
          >
            + Add Driver
          </button>
          <button
            type="button"
            onClick={() => setOpenForm(openForm === 'vehicle' ? null : 'vehicle')}
            aria-expanded={openForm === 'vehicle'}
            className="rounded-lg border-2 border-ford-blue px-4 py-2 text-sm font-semibold text-ford-blue hover:bg-gray-50"
          >
            + Add Car
          </button>
        </div>
      </div>

      <p role="status" className="mt-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-gray-700">
        <span>{`Recommended plan for your household: $${total.toLocaleString()} a year`}</span>
        {change !== 0 && (
          <span className={`ml-2 font-semibold ${change > 0 ? 'text-red-600' : 'text-green-700'}`}>
            {change > 0 ? `(+$${change.toLocaleString()})` : `(−$${Math.abs(change).toLocaleString()})`}
          </span>
        )}
      </p>

      <ul className="mt-4 space-y-2 text-sm">
        <li className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3">
          <span className="text-gray-700">
            <strong>{`${quoteData.firstName} ${quoteData.lastName}`}</strong>{' '}
            <span>· main driver ·</span>{' '}
            {[quoteData.vehicleYear, quoteData.vehicleMake, quoteData.vehicleModel].filter(Boolean).join(' ')}
          </span>
        </li>
        {drivers.map((item, index) => (
          <li key={`driver-${index}`} className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3">
            <span className="text-gray-700"><strong>{item.firstName}</strong> {`· driver · ${item.yearsLicensed} years licensed`}</span>
            <button
              type="button"
              onClick={() => onChange({ additionalDrivers: drivers.filter((_, itemIndex) => itemIndex !== index) })}
              className="text-sm font-semibold text-red-600 hover:underline"
            >
              Remove
            </button>
          </li>
        ))}
        {vehicles.map((item, index) => (
          <li key={`vehicle-${index}`} className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3">
            <span className="text-gray-700"><strong>{[item.vehicleYear, item.vehicleMake, item.vehicleModel].join(' ')}</strong> <span>· car</span></span>
            <button
              type="button"
              onClick={() => onChange({ additionalVehicles: vehicles.filter((_, itemIndex) => itemIndex !== index) })}
              className="text-sm font-semibold text-red-600 hover:underline"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      {openForm === 'driver' && (
        <form onSubmit={addDriver} className="mt-4 grid gap-3 rounded-lg border border-gray-200 p-4 sm:grid-cols-3">
          <label className="text-sm font-medium text-gray-700">
            First name
            <input required pattern={FIELD_RULES.name.pattern} maxLength={FIELD_RULES.name.maxLength} title={FIELD_RULES.name.hint} value={driver.firstName} onChange={(event) => setDriver({ ...driver, firstName: normalizeField('firstName', event.target.value) })} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm font-medium text-gray-700">
            Date of birth
            <input required type="date" {...FIELD_RULES.birthDate} value={driver.dateOfBirth} onChange={(event) => setDriver({ ...driver, dateOfBirth: event.target.value })} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm font-medium text-gray-700">
            Years licensed
            <input required type="number" name="extraYearsLicensed" min={0} max={80} value={driver.yearsLicensed} onChange={(event) => { event.target.setCustomValidity(''); setDriver({ ...driver, yearsLicensed: event.target.value }); }} className={`${inputClass} mt-1`} />
          </label>
          <button type="submit" className="rounded-lg bg-ford-blue px-4 py-2 font-semibold text-white hover:bg-ford-darkblue sm:col-span-3">
            Add Driver to Policy
          </button>
        </form>
      )}

      {openForm === 'vehicle' && (
        <form onSubmit={addVehicle} className="mt-4 grid gap-3 rounded-lg border border-gray-200 p-4 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <label htmlFor="extraVin" className="text-sm font-medium text-gray-700">VIN (optional, fills in the rest)</label>
            <div className="mt-1 flex gap-2">
              <input
                id="extraVin"
                value={vehicle.vin}
                pattern={FIELD_RULES.vin.pattern}
                maxLength={FIELD_RULES.vin.maxLength}
                title={FIELD_RULES.vin.hint}
                onChange={(event) => setVehicle({ ...vehicle, vin: normalizeField('vin', event.target.value) })}
                className={inputClass}
                aria-describedby="extraVinStatus"
              />
              <button type="button" onClick={() => void lookUpVin()} className="shrink-0 rounded-lg bg-gray-100 px-4 font-semibold text-gray-700 hover:bg-gray-200">
                Look Up
              </button>
            </div>
            <p id="extraVinStatus" role="status" className="mt-1 text-xs text-gray-600">{vinStatus}</p>
          </div>
          <label className="text-sm font-medium text-gray-700">
            Year
            <input required type="number" min={1950} max={new Date().getFullYear() + 1} value={vehicle.vehicleYear} onChange={(event) => setVehicle({ ...vehicle, vehicleYear: event.target.value })} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm font-medium text-gray-700">
            Make
            <input required {...FIELD_RULES.vehicleText} value={vehicle.vehicleMake} onChange={(event) => setVehicle({ ...vehicle, vehicleMake: event.target.value })} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm font-medium text-gray-700">
            Model
            <input required {...FIELD_RULES.vehicleText} value={vehicle.vehicleModel} onChange={(event) => setVehicle({ ...vehicle, vehicleModel: event.target.value })} className={`${inputClass} mt-1`} />
          </label>
          <button type="submit" className="rounded-lg bg-ford-blue px-4 py-2 font-semibold text-white hover:bg-ford-darkblue sm:col-span-3">
            Add Car to Policy
          </button>
        </form>
      )}
    </section>
  );
}
