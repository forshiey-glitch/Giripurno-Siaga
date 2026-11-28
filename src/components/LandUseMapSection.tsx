import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Layers, MapPin } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

export interface LandUseZone {
  id: string;
  name: string;
  value: number;
  color: string;
  colorLabel: string;
  description: string;
  center: [number, number];
}

export const GIRIPURNO_CENTER: [number, number] = [-7.8643719, 112.55902414];

export const LAND_USE_DATA: LandUseZone[] = [
  {
    id: 'pemukiman',
    name: 'Pemukiman',
    value: 5,
    color: '#6B7280',
    colorLabel: 'Abu-abu',
    description:
      'Area Pemukiman (Abu-abu) terpusat di sepanjang koridor tengah dan sisi Timur Desa Giripurno.',
    center: [-7.864, 112.561],
  },
  {
    id: 'hutan-rimbun',
    name: 'Hutan Rimbun',
    value: 40,
    color: '#14532D',
    colorLabel: 'Hijau Tua',
    description:
      'Area Hutan Rimbun (Hijau) mendominasi sisi Barat dan Selatan desa.',
    center: [-7.87, 112.549],
  },
  {
    id: 'hutan-terbuka',
    name: 'Hutan Terbuka',
    value: 7,
    color: '#EAB308',
    colorLabel: 'Kuning',
    description:
      'Area Hutan Terbuka (Kuning) tersebar di sabuk transisi lereng Barat Laut desa.',
    center: [-7.857, 112.55],
  },
  {
    id: 'hutan-gundul',
    name: 'Hutan Gundul',
    value: 3,
    color: '#DC2626',
    colorLabel: 'Merah',
    description:
      'Area Hutan Gundul (Merah) berada di beberapa petak rawan erosi dan kebakaran di sisi Barat Daya.',
    center: [-7.873, 112.554],
  },
  {
    id: 'pertanian',
    name: 'Lahan Pertanian & Lainnya',
    value: 45,
    color: '#B48456',
    colorLabel: 'Cokelat Muda',
    description:
      'Area Lahan Pertanian & Lainnya (Cokelat Muda) membentang luas di sisi Utara, Tengah, dan Timur desa.',
    center: [-7.858, 112.566],
  },
];

function createVillagePinIcon() {
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:#0f172a;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45);"><div style="width:10px;height:10px;border-radius:9999px;background:#34d399;"></div></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });
}

function MapZonePopupController({ activeZone }: { activeZone: LandUseZone | null }) {
  const map = useMap();
  const popupRef = useRef<L.Popup | null>(null);

  useEffect(() => {
    if (!activeZone) {
      if (popupRef.current) {
        map.closePopup(popupRef.current);
        popupRef.current = null;
      }
      return;
    }

    const popup = L.popup({
      closeButton: false,
      autoPan: false,
      offset: [0, -4],
    })
      .setLatLng(activeZone.center)
      .setContent(
        `<div style="font-family:Plus Jakarta Sans,sans-serif;max-width:230px;line-height:1.4;">
          <div style="display:flex;align-items:center;gap:6px;font-weight:700;font-size:12px;color:#0f172a;margin-bottom:3px;">
            <span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${activeZone.color};flex-shrink:0;"></span>
            <span>${activeZone.name} (${activeZone.value}%)</span>
          </div>
          <div style="font-size:11px;color:#334155;">${activeZone.description}</div>
        </div>`
      );

    popup.openOn(map);
    popupRef.current = popup;
  }, [activeZone, map]);

  return null;
}

export function LandUseMapSection() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [basemap, setBasemap] = useState<'satellite' | 'osm'>('satellite');

  const villageIcon = useMemo(() => createVillagePinIcon(), []);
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
            <h3 className="text-base sm:text-lg font-bold tracking-tight">
              Peta Satelit &amp; Tutupan Lahan Desa Giripurno
            </h3>
          </div>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Pusat koordinat: -7.8643719, 112.55902414 · Arahkan kursor atau ketuk diagram untuk sorot area
          </p>
        </div>

        <div
          role="group"
          aria-label="Pilih lapisan peta"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 self-start"
        >
          <button
            type="button"
            onClick={() => setBasemap('satellite')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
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
            className={`inline-flex min-h-[36px] items-center rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              basemap === 'osm'
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <span>Peta Jalan</span>
          </button>
        </div>
      </div>

      {/* Mobile-first Grid: Map above on phone, Map left + Chart right on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Top: Pure Satellite Leaflet Map (no boundary polygons) */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="relative z-0 h-[320px] sm:h-[380px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <MapContainer
              center={GIRIPURNO_CENTER}
              zoom={14}
              scrollWheelZoom={false}
              className="h-full w-full"
            >
              {basemap === 'satellite' ? (
                <TileLayer
                  attribution="Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                />
              ) : (
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
              )}

              <Marker position={GIRIPURNO_CENTER} icon={villageIcon}>
                <Popup>
                  <span className="font-semibold text-slate-900">Desa Giripurno, Bumiaji</span>
                </Popup>
              </Marker>

              <MapZonePopupController activeZone={activeZone} />
            </MapContainer>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Peta Satelit Interaktif: Bandingkan kondisi lahan dengan diagram komposisi di samping.
          </p>
        </div>

        {/* Right/Bottom: Recharts Pie Chart + Synchronized Interactive Legend */}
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

          {/* Interactive Legend Rows (accessible on touch & desktop hover) */}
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
                    <span className="font-medium text-slate-800 truncate">
                      {zone.name}
                    </span>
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
