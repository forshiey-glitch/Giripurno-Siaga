import type { BmkgWeatherSlot } from '../lib/wildfire';

interface ForecastStripProps {
  slots: BmkgWeatherSlot[];
}

function formatSlotHour(localDatetime: string): string {
  const parts = localDatetime.split(' ');
  if (parts.length !== 2) return localDatetime;
  return `${parts[1].slice(0, 5)} WIB`;
}

function formatSlotDay(localDatetime: string): string {
  const parts = localDatetime.split(' ');
  if (parts.length !== 2) return '';
  const [, month, day] = parts[0].split('-');
  return `${day}/${month}`;
}

export function ForecastStrip({ slots }: ForecastStripProps) {
  if (slots.length === 0) return null;

  return (
    <section
      aria-label="Prakiraan Cuaca Per 3 Jam BMKG"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
          Prakiraan 24 Jam (Per 3 Jam)
        </h3>
        <span className="text-xs text-slate-500 font-mono">ADM4 35.79.02.2007</span>
      </div>

      <div className="mt-4 flex gap-3 overflow-x-auto pb-2 snap-x">
        {slots.map((slot) => {
          const isHighRiskSlot = slot.t > 35 && slot.hu < 40;
          return (
            <div
              key={slot.datetime}
              className={`min-w-[132px] shrink-0 snap-start rounded-xl border p-3.5 ${
                isHighRiskSlot
                  ? 'border-red-300 bg-red-50'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {formatSlotHour(slot.local_datetime)}
              </div>
              <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                {formatSlotDay(slot.local_datetime)}
              </div>
              <div className="mt-2.5 font-mono text-xl font-bold text-slate-950 tabular-nums">
                {slot.t}°C
              </div>
              <div className="mt-1 text-xs font-mono text-slate-700 tabular-nums">
                RH {slot.hu}% · {slot.ws} km/j
              </div>
              <div className="mt-1.5 text-xs text-slate-600 truncate" title={slot.weather_desc}>
                {slot.weather_desc}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
