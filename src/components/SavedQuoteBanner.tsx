import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearSavedQuote, describeProgress, getResumeRoute, loadSavedQuote, SAVED_QUOTE_DAYS } from '../lib/savedQuote';

export default function SavedQuoteBanner() {
  const navigate = useNavigate();
  const [savedQuote, setSavedQuote] = useState(loadSavedQuote);

  if (!savedQuote) return null;

  const savedOn = new Date(savedQuote.savedAt).toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
  });
  const firstName = savedQuote.quoteData.firstName;

  return (
    <div className="mt-6 sm:mt-8 mx-auto max-w-md rounded-xl border border-white/30 bg-white/10 p-4 text-left backdrop-blur-sm">
      <p className="font-semibold">Welcome back{firstName ? `, ${firstName}` : ''}!</p>
      <p className="mt-1 text-sm text-white/80">
        You saved a quote on {savedOn}. {describeProgress(savedQuote)}.
      </p>
      <p className="mt-1 text-xs text-white/60">
        Saved on this device for {SAVED_QUOTE_DAYS} days.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            const { path, state } = getResumeRoute(savedQuote);
            navigate(path, { state });
          }}
          className="rounded-lg bg-white px-5 py-2 font-semibold text-ford-blue hover:bg-gray-100"
        >
          Continue Saved Quote
        </button>
        <button
          type="button"
          onClick={() => {
            clearSavedQuote();
            setSavedQuote(null);
          }}
          className="text-sm text-white/80 underline hover:text-white"
        >
          Discard
        </button>
      </div>
    </div>
  );
}
