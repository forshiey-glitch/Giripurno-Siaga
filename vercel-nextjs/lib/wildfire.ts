export const GIRIPURNO_CONFIG = {
  adm4: '35.79.02.2007',
  desa: 'Desa Giripurno',
  kecamatan: 'Kecamatan Bumiaji',
  kota: 'Kota Batu, Jawa Timur',
  lat: -7.85,
  lon: 112.52,
  bbox: '112.45,-7.92,112.60,-7.78',
  bmkgUrl: 'https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=35.79.02.2007',
} as const;

export interface BmkgWeatherSlot {
  datetime: string;
  local_datetime: string;
  t: number;
  hu: number;
  ws: number;
  wd: string;
  weather_desc: string;
}

export interface FirmsHotspot {
  latitude: number;
  longitude: number;
  brightness: number;
  acq_date: string;
  acq_time: string;
  satellite: string;
  confidence: string;
  frp: number;
}

export type RiskLevel = 'hijau' | 'kuning' | 'merah';

export function parseBmkgPayload(raw: unknown) {
  const payload = raw as {
    data?: Array<{
      cuaca?: BmkgWeatherSlot[][];
    }>;
  };
  const entry = payload?.data?.[0];
  if (!entry || !Array.isArray(entry.cuaca)) {
    throw new Error('Format respons BMKG tidak valid.');
  }

  const allSlots = entry.cuaca
    .flat()
    .filter(
      (s): s is BmkgWeatherSlot =>
        Boolean(s) && typeof s.t === 'number' && typeof s.hu === 'number' && typeof s.ws === 'number'
    )
    .sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());

  if (allSlots.length === 0) {
    throw new Error('Data cuaca BMKG kosong.');
  }

  const now = Date.now();
  let current = allSlots[0];
  let bestDiff = Math.abs(new Date(allSlots[0].datetime).getTime() - now);

  for (const slot of allSlots) {
    const diff = Math.abs(new Date(slot.datetime).getTime() - now);
    if (diff < bestDiff) {
      bestDiff = diff;
      current = slot;
    }
  }

  const currentIdx = allSlots.findIndex((s) => s.datetime === current.datetime);
  return {
    current,
    upcoming: allSlots.slice(Math.max(0, currentIdx), Math.max(0, currentIdx) + 8),
  };
}

export function isConfidenceAtLeastNominal(confidenceRaw: string): boolean {
  const norm = confidenceRaw.trim().toLowerCase();
  if (norm === 'nominal' || norm === 'n' || norm === 'high' || norm === 'h') return true;
  const num = Number(norm);
  return !Number.isNaN(num) && num >= 50;
}

export function parseFirmsCsv(csvText: string): FirmsHotspot[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name);

  const latIdx = idx('latitude');
  const lonIdx = idx('longitude');
  const brightIdx = idx('bright_ti4') !== -1 ? idx('bright_ti4') : idx('brightness');
  const dateIdx = idx('acq_date');
  const timeIdx = idx('acq_time');
  const satIdx = idx('satellite');
  const confIdx = idx('confidence');
  const frpIdx = idx('frp');

  if (latIdx === -1 || lonIdx === -1 || confIdx === -1) return [];

  const results: FirmsHotspot[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim());
    if (cols.length < headers.length) continue;
    const confidence = cols[confIdx] || '';
    if (!isConfidenceAtLeastNominal(confidence)) continue;

    const latitude = Number(cols[latIdx]);
    const longitude = Number(cols[lonIdx]);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) continue;

    results.push({
      latitude,
      longitude,
      brightness: brightIdx !== -1 ? Number(cols[brightIdx]) || 0 : 0,
      acq_date: dateIdx !== -1 ? cols[dateIdx] : '',
      acq_time: timeIdx !== -1 ? cols[timeIdx] : '',
      satellite: satIdx !== -1 ? cols[satIdx] : 'VIIRS SNPP',
      confidence,
      frp: frpIdx !== -1 ? Number(cols[frpIdx]) || 0 : 0,
    });
  }
  return results;
}

export function evaluateRisk(
  weather: Pick<BmkgWeatherSlot, 't' | 'hu' | 'ws'> | null,
  hotspots: FirmsHotspot[]
): {
  level: RiskLevel;
  label: string;
  headline: string;
  weatherTrigger: boolean;
  hotspotTrigger: boolean;
} {
  const hotspotTrigger = hotspots.some((h) => isConfidenceAtLeastNominal(h.confidence));
  const weatherTrigger = Boolean(weather && weather.t > 35 && weather.hu < 40);

  if (hotspotTrigger || weatherTrigger) {
    return {
      level: 'merah',
      label: 'Risiko Tinggi · Siaga Kebakaran',
      headline: hotspotTrigger ? 'Titik Panas Terdeteksi' : 'Waspada Kebakaran Hutan',
      weatherTrigger,
      hotspotTrigger,
    };
  }

  if (weather && (weather.t >= 30 || weather.hu <= 55 || weather.ws >= 20)) {
    return {
      level: 'kuning',
      label: 'Risiko Sedang · Waspada',
      headline: 'Waspada Cuaca Kering & Angin',
      weatherTrigger: false,
      hotspotTrigger: false,
    };
  }

  return {
    level: 'hijau',
    label: 'Risiko Rendah · Kondisi Aman',
    headline: 'Situasi Aman Terkendali',
    weatherTrigger: false,
    hotspotTrigger: false,
  };
}
