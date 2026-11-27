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
  utc_datetime?: string;
  local_datetime: string;
  t: number;
  hu: number;
  ws: number;
  wd: string;
  wd_deg?: number;
  weather_desc: string;
  weather_desc_en?: string;
  tp?: number;
  tcc?: number;
  image?: string;
}

export interface BmkgLocationInfo {
  adm4: string;
  desa: string;
  kecamatan: string;
  kotkab: string;
  provinsi: string;
  lat: number;
  lon: number;
}

export interface ParsedBmkgData {
  location: BmkgLocationInfo;
  current: BmkgWeatherSlot;
  upcoming: BmkgWeatherSlot[];
  fetchedAt: string;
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
  daynight: string;
}

export interface FirmsApiResponse {
  configured: boolean;
  hotspots: FirmsHotspot[];
  checkedAt: string;
  bbox: string;
  error?: string;
}

export type RiskLevel = 'hijau' | 'kuning' | 'merah';

export interface RiskAssessment {
  level: RiskLevel;
  label: string;
  headline: string;
  summary: string;
  reasons: string[];
  weatherTrigger: boolean;
  hotspotTrigger: boolean;
}

export function parseBmkgPayload(raw: unknown): ParsedBmkgData {
  const payload = raw as {
    data?: Array<{
      lokasi?: Partial<BmkgLocationInfo>;
      cuaca?: BmkgWeatherSlot[][];
    }>;
  };

  const entry = payload?.data?.[0];
  if (!entry || !Array.isArray(entry.cuaca)) {
    throw new Error('Format respons BMKG tidak valid atau data cuaca kosong.');
  }

  const allSlots = entry.cuaca
    .flat()
    .filter(
      (slot): slot is BmkgWeatherSlot =>
        Boolean(slot) &&
        typeof slot.t === 'number' &&
        typeof slot.hu === 'number' &&
        typeof slot.ws === 'number'
    )
    .sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());

  if (allSlots.length === 0) {
    throw new Error('Tidak ada slot prakiraan cuaca pada data BMKG.');
  }

  const now = Date.now();
  let current = allSlots[0];
  let bestDiff = Math.abs(new Date(allSlots[0].datetime).getTime() - now);

  for (const slot of allSlots) {
    const slotTime = new Date(slot.datetime).getTime();
    const diff = Math.abs(slotTime - now);
    if (diff < bestDiff) {
      bestDiff = diff;
      current = slot;
    }
  }

  const currentIdx = allSlots.findIndex((s) => s.datetime === current.datetime);
  const upcoming = allSlots.slice(Math.max(0, currentIdx), Math.max(0, currentIdx) + 8);

  const loc = entry.lokasi ?? {};
  return {
    location: {
      adm4: loc.adm4 || GIRIPURNO_CONFIG.adm4,
      desa: loc.desa || 'Giripurno',
      kecamatan: loc.kecamatan || 'Bumiaji',
      kotkab: loc.kotkab || 'Kota Batu',
      provinsi: loc.provinsi || 'Jawa Timur',
      lat: typeof loc.lat === 'number' ? loc.lat : GIRIPURNO_CONFIG.lat,
      lon: typeof loc.lon === 'number' ? loc.lon : GIRIPURNO_CONFIG.lon,
    },
    current,
    upcoming,
    fetchedAt: new Date().toISOString(),
  };
}

export function isConfidenceAtLeastNominal(confidenceRaw: string): boolean {
  const normalized = confidenceRaw.trim().toLowerCase();
  if (normalized === 'nominal' || normalized === 'n' || normalized === 'high' || normalized === 'h') {
    return true;
  }
  const numeric = Number(normalized);
  if (!Number.isNaN(numeric) && numeric >= 50) {
    return true;
  }
  return false;
}

