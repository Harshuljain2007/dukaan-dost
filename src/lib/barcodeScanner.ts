import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

interface NativeBarcodeDetector {
  detect: (source: HTMLVideoElement | HTMLCanvasElement) => Promise<Array<{ rawValue?: string }>>;
}

interface NativeBarcodeDetectorCtor {
  new (opts?: { formats: string[] }): NativeBarcodeDetector;
}

const SUPPORTED_ZXING_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.ITF,
  BarcodeFormat.CODABAR,
  BarcodeFormat.QR_CODE,
];

const NATIVE_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'itf',
  'codabar',
  'qr_code',
];

function createConfiguredReader(): BrowserMultiFormatReader {
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.TRY_HARDER, true);
  hints.set(DecodeHintType.POSSIBLE_FORMATS, SUPPORTED_ZXING_FORMATS);
  return new BrowserMultiFormatReader(hints);
}

function getNativeDetector(): NativeBarcodeDetector | null {
  if (typeof window === 'undefined') return null;
  const ctor = (window as unknown as { BarcodeDetector?: NativeBarcodeDetectorCtor })
    .BarcodeDetector;
  if (!ctor) return null;
  try {
    return new ctor({ formats: NATIVE_FORMATS });
  } catch {
    try {
      return new ctor();
    } catch {
      return null;
    }
  }
}

async function openCameraStream(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('CAMERA_UNAVAILABLE');
  }
  const attempts: MediaStreamConstraints[] = [
    {
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    },
    { video: { facingMode: 'environment' }, audio: false },
    { video: true, audio: false },
  ];

  let lastErr: unknown;
  for (const constraints of attempts) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      // Request continuous autofocus when supported (safe no-op otherwise)
      const track = stream.getVideoTracks()[0];
      if (track && typeof track.applyConstraints === 'function') {
        try {
          await track.applyConstraints({
            advanced: [{ focusMode: 'continuous' } as unknown as MediaTrackConstraintSet],
          });
        } catch {
          // Focus mode constraint not supported on this device
        }
      }
      return stream;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('CAMERA_PERMISSION_DENIED');
}

function tryDecodeCanvas(
  reader: BrowserMultiFormatReader,
  canvas: HTMLCanvasElement
): string | null {
  try {
    const result = reader.decodeFromCanvas(canvas);
    const text = result.getText()?.trim();
    return text || null;
  } catch {
    return null;
  }
}

export interface LiveBarcodeScannerHandle {
  stop: () => void;
  stream: MediaStream;
  engine: 'native+zxing' | 'zxing';
}

export interface StartLiveScannerOptions {
  videoEl: HTMLVideoElement;
  onDetected: (barcode: string) => void;
  onReady?: (engine: 'native+zxing' | 'zxing') => void;
  cooldownMs?: number;
  intervalMs?: number;
  stopOnFirstScan?: boolean;
}

/**
 * Starts a cross-browser live camera barcode scanner using BOTH
 * native BarcodeDetector (when available) and @zxing/browser fallback
 * (works on Chrome Windows/Mac/Linux, Firefox, Safari iOS/macOS, and Android).
 */
