import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { cardLink, drawCardImage, readCardLink } from '../lib/insuranceCard';
import { getLanguage, onLanguageChange } from '../lib/translator';

// Opened by scanning the QR code on the insurance card. Shows the card as an image the client
// can keep in their phone's photos.
export default function Card() {
  const { encoded = '' } = useParams();
  const details = useMemo(() => readCardLink(encoded), [encoded]);
  const [image, setImage] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'failed'>('idle');
  const [language, setLanguage] = useState(getLanguage);

  // Redraw the card when the client switches between English and French.
  useEffect(() => {
    const stopListening = onLanguageChange(setLanguage);
    return () => {
      stopListening();
    };
  }, []);

  useEffect(() => {
    if (!details) return;
    let active = true;
    import('qrcode')
      .then(({ toDataURL }) => toDataURL(cardLink(details), { margin: 1, width: 288 }))
      .then((qrCode) => drawCardImage(details, qrCode))
      .then((cardImage) => {
        if (active && cardImage) setImage(cardImage);
      })
      .catch(() => {
        if (active) setSaveState('failed');
      });
    return () => {
      active = false;
    };
  }, [details, language]);

  const fileName = details ? `DUUO-insurance-card-${details.policyNumber}.png` : 'DUUO-insurance-card.png';

  // On phones, the share sheet offers Save Image, which puts the card in Photos.
  // Elsewhere, the card downloads as a file.
  const saveCard = async () => {
    try {
      const blob = await (await fetch(image)).blob();
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      const link = document.createElement('a');
      link.href = image;
      link.download = fileName;
      link.click();
    } catch (error) {
      // Closing the share sheet without choosing anything is not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setSaveState('failed');
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 to-white px-4 py-10">
      <div className="mx-auto max-w-lg">
        <Link to="/" className="text-2xl font-bold text-ford-blue">DUUO</Link>
        {!details ? (
          <div className="mt-8 rounded-2xl bg-white p-6 shadow-xl">
            <h1 className="text-xl font-bold text-gray-900">This card link isn't complete</h1>
            <p className="mt-2 text-gray-600">Scan the QR code on your insurance card again, or open your policy confirmation to save the card.</p>
          </div>
        ) : (
          <>
            <h1 className="mt-6 text-2xl font-bold text-gray-900">Your insurance card</h1>
            <p className="mt-1 text-gray-600">{`Policy ${details.policyNumber} for ${details.name}`}</p>
            <div className="mt-5 aspect-[8/5] overflow-hidden rounded-[1.75rem] bg-gray-100 shadow-xl">
              {image && <img src={image} alt={`DUUO insurance card, policy ${details.policyNumber}`} className="h-full w-full" />}
            </div>
            <button
              type="button"
              onClick={() => void saveCard()}
              disabled={!image}
              className="mt-5 w-full rounded-xl bg-ford-blue px-6 py-3 font-semibold text-white hover:bg-ford-darkblue disabled:opacity-60"
            >
              Save Card to Phone
            </button>
            <p className="mt-3 text-sm text-gray-600">
              You can also press and hold the card, then choose to save the image.
            </p>
            {saveState === 'failed' && (
              <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
                The card couldn't be saved. Press and hold the card to save it instead.
              </p>
            )}
            <p className="mt-6 text-xs text-gray-500">
              In Ontario, police accept proof of insurance shown on a phone.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
