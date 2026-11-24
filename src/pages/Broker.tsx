import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearActivity, loadActivity, type ActivityEntry } from '../lib/activity';
import { PLAN_NAMES } from '../lib/savedQuote';

const formatTime = (at: string) =>
  new Date(at).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function describe(entry: ActivityEntry) {
  switch (entry.type) {
    case 'quote':
      return { badge: 'Quote', badgeClass: 'bg-blue-100 text-ford-blue', who: entry.name, what: `${entry.vehicle} · ${entry.province}`, amount: `$${entry.price.toLocaleString()}/yr` };
    case 'purchase':
      return {
        badge: 'Sold',
        badgeClass: 'bg-green-100 text-green-800',
        who: entry.policy.name,
        what: `${PLAN_NAMES[entry.policy.plan]} · ${entry.policy.vehicles.join(', ')} · ${entry.policy.policyNumber}`,
        amount: `$${entry.policy.amountPaid.toLocaleString()}`,
      };
    case 'claim':
      return {
        badge: 'Claim',
        badgeClass: 'bg-orange-100 text-orange-800',
        who: entry.name || entry.policyNumber,
        what: `${entry.kind} · ${entry.claimNumber} · ${entry.photos} photo${entry.photos === 1 ? '' : 's'}`,
        amount: '',
      };
  }
}

// What a broker using DUUO as a white-label product would see. Built from activity in this browser.
export default function Broker() {
  const navigate = useNavigate();
  const [activity, setActivity] = useState(loadActivity);

  const quotes = activity.filter((entry) => entry.type === 'quote');
  const sales = activity.flatMap((entry) => (entry.type === 'purchase' ? [entry.policy] : []));
  const claims = activity.filter((entry) => entry.type === 'claim');
  const revenue = sales.reduce((sum, policy) => sum + policy.amountPaid, 0);
  const conversion = quotes.length ? Math.round((sales.length / quotes.length) * 100) : 0;

  const stats = [
    { label: 'Quotes', value: quotes.length.toLocaleString() },
    { label: 'Policies sold', value: sales.length.toLocaleString() },
    { label: 'Quote to sale', value: `${conversion}%` },
    { label: 'Premiums written', value: `$${revenue.toLocaleString()}` },
    { label: 'Average premium', value: sales.length ? `$${Math.round(revenue / sales.length).toLocaleString()}` : '—' },
    { label: 'Open claims', value: claims.length.toLocaleString() },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-md py-4">
        <div className="max-w-6xl mx-auto px-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-ford-blue cursor-pointer" onClick={() => navigate('/')}>
            DUUO <span className="text-base font-semibold text-gray-500">for Brokers</span>
          </h1>
          <button type="button" onClick={() => navigate('/')} className="px-6 py-2 rounded-lg font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200">
            Back to Home
          </button>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">Broker dashboard</h2>
            <p className="mt-1 text-gray-600">Quotes, sales and claims from your DUUO-branded site, as they happen.</p>
          </div>
          {activity.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearActivity();
                setActivity([]);
              }}
              className="text-sm font-semibold text-red-600 hover:underline"
            >
              Clear demo data
            </button>
          )}
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <dt className="text-sm text-gray-500">{stat.label}</dt>
              <dd className="mt-1 text-2xl font-bold text-gray-800">{stat.value}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-8 rounded-xl border border-gray-200 bg-white shadow-sm" aria-labelledby="activity-heading">
          <h3 id="activity-heading" className="border-b border-gray-100 px-5 py-4 text-lg font-bold text-gray-800">Latest activity</h3>
          {activity.length === 0 ? (
            <p className="px-5 py-10 text-center text-gray-600">
              Nothing yet. Get a quote, buy a policy or report a claim, and it shows up here.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {activity.map((entry, index) => {
                const row = describe(entry);
                return (
                  <li key={index} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                    <span className={`w-16 shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-semibold ${row.badgeClass}`}>{row.badge}</span>
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold text-gray-800">{row.who}</span>
                      <span className="block truncate text-gray-600">{row.what}</span>
                    </span>
                    <span className="font-semibold text-gray-800">{row.amount}</span>
                    <span className="w-32 text-right text-xs text-gray-500">{formatTime(entry.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <p className="mt-4 text-xs text-gray-500">
          Demo: this dashboard shows activity from this browser only. A live version would collect it from every client.
        </p>
      </main>
    </div>
  );
}
