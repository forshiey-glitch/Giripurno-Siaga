'use client';

import dynamic from 'next/dynamic';
import { Layers, MapPin } from 'lucide-react';
import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { LAND_USE_DATA } from './GiripurnoLeafletMap';

const GiripurnoLeafletMap = dynamic(() => import('./GiripurnoLeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs text-slate-500">
      Memuat peta satelit Desa Giripurno...
    </div>
  ),
});

export function LandUseMapSection() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [basemap, setBasemap] = useState<'satellite' | 'osm'>('satellite');

  const activeZone = activeIndex !== null ? LAND_USE_DATA[activeIndex] ?? null : null;

  return (
    <section
      id="peta-lahan"
      aria-label="Peta Satelit Interaktif dan Komposisi Lahan Desa Giripurno"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-slate-900">
            <MapPin className="h-5 w-5 shrink-0 text-slate-700" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold tracking-tight">
              Peta Satelit &amp; Tutupan Lahan Desa Giripurno
            </h2>
          </div>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Pusat koordinat: -7.8643719, 112.55902414 · Arahkan kursor atau ketuk diagram untuk sorot area
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 self-start">
          <button
            type="button"
            onClick={() => setBasemap('satellite')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
              basemap === 'satellite'
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Satelit</span>
          </button>
          <button
            type="button"
            onClick={() => setBasemap('osm')}
            className={`inline-flex min-h-[36px] items-center rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
              basemap === 'osm'
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <span>Peta Jalan</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="relative z-0 h-[320px] sm:h-[380px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <GiripurnoLeafletMap
              activeIndex={activeIndex}
              basemap={basemap}
            />
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Peta Satelit Interaktif: Bandingkan kondisi lahan dengan diagram komposisi di samping.
          </p>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={LAND_USE_DATA}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={88}
                  paddingAngle={2}
                  onMouseEnter={(_, index) => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onClick={(_, index) =>
                    setActiveIndex((prev) => (prev === index ? null : index))
                  }
                >
                  {LAND_USE_DATA.map((entry, index) => {
                    const isActive = activeIndex === index;
                    return (
                      <Cell
                        key={entry.id}
                        fill={entry.color}
                        stroke={isActive ? '#0f172a' : '#ffffff'}
                        strokeWidth={isActive ? 2.5 : 1.5}
                        className="cursor-pointer outline-none"
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Proporsi']}
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#e2e8f0',
                    fontSize: '0.75rem',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
            {LAND_USE_DATA.map((zone, index) => {
              const isActive = activeIndex === index;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onClick={() =>
                    setActiveIndex((prev) => (prev === index ? null : index))
                  }
                  className={`w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left text-sm transition-colors cursor-pointer ${
                    isActive ? 'bg-slate-100' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-sm border border-black/10"
                      style={{ backgroundColor: zone.color }}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-slate-800 truncate">{zone.name}</span>
                  </span>
                  <span className="font-mono font-bold text-slate-950 tabular-nums shrink-0">
                    {zone.value}%
                  </span>
                </button>
              );
            })}
          </div>

          {activeZone && (
            <p className="text-xs text-slate-700 leading-relaxed px-1" role="status">
              {activeZone.description}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
