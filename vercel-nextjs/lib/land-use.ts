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
