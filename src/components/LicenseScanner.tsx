import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { BarcodeScanner as DynamsoftBarcodeScanner } from 'dynamsoft-barcode-reader-bundle';
import { parseAamvaLicense } from '../lib/aamvaLicense';
import { extractVin } from '../lib/vin';
import { openPhoneScanLink } from '../lib/phoneScanLink';
import type { QuoteData } from '../types/quote';

type DynamsoftBundle = typeof import('dynamsoft-barcode-reader-bundle');

let dynamsoftInitialization: Promise<void> | null = null;

export type ScanKind = 'license' | 'vehicle';

interface LicenseScannerProps {
  // A driver's license, or a vehicle's VIN from the door frame, windshield or registration.
  kind?: ScanKind;
  onCancel: () => void;
  onUseManualEntry?: () => void;
  onLicenseRead: (scannedData: Partial<QuoteData>) => void;
  privacyNote?: string;
}

const SCAN_TEXT: Record<ScanKind, {
  title: string;
  ready: string;
  notRecognized: string;
  noBarcodeInPhoto: string;
  phoneTitle: string;
  phoneText: string;
  manualEntry: string;
}> = {
  license: {
    title: "Scan Driver's License",
    ready: 'Camera ready. Center the barcode on the back of your license.',
    notRecognized: 'A driver license barcode was not recognized. Try again with the PDF417 barcode on the back of your license.',
    noBarcodeInPhoto: 'No license barcode was found in that photo. Try again in good light, without glare, with the barcode filling most of the picture.',
    phoneTitle: 'Scanning is easier on your phone',
    phoneText: "Laptop cameras often can't focus on the barcode. Scan this code with your phone, then scan your license there. This form fills in automatically.",
    manualEntry: 'Enter information manually instead',
  },
  vehicle: {
    title: 'Scan Your VIN',
    ready: "Camera ready. Point it at the VIN barcode on the driver's door frame, or the barcode on your registration.",
    notRecognized: "That barcode doesn't hold a VIN. Try the barcode on the driver's door frame or your registration.",
    noBarcodeInPhoto: "No VIN barcode was found in that photo. Try the sticker on the driver's door frame, close up and in good light.",
    phoneTitle: 'Scan your car with your phone',
    phoneText: "Your phone can go to the car. Scan this code, then scan the VIN barcode on the driver's door frame or your registration. This form fills in automatically.",
    manualEntry: 'Type the VIN instead',
  },
};

// Licenses use PDF417. VINs appear as Code 39 or Code 128 on door frames, DataMatrix or QR on
// newer labels, and PDF417 on some registration documents.
function getBarcodeFormats(bundle: Pick<DynamsoftBundle, 'EnumBarcodeFormat'>, kind: ScanKind) {
  const { EnumBarcodeFormat } = bundle;
  if (kind === 'license') return EnumBarcodeFormat.BF_PDF417;
  return EnumBarcodeFormat.BF_CODE_39
    | EnumBarcodeFormat.BF_CODE_128
    | EnumBarcodeFormat.BF_DATAMATRIX
    | EnumBarcodeFormat.BF_QR_CODE
    | EnumBarcodeFormat.BF_PDF417;
}

function readScan(kind: ScanKind, barcodeText: string): Partial<QuoteData> | null {
  if (kind === 'license') return parseAamvaLicense(barcodeText);
  const vin = extractVin(barcodeText);
  return vin ? { vin } : null;
}

const licenseKey = import.meta.env.VITE_DYNAMSOFT_LICENSE_KEY;
const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const phoneOrigin = (isLocalhost && import.meta.env.VITE_DEV_PHONE_ORIGIN) || window.location.origin;
const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
const photoTemplate = 'ReadBarcodes_ReadRateFirst';

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'An unexpected scanner error occurred.';
}

function initializeDynamsoft(
  bundle: Pick<DynamsoftBundle, 'CoreModule' | 'LicenseManager'>,
  key: string,
) {
  if (!dynamsoftInitialization) {
    bundle.CoreModule.engineResourcePaths.rootDirectory = 'https://cdn.jsdelivr.net/npm/';
    dynamsoftInitialization = (async () => {
      await bundle.LicenseManager.initLicense(key, true);
      await bundle.CoreModule.loadWasm();
    })().catch((error: unknown) => {
      dynamsoftInitialization = null;
      throw error;
    });
  }

  return dynamsoftInitialization;
}

