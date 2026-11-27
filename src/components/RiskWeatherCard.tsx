import { AlertTriangle, Droplets, Flame, ShieldCheck, Thermometer, Wind } from 'lucide-react';
import type { ParsedBmkgData, RiskAssessment } from '../lib/wildfire';

interface RiskWeatherCardProps {
  bmkg: ParsedBmkgData | null;
  risk: RiskAssessment;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

const RISK_THEME = {
  hijau: {
    container: 'bg-[#115E3B] text-white border-[#0B462B]',
    divider: 'border-white/15',
    subtext: 'text-emerald-100',
    metricSurface: 'bg-black/15 border-white/10',
    Icon: ShieldCheck,
  },
  kuning: {
    container: 'bg-[#F59E0B] text-slate-950 border-[#D97706]',
    divider: 'border-slate-950/15',
    subtext: 'text-slate-900',
    metricSurface: 'bg-white/35 border-slate-950/10',
    Icon: AlertTriangle,
  },
  merah: {
    container: 'bg-[#B91C1C] text-white border-[#991B1B]',
    divider: 'border-white/20',
    subtext: 'text-red-100',
    metricSurface: 'bg-black/20 border-white/15',
    Icon: Flame,
  },
} as const;

function formatLocalTime(localDatetime: string): string {
  // Expected format: "2026-11-27 19:00:00"
  const parts = localDatetime.split(' ');
  if (parts.length !== 2) return localDatetime;
  const [datePart, timePart] = parts;
  const [year, month, day] = datePart.split('-');
  const hhmm = timePart.slice(0, 5);
  return `${day}/${month}/${year} · ${hhmm} WIB`;
}

export function RiskWeatherCard({
  bmkg,
  risk,
  loading,
  error,
  onRetry,
}: RiskWeatherCardProps) {
  const theme = RISK_THEME[risk.level];
  const StatusIcon = theme.Icon;

  if (loading && !bmkg) {
    return (
      <section
        aria-label="Status Cuaca dan Risiko Kebakaran"
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm"
      >
        <div className="animate-pulse space-y-5">
          <div className="h-5 w-48 rounded bg-slate-200" />
          <div className="h-10 w-64 rounded bg-slate-200" />
          <div className="grid grid-cols-3 gap-3">
            <div className="h-24 rounded-xl bg-slate-100" />
            <div className="h-24 rounded-xl bg-slate-100" />
            <div className="h-24 rounded-xl bg-slate-100" />
          </div>
          <div className="h-12 w-full rounded bg-slate-100" />
        </div>
      </section>
    );
  }

  if (error && !bmkg) {
    return (
      <section
        aria-label="Gagal Memuat Cuaca"
        className="rounded-2xl border border-red-200 bg-white p-6 text-slate-900 shadow-sm"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-6 w-6 shrink-0 text-red-600 mt-0.5" />
          <div className="space-y-3">
            <h2 className="text-lg font-bold">Gagal Mengambil Data Cuaca BMKG</h2>
            <p className="text-sm text-slate-600">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Coba Muat Ulang
            </button>
          </div>
        </div>
      </section>
    );
  }

  const current = bmkg?.current;

  return (
    <section
      aria-label="Dashboard Peringatan Cuaca Desa Giripurno"
      className={`rounded-2xl border p-5 sm:p-7 transition-colors duration-200 ${theme.container}`}
    >
      {/* Location & Risk Status Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <p className={`text-xs sm:text-sm font-medium ${theme.subtext}`}>
            Desa Giripurno · Kec. Bumiaji, Kota Batu
          </p>
          <div className="flex items-center gap-2.5">
            <StatusIcon className="h-6 w-6 sm:h-7 sm:w-7 shrink-0" aria-hidden="true" />
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-balance">
              {risk.label}
            </h2>
          </div>
        </div>

        {current && (
          <div className={`text-xs font-mono tabular-nums sm:text-right ${theme.subtext}`}>
            <div>{current.weather_desc}</div>
            <div className="mt-0.5 opacity-90">{formatLocalTime(current.local_datetime)}</div>
          </div>
        )}
      </div>

      {/* Primary 3 Metrics: Temperature, Humidity, Wind Speed */}
      <div className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className={`rounded-xl border p-3.5 sm:p-4 ${theme.metricSurface}`}>
          <div className={`flex items-center gap-1.5 text-xs font-medium ${theme.subtext}`}>
            <Thermometer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Suhu</span>
          </div>
          <div className="mt-2 font-mono text-2xl sm:text-4xl font-bold tracking-tight tabular-nums">
            {current ? `${current.t}°C` : '—'}
          </div>
        </div>

        <div className={`rounded-xl border p-3.5 sm:p-4 ${theme.metricSurface}`}>
          <div className={`flex items-center gap-1.5 text-xs font-medium ${theme.subtext}`}>
            <Droplets className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Kelembaban</span>
          </div>
          <div className="mt-2 font-mono text-2xl sm:text-4xl font-bold tracking-tight tabular-nums">
            {current ? `${current.hu}%` : '—'}
          </div>
        </div>

        <div className={`rounded-xl border p-3.5 sm:p-4 ${theme.metricSurface}`}>
          <div className={`flex items-center gap-1.5 text-xs font-medium ${theme.subtext}`}>
            <Wind className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Angin</span>
          </div>
          <div className="mt-2 font-mono text-2xl sm:text-4xl font-bold tracking-tight tabular-nums">
            {current ? current.ws : '—'}
            <span className="ml-1 text-xs sm:text-sm font-sans font-semibold">km/j</span>
          </div>
          {current?.wd && (
            <div className={`mt-0.5 text-[11px] font-mono ${theme.subtext}`}>
              Arah {current.wd}
            </div>
          )}
        </div>
      </div>

      {/* Risk Explanation & Resident Guidance */}
      <div className={`mt-5 pt-4 border-t ${theme.divider} space-y-1.5`}>
        <p className="text-sm sm:text-base font-semibold">{risk.headline}</p>
        <p className={`text-sm leading-relaxed ${theme.subtext}`}>{risk.summary}</p>
        {risk.reasons.length > 0 && (
          <p className={`text-xs font-mono pt-1 ${theme.subtext}`}>
            {risk.reasons.join(' ')}
          </p>
        )}
      </div>
    </section>
  );
}
