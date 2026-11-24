import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { QuoteData } from '../types/quote';
import type { DrivingRecord } from '../lib/savedQuote';
import { calculatePrice, DEDUCTIBLE_MULTIPLIERS } from '../lib/pricing';

interface CoverageHelperProps {
  quoteData: QuoteData;
  drivingRecord?: DrivingRecord;
}

interface Topic {
  question: string;
  keywords: string[];
  answer: (context: CoverageHelperProps) => string;
}

const money = (amount: number) => `$${Math.abs(amount).toLocaleString()}`;

// The biggest saving the client could make by changing one answer on this page.
function bestSaving({ quoteData, drivingRecord }: CoverageHelperProps) {
  const current = calculatePrice(quoteData, drivingRecord).total;
  const options: Array<{ text: string; changes: Partial<QuoteData> }> = [
    ...Object.keys(DEDUCTIBLE_MULTIPLIERS).map((deductible) => ({
      text: `raising your deductible to $${Number(deductible).toLocaleString()}`,
      changes: { deductible },
    })),
    { text: 'bundling your home insurance with us', changes: { homeBundle: true } },
    { text: 'adding winter tires', changes: { winterTires: true } },
  ];
  return options
    .map((option) => ({ ...option, saving: current - calculatePrice({ ...quoteData, ...option.changes }, drivingRecord).total }))
    .filter((option) => option.saving > 0)
    .sort((first, second) => second.saving - first.saving);
}

// Written answers about Canadian car insurance. They're general, not advice for a specific claim.
const TOPICS: Topic[] = [
  {
    question: 'How can I lower my price?',
    keywords: ['lower', 'cheaper', 'save', 'saving', 'reduce', 'discount', 'price', 'cost', 'expensive', 'moins cher', 'économ', 'rabais', 'prix', 'réduire'],
    answer: (context) => {
      const savings = bestSaving(context).slice(0, 3);
      if (!savings.length) return 'You already have the lowest-priced choices for your deductible, home bundle and winter tires. You can also build your own plan with only the coverage you need.';
      return `Your biggest savings: ${savings.map((option) => `${option.text} saves ${money(option.saving)} a year`).join('; ')}. You can try each one under "Ways to save".`;
    },
  },
  {
    question: "What's the difference between collision and comprehensive?",
    keywords: ['collision', 'comprehensive', 'difference', 'theft', 'hail', 'vandal', 'tous risques', 'différence', 'vol', 'grêle'],
    answer: () => 'Collision pays to repair your car after a crash, including one that was your fault. Comprehensive covers almost everything else: theft, vandalism, fire, hail, flooding, falling objects and hitting an animal. "Full coverage" usually means both, on top of the liability coverage every driver must have.',
  },
  {
    question: 'Do I need collision on an older car?',
    keywords: ['older', 'old car', 'need collision', 'worth', 'drop', 'vieille', 'ancienne', 'besoin'],
    answer: ({ quoteData }) => {
      const age = new Date().getFullYear() - Number(quoteData.vehicleYear);
      const intro = Number.isNaN(age) ? '' : `Your car is about ${age} years old. `;
      return `${intro}A common rule of thumb: if a year of collision coverage costs more than about 10% of what the car is worth, it may not be worth keeping. You'd pay for repairs yourself after an at-fault crash, so keep it if you couldn't afford that.`;
    },
  },
  {
    question: 'What is a deductible?',
    keywords: ['deductible', 'franchise'],
    answer: ({ quoteData }) => `It's the part of a claim you pay yourself before insurance pays the rest. Yours is $${Number(quoteData.deductible || 0).toLocaleString()}. A higher deductible lowers your yearly price, but costs more when you claim.`,
  },
  {
    question: 'Is liability insurance mandatory?',
    keywords: ['liability', 'mandatory', 'required', 'law', 'minimum', 'responsabilité', 'obligatoire', 'loi'],
    answer: () => 'Yes. Every province requires third-party liability, which pays if you injure someone or damage their property. Ontario requires at least $200,000, but most drivers choose $1 million or $2 million, since a serious crash can cost far more.',
  },
  {
    question: 'Will a claim raise my price?',
    keywords: ['claim', 'raise', 'increase', 'go up', 'accident forgiveness', 'forgiveness', 'réclamation', 'augment', 'pardon'],
    answer: () => 'An at-fault claim usually raises your price at renewal, often for about six years. Accident forgiveness, included in the Recommended and Premium plans, protects your price after your first at-fault accident.',
  },
  {
    question: 'Can someone else drive my car?',
    keywords: ['someone else', 'friend', 'borrow', 'other driver', 'family', 'spouse', 'teen', 'quelqu', 'ami', 'prêt', 'famille', 'conjoint', 'autre conducteur'],
    answer: () => 'Occasional drivers with your permission are generally covered by your policy. Anyone who lives with you and drives your car regularly should be added as a driver. You can add them under "Your household".',
  },
  {
    question: 'What is DCPD?',
    keywords: ['dcpd', 'direct compensation', 'not at fault', 'not-at-fault', 'iddb', 'indemnisation', 'non responsable'],
    answer: () => "Direct Compensation – Property Damage pays for damage to your car from a crash someone else caused in Ontario. Since 2024, Ontario drivers can choose to opt out of it. That lowers the price, but repairs after a crash you didn't cause then come from your collision coverage, with its deductible, or from your own pocket.",
  },
];

