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
import {
  GIRIPURNO_CENTER,
  LAND_USE_DATA,
  type LandUseZone,
} from '@/lib/land-use';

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

export interface MapComponentProps {
  activeIndex: number | null;
  basemap?: 'satellite' | 'osm';
}

export default function MapComponent({
  activeIndex,
  basemap = 'satellite',
}: MapComponentProps) {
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
