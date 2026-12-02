import type { Policy } from './activity';
import { getLanguage, translateText } from './translator';

// The details printed on the insurance card. They travel in the link after the #, which
// browsers never send to the server, so the card page can draw the card on its own.
export type CardDetails = Pick<Policy, 'policyNumber' | 'name' | 'vehicles' | 'vin' | 'startDate' | 'endDate'>;

export const formatDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });

// On a laptop in local testing, the phone needs the laptop's network address, not localhost.
const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const linkOrigin = (isLocalhost && import.meta.env.VITE_DEV_PHONE_ORIGIN) || window.location.origin;

export function cardLink(policy: CardDetails) {
  const details: CardDetails = {
    policyNumber: policy.policyNumber,
    name: policy.name,
    vehicles: policy.vehicles.slice(0, 1),
    vin: policy.vin,
    startDate: policy.startDate,
    endDate: policy.endDate,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(details));
  const encoded = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${linkOrigin}${import.meta.env.BASE_URL}#/card/${encoded}`;
}

export function readCardLink(encoded: string): CardDetails | null {
  try {
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
    const details = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (letter) => letter.charCodeAt(0))));
    const isText = (value: unknown) => typeof value === 'string';
    if (!isText(details.policyNumber) || !isText(details.name) || !isText(details.startDate) || !isText(details.endDate)) return null;
    return { ...details, vin: isText(details.vin) ? details.vin : '', vehicles: Array.isArray(details.vehicles) ? details.vehicles.filter(isText) : [] };
  } catch {
    return null;
  }
}

// Draws the card as an image the client can keep in their phone's photos.
export async function drawCardImage(policy: CardDetails, qrCode: string) {
  // The card is a picture, so the page translator can't reach its text. Draw it in the
  // language the client has chosen instead.
  const say = (english: string) => (getLanguage() === 'fr' ? translateText(english) ?? english : english);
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
  context.fillText(say('Proof of Automobile Insurance · Demo policy'), 32, 82);

  const rows: Array<[string, string]> = [
    [say('Policy number'), policy.policyNumber],
    [say('Named insured'), policy.name],
    [say('Vehicle'), policy.vehicles[0] ?? ''],
    [say('VIN'), policy.vin || '—'],
    [say('Effective'), say(formatDate(policy.startDate))],
    [say('Expires'), say(formatDate(policy.endDate))],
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