export default function LicenseScanner({
  kind = 'license',
  onCancel,
  onUseManualEntry,
  onLicenseRead,
  privacyNote = kind === 'license'
    ? 'Your license data is processed in this browser and is not stored by the scanner.'
    : 'Your VIN is read in this browser. Only the VIN is used to look up your vehicle.',
}: LicenseScannerProps) {
  const text = SCAN_TEXT[kind];
  const containerRef = useRef<HTMLDivElement>(null);
  const scannerRef = useRef<DynamsoftBarcodeScanner | null>(null);
  const [status, setStatus] = useState('Preparing the scanner...');
  const [error, setError] = useState('');
  const [phoneQrCode, setPhoneQrCode] = useState('');
  const [phoneLinkFailed, setPhoneLinkFailed] = useState(false);
  const [isReadingPhoto, setIsReadingPhoto] = useState(false);

  // Photos keep the camera's full resolution, which dense license barcodes often need.
  const handlePhotoSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const photo = event.target.files?.[0];
    event.target.value = '';
    if (!photo || !licenseKey) return;

    setError('');
    setIsReadingPhoto(true);
    try {
      const bundle = await import('dynamsoft-barcode-reader-bundle');
      await initializeDynamsoft(bundle, licenseKey);

      const router = await bundle.CaptureVisionRouter.createInstance();
      try {
        const settings = await router.getSimplifiedSettings(photoTemplate);
        settings.barcodeSettings.barcodeFormatIds = getBarcodeFormats(bundle, kind);
        await router.updateSettings(photoTemplate, settings);

        const result = await router.capture(photo, photoTemplate);
        const barcodeTexts = result.decodedBarcodesResult?.barcodeResultItems?.map((item) => item.text) ?? [];
        const scannedData = barcodeTexts.map((barcodeText) => readScan(kind, barcodeText)).find(Boolean);
        if (scannedData) {
          onLicenseRead(scannedData);
        } else {
          setError(text.noBarcodeInPhoto);
        }
      } finally {
        router.dispose();
      }
    } catch (photoError) {
      setError(`Unable to read that photo: ${getErrorMessage(photoError)}`);
    } finally {
      setIsReadingPhoto(false);
    }
  };

  useEffect(() => {
    // Any device with a mouse or trackpad gets the phone option, including touchscreen laptops.
    // Phones and tablets without one use their own camera instead.
    if (!window.matchMedia('(any-pointer: fine)').matches) return;

    let active = true;
    let closePhoneLink: (() => void) | undefined;

    const showPhoneQrCode = async () => {
      const { sessionPath, close } = await openPhoneScanLink(onLicenseRead);
      closePhoneLink = close;
      if (!active) {
        close();
        return;
      }

      const { toDataURL } = await import('qrcode');
      const phoneUrl = `${phoneOrigin}${import.meta.env.BASE_URL}#/phone-scan/${sessionPath}${kind === 'vehicle' ? '/vehicle' : ''}`;
      const qrCode = await toDataURL(phoneUrl, { margin: 1, width: 224 });
      if (active) setPhoneQrCode(qrCode);
    };

    showPhoneQrCode().catch(() => {
      // The QR code is optional, so the camera and upload options still work without it.
      if (active) setPhoneLinkFailed(true);
    });

    return () => {
      active = false;
      closePhoneLink?.();
    };
  }, [onLicenseRead, kind]);

  useEffect(() => {
    let active = true;

    const startScanner = async () => {
      if (!licenseKey) {
        setError('The Dynamsoft license is not configured. Set VITE_DYNAMSOFT_LICENSE_KEY or enter your information manually.');
        return;
      }

      try {
        const {
          BarcodeScanner,
          CoreModule,
          EnumBarcodeFormat,
          EnumScanMode,
          LicenseManager,
        } = await import('dynamsoft-barcode-reader-bundle');
        await initializeDynamsoft({ CoreModule, LicenseManager }, licenseKey);

        if (!active || !containerRef.current) return;

        const scanner = new BarcodeScanner({
          license: licenseKey,
          container: containerRef.current,
          // onUniqueBarcodeScanned only fires in this mode; SM_SINGLE reports through launch().
          scanMode: EnumScanMode.SM_MULTI_UNIQUE,
          // License PDF417 codes are dense, and the default preset gives up after 500ms per frame.
          utilizedTemplateNames: { multi_unique: 'ReadDenseBarcodes' },
          autoStartCapturing: true,
          showResultView: false,
          showPoweredByDynamsoft: false,
          // Fixed-focus laptop webcams blur at close range, so let people pick a sharper camera.
          scannerViewConfig: { cameraSwitchControl: 'listAll' },
          barcodeFormats: getBarcodeFormats({ EnumBarcodeFormat }, kind),
          onInitReady: ({ cameraEnhancer }) => {
            const resolution = isTouchDevice ? { width: 3840, height: 2160 } : { width: 1920, height: 1080 };
            cameraEnhancer.setResolution(resolution).catch(() => {
              // Keep the camera's default resolution if it can't provide this one.
            });
          },
          onCameraOpen: () => {
            if (active) setStatus(text.ready);
          },
          onCameraOpenFailed: (cameraError) => {
            if (active) setError(`Unable to open the camera: ${cameraError.message}`);
          },
          onUniqueBarcodeScanned: (barcode) => {
            if (!active) return;

            const scannedData = readScan(kind, barcode.text);
            if (!scannedData) {
              setError(text.notRecognized);
              return;
            }

            onLicenseRead(scannedData);
          },
        });

        scannerRef.current = scanner;
        setStatus('Opening camera...');
        await scanner.launch();
      } catch (scannerError) {
        if (active) setError(`Unable to start the scanner: ${getErrorMessage(scannerError)}`);
      }
    };

    void startScanner();

    return () => {
      active = false;
      scannerRef.current?.dispose();
      scannerRef.current = null;
    };
  }, [onLicenseRead, kind, text]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-gray-50 to-white">
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 shadow-md py-4">
        <div className="max-w-6xl mx-auto px-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-ford-blue">DUUO</h1>
          <button
            type="button"
            onClick={onCancel}
            className="px-6 py-2 rounded-lg font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200"
          >
            Cancel
          </button>
        </div>
      </nav>

      <main className="flex-1 pt-24 pb-8 px-4 flex items-center justify-center">
        <div className="max-w-2xl w-full">
          <div className="text-center mb-5">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">
              {text.title}
            </h2>
            <p className="text-gray-600">{status}</p>
          </div>

          <div
            ref={containerRef}
            className="w-full aspect-[16/10] rounded-xl overflow-hidden bg-black"
          />

          <label
            className={`mt-4 block w-full rounded-lg bg-ford-blue px-6 py-3 text-center font-semibold text-white ${
              isReadingPhoto ? 'opacity-60' : 'cursor-pointer hover:opacity-90'
            }`}
          >
            {isReadingPhoto && 'Reading photo...'}
            {!isReadingPhoto && (isTouchDevice ? 'Take a photo of the barcode' : 'Upload a photo of the barcode')}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              disabled={isReadingPhoto}
              onChange={(event) => void handlePhotoSelected(event)}
            />
          </label>

          {/* capture opens the camera directly on phones, so saved photos need their own input. */}
          {isTouchDevice && (
            <label
              className={`mt-3 block w-full rounded-lg border-2 border-ford-blue bg-white px-6 py-3 text-center font-semibold text-ford-blue ${
                isReadingPhoto ? 'opacity-60' : 'cursor-pointer hover:bg-gray-50'
              }`}
            >
              Upload a saved photo
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={isReadingPhoto}
                onChange={(event) => void handlePhotoSelected(event)}
              />
            </label>
          )}

          {error && (
            <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {error}
            </div>
          )}

          {phoneQrCode && (
            <div className="mt-4 flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 text-left">
              <img
                src={phoneQrCode}
                alt="QR code to continue on your phone"
                className="h-28 w-28 shrink-0"
              />
              <div>
                <p className="font-semibold text-gray-800">{text.phoneTitle}</p>
                <p className="mt-1 text-sm text-gray-600">{text.phoneText}</p>
              </div>
            </div>
          )}

          {phoneLinkFailed && !phoneQrCode && (
            <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4 text-left">
              <p className="font-semibold text-gray-800">Phone scanning isn't available here</p>
              <p className="mt-1 text-sm text-gray-600">
                This network or a browser extension, such as an ad blocker, is blocking the link to your phone. You can still upload a photo of the barcode, or try another network.
              </p>
            </div>
          )}

          {onUseManualEntry && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={onUseManualEntry}
                className="text-ford-blue font-semibold hover:underline"
              >
                {text.manualEntry}
              </button>
            </div>
          )}
          <p className="text-center mt-4 text-xs text-gray-500">
            {privacyNote}
          </p>
        </div>
      </main>
    </div>
  );
}
