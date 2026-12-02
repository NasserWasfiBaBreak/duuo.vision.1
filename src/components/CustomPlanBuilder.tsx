import type { CustomPlan } from '../types/quote';
import { CUSTOM_PLAN_SHARES, DEFAULT_CUSTOM_PLAN, planPrice } from '../lib/pricing';
import { PLAN_NAMES } from '../lib/savedQuote';

interface CustomPlanBuilderProps {
  total: number; // yearly price of the Recommended plan
  customPlan?: CustomPlan;
  isSelected: boolean;
  onSelect: () => void;
  onChange: (customPlan: CustomPlan) => void;
}

const LIABILITY_OPTIONS: Array<{ value: CustomPlan['liability']; label: string }> = [
  { value: '1000000', label: '$1M' },
  { value: '2000000', label: '$2M' },
  { value: '5000000', label: '$5M' },
];

const ROADSIDE_OPTIONS: Array<{ value: CustomPlan['roadside']; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'standard', label: 'Standard' },
  { value: 'premium', label: 'Premium' },
];

const TOGGLES: Array<{ key: 'collision' | 'comprehensive' | 'rentalCar' | 'accidentForgiveness'; label: string; detail: string }> = [
  { key: 'collision', label: 'Collision', detail: 'Repairs your car after a crash, even if it was your fault' },
  { key: 'comprehensive', label: 'Comprehensive', detail: 'Theft, vandalism, fire, hail, flooding and animals' },
  { key: 'rentalCar', label: 'Rental car', detail: 'A rental for up to 30 days while yours is repaired' },
  { key: 'accidentForgiveness', label: 'Accident forgiveness', detail: 'Your price stays the same after a first at-fault accident' },
];

// Lets the client choose each part of their coverage and see the price as they go.
export default function CustomPlanBuilder({ total, customPlan = DEFAULT_CUSTOM_PLAN, isSelected, onSelect, onChange }: CustomPlanBuilderProps) {
  const price = planPrice(total, 'custom', customPlan);
  const cost = (share: number) => `+$${Math.round(total * share).toLocaleString()}`;
  const update = (changes: Partial<CustomPlan>) => {
    onChange({ ...customPlan, ...changes });
    onSelect();
  };

  const chipClass = (isActive: boolean) =>
    `flex flex-col items-center rounded-lg border-2 px-3 py-2 text-sm font-semibold transition-colors ${
      isActive ? 'border-ford-blue bg-blue-50 text-ford-blue' : 'border-gray-200 text-gray-700 hover:border-ford-lightblue'
    }`;

  return (
    <section
      aria-labelledby="custom-plan-heading"
      className={`mt-6 rounded-2xl border-2 bg-white p-6 shadow-lg transition-all ${
        isSelected ? 'border-ford-blue ring-4 ring-ford-blue/20' : 'border-gray-200'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h4 id="custom-plan-heading" className="text-xl font-bold text-gray-800">Build Your Own</h4>
          <p className="mt-1 text-sm text-gray-600">Pick only the coverage you want. Liability is always included, as the law requires.</p>
          <p className="mt-2 inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-ford-blue">
            {`Starting from the ${PLAN_NAMES[customPlan.basedOn ?? 'recommended']} plan`}
          </p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold text-gray-800">{`$${price.toLocaleString()}`}</p>
          <p className="text-xs text-gray-500">{`or $${Math.round(price / 12).toLocaleString()}/month`}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-gray-700">Liability coverage</legend>
          <div className="grid grid-cols-3 gap-2">
            {LIABILITY_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={customPlan.liability === option.value}
                onClick={() => update({ liability: option.value })}
                className={chipClass(customPlan.liability === option.value)}
              >
                {option.label}
                <span className="text-xs font-normal text-gray-500">
                  {CUSTOM_PLAN_SHARES.liability[option.value] ? cost(CUSTOM_PLAN_SHARES.liability[option.value]) : 'Included'}
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-gray-700">Roadside assistance</legend>
          <div className="grid grid-cols-3 gap-2">
            {ROADSIDE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={customPlan.roadside === option.value}
                onClick={() => update({ roadside: option.value })}
                className={chipClass(customPlan.roadside === option.value)}
              >
                {option.label}
                <span className="text-xs font-normal text-gray-500">
                  {CUSTOM_PLAN_SHARES.roadside[option.value] ? cost(CUSTOM_PLAN_SHARES.roadside[option.value]) : '$0'}
                </span>
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {TOGGLES.map((toggle) => (
          <label
            key={toggle.key}
            className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border-2 border-gray-200 p-3 hover:border-ford-lightblue"
          >
            <span>
              <span className="block text-sm font-semibold text-gray-700">{toggle.label}</span>
              <span className="block text-xs text-gray-500">{toggle.detail}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="text-xs font-semibold text-gray-600">{cost(CUSTOM_PLAN_SHARES[toggle.key])}</span>
              <input
                type="checkbox"
                checked={customPlan[toggle.key]}
                onChange={(event) => update({ [toggle.key]: event.target.checked })}
                className="h-5 w-5 accent-ford-blue"
              />
            </span>
          </label>
        ))}
      </div>

      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isSelected}
        className={`mt-5 w-full rounded-xl px-6 py-3 font-semibold ${
          isSelected ? 'bg-ford-blue text-white' : 'border-2 border-ford-blue text-ford-blue hover:bg-gray-50'
        }`}
      >
        {isSelected ? 'Custom Plan Selected ✓' : 'Choose My Custom Plan'}
      </button>
    </section>
  );
}
