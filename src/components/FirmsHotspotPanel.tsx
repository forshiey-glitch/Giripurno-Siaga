import { Flame, MapPin, RefreshCw, Satellite } from 'lucide-react';
import type { FirmsApiResponse } from '../lib/wildfire';

interface FirmsHotspotPanelProps {
  firms: FirmsApiResponse | null;
  loading: boolean;
  onRefresh: () => void;
}

function formatAcqTime(dateStr: string, timeStr: string): string {
  const padded = timeStr.padStart(4, '0');
  const hh = padded.slice(0, 2);
  const mm = padded.slice(2, 4);
  return `${dateStr} · ${hh}:${mm} UTC`;
}

export function FirmsHotspotPanel({ firms, loading, onRefresh }: FirmsHotspotPanelProps) {
  const hotspots = firms?.hotspots ?? [];

  return (
    <section
      aria-label="Pemantauan Titik Panas Satelit NASA FIRMS"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-slate-900">
            <Satellite className="h-5 w-5 shrink-0 text-slate-700" aria-hidden="true" />
            <h3 className="text-base sm:text-lg font-bold tracking-tight">
              Pemantauan Titik Panas (NASA FIRMS)
            </h3>
          </div>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Area pantau: 112.45,-7.92,112.60,-7.78 · Sensor VIIRS SNPP NRT
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Muat ulang data titik panas NASA FIRMS"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 pt-4 border-t border-slate-100">
        {loading && !firms ? (
          <div className="animate-pulse space-y-2.5">
            <div className="h-4 w-3/4 rounded bg-slate-200" />
            <div className="h-4 w-1/2 rounded bg-slate-100" />
          </div>
        ) : firms?.error ? (
          <p className="text-sm text-red-700 leading-relaxed">
            Gagal memeriksa satelit NASA FIRMS: {firms.error}
          </p>
        ) : hotspots.length === 0 ? (
          <div className="space-y-2">
            <p className="text-sm sm:text-base font-medium text-slate-800 leading-relaxed">
              Dalam 24 jam terakhir, tidak ada titik panas terdeteksi di sekitar Giripurno
            </p>
            {firms && !firms.configured && (
              <p className="text-xs text-amber-700 leading-relaxed">
                Catatan konfigurasi: <code className="font-mono">NASA_FIRMS_MAP_KEY</code> belum diatur di environment server, sehingga pemindaian satelit langsung akan aktif setelah kunci diisi.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-semibold text-red-700">
              Terdeteksi {hotspots.length} titik panas (confidence ≥ nominal) di sekitar Giripurno / Bumiaji:
            </p>
            <div className="divide-y divide-slate-100 border border-red-200 rounded-xl overflow-hidden">
              {hotspots.map((spot, index) => (
                <div
                  key={`${spot.latitude}-${spot.longitude}-${spot.acq_date}-${spot.acq_time}-${index}`}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-red-50/50 px-4 py-3 text-sm"
                >
                  <div className="flex items-start gap-2.5">
                    <Flame className="h-4 w-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <div className="font-mono font-semibold text-slate-900 tabular-nums">
                        {spot.latitude.toFixed(4)}, {spot.longitude.toFixed(4)}
                      </div>
                      <div className="text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                        {formatAcqTime(spot.acq_date, spot.acq_time)} · {spot.satellite} · Confidence {spot.confidence}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:text-right font-mono text-xs text-slate-700 tabular-nums pl-6 sm:pl-0">
                    <span>FRP {spot.frp} MW</span>
                    <a
                      href={`https://maps.google.com/?q=${spot.latitude},${spot.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-sans font-semibold text-red-700 hover:underline"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Peta</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
