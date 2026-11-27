import { NextResponse } from 'next/server';
import { GIRIPURNO_CONFIG, parseFirmsCsv } from '@/lib/wildfire';

export const dynamic = 'force-dynamic';

export async function GET() {
  const mapKey = process.env.NASA_FIRMS_MAP_KEY?.trim();
  if (!mapKey) {
    return NextResponse.json({
      configured: false,
      hotspots: [],
      checkedAt: new Date().toISOString(),
      bbox: GIRIPURNO_CONFIG.bbox,
    });
  }

  try {
    const firmsUrl = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(
      mapKey
    )}/VIIRS_SNPP_NRT/${GIRIPURNO_CONFIG.bbox}/1`;

    const response = await fetch(firmsUrl, {
      headers: { Accept: 'text/csv' },
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`NASA FIRMS HTTP ${response.status}`);
    }

    const csvText = await response.text();
    if (csvText.toLowerCase().includes('invalid map_key')) {
      throw new Error('NASA_FIRMS_MAP_KEY tidak valid.');
    }

    return NextResponse.json({
      configured: true,
      hotspots: parseFirmsCsv(csvText),
      checkedAt: new Date().toISOString(),
      bbox: GIRIPURNO_CONFIG.bbox,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal mengambil data NASA FIRMS.';
    return NextResponse.json(
      {
        configured: true,
        hotspots: [],
        checkedAt: new Date().toISOString(),
        bbox: GIRIPURNO_CONFIG.bbox,
        error: message,
      },
      { status: 502 }
    );
  }
}
