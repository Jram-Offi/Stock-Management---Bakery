import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Keyboard,
  RefreshCw,
  ScanLine,
  X,
  Zap,
  AlertCircle,
} from 'lucide-react';
import { Product, QuickMode } from '../types/stock';

interface BarcodeScannerModalProps {
  products: Product[];
  onClose: () => void;
  onDetected: (product: Product, action: QuickMode) => void;
}

type FacingMode = 'environment' | 'user';

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
}

type BarcodeDetectorCtorType = new (opts?: {
  formats: string[];
}) => BarcodeDetectorInstance;

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  products,
  onClose,
  onDetected,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [actionMode, setActionMode] = useState<QuickMode>('OUT');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [detectorSupported, setDetectorSupported] = useState<boolean>(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [notFoundMsg, setNotFoundMsg] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<FacingMode>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [streamVersion, setStreamVersion] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const hasDetectedRef = useRef(false);
  const isMountedRef = useRef(true);

  // Keep latest props/state for the animation-frame detector callback
  const productsRef = useRef(products);
  const actionModeRef = useRef(actionMode);
  const onDetectedRef = useRef(onDetected);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  useEffect(() => {
    actionModeRef.current = actionMode;
  }, [actionMode]);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    setVideoReady(false);
    setCameraStarting(false);
    setCameraActive(false);
  };

  useEffect(() => {
    isMountedRef.current = true;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      isMountedRef.current = false;
      window.removeEventListener('keydown', onKeyDown);
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLookup = (rawCode: string, fromCamera = false) => {
    const clean = rawCode.trim().toLowerCase();
    if (!clean) return;
    const match = productsRef.current.find(
      (p) => p.barcode.toLowerCase() === clean || p.sku.toLowerCase() === clean
    );
    if (match) {
      if (fromCamera) {
        hasDetectedRef.current = true;
      }
      stopCamera();
      onDetectedRef.current(match, actionModeRef.current);
    } else if (!fromCamera) {
      setNotFoundMsg(`No product found for code "${rawCode.trim()}"`);
    } else {
      setNotFoundMsg(`Scanned "${rawCode.trim()}" — not found in items`);
    }
  };

  const getFriendlyCameraError = (err: unknown): string => {
    const name =
      err && typeof err === 'object' && 'name' in err
        ? String((err as { name: unknown }).name)
        : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return 'Camera permission blocked. Allow camera access in browser settings, then try again.';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'No camera detected on this device. Use USB/Bluetooth Barcode Gun or Quick Demo Scan.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'Camera is busy or used by another app (Zoom/Meet/Camera). Close it and retry.';
    }
    return 'Could not access camera. Allow permission or use Barcode Gun / Quick Scan on the right.';
  };

  const startCamera = async (desiredFacing: FacingMode = facingMode) => {
    setCameraError(null);
    setNotFoundMsg(null);
    hasDetectedRef.current = false;

    const isLocalHost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!window.isSecureContext && !isLocalHost) {
      setCameraError(
        'Mobile browsers block camera on HTTP IP links. Open via HTTPS (or localhost) to use camera scanning.'
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera access is not supported in this browser. Use USB/Bluetooth gun or type SKU.'
      );
      return;
    }

    // Stop any previous stream cleanly before starting a new one
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    setCameraStarting(true);
    setVideoReady(false);

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: desiredFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch (firstErr) {
        const firstName =
          firstErr && typeof firstErr === 'object' && 'name' in firstErr
            ? String((firstErr as { name: unknown }).name)
            : '';
        // Do not retry if user explicitly denied permission or camera is busy
        if (
          firstName === 'NotAllowedError' ||
          firstName === 'PermissionDeniedError' ||
          firstName === 'NotReadableError'
        ) {
          throw firstErr;
        }
        // Fallback for webcams/tablets that reject ideal constraints
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      setFacingMode(desiredFacing);
      setCameraActive(true);
      setStreamVersion((v) => v + 1);

      // Detect if device has more than 1 camera (rear + front)
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        if (isMountedRef.current) {
          setHasMultipleCameras(videoInputs.length > 1);
        }
      } catch {
        // ignore enumerate error
      }
    } catch (err) {
      if (isMountedRef.current) {
        setCameraStarting(false);
        setCameraActive(false);
        setCameraError(getFriendlyCameraError(err));
      }
    }
  };

  // Attach MediaStream & start BarcodeDetector ONLY AFTER <video> is mounted
  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;

    const videoEl = videoRef.current;
    const stream = streamRef.current;
    let cancelled = false;

    videoEl.srcObject = stream;
    videoEl.muted = true;
    videoEl.setAttribute('playsinline', 'true');

    const handleReady = () => {
      if (cancelled) return;
      setVideoReady(true);
      setCameraStarting(false);
    };

    videoEl.addEventListener('loadeddata', handleReady);
    videoEl.addEventListener('playing', handleReady);

    videoEl
      .play()
      .then(() => {
        if (!cancelled && videoEl.readyState >= 2) {
          handleReady();
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCameraStarting(false);
          setCameraError(
            'Browser paused video autoplay. Tap Stop and Open Camera Scanner again.'
          );
        }
      });

    const BarcodeDetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorCtorType }
    ).BarcodeDetector;

    if (!BarcodeDetectorCtor) {
      setDetectorSupported(false);
    } else {
      setDetectorSupported(true);
      let detector: BarcodeDetectorInstance | null = null;
      try {
        detector = new BarcodeDetectorCtor({
          formats: [
            'ean_13',
            'ean_8',
            'code_128',
            'code_39',
            'qr_code',
            'upc_a',
            'upc_e',
          ],
        });
      } catch {
        setDetectorSupported(false);
      }

      if (detector) {
        let lastScanTime = 0;
        const scanFrame = async (timestamp: number) => {
          if (cancelled || hasDetectedRef.current || !streamRef.current || !videoRef.current) {
            return;
          }
          if (
            videoRef.current.readyState >= 2 &&
            timestamp - lastScanTime > 180
          ) {
            lastScanTime = timestamp;
            try {
              const codes = await detector!.detect(videoRef.current);
              if (!cancelled && codes.length > 0 && codes[0].rawValue) {
                handleLookup(codes[0].rawValue, true);
                return;
              }
            } catch {
              // ignore single-frame decode errors
            }
          }
          if (!cancelled && streamRef.current) {
            rafRef.current = requestAnimationFrame(scanFrame);
          }
        };
        rafRef.current = requestAnimationFrame(scanFrame);
      }
    }

    return () => {
      cancelled = true;
      videoEl.removeEventListener('loadeddata', handleReady);
      videoEl.removeEventListener('playing', handleReady);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraActive, streamVersion]);

  const handleFlipCamera = () => {
    const nextFacing: FacingMode = facingMode === 'environment' ? 'user' : 'environment';
    startCamera(nextFacing);
  };

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl lg:max-w-4xl w-full p-4 sm:p-7 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl flex flex-col gap-4 sm:gap-5 md:min-h-[520px] max-h-[94dvh] overflow-y-auto animate-pop-success"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-[#5A5CE6] flex items-center justify-center">
              <ScanLine className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900 leading-tight">
                Barcode &amp; SKU Scanner
              </h3>
              <p className="text-xs text-slate-500">
                Scan via tablet camera, USB/Bluetooth gun, or tap quick demo item
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tablet Split Layout: LEFT = Camera Scanner, RIGHT = Mode Options + Manual Input + Quick Scan */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-stretch">
          {/* LEFT SIDE: Camera Scanner */}
          <div className="md:col-span-5 flex flex-col">
            <div className="flex-1 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/90 p-3.5 sm:p-5 flex flex-col items-center justify-center text-center gap-3.5 min-h-[220px] md:min-h-[380px]">
              {cameraActive ? (
                <div className="w-full h-full flex flex-col justify-between gap-3">
                  <div className="relative flex-1 min-h-[240px] sm:min-h-[280px] overflow-hidden rounded-2xl bg-slate-900">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`w-full h-full min-h-[240px] sm:min-h-[280px] object-cover transition-opacity duration-200 ${
                        videoReady ? 'opacity-100' : 'opacity-0'
                      }`}
                    />

                    {/* Loading Overlay before first camera frame arrives */}
                    {(!videoReady || cameraStarting) && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90 bg-slate-900">
                        <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
                        <p className="text-xs font-bold">Starting camera...</p>
                      </div>
                    )}

                    {/* Viewfinder Brackets + Scan Beam */}
                    {videoReady && (
                      <>
                        <div className="pointer-events-none absolute inset-6 sm:inset-8">
                          <span className="absolute top-0 left-0 w-5 h-5 border-t-[3px] border-l-[3px] border-emerald-400 rounded-tl-md" />
                          <span className="absolute top-0 right-0 w-5 h-5 border-t-[3px] border-r-[3px] border-emerald-400 rounded-tr-md" />
                          <span className="absolute bottom-0 left-0 w-5 h-5 border-b-[3px] border-l-[3px] border-emerald-400 rounded-bl-md" />
                          <span className="absolute bottom-0 right-0 w-5 h-5 border-b-[3px] border-r-[3px] border-emerald-400 rounded-br-md" />
                        </div>
                        <span className="pointer-events-none absolute inset-x-6 h-[2px] bg-emerald-400 shadow-[0_0_12px_#34d399] animate-scan-beam" />

                        <span
                          className={`absolute top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full text-[10px] font-extrabold whitespace-nowrap shadow ${
                            detectorSupported
                              ? 'bg-emerald-600/90 text-white'
                              : 'bg-amber-500/95 text-slate-950'
                          }`}
                        >
                          {detectorSupported
                            ? 'Live • Point at barcode'
                            : 'Live preview • Manual SKU needed'}
                        </span>
                      </>
                    )}
                  </div>

                  {!detectorSupported && videoReady && (
                    <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-left text-[11px] font-semibold text-amber-900">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        Auto barcode detect isn&apos;t built into this browser. Use Android Chrome, a USB scanner gun, or type the SKU on the right.
                      </span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    {hasMultipleCameras && (
                      <button
                        type="button"
                        onClick={handleFlipCamera}
                        className="px-3.5 py-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                        title="Switch Front / Rear Camera"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Flip
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="flex-1 py-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold hover:bg-rose-100 cursor-pointer"
                    >
                      Stop Camera
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Viewfinder Camera Icon Box */}
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-white border border-indigo-100 shadow-sm flex items-center justify-center overflow-hidden">
                    <span className="absolute top-2.5 left-2.5 w-3.5 h-3.5 border-t-2 border-l-2 border-[#5A5CE6] rounded-tl" />
                    <span className="absolute top-2.5 right-2.5 w-3.5 h-3.5 border-t-2 border-r-2 border-[#5A5CE6] rounded-tr" />
                    <span className="absolute bottom-2.5 left-2.5 w-3.5 h-3.5 border-b-2 border-l-2 border-[#5A5CE6] rounded-bl" />
                    <span className="absolute bottom-2.5 right-2.5 w-3.5 h-3.5 border-b-2 border-r-2 border-[#5A5CE6] rounded-br" />
                    <Camera className="w-10 h-10 sm:w-11 sm:h-11 text-[#5A5CE6]" />
                    <span className="absolute inset-x-3 h-[2px] bg-[#5A5CE6] shadow-[0_0_8px_#6366f1] animate-scan-beam" />
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-sm sm:text-base font-extrabold text-slate-800">
                      Camera Barcode Scanner
                    </p>
                    <p className="text-xs sm:text-sm text-slate-500 max-w-[240px] mx-auto">
                      Point your tablet or mobile rear camera at any item barcode
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => startCamera()}
                    disabled={cameraStarting}
                    className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-br from-[#6568F2] to-[#4A47D5] text-white text-sm font-extrabold shadow-[0_3px_0_#3730A3] hover:brightness-105 active:translate-y-0.5 disabled:opacity-60 transition cursor-pointer flex items-center justify-center gap-2"
                  >
                    {cameraStarting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Opening Camera...</span>
                      </>
                    ) : (
                      <span>Open Camera Scanner</span>
                    )}
                  </button>
                </>
              )}
              {cameraError && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 font-semibold leading-snug">
                  {cameraError}
                </p>
              )}
            </div>
          </div>

          {/* RIGHT SIDE: Mode Options, Gun/Manual Input, & Quick Demo Scan */}
          <div className="md:col-span-7 flex flex-col justify-between gap-4 sm:gap-5">
            {/* 1. Action Mode Options */}
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                1. Choose Action
              </p>
              <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => setActionMode('OUT')}
                  className={`py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer ${
                    actionMode === 'OUT'
                      ? 'bg-[#DE5260] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Stock OUT (-)
                </button>
                <button
                  type="button"
                  onClick={() => setActionMode('PRODUCTION')}
                  className={`py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer ${
                    actionMode === 'PRODUCTION'
                      ? 'bg-[#279970] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Made Today (+)
                </button>
                <button
                  type="button"
                  onClick={() => setActionMode('IN')}
                  className={`py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer ${
                    actionMode === 'IN'
                      ? 'bg-[#5A5CE6] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Purchase (+)
                </button>
              </div>
            </div>

            {/* 2. External Gun / Manual Entry */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLookup(codeInput);
              }}
              className="space-y-1.5"
            >
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                <Keyboard className="w-4 h-4 text-[#5A5CE6]" />
                2. External USB/Bluetooth Barcode Gun or Type SKU
              </label>
              <div className="flex gap-2">
                <input
                  autoFocus
                  type="text"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value);
                    setNotFoundMsg(null);
                  }}
                  placeholder="Scan barcode or type SKU (e.g. SW-101)"
                  className="flex-1 h-11 px-3.5 rounded-xl border-2 border-slate-200 text-sm font-medium focus:border-[#5A5CE6] outline-none min-w-0"
                />
                <button
                  type="submit"
                  className="h-11 px-5 rounded-xl bg-slate-900 text-white text-xs font-extrabold hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  Find
                </button>
              </div>
              {notFoundMsg && <p className="text-xs font-semibold text-rose-600">{notFoundMsg}</p>}
            </form>

            {/* 3. Quick Demo Scan Grid */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5 flex-1 flex flex-col justify-end">
              <p className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                3. Quick Demo Scan (Tap to test without physical barcode)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {products.slice(0, 6).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      stopCamera();
                      onDetected(p, actionMode);
                    }}
                    className="p-3 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-left transition cursor-pointer flex items-center gap-2.5 min-w-0"
                  >
                    {p.image && (
                      <img
                        src={p.image}
                        alt={p.name}
                        className="w-10 h-10 rounded-lg object-cover shrink-0 border border-white shadow-sm"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{p.name}</p>
                      <p className="text-[11px] font-semibold text-slate-400">
                        {p.sku} • {p.barcode}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
