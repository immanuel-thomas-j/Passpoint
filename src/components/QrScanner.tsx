import React, { useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';
import { Camera, CameraOff, RefreshCw } from 'lucide-react';

interface QrScannerProps {
  onScan: (text: string) => void;
  active: boolean;
  onToggle: (active: boolean) => void;
}

export const QrScanner: React.FC<QrScannerProps> = ({ onScan, active, onToggle }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const lastScannedRef = useRef<{ text: string; time: number }>({ text: '', time: 0 });
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  useEffect(() => {
    if (!active) {
      controlsRef.current?.stop();
      controlsRef.current = null;
      return;
    }

    let cancelled = false;
    const reader = new BrowserQRCodeReader();

    (async () => {
      try {
        setError(null);
        if (!window.isSecureContext || !navigator.mediaDevices?.enumerateDevices) {
          setError(
            'Mobile browsers require HTTPS for camera access. Use your HTTPS URL (Cloudflare Pages / tunnel) or enter the Pass Code manually.'
          );
          return;
        }
        const videoDevices = await BrowserQRCodeReader.listVideoInputDevices();
        if (cancelled) return;
        setDevices(videoDevices);
        const deviceId = selectedDeviceId || videoDevices[0]?.deviceId;
        if (!deviceId) {
          setError('No camera device detected. Use the manual pass code input on the right.');
          return;
        }
        if (!videoRef.current) return;

        const controls = await reader.decodeFromVideoDevice(
          deviceId,
          videoRef.current,
          (result) => {
            if (!result) return;
            const text = result.getText();
            const now = Date.now();
            if (text === lastScannedRef.current.text && now - lastScannedRef.current.time < 2200) {
              return;
            }
            lastScannedRef.current = { text, time: now };
            onScan(text);
          }
        );
        if (cancelled) {
          controls.stop();
        } else {
          controlsRef.current = controls;
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Camera permission denied or unavailable. Use manual check-in.'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, [active, selectedDeviceId, onScan]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <span
            className={`h-2 w-2 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-300'}`}
          />
          {active ? 'Camera Active' : 'QR Camera Scanner'}
        </div>
        <div className="flex items-center gap-2">
          {devices.length > 1 && active && (
            <select
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="rounded-full border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-[#273059]"
            >
              {devices.map((d, i) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Camera ${i + 1}`}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onToggle(!active)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              active
                ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                : 'bg-[#273059] text-white hover:bg-[#1e2547]'
            }`}
          >
            {active ? (
              <>
                <CameraOff className="h-3.5 w-3.5" /> Stop Camera
              </>
            ) : (
              <>
                <Camera className="h-3.5 w-3.5" /> Start Camera
              </>
            )}
          </button>
        </div>
      </div>

      <div className="relative flex aspect-video max-h-72 w-full items-center justify-center bg-[#f3f5fb]">
        <video
          ref={videoRef}
          className={`h-full w-full object-cover ${active ? 'block' : 'hidden'}`}
          muted
          playsInline
        />
        {active && !error && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-44 w-44 rounded-2xl border-2 border-white shadow-[0_0_0_9999px_rgba(30,37,71,0.45)]" />
          </div>
        )}
        {!active && !error && (
          <div className="flex flex-col items-center gap-2 p-6 text-center">
            <div className="rounded-2xl bg-white p-3.5 text-[#273059] shadow-xs ring-1 ring-slate-200">
              <Camera className="h-7 w-7" />
            </div>
            <p className="text-sm font-semibold text-slate-900">Camera Ready</p>
            <p className="max-w-xs text-xs text-slate-500">
              Click <span className="font-semibold text-slate-800">Start Camera</span> to scan
              student QR passes, or use manual entry.
            </p>
          </div>
        )}
        {error && (
          <div className="flex flex-col items-center gap-2 p-6 text-center text-amber-800">
            <RefreshCw className="h-6 w-6 text-amber-600" />
            <p className="max-w-sm text-xs font-medium">{error}</p>
          </div>
        )}
      </div>
    </div>
  );
};
