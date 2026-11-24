import { useEffect, useState } from 'react';
import type { Policy } from '../lib/activity';

interface ProofOfInsuranceProps {
  policy: Policy;
}

const formatDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });

function downloadFile(fileName: string, url: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
}

// A calendar event for the renewal, with a reminder 30 days ahead.
function createRenewalReminder(policy: Policy) {
  const day = policy.endDate.replace(/-/g, '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DUUO//Policy Renewal//EN',
    'BEGIN:VEVENT',
    `UID:${policy.policyNumber}-renewal@duuo`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day}`,
    `SUMMARY:Renew DUUO car insurance (${policy.policyNumber})`,
    `DESCRIPTION:Your DUUO policy ${policy.policyNumber} for ${policy.vehicles.join(', ')} ends today. Renew to stay covered.`,
    'BEGIN:VALARM',
    'TRIGGER:-P30D',
    'ACTION:DISPLAY',
    'DESCRIPTION:Your DUUO car insurance renews in 30 days',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join('\r\n'))}`;
}

// Draws the card as an image the client can keep in their phone's photos.
async function drawCardImage(policy: Policy, qrCode: string) {
  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = 640 * scale;
  canvas.height = 400 * scale;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(scale, scale);

  const gradient = context.createLinearGradient(0, 0, 640, 400);
  gradient.addColorStop(0, '#00095B');
  gradient.addColorStop(1, '#2D96CD');
  context.fillStyle = gradient;
  context.beginPath();
  context.roundRect(0, 0, 640, 400, 28);
  context.fill();

  context.fillStyle = '#ffffff';
  context.font = 'bold 34px system-ui, sans-serif';
  context.fillText('DUUO', 32, 56);
  context.font = '15px system-ui, sans-serif';
  context.fillStyle = 'rgba(255,255,255,0.8)';
  context.fillText('Proof of Automobile Insurance · Demo policy', 32, 82);

  const rows: Array<[string, string]> = [
    ['Policy number', policy.policyNumber],
    ['Named insured', policy.name],
    ['Vehicle', policy.vehicles[0] ?? ''],
    ['VIN', policy.vin || '—'],
    ['Effective', formatDate(policy.startDate)],
    ['Expires', formatDate(policy.endDate)],
  ];
  rows.forEach(([label, value], index) => {
    const y = 130 + index * 42;
    context.fillStyle = 'rgba(255,255,255,0.7)';
    context.font = '13px system-ui, sans-serif';
    context.fillText(label, 32, y);
    context.fillStyle = '#ffffff';
    context.font = 'bold 17px system-ui, sans-serif';
    context.fillText(value, 32, y + 20, 380);
  });

  const qrImage = new Image();
  qrImage.src = qrCode;
  await qrImage.decode();
  context.fillStyle = '#ffffff';
  context.beginPath();
  context.roundRect(440, 150, 168, 168, 16);
  context.fill();
  context.drawImage(qrImage, 452, 162, 144, 144);

  return canvas.toDataURL('image/png');
}

// A digital version of the "pink slip" drivers must carry. Ontario accepts it shown on a phone.
export default function ProofOfInsurance({ policy }: ProofOfInsuranceProps) {
  const [qrCode, setQrCode] = useState('');

  useEffect(() => {
    let active = true;
    const verification = `DUUO policy ${policy.policyNumber} | ${policy.name} | VIN ${policy.vin || 'n/a'} | ${policy.startDate} to ${policy.endDate}`;
    import('qrcode')
      .then(({ toDataURL }) => toDataURL(verification, { margin: 1, width: 288 }))
      .then((code) => {
        if (active) setQrCode(code);
      })
      .catch(() => {
        // The card still shows its details without the QR code.
      });
    return () => {
      active = false;
    };
  }, [policy]);

  const saveImage = async () => {
    if (!qrCode) return;
    const image = await drawCardImage(policy, qrCode);
    if (image) downloadFile(`DUUO-insurance-card-${policy.policyNumber}.png`, image);
  };

  return (
    <section className="mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-xl sm:p-8" aria-labelledby="card-heading">
      <h3 id="card-heading" className="text-xl font-bold text-gray-800">Your insurance card</h3>
      <p className="mt-1 text-gray-600">Keep it on your phone. In Ontario, police accept proof of insurance shown on a phone.</p>

      <div className="mt-5 overflow-hidden rounded-2xl bg-gradient-to-br from-ford-darkblue to-ford-lightblue p-5 text-white shadow-lg sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-2xl font-bold">DUUO</p>
            <p className="text-xs text-white/80">Proof of Automobile Insurance · Demo policy</p>
          </div>
          {qrCode && <img src={qrCode} alt={`QR code for policy ${policy.policyNumber}`} className="h-24 w-24 rounded-lg bg-white p-1.5 sm:h-28 sm:w-28" />}
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <div>
            <dt className="text-xs text-white/70">Policy number</dt>
            <dd className="font-semibold">{policy.policyNumber}</dd>
          </div>
          <div>
            <dt className="text-xs text-white/70">Named insured</dt>
            <dd className="font-semibold">{policy.name}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-white/70">Vehicle{policy.vehicles.length > 1 ? 's' : ''}</dt>
            <dd className="font-semibold">{policy.vehicles.join(' · ')}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-white/70">VIN</dt>
            <dd className="font-mono font-semibold tracking-wide">{policy.vin || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-white/70">Effective</dt>
            <dd className="font-semibold">{formatDate(policy.startDate)}</dd>
          </div>
          <div>
            <dt className="text-xs text-white/70">Expires</dt>
            <dd className="font-semibold">{formatDate(policy.endDate)}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => void saveImage()}
          disabled={!qrCode}
          className="rounded-xl bg-ford-blue px-6 py-3 font-semibold text-white hover:bg-ford-darkblue disabled:opacity-60"
        >
          Save Card to Phone
        </button>
        <button
          type="button"
          onClick={() => downloadFile(`DUUO-renewal-${policy.policyNumber}.ics`, createRenewalReminder(policy))}
          className="rounded-xl border-2 border-ford-blue px-6 py-3 font-semibold text-ford-blue hover:bg-gray-50"
        >
          Add Renewal Reminder
        </button>
      </div>
      <p className="mt-2 text-xs text-gray-500">{`The reminder goes in your calendar 30 days before ${formatDate(policy.endDate)}.`}</p>
    </section>
  );
}
