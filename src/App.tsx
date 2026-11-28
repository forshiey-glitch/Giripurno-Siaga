import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { FirmsHotspotPanel } from './components/FirmsHotspotPanel';
import { ForecastStrip } from './components/ForecastStrip';
import { LandUseMapSection } from './components/LandUseMapSection';
import { PushAlertButton } from './components/PushAlertButton';
import { RiskWeatherCard } from './components/RiskWeatherCard';
import {
  GIRIPURNO_CONFIG,
  evaluateWildfireRisk,
  parseBmkgPayload,
  type FirmsApiResponse,
  type ParsedBmkgData,
} from './lib/wildfire';

export default function App() {
  const [bmkg, setBmkg] = useState<ParsedBmkgData | null>(null);
  const [bmkgLoading, setBmkgLoading] = useState(true);
  const [bmkgError, setBmkgError] = useState<string | null>(null);

  const [firms, setFirms] = useState<FirmsApiResponse | null>(null);
  const [firmsLoading, setFirmsLoading] = useState(true);

  const loadBmkg = useCallback(async () => {
    setBmkgLoading(true);
    setBmkgError(null);
    try {
      // Direct client-side fetch to BMKG public API on page load
      let response: Response;
      try {
        response = await fetch(GIRIPURNO_CONFIG.bmkgUrl, {
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
      } catch {
        // Fallback to server proxy if browser blocks cross-origin request
        response = await fetch('/api/bmkg');
        if (!response.ok) {
          throw new Error(`Gagal mengambil data BMKG (HTTP ${response.status}).`);
        }
      }

      const raw = await response.json();
      const parsed = parseBmkgPayload(raw);
      setBmkg(parsed);
    } catch (err) {
      setBmkgError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi BMKG.'
      );
    } finally {
      setBmkgLoading(false);
    }
  }, []);

  const loadFirms = useCallback(async () => {
    setFirmsLoading(true);
    try {
      const response = await fetch('/api/firms');
      const data = (await response.json()) as FirmsApiResponse;
      setFirms(data);
    } catch (err) {
      setFirms({
        configured: true,
        hotspots: [],
        checkedAt: new Date().toISOString(),
        bbox: GIRIPURNO_CONFIG.bbox,
        error: err instanceof Error ? err.message : 'Koneksi gagal.',
      });
    } finally {
      setFirmsLoading(false);
    }
  }, []);

  const handleRefreshAll = useCallback(() => {
    loadBmkg();
    loadFirms();
  }, [loadBmkg, loadFirms]);

  useEffect(() => {
    loadBmkg();
    loadFirms();
  }, [loadBmkg, loadFirms]);

  const risk = evaluateWildfireRisk(bmkg?.current ?? null, firms?.hotspots ?? []);

  return (
    <div className="min-h-dvh flex flex-col bg-[#F4F6F4] text-slate-900">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 sm:px-6 h-14">
          <a
            href="/"
            className="text-base sm:text-lg font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            Siaga Karhutla Giripurno
          </a>

          <nav
            aria-label="Navigasi bagian"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a href="#cuaca" className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
              Cuaca Terkini
            </a>
            <a href="#titik-panas" className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
              Titik Panas
            </a>
            <a href="#peta-lahan" className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
              Peta Lahan
            </a>
            <a href="#prakiraan" className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
              Prakiraan
            </a>
          </nav>

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={bmkgLoading || firmsLoading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${bmkgLoading || firmsLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Perbarui</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-5 sm:py-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Column: Risk Weather Card + Push Notification CTA */}
          <div id="cuaca" className="lg:col-span-7 space-y-4">
            <RiskWeatherCard
              bmkg={bmkg}
              risk={risk}
              loading={bmkgLoading}
              error={bmkgError}
              onRetry={loadBmkg}
            />

            <PushAlertButton />
          </div>

          {/* Secondary Column: FIRMS Monitor + Alert Threshold Guide */}
          <div className="lg:col-span-5 space-y-6">
            <div id="titik-panas">
              <FirmsHotspotPanel
                firms={firms}
                loading={firmsLoading}
                onRefresh={loadFirms}
              />
            </div>

            <section
              id="ambang-batas"
              aria-label="Kriteria Peringatan Otomatis"
              className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3"
            >
              <h3 className="text-base font-bold tracking-tight text-slate-900">
                Ambang Peringatan Otomatis
              </h3>
              <dl className="divide-y divide-slate-100 text-sm">
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">Waspada Kebakaran Hutan</dt>
                  <dd className="font-mono font-semibold text-slate-900 text-right tabular-nums">
                    Suhu &gt; 35°C &amp; RH &lt; 40%
                  </dd>
                </div>
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">Titik Panas Terdeteksi</dt>
                  <dd className="font-mono font-semibold text-slate-900 text-right tabular-nums">
                    FIRMS Confidence ≥ Nominal
                  </dd>
                </div>
                <div className="pt-2.5 flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">Koordinat Wilayah</dt>
                  <dd className="font-mono text-xs text-slate-700 text-right tabular-nums">
                    -7.85, 112.52 (Bumiaji)
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </div>

        {/* Interactive Satellite Map + Land Use Pie Chart */}
        <LandUseMapSection />

        {/* 24-Hour 3-Hour Interval Forecast Strip */}
        {bmkg && (
          <div id="prakiraan">
            <ForecastStrip slots={bmkg.upcoming} />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white/70 mt-8">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>Sumber data: BMKG &amp; NASA FIRMS</p>
          <p className="font-mono tabular-nums">
            Desa Giripurno · ADM4 35.79.02.2007 · Kota Batu
          </p>
        </div>
      </footer>
    </div>
  );
}
