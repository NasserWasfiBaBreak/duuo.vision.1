import { useEffect, useState } from 'react';
import { saveQuote, type SavedQuote } from '../lib/savedQuote';

interface SaveQuoteButtonProps {
  quote: Omit<SavedQuote, 'savedAt'>;
  className: string;
}

type SaveStatus = 'idle' | 'needsName' | 'saved' | 'failed';

const LABELS: Record<SaveStatus, string> = {
  idle: 'Save Quote',
  needsName: 'Enter Details First',
  saved: 'Quote Saved ✓',
  failed: "Couldn't Save",
};

export default function SaveQuoteButton({ quote, className }: SaveQuoteButtonProps) {
  const [status, setStatus] = useState<SaveStatus>('idle');

  useEffect(() => {
    if (status === 'idle') return;
    const reset = setTimeout(() => setStatus('idle'), 2500);
    return () => clearTimeout(reset);
  }, [status]);

  const handleSave = () => {
    // The saved quote uses the first name from the form, so an empty form has nothing to
    // save yet. Take the client to the first name field instead.
    if (!quote.quoteData.firstName?.trim()) {
      setStatus('needsName');
      const firstNameField = document.querySelector<HTMLInputElement>('input[name="firstName"]');
      firstNameField?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      firstNameField?.focus({ preventScroll: true });
      return;
    }
    try {
      saveQuote(quote);
      setStatus('saved');
    } catch {
      // Private browsing can block storage.
      setStatus('failed');
    }
  };

  return (
    <button
      type="button"
      onClick={handleSave}
      title="Saved on this device for 30 days"
      className={className}
      aria-live="polite"
    >
      {LABELS[status]}
    </button>
  );
}
