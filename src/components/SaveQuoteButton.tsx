import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { saveQuote, SAVED_QUOTE_DAYS, type SavedQuote } from '../lib/savedQuote';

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

// Opens the saved quote directly, on the device where it was saved.
const resumeLink = () => `${window.location.origin}${import.meta.env.BASE_URL}#/resume`;

// A calendar event tomorrow morning with the link back to the quote. It holds no personal details.
function createFinishReminder() {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const day = `${tomorrow.getFullYear()}${String(tomorrow.getMonth() + 1).padStart(2, '0')}${String(tomorrow.getDate()).padStart(2, '0')}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const link = resumeLink();
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DUUO//Saved Quote//EN',
    'BEGIN:VEVENT',
    `UID:saved-quote-${stamp}@duuo`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day}`,
    'SUMMARY:Finish your DUUO car insurance quote',
    `DESCRIPTION:Your quote is saved on the device you used. Open this link on that device to pick up where you left off: ${link}`,
    `URL:${link}`,
    'BEGIN:VALARM',
    'TRIGGER:PT9H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Finish your DUUO car insurance quote',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join('\r\n'))}`;
}

// Shows the link back to the quote as emailed to the client. This is a simulation for testing:
// the site has no server, so no email is actually sent.
function EmailedLink({ email }: { email?: string }) {
  const [sentTo, setSentTo] = useState(email?.trim() ?? '');
  const [isChanging, setIsChanging] = useState(!email?.trim());
  const [draft, setDraft] = useState('');

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSentTo(draft.trim());
    setDraft('');
    setIsChanging(false);
  };

  return (
    <div className="mt-4 rounded-xl bg-gray-50 p-3 text-sm">
      {sentTo && (
        <p className="text-gray-800">
          <span className="font-semibold text-green-700" aria-hidden="true">✓ </span>
          <span>We sent the link to</span> <strong className="[overflow-wrap:anywhere]">{sentTo}</strong>
        </p>
      )}
      {isChanging ? (
        <form onSubmit={send} className="mt-2 flex gap-2">
          <label htmlFor="resend-email" className="sr-only">Email address</label>
          <input
            id="resend-email"
            type="email"
            required
            autoComplete="email"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="name@example.com"
            className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900"
          />
          <button type="submit" className="rounded-lg bg-ford-blue px-4 py-2 font-semibold text-white hover:bg-ford-darkblue">
            Send
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setIsChanging(true)} className="mt-1 font-semibold text-ford-blue underline underline-offset-2">
          Send to a Different Email
        </button>
      )}
      <p className="mt-2 text-xs text-gray-500">Demo only: no email is actually sent.</p>
    </div>
  );
}

// Tells the client where the quote is kept and how to come back to it.
function SavedNotice({ email, onClose }: { email?: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const addReminder = () => {
    const link = document.createElement('a');
    link.href = createFinishReminder();
    link.download = 'finish-duuo-quote.ics';
    link.click();
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(resumeLink());
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-4 z-[70] mx-auto max-w-md rounded-2xl border border-gray-200 bg-white p-5 text-left text-gray-800 shadow-2xl animate-fadeInUp sm:bottom-6"
    >
      <p className="text-lg font-bold text-gray-900">Your quote is saved</p>
      <p className="mt-2 text-sm text-gray-600">
        {`It stays in this browser on this device for ${SAVED_QUOTE_DAYS} days.`}
      </p>
      <p className="mt-2 text-sm text-gray-600">
        To finish it, open DUUO again on this device and choose Continue Saved Quote on the home page.
      </p>
      <EmailedLink email={email} />
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={addReminder}
          className="rounded-lg bg-ford-blue px-4 py-2 text-sm font-semibold text-white hover:bg-ford-darkblue"
        >
          Add a Reminder to My Calendar
        </button>
        <button
          type="button"
          onClick={copyLink}
          className="rounded-lg border-2 border-ford-blue px-4 py-2 text-sm font-semibold text-ford-blue hover:bg-gray-50"
        >
          {copied ? 'Link Copied ✓' : 'Copy Link'}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100"
        >
          Got It
        </button>
      </div>
    </div>,
    document.body,
  );
}

export default function SaveQuoteButton({ quote, className }: SaveQuoteButtonProps) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [showNotice, setShowNotice] = useState(false);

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
      setShowNotice(true);
    } catch {
      // Private browsing can block storage.
      setStatus('failed');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleSave}
        title="Saved on this device for 30 days"
        className={className}
        aria-live="polite"
      >
        {LABELS[status]}
      </button>
      {showNotice && <SavedNotice email={quote.quoteData.email} onClose={() => setShowNotice(false)} />}
    </>
  );
}