export async function startLiveBarcodeScanner(
  options: StartLiveScannerOptions
): Promise<LiveBarcodeScannerHandle> {
  const {
    videoEl,
    onDetected,
    onReady,
    cooldownMs = 1800,
    intervalMs = 160,
    stopOnFirstScan = false,
  } = options;

  const stream = await openCameraStream();
  videoEl.srcObject = stream;
  videoEl.setAttribute('playsinline', 'true');
  videoEl.muted = true;
  await videoEl.play().catch(() => {
    // Some browsers auto-play automatically via muted + autoPlay attributes
  });

  const reader = createConfiguredReader();
  const nativeDetector = getNativeDetector();
  const engine: 'native+zxing' | 'zxing' = nativeDetector ? 'native+zxing' : 'zxing';

  const fullCanvas = document.createElement('canvas');
  const fullCtx = fullCanvas.getContext('2d', { willReadFrequently: true });
  const cropCanvas = document.createElement('canvas');
  const cropCtx = cropCanvas.getContext('2d', { willReadFrequently: true });

  let stopped = false;
  let scanning = false;
  let timerId = 0;
  let lastCode = '';
  let lastAt = 0;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timerId) window.clearTimeout(timerId);
    stream.getTracks().forEach((track) => track.stop());
    if (videoEl.srcObject === stream) {
      videoEl.srcObject = null;
    }
  };

  const emit = (rawCode: string) => {
    const code = rawCode.trim();
    if (!code || stopped) return;
    const now = Date.now();
    if (code === lastCode && now - lastAt < cooldownMs) return;
    lastCode = code;
    lastAt = now;
    onDetected(code);
    if (stopOnFirstScan) {
      stop();
    }
  };

  const scanTick = async () => {
    if (stopped) return;
    if (!scanning && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
      scanning = true;
      try {
        let hit: string | null = null;

        // Fast native hardware pass when browser supports BarcodeDetector
        if (nativeDetector) {
          try {
            const codes = await nativeDetector.detect(videoEl);
            const first = codes.find((c) => typeof c.rawValue === 'string' && c.rawValue.trim());
            if (first?.rawValue) hit = first.rawValue.trim();
          } catch {
            // Fall through to ZXing software decoder
          }
        }

        // Universal cross-browser ZXing software pass
        if (!hit && fullCtx) {
          const vw = videoEl.videoWidth;
          const vh = videoEl.videoHeight;
          const scale = Math.min(1, 960 / vw);
          fullCanvas.width = Math.max(1, Math.round(vw * scale));
          fullCanvas.height = Math.max(1, Math.round(vh * scale));
          fullCtx.drawImage(videoEl, 0, 0, fullCanvas.width, fullCanvas.height);

          hit = tryDecodeCanvas(reader, fullCanvas);

          // Second pass: zoomed center band for small / distant 1D barcodes
          if (!hit && cropCtx) {
            const sx = Math.round(vw * 0.1);
            const sy = Math.round(vh * 0.22);
            const sw = Math.round(vw * 0.8);
            const sh = Math.round(vh * 0.56);
            cropCanvas.width = Math.max(1, Math.min(960, sw));
            cropCanvas.height = Math.max(1, Math.round((cropCanvas.width * sh) / Math.max(1, sw)));
            cropCtx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, cropCanvas.width, cropCanvas.height);
            hit = tryDecodeCanvas(reader, cropCanvas);
          }
        }

        if (hit) emit(hit);
      } finally {
        scanning = false;
      }
    }

    if (!stopped) {
      timerId = window.setTimeout(() => {
        void scanTick();
      }, intervalMs);
    }
  };

  onReady?.(engine);
  timerId = window.setTimeout(() => {
    void scanTick();
  }, 120);

  return { stop, stream, engine };
}

/**
 * Decodes a barcode from an uploaded/captured image data URL locally (works offline).
 */
export async function decodeBarcodeFromDataUrl(dataUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = async () => {
      try {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1400 / Math.max(1, img.naturalWidth || 1));
        canvas.width = Math.max(1, Math.round((img.naturalWidth || 640) * scale));
        canvas.height = Math.max(1, Math.round((img.naturalHeight || 480) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const nativeDetector = getNativeDetector();
        if (nativeDetector) {
          try {
            const codes = await nativeDetector.detect(canvas);
            const first = codes.find((c) => typeof c.rawValue === 'string' && c.rawValue.trim());
            if (first?.rawValue) {
              resolve(first.rawValue.trim());
              return;
            }
          } catch {
            // Fall through to ZXing
          }
        }

        const reader = createConfiguredReader();
        resolve(tryDecodeCanvas(reader, canvas));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}
