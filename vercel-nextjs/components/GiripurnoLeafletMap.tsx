'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';

export interface LandUseZone {
  id: string;
  name: string;
  value: number;
  color: string;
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
    description:
      'Area Pemukiman (Abu-abu) terpusat di sepanjang koridor tengah dan sisi Timur Desa Giripurno.',
    center: [-7.864, 112.561],
  },
  {
    id: 'hutan-rimbun',
    name: 'Hutan Rimbun',
    value: 40,
    color: '#14532D',
    description:
      'Area Hutan Rimbun (Hijau) mendominasi sisi Barat dan Selatan desa.',
    center: [-7.87, 112.549],
  },
  {
    id: 'hutan-terbuka',
    name: 'Hutan Terbuka',
    value: 7,
    color: '#EAB308',
    description:
      'Area Hutan Terbuka (Kuning) tersebar di sabuk transisi lereng Barat Laut desa.',
    center: [-7.857, 112.55],
  },
  {
    id: 'hutan-gundul',
    name: 'Hutan Gundul',
    value: 3,
    color: '#DC2626',
    description:
      'Area Hutan Gundul (Merah) berada di beberapa petak rawan erosi dan kebakaran di sisi Barat Daya.',
    center: [-7.873, 112.554],
  },
  {
    id: 'pertanian',
    name: 'Lahan Pertanian & Lainnya',
    value: 45,
    color: '#B48456',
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
        `<div style="max-width:230px;line-height:1.4;">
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

interface GiripurnoLeafletMapProps {
  activeIndex: number | null;
  basemap: 'satellite' | 'osm';
}

export default function GiripurnoLeafletMap({
  activeIndex,
  basemap,
}: GiripurnoLeafletMapProps) {
  const villageIcon = useMemo(() => createVillagePinIcon(), []);
  const activeZone = activeIndex !== null ? LAND_USE_DATA[activeIndex] ?? null : null;

  return (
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
  );
}
