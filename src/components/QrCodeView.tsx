import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer } from 'lucide-react';

interface QrCodeViewProps {
  value: string;
  size?: number;
  label?: string;
  studentName?: string;
  workshopTitle?: string;
  showActions?: boolean;
}

export const QrCodeView: React.FC<QrCodeViewProps> = ({
  value,
  size = 200,
  label,
  studentName,
  workshopTitle,
  showActions = false,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${label || 'passpoint-qr'}.png`;
    a.click();
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`QR code for ${label || value}`}
            width={size}
            height={size}
            className="block rounded"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="animate-pulse rounded bg-slate-100"
          />
        )}
      </div>

      {(label || studentName || workshopTitle) && (
        <div className="text-center">
          {label && (
            <p className="font-mono text-sm font-bold tracking-wider text-slate-900">
              {label}
            </p>
          )}
          {studentName && <p className="text-sm font-medium text-slate-700">{studentName}</p>}
          {workshopTitle && <p className="text-xs text-slate-500">{workshopTitle}</p>}
        </div>
      )}

      {showActions && dataUrl && (
        <div className="no-print flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download PNG
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#273059] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#1e2547]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Pass
          </button>
        </div>
      )}
    </div>
  );
};
