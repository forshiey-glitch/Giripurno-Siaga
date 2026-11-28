'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellOff,
  CheckCircle2,
  Droplets,
  Flame,
  Layers,
  MapPin,
  RefreshCw,
  Satellite,
  Send,
  ShieldCheck,
  Thermometer,
  Wind,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { LAND_USE_DATA } from '@/lib/land-use';
import {
  GIRIPURNO_CONFIG,
  evaluateRisk,
  parseBmkgPayload,
  type BmkgWeatherSlot,
  type FirmsHotspot,
} from '@/lib/wildfire';

const MapComponent = dynamic(() => import('@/components/MapComponent'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs text-slate-500">
      <p>Memuat peta...</p>
    </div>
  ),
});

interface FirmsResponse {
  configured: boolean;
  hotspots: FirmsHotspot[];
  checkedAt: string;
  bbox: string;
  error?: string;
}

const RISK_STYLES = {
  hijau: {
    box: 'bg-[#115E3B] text-white border-[#0B462B]',
    sub: 'text-emerald-100',
    tile: 'bg-black/15 border-white/10',
    Icon: ShieldCheck,
  },
  kuning: {
    box: 'bg-[#F59E0B] text-slate-950 border-[#D97706]',
    sub: 'text-slate-900',
    tile: 'bg-white/35 border-slate-950/10',
    Icon: AlertTriangle,
  },
  merah: {
    box: 'bg-[#B91C1C] text-white border-[#991B1B]',
    sub: 'text-red-100',
    tile: 'bg-black/20 border-white/15',
    Icon: Flame,
  },
} as const;

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function HomePage() {
  const [isMounted, setIsMounted] = useState(false);

  const [current, setCurrent] = useState<BmkgWeatherSlot | null>(null);
  const [upcoming, setUpcoming] = useState<BmkgWeatherSlot[]>([]);
  const [bmkgLoading, setBmkgLoading] = useState(true);
  const [bmkgError, setBmkgError] = useState<string | null>(null);

  const [firms, setFirms] = useState<FirmsResponse | null>(null);
  const [firmsLoading, setFirmsLoading] = useState(true);

  const [subscribed, setSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [testingNotify, setTestingNotify] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [basemap, setBasemap] = useState<'satellite' | 'osm'>('satellite');

  const fetchRealtimeData = useCallback(async () => {
    setBmkgLoading(true);
    setFirmsLoading(true);
    setBmkgError(null);

    try {
      const bmkgRes = await fetch(GIRIPURNO_CONFIG.bmkgUrl);
      if (!bmkgRes.ok) throw new Error(`BMKG HTTP ${bmkgRes.status}`);
      const parsed = parseBmkgPayload(await bmkgRes.json());
      setCurrent(parsed.current);
      setUpcoming(parsed.upcoming);
    } catch (err) {
      setBmkgError(err instanceof Error ? err.message : 'Gagal memuat data BMKG.');
    } finally {
      setBmkgLoading(false);
    }

    try {
      const firmsRes = await fetch('/api/firms');
      setFirms((await firmsRes.json()) as FirmsResponse);
    } catch {
      setFirms(null);
    } finally {
      setFirmsLoading(false);
    }
  }, []);

  useEffect(() => {
    setIsMounted(true);
    fetchRealtimeData();

    if ('serviceWorker' in navigator && 'PushManager' in window) {
      navigator.serviceWorker.getRegistration('/sw.js').then((reg) => {
        reg?.pushManager.getSubscription().then((sub) => {
          if (sub) setSubscribed(true);
        });
      });
    }
  }, [fetchRealtimeData]);

  async function handleSubscribe() {
    setPushMessage(null);
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setPushMessage('Browser ini belum mendukung Web Push Notification.');
      return;
    }

    setSubscribing(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushMessage('Izin notifikasi tidak diberikan.');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      const keyRes = await fetch('/api/subscribe');
      if (!keyRes.ok) throw new Error('Kunci VAPID publik belum dikonfigurasi di server.');
      const { publicKey } = (await keyRes.json()) as { publicKey: string };

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const saveRes = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription.toJSON()),
      });

      if (!saveRes.ok) throw new Error('Gagal menyimpan langganan ke Upstash Redis.');
      setSubscribed(true);
      setPushMessage('Peringatan berhasil diaktifkan untuk perangkat ini.');
    } catch (err) {
      setPushMessage(err instanceof Error ? err.message : 'Gagal mengaktifkan notifikasi.');
    } finally {
      setSubscribing(false);
    }
  }

  async function handleTestNotify() {
    setTestingNotify(true);
    setPushMessage('Menunggu 2 detik sebelum mengirim notifikasi uji coba...');
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const subscription = await reg?.pushManager.getSubscription();
      if (!subscription) {
        throw new Error('Subscription tidak ditemukan di perangkat.');
      }

      const res = await fetch('/api/test-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          subscription: subscription.toJSON(),
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Gagal mengirim notifikasi tes.');
      }

      setPushMessage('Notifikasi tes berhasil dikirim melalui Service Worker.');
    } catch (err) {
      setPushMessage(err instanceof Error ? err.message : 'Gagal mengirim notifikasi tes.');
    } finally {
      setTestingNotify(false);
    }
  }

  async function handleUnsubscribe() {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await fetch('/api/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      await sub.unsubscribe();
    }
    setSubscribed(false);
    setPushMessage('Peringatan pada perangkat ini dinonaktifkan.');
  }

  const hotspots = firms?.hotspots ?? [];
  const risk = evaluateRisk(current, hotspots);
  const style = RISK_STYLES[risk.level];
  const StatusIcon = style.Icon;
  const activeZone = activeIndex !== null ? LAND_USE_DATA[activeIndex] ?? null : null;

  return (
    <div className="min-h-dvh flex flex-col bg-[#F4F6F4] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-950">
            Siaga Karhutla Giripurno
          </span>
          <button
            type="button"
            onClick={fetchRealtimeData}
            disabled={bmkgLoading || firmsLoading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${bmkgLoading ? 'animate-spin' : ''}`} />
            <span>Perbarui</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 py-5 sm:py-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <section className={`rounded-2xl border p-5 sm:p-7 ${style.box}`}>
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                <div>
                  <p className={`text-xs sm:text-sm font-medium ${style.sub}`}>
                    Desa Giripurno · Kec. Bumiaji, Kota Batu
                  </p>
                  <div className="mt-1 flex items-center gap-2.5">
                    <StatusIcon className="h-6 w-6 shrink-0" />
                    <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                      {risk.label}
                    </h1>
                  </div>
                </div>
                {current && (
                  <div className={`text-xs font-mono tabular-nums ${style.sub}`}>
                    {current.weather_desc} · {current.local_datetime.slice(11, 16)} WIB
                  </div>
                )}
              </div>

              {bmkgError && !current ? (
                <p className="mt-4 text-sm">{bmkgError}</p>
              ) : (
                <div className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-4">
                  <div className={`rounded-xl border p-3.5 sm:p-4 ${style.tile}`}>
                    <div className={`flex items-center gap-1.5 text-xs font-medium ${style.sub}`}>
                      <Thermometer className="h-3.5 w-3.5" />
                      <span>Suhu</span>
                    </div>
                    <div className="mt-2 font-mono text-2xl sm:text-4xl font-bold tabular-nums">
                      {current ? `${current.t}°C` : '—'}
                    </div>
                  </div>
                  <div className={`rounded-xl border p-3.5 sm:p-4 ${style.tile}`}>
                    <div className={`flex items-center gap-1.5 text-xs font-medium ${style.sub}`}>
                      <Droplets className="h-3.5 w-3.5" />
                      <span>Kelembaban</span>
                    </div>
                    <div className="mt-2 font-mono text-2xl sm:text-4xl font-bold tabular-nums">
                      {current ? `${current.hu}%` : '—'}
                    </div>
                  </div>
                  <div className={`rounded-xl border p-3.5 sm:p-4 ${style.tile}`}>
                    <div className={`flex items-center gap-1.5 text-xs font-medium ${style.sub}`}>
                      <Wind className="h-3.5 w-3.5" />
                      <span>Angin</span>
                    </div>
                    <div className="mt-2 font-mono text-2xl sm:text-4xl font-bold tabular-nums">
                      {current ? `${current.ws}` : '—'}
                      <span className="ml-1 text-xs font-sans">km/j</span>
                    </div>
                  </div>
                </div>
              )}

              <p className="mt-5 pt-4 border-t border-current/15 text-sm font-semibold">
                {risk.headline}
              </p>
            </section>

            {subscribed ? (
              <div className="rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-6 w-6 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm sm:text-base font-bold">Peringatan Kebakaran Hutan Aktif</p>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                      Notifikasi akan dikirim otomatis saat risiko tinggi terdeteksi.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleTestNotify}
                    disabled={testingNotify}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="h-4 w-4 shrink-0" />
                    <span>
                      {testingNotify ? 'Mengirim (2 Detik)...' : 'Coba Tes Notifikasi (2 Detik)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleUnsubscribe}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                  >
                    <BellOff className="h-4 w-4" />
                    <span>Nonaktifkan</span>
                  </button>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed pt-1">
                  Tips: Tekan tombol ini, lalu segera tutup browser atau buka aplikasi lain. Notifikasi akan tetap muncul dalam 2 detik.
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSubscribe}
                disabled={subscribing}
                className="w-full min-h-[56px] rounded-2xl bg-slate-950 px-6 py-4 text-base sm:text-lg font-bold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {subscribing
                  ? 'Mendaftarkan Notifikasi...'
                  : '🔔 Aktifkan Peringatan Kebakaran Hutan'}
              </button>
            )}

            {pushMessage && <p className="text-sm text-slate-700 px-1">{pushMessage}</p>}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2 text-slate-900">
                <Satellite className="h-5 w-5 text-slate-700" />
                <h2 className="text-base sm:text-lg font-bold">
                  Pemantauan Titik Panas (NASA FIRMS)
                </h2>
              </div>
              <p className="mt-1 text-xs font-mono text-slate-500">
                Bbox: 112.45,-7.92,112.60,-7.78 · VIIRS SNPP NRT
              </p>

              <div className="mt-4 pt-4 border-t border-slate-100">
                {hotspots.length === 0 ? (
                  <p className="text-sm sm:text-base font-medium text-slate-800">
                    Dalam 24 jam terakhir, tidak ada titik panas terdeteksi di sekitar Giripurno
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {hotspots.map((spot, idx) => (
                      <div
                        key={`${spot.latitude}-${spot.longitude}-${idx}`}
                        className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50/50 px-3.5 py-2.5 text-sm"
                      >
                        <div className="font-mono text-xs sm:text-sm">
                          <div className="font-semibold text-slate-900">
                            {spot.latitude.toFixed(4)}, {spot.longitude.toFixed(4)}
                          </div>
                          <div className="text-slate-600">
                            {spot.acq_date} {spot.acq_time} UTC · Conf: {spot.confidence}
                          </div>
                        </div>
                        <a
                          href={`https://maps.google.com/?q=${spot.latitude},${spot.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-700"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          <span>Peta</span>
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {upcoming.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-base font-bold text-slate-900">Prakiraan 3 Jam Berikutnya</h2>
                <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
                  {upcoming.slice(0, 6).map((slot) => (
                    <div
                      key={slot.datetime}
                      className="min-w-[116px] shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs tabular-nums"
                    >
                      <div className="font-semibold text-slate-900">
                        {slot.local_datetime.slice(11, 16)} WIB
                      </div>
                      <div className="mt-1.5 text-lg font-bold text-slate-950">{slot.t}°C</div>
                      <div className="text-slate-600">RH {slot.hu}%</div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

        {/* Peta Satelit Interaktif & Diagram Komposisi Lahan */}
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
                <MapComponent activeIndex={activeIndex} basemap={basemap} />
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Peta Satelit Interaktif: Bandingkan kondisi lahan dengan diagram komposisi di samping.
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
              <div className="h-[230px] w-full">
                {isMounted && (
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
                )}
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
      </main>

      <footer className="border-t border-slate-200 bg-white/70 mt-8">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>Sumber data: BMKG &amp; NASA FIRMS</p>
          <p className="font-mono">Desa Giripurno · ADM4 35.79.02.2007</p>
        </div>
      </footer>
    </div>
  );
}
