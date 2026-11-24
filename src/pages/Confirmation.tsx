import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { QuoteData } from '../types/quote';
import { PLAN_NAMES, type Plan } from '../lib/savedQuote';
import { describeVehicle, recordActivity, type Policy } from '../lib/activity';
import ProofOfInsurance from '../components/ProofOfInsurance';
import { FIELD_RULES } from '../lib/fieldRules';

const POINTS_PER_DOLLAR = 1;

// The member number is shown with spaces, but only its 16 digits count.
const getDigits = (value: string) => value.replace(/\D/g, '');

function createReference(prefix: string, digits: number) {
  const number = Array.from(crypto.getRandomValues(new Uint8Array(digits)), (byte) => byte % 10).join('');
  return `${prefix}${number}`;
}

type SceneStep = 'choose' | 'link' | 'join' | 'done';

export default function Confirmation() {
  const location = useLocation();
  const navigate = useNavigate();
  const { quoteData, selectedPlan, amountPaid, paymentMethod } = (location.state ?? {}) as {
    quoteData?: QuoteData;
    selectedPlan?: Plan;
    amountPaid?: number;
    paymentMethod?: string;
  };

  const [policyNumber] = useState(() => createReference('DUUO-', 8));
  const [sceneStep, setSceneStep] = useState<SceneStep>('choose');
  const [memberNumber, setMemberNumber] = useState('');
  const [memberError, setMemberError] = useState('');
  const [newMember, setNewMember] = useState({
    name: quoteData ? `${quoteData.firstName} ${quoteData.lastName}`.trim() : '',
    email: quoteData?.email ?? '',
    agreed: false,
  });
  const [linkedMember, setLinkedMember] = useState<{ number: string; isNew: boolean } | null>(null);

  const policy = useMemo<Policy | null>(() => {
    if (!quoteData || !amountPaid) return null;
    const start = new Date();
    const end = new Date(start);
    end.setFullYear(end.getFullYear() + 1);
    const toDay = (date: Date) => date.toLocaleDateString('en-CA');
    return {
      policyNumber,
      name: `${quoteData.firstName} ${quoteData.lastName}`.trim(),
      email: quoteData.email,
      vehicles: [quoteData, ...(quoteData.additionalVehicles ?? [])].map(describeVehicle).filter(Boolean),
      vin: quoteData.vin,
      plan: selectedPlan ?? 'recommended',
      amountPaid,
      startDate: toDay(start),
      endDate: toDay(end),
    };
  }, [quoteData, amountPaid, policyNumber, selectedPlan]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (!quoteData || !amountPaid) navigate('/');
  }, [quoteData, amountPaid, navigate]);

  useEffect(() => {
    if (policy) recordActivity({ type: 'purchase', at: new Date().toISOString().slice(0, 16), policy });
  }, [policy]);

  if (!quoteData || !amountPaid) return null;

  const points = Math.floor(amountPaid * POINTS_PER_DOLLAR);

  const handleLinkAccount = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const digits = getDigits(memberNumber);
    if (digits.length !== 16) {
      setMemberError('Enter the 16-digit number on your Scene+ card.');
      return;
    }
    setLinkedMember({ number: digits, isNew: false });
    setSceneStep('done');
  };

  const handleJoin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLinkedMember({ number: createReference('', 16), isNew: true });
    setSceneStep('done');
  };

  const inputClass =
    'w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-ford-blue focus:border-transparent outline-none';

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
      <nav className="bg-white shadow-md py-4">
        <div className="max-w-6xl mx-auto px-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-ford-blue cursor-pointer" onClick={() => navigate('/')}>
            DUUO
          </h1>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-6 py-2 rounded-lg font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200"
          >
            Back to Home
          </button>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 py-10 sm:py-14">
        <section className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-500 flex items-center justify-center">
            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">You&apos;re covered!</h2>
          <p className="mt-2 text-gray-600">
            {`Thanks${quoteData.firstName ? `, ${quoteData.firstName}` : ''}. Your payment${paymentMethod ? ` with ${paymentMethod}` : ''} went through.`}
          </p>
          <dl className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left sm:text-center">
            <div className="rounded-xl bg-gray-50 p-4">
              <dt className="text-sm text-gray-500">Policy number</dt>
              <dd className="font-semibold text-gray-800">{policyNumber}</dd>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <dt className="text-sm text-gray-500">Plan</dt>
              <dd className="font-semibold text-gray-800">{selectedPlan ? PLAN_NAMES[selectedPlan] : '—'}</dd>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <dt className="text-sm text-gray-500">Amount paid</dt>
              <dd className="font-semibold text-gray-800">{`$${amountPaid.toLocaleString()}`}</dd>
            </div>
          </dl>
        </section>

        {policy && <ProofOfInsurance policy={policy} />}

        <section className="mt-6 bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8" aria-labelledby="scene-heading">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 id="scene-heading" className="text-xl font-bold text-gray-800">Earn Scene+ points</h3>
              <p className="mt-1 text-gray-600">{`Get ${POINTS_PER_DOLLAR} point for every $1 you pay.`}</p>
            </div>
            <div className="shrink-0 rounded-xl bg-ford-blue px-4 py-2 text-center text-white">
              <p className="text-2xl font-bold leading-tight">{points.toLocaleString()}</p>
              <p className="text-xs text-white/80">points</p>
            </div>
          </div>

          {sceneStep === 'choose' && (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSceneStep('link')}
                className="rounded-xl bg-ford-blue px-6 py-3 font-semibold text-white hover:bg-ford-darkblue"
              >
                I have a Scene+ account
              </button>
              <button
                type="button"
                onClick={() => setSceneStep('join')}
                className="rounded-xl border-2 border-ford-blue px-6 py-3 font-semibold text-ford-blue hover:bg-gray-50"
              >
                Create a Scene+ account
              </button>
            </div>
          )}

          {sceneStep === 'link' && (
            <form onSubmit={handleLinkAccount} className="mt-6" noValidate>
              <label htmlFor="sceneNumber" className="block text-sm font-medium text-gray-700 mb-2">
                Scene+ member number
              </label>
              <input
                id="sceneNumber"
                inputMode="numeric"
                autoComplete="off"
                placeholder="16 digits"
                maxLength={19}
                value={memberNumber}
                onChange={(event) => {
                  setMemberNumber(event.target.value);
                  setMemberError('');
                }}
                aria-invalid={memberError ? true : undefined}
                aria-describedby={memberError ? 'sceneNumberError' : undefined}
                className={inputClass}
              />
              {memberError && (
                <p id="sceneNumberError" role="alert" className="mt-2 text-sm text-red-600">{memberError}</p>
              )}
              <div className="mt-4 flex flex-col-reverse sm:flex-row gap-3">
                <button type="button" onClick={() => setSceneStep('choose')} className="rounded-xl bg-gray-100 px-6 py-3 font-semibold text-gray-700 hover:bg-gray-200">
                  Back
                </button>
                <button type="submit" className="flex-1 rounded-xl bg-ford-blue px-6 py-3 font-semibold text-white hover:bg-ford-darkblue">
                  {`Add ${points.toLocaleString()} points`}
                </button>
              </div>
            </form>
          )}

          {sceneStep === 'join' && (
            <form onSubmit={handleJoin} className="mt-6">
              <label htmlFor="sceneName" className="block text-sm font-medium text-gray-700 mb-2">Full name</label>
              <input
                id="sceneName"
                required
                autoComplete="name"
                pattern={FIELD_RULES.name.pattern}
                maxLength={100}
                title={FIELD_RULES.name.hint}
                value={newMember.name}
                onChange={(event) => setNewMember({ ...newMember, name: event.target.value })}
                className={`${inputClass} mb-4`}
              />
              <label htmlFor="sceneEmail" className="block text-sm font-medium text-gray-700 mb-2">Email</label>
              <input
                id="sceneEmail"
                type="email"
                required
                autoComplete="email"
                pattern={FIELD_RULES.email.pattern}
                maxLength={FIELD_RULES.email.maxLength}
                title={FIELD_RULES.email.hint}
                value={newMember.email}
                onChange={(event) => setNewMember({ ...newMember, email: event.target.value })}
                className={`${inputClass} mb-4`}
              />
              <label className="flex items-start gap-3 text-sm text-gray-700">
                <input
                  type="checkbox"
                  required
                  checked={newMember.agreed}
                  onChange={(event) => setNewMember({ ...newMember, agreed: event.target.checked })}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-ford-blue"
                />
                I agree to share my name and email with Scene+ to create my account.
              </label>
              <div className="mt-4 flex flex-col-reverse sm:flex-row gap-3">
                <button type="button" onClick={() => setSceneStep('choose')} className="rounded-xl bg-gray-100 px-6 py-3 font-semibold text-gray-700 hover:bg-gray-200">
                  Back
                </button>
                <button type="submit" className="flex-1 rounded-xl bg-ford-blue px-6 py-3 font-semibold text-white hover:bg-ford-darkblue">
                  Create account and add points
                </button>
              </div>
            </form>
          )}

          {sceneStep === 'done' && linkedMember && (
            <div role="status" className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4">
              <p className="font-semibold text-green-800">
                {linkedMember.isNew ? 'Welcome to Scene+!' : 'Points on their way!'}
              </p>
              <p className="mt-1 text-sm text-gray-700">
                {points.toLocaleString()} points will be added to the Scene+ account ending in {linkedMember.number.slice(-4)}.
                {linkedMember.isNew && ` Your member number is ${linkedMember.number.replace(/(\d{4})(?=\d)/g, '$1 ')}.`}
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
