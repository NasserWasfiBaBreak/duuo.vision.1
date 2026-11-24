import type { QuoteData } from '../types/quote';
import type { DrivingRecord } from '../lib/savedQuote';
import { BASE_PRICE, calculatePrice } from '../lib/pricing';

interface PriceBreakdownProps {
  quoteData: QuoteData;
  drivingRecord?: DrivingRecord;
  onChange: (changes: Partial<QuoteData>) => void;
}

const DEDUCTIBLES = ['250', '500', '1000', '2500'];

const money = (amount: number) => `$${Math.abs(amount).toLocaleString()}`;

function Difference({ amount }: { amount: number }) {
  if (amount === 0) return <span className="text-xs text-gray-500">Current</span>;
  return (
    <span className={`text-xs font-semibold ${amount < 0 ? 'text-green-700' : 'text-red-600'}`}>
      {amount < 0 ? `Save ${money(amount)}` : `+${money(amount)}`}
    </span>
  );
}

// Shows what makes up the price, and lets the client try changes that lower it.
export default function PriceBreakdown({ quoteData, drivingRecord, onChange }: PriceBreakdownProps) {
  const { total, factors } = calculatePrice(quoteData, drivingRecord);
  const priceWith = (changes: Partial<QuoteData>) => calculatePrice({ ...quoteData, ...changes }, drivingRecord).total - total;
  const winterTireSaving = priceWith({ winterTires: true });
  const homeBundleSaving = priceWith({ homeBundle: true });

  const chipClass = (isSelected: boolean) =>
    `flex flex-col items-center rounded-lg border-2 px-3 py-2 text-sm font-semibold transition-colors ${
      isSelected ? 'border-ford-blue bg-blue-50 text-ford-blue' : 'border-gray-200 text-gray-700 hover:border-ford-lightblue'
    }`;

  return (
    <section className="mb-8 grid gap-6 lg:grid-cols-2" aria-labelledby="price-heading">
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-md">
        <h3 id="price-heading" className="text-xl font-bold text-gray-800">Why this price</h3>
        <p className="mt-1 text-sm text-gray-600">Every part of your Recommended plan price, in order.</p>
        <dl className="mt-4 divide-y divide-gray-100 text-sm">
          <div className="flex items-center justify-between py-2">
            <dt className="font-medium text-gray-700">Starting rate</dt>
            <dd className="font-semibold text-gray-800">{money(BASE_PRICE)}</dd>
          </div>
          {factors.map((factor) => (
            <div key={factor.label} className="flex items-start justify-between gap-4 py-2">
              <dt>
                <span className="font-medium text-gray-700">{factor.label}</span>
                <span className="block text-xs text-gray-500 first-letter:uppercase">{factor.detail}</span>
              </dt>
              <dd className={`shrink-0 font-semibold ${factor.amount > 0 ? 'text-red-600' : factor.amount < 0 ? 'text-green-700' : 'text-gray-500'}`}>
                {factor.amount === 0 ? '—' : `${factor.amount > 0 ? '+' : '−'}${money(factor.amount)}`}
              </dd>
            </div>
          ))}
          <div className="flex items-center justify-between pt-3">
            <dt className="font-bold text-gray-800">Your yearly price</dt>
            <dd className="text-lg font-bold text-ford-blue">{money(total)}</dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-md">
        <h3 className="text-xl font-bold text-gray-800">Ways to save</h3>
        <p className="mt-1 text-sm text-gray-600">Try a change. Your plans update right away.</p>

        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-semibold text-gray-700">Deductible you pay per claim</legend>
          <div className="grid grid-cols-4 gap-2">
            {DEDUCTIBLES.map((deductible) => (
              <button
                key={deductible}
                type="button"
                aria-pressed={quoteData.deductible === deductible}
                onClick={() => onChange({ deductible })}
                className={chipClass(quoteData.deductible === deductible)}
              >
                ${Number(deductible).toLocaleString()}
                <Difference amount={priceWith({ deductible })} />
              </button>
            ))}
          </div>
        </fieldset>

        <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 rounded-lg border-2 border-gray-200 p-4 hover:border-ford-lightblue">
          <span>
            <span className="block text-sm font-semibold text-gray-700">Bundle with home insurance</span>
            <span className="block text-xs text-gray-500">Insure your home, condo or apartment with us too.</span>
          </span>
          <span className="flex items-center gap-3">
            <Difference amount={quoteData.homeBundle ? 0 : homeBundleSaving} />
            <input
              type="checkbox"
              checked={Boolean(quoteData.homeBundle)}
              onChange={(event) => onChange({ homeBundle: event.target.checked })}
              className="h-5 w-5 accent-ford-blue"
            />
          </span>
        </label>

        <label className="mt-3 flex cursor-pointer items-center justify-between gap-4 rounded-lg border-2 border-gray-200 p-4 hover:border-ford-lightblue">
          <span>
            <span className="block text-sm font-semibold text-gray-700">I use winter tires</span>
            <span className="block text-xs text-gray-500">Insurers in Ontario must offer a discount for them.</span>
          </span>
          <span className="flex items-center gap-3">
            <Difference amount={quoteData.winterTires ? 0 : winterTireSaving} />
            <input
              type="checkbox"
              checked={Boolean(quoteData.winterTires)}
              onChange={(event) => onChange({ winterTires: event.target.checked })}
              className="h-5 w-5 accent-ford-blue"
            />
          </span>
        </label>
      </div>
    </section>
  );
}
