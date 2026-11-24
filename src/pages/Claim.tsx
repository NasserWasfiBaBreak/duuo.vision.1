import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadPolicies, recordActivity } from '../lib/activity';
import { FIELD_RULES } from '../lib/fieldRules';

const CLAIM_TYPES = [
  { value: 'collision', label: 'Collision with another vehicle' },
  { value: 'single-vehicle', label: 'Hit an object or went off the road' },
  { value: 'hit-and-run', label: 'Hit and run' },
  { value: 'theft', label: 'Theft or break-in' },
  { value: 'vandalism', label: 'Vandalism' },
  { value: 'weather', label: 'Hail, flood or storm' },
  { value: 'glass', label: 'Windshield or glass' },
  { value: 'animal', label: 'Hit an animal' },
];

const MAX_PHOTOS = 6;

const inputClass =
  'w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-ford-blue focus:border-transparent outline-none';

function createClaimNumber() {
  const digits = Array.from(crypto.getRandomValues(new Uint8Array(7)), (byte) => byte % 10).join('');
  return `CLM-${digits}`;
}

interface Photo {
  name: string;
  url: string;
}

// Report a claim with photos and the location, and get a claim number right away. Simulated.
export default function Claim() {
  const navigate = useNavigate();
  const [policies] = useState(loadPolicies);
  const [form, setForm] = useState({
    policyNumber: policies[0]?.policyNumber ?? '',
    date: new Date().toLocaleDateString('en-CA'),
    kind: '',
    location: '',
    description: '',
    injuries: 'no',
    policeReport: '',
  });
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [locationStatus, setLocationStatus] = useState('');
  const [photoMessage, setPhotoMessage] = useState('');
  const [claimNumber, setClaimNumber] = useState('');

  // Free the photo previews when the page closes.
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url)), []);

  const update = (field: keyof typeof form) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [field]: event.target.value });

  const addPhotos = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).filter((file) => file.type.startsWith('image/'));
    event.target.value = '';
    const room = MAX_PHOTOS - photos.length;
    setPhotoMessage(files.length > room ? `You can add up to ${MAX_PHOTOS} photos.` : '');
    setPhotos([...photos, ...files.slice(0, room).map((file) => ({ name: file.name, url: URL.createObjectURL(file) }))]);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('This browser can’t share your location. Type the address or intersection instead.');
      return;
    }
    setLocationStatus('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((previous) => ({ ...previous, location: `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` }));
        setLocationStatus('Location added. You can add the street or intersection too.');
      },
      () => setLocationStatus('We couldn’t get your location. Type the address or intersection instead.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const submitClaim = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const number = createClaimNumber();
    const policy = policies.find((item) => item.policyNumber === form.policyNumber);
    recordActivity({
      type: 'claim',
      at: new Date().toISOString().slice(0, 16),
      claimNumber: number,
      policyNumber: form.policyNumber,
      name: policy?.name ?? '',
      kind: CLAIM_TYPES.find((type) => type.value === form.kind)?.label ?? form.kind,
      photos: photos.length,
    });
    setClaimNumber(number);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
      <nav className="bg-white shadow-md py-4">
        <div className="max-w-6xl mx-auto px-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-ford-blue cursor-pointer" onClick={() => navigate('/')}>DUUO</h1>
          <button type="button" onClick={() => navigate('/')} className="px-6 py-2 rounded-lg font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200">
            Back to Home
          </button>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 py-10 sm:py-14">
        {claimNumber ? (
          <section role="status" className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-500 flex items-center justify-center text-3xl text-white" aria-hidden="true">✓</div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">Claim received</h2>
            <p className="mt-2 text-gray-600">Your claim number is</p>
            <p className="mt-1 text-2xl font-bold tracking-wide text-ford-blue">{claimNumber}</p>
            <ol className="mt-6 space-y-3 text-left text-gray-700">
              <li><strong>1. Within 1 business day:</strong> an adjuster calls you to go over what happened.</li>
              <li><strong>2. Repairs:</strong> choose any repair shop, or one of ours with a lifetime repair guarantee.</li>
              <li><strong>3. Rental car:</strong> if your plan includes it, we book one while your car is repaired.</li>
            </ol>
            {form.injuries === 'yes' && (
              <p className="mt-5 rounded-lg border border-orange-200 bg-orange-50 p-3 text-left text-sm text-gray-700">
                Because someone was hurt, an injury specialist will also contact you. If anyone needs care now, call 911.
              </p>
            )}
            <p className="mt-6 text-xs text-gray-500">This is a demo. No claim was sent to an insurer.</p>
            <button type="button" onClick={() => navigate('/')} className="mt-6 w-full rounded-xl bg-ford-blue px-6 py-3 font-semibold text-white hover:bg-ford-darkblue">
              Done
            </button>
          </section>
        ) : (
          <form onSubmit={submitClaim} className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">Report a claim</h2>
            <p className="mt-2 text-gray-600">Takes about 3 minutes. If anyone is hurt or in danger, call 911 first.</p>

            <div className="mt-6 space-y-5">
              <div>
                <label htmlFor="policyNumber" className="block text-sm font-medium text-gray-700 mb-2">Policy number</label>
                {policies.length > 0 ? (
                  <select id="policyNumber" required value={form.policyNumber} onChange={update('policyNumber')} className={inputClass}>
                    {policies.map((policy) => (
                      <option key={policy.policyNumber} value={policy.policyNumber}>
                        {policy.policyNumber} · {policy.vehicles[0]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input id="policyNumber" required placeholder="DUUO-12345678" pattern="DUUO-\d{8}" maxLength={13} title="Your policy number looks like DUUO-12345678." value={form.policyNumber} onChange={update('policyNumber')} className={inputClass} />
                )}
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="claimDate" className="block text-sm font-medium text-gray-700 mb-2">When did it happen?</label>
                  <input id="claimDate" type="date" required {...FIELD_RULES.pastDate} value={form.date} onChange={update('date')} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="claimKind" className="block text-sm font-medium text-gray-700 mb-2">What happened?</label>
                  <select id="claimKind" required value={form.kind} onChange={update('kind')} className={inputClass}>
                    <option value="">Select…</option>
                    {CLAIM_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="claimLocation" className="block text-sm font-medium text-gray-700 mb-2">Where did it happen?</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input id="claimLocation" required minLength={3} maxLength={150} placeholder="Address or intersection" value={form.location} onChange={update('location')} className={inputClass} aria-describedby="locationStatus" />
                  <button type="button" onClick={useMyLocation} className="shrink-0 rounded-lg border-2 border-ford-blue px-4 py-3 font-semibold text-ford-blue hover:bg-gray-50">
                    📍 Use My Location
                  </button>
                </div>
                <p id="locationStatus" role="status" className="mt-1 text-xs text-gray-600">{locationStatus}</p>
              </div>

              <div>
                <label htmlFor="claimDescription" className="block text-sm font-medium text-gray-700 mb-2">Tell us what happened</label>
                <textarea id="claimDescription" required minLength={10} maxLength={1000} rows={4} value={form.description} onChange={update('description')} className={inputClass} placeholder="For example: I was stopped at a red light and was hit from behind." />
              </div>

              <div>
                <p className="block text-sm font-medium text-gray-700 mb-2">Photos of the damage</p>
                <label className="block cursor-pointer rounded-lg border-2 border-dashed border-gray-300 p-5 text-center text-gray-600 hover:border-ford-lightblue">
                  {`📷 Take or add photos (up to ${MAX_PHOTOS})`}
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} />
                </label>
                {photoMessage && <p className="mt-1 text-xs text-red-600">{photoMessage}</p>}
                {photos.length > 0 && (
                  <ul className="mt-3 grid grid-cols-3 gap-2">
                    {photos.map((photo, index) => (
                      <li key={photo.url} className="relative">
                        <img src={photo.url} alt={`Damage photo ${index + 1}`} className="aspect-square w-full rounded-lg object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(photo.url);
                            setPhotos(photos.filter((item) => item.url !== photo.url));
                          }}
                          aria-label={`Remove photo ${index + 1}`}
                          className="absolute right-1 top-1 rounded-full bg-black/60 px-2 text-sm text-white"
                        >
                          ✕
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <fieldset>
                <legend className="block text-sm font-medium text-gray-700 mb-2">Was anyone hurt?</legend>
                <div className="flex gap-6">
                  {['no', 'yes'].map((value) => (
                    <label key={value} className="flex items-center gap-2 text-gray-700">
                      <input type="radio" name="injuries" value={value} checked={form.injuries === value} onChange={update('injuries')} className="h-4 w-4 accent-ford-blue" />
                      {value === 'yes' ? 'Yes' : 'No'}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div>
                <label htmlFor="policeReport" className="block text-sm font-medium text-gray-700 mb-2">Police report number (optional)</label>
                <input id="policeReport" maxLength={20} pattern="[A-Za-z0-9\- ]*" title="Use letters, numbers and dashes." value={form.policeReport} onChange={update('policeReport')} className={inputClass} />
              </div>
            </div>

            <button type="submit" className="mt-8 w-full rounded-xl bg-ford-blue px-6 py-4 font-semibold text-white hover:bg-ford-darkblue">
              Submit Claim
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