export function parseFirmsCsv(csvText: string): FirmsHotspot[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return [];
  }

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
  const dnIdx = idx('daynight');

  if (latIdx === -1 || lonIdx === -1 || confIdx === -1) {
    return [];
  }

  const hotspots: FirmsHotspot[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim());
    if (cols.length < headers.length) continue;

    const confidence = cols[confIdx] || '';
    if (!isConfidenceAtLeastNominal(confidence)) continue;

    const latitude = Number(cols[latIdx]);
    const longitude = Number(cols[lonIdx]);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) continue;

    hotspots.push({
      latitude,
      longitude,
      brightness: brightIdx !== -1 ? Number(cols[brightIdx]) || 0 : 0,
      acq_date: dateIdx !== -1 ? cols[dateIdx] : '',
      acq_time: timeIdx !== -1 ? cols[timeIdx] : '',
      satellite: satIdx !== -1 ? cols[satIdx] : 'VIIRS SNPP',
      confidence,
      frp: frpIdx !== -1 ? Number(cols[frpIdx]) || 0 : 0,
      daynight: dnIdx !== -1 ? cols[dnIdx] : '',
    });
  }

  return hotspots;
}

export function evaluateWildfireRisk(
  weather: Pick<BmkgWeatherSlot, 't' | 'hu' | 'ws'> | null,
  hotspots: FirmsHotspot[]
): RiskAssessment {
  const qualifiedHotspots = hotspots.filter((h) => isConfidenceAtLeastNominal(h.confidence));
  const hotspotTrigger = qualifiedHotspots.length > 0;
  const weatherTrigger = Boolean(weather && weather.t > 35 && weather.hu < 40);

  if (hotspotTrigger || weatherTrigger) {
    const reasons: string[] = [];
    if (hotspotTrigger) {
      reasons.push(
        `Terdeteksi ${qualifiedHotspots.length} titik panas (confidence ≥ nominal) di area Bumiaji / Giripurno.`
      );
    }
    if (weatherTrigger && weather) {
      reasons.push(
        `Suhu ekstrem ${weather.t}°C (> 35°C) dengan kelembaban rendah ${weather.hu}% (< 40%).`
      );
    }

    return {
      level: 'merah',
      label: 'Risiko Tinggi · Siaga Kebakaran',
      headline: hotspotTrigger ? 'Titik Panas Terdeteksi' : 'Waspada Kebakaran Hutan',
      summary:
        'Kondisi berpotensi memicu atau memperluas kebakaran lahan. Hindari pembakaran terbuka dan segera lapor BPBD/perangkat desa bila melihat asap.',
      reasons,
      weatherTrigger,
      hotspotTrigger,
    };
  }

  const elevatedWeather = Boolean(
    weather && (weather.t >= 30 || weather.hu <= 55 || weather.ws >= 20)
  );

  if (elevatedWeather && weather) {
    const reasons: string[] = [];
    if (weather.t >= 30) reasons.push(`Suhu udara cukup hangat (${weather.t}°C).`);
    if (weather.hu <= 55) reasons.push(`Kelembaban relatif menurun (${weather.hu}%).`);
    if (weather.ws >= 20) reasons.push(`Kecepatan angin kencang (${weather.ws} km/j).`);

    return {
      level: 'kuning',
      label: 'Risiko Sedang · Waspada',
      headline: 'Waspada Cuaca Kering & Angin',
      summary:
        'Pantau area kebun dan lereng hutan sekitar Giripurno. Jangan membakar sampah kering atau ranting tanpa pengawasan.',
      reasons,
      weatherTrigger: false,
      hotspotTrigger: false,
    };
  }

  return {
    level: 'hijau',
    label: 'Risiko Rendah · Kondisi Aman',
    headline: 'Situasi Aman Terkendali',
    summary:
      'Suhu dan kelembaban udara di Desa Giripurno berada pada batas aman serta tidak ada titik panas terdeteksi.',
    reasons: weather
      ? [
          `Suhu ${weather.t}°C (ambang bahaya > 35°C) dan kelembaban ${weather.hu}% (ambang bahaya < 40%).`,
        ]
      : ['Menunggu sinkronisasi data cuaca terbaru.'],
    weatherTrigger: false,
    hotspotTrigger: false,
  };
}