function findTopic(message: string) {
  const text = message.toLowerCase();
  let best: { topic: Topic; score: number } | null = null;
  for (const topic of TOPICS) {
    const score = topic.keywords.filter((keyword) => text.includes(keyword)).length;
    if (score > 0 && (!best || score > best.score)) best = { topic, score };
  }
  return best?.topic ?? null;
}

interface Message {
  from: 'client' | 'helper';
  text: string;
}

// A small helper that answers common coverage questions on the summary page.
export default function CoverageHelper(props: CoverageHelperProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { from: 'helper', text: 'Hi! I can explain your coverage and help you save. Pick a question or type your own.' },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, isOpen]);

  const ask = (question: string) => {
    const topic = findTopic(question) ?? TOPICS.find((item) => item.question === question);
    const answer = topic
      ? topic.answer(props)
      : "I don't have an answer for that one yet. Try one of the questions below, or call us 24/7 at 1-800-DUUO-INS.";
    setMessages((previous) => [...previous, { from: 'client', text: question }, { from: 'helper', text: answer }]);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.trim()) return;
    ask(draft.trim());
    setDraft('');
  };

  return (
    <div className="fixed bottom-4 left-4 z-[60] print:hidden">
      {isOpen && (
        <div
          id="coverage-helper"
          role="dialog"
          aria-label="Coverage questions"
          className="mb-3 flex max-h-[70vh] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between bg-ford-blue px-4 py-3 text-white">
            <p className="font-semibold">Coverage questions</p>
            <button type="button" onClick={() => setIsOpen(false)} aria-label="Close coverage questions" className="rounded p-1 hover:bg-white/10">
              ✕
            </button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm" aria-live="polite">
            {messages.map((message, index) => (
              <p
                key={index}
                className={`max-w-[85%] rounded-2xl px-3 py-2 ${
                  message.from === 'client' ? 'ml-auto bg-ford-blue text-white' : 'bg-gray-100 text-gray-800'
                }`}
              >
                {message.text}
              </p>
            ))}
            <div ref={endRef} />
          </div>
          <div className="flex gap-2 overflow-x-auto border-t border-gray-100 px-3 py-2">
            {TOPICS.map((topic) => (
              <button
                key={topic.question}
                type="button"
                onClick={() => ask(topic.question)}
                className="shrink-0 rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:border-ford-lightblue"
              >
                {topic.question}
              </button>
            ))}
          </div>
          <form onSubmit={handleSubmit} className="flex gap-2 border-t border-gray-100 p-3">
            <label htmlFor="coverageQuestion" className="sr-only">Your question</label>
            <input
              id="coverageQuestion"
              value={draft}
              maxLength={200}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about your coverage"
              className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ford-blue"
            />
            <button type="submit" className="rounded-lg bg-ford-blue px-4 text-sm font-semibold text-white hover:bg-ford-darkblue">
              Ask
            </button>
          </form>
        </div>
      )}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-controls="coverage-helper"
        className="flex items-center gap-2 rounded-full bg-ford-blue px-4 py-3 font-semibold text-white shadow-lg hover:bg-ford-darkblue"
      >
        <span aria-hidden="true">💬</span>
        {isOpen ? 'Close' : 'Coverage Questions'}
      </button>
    </div>
  );
}
