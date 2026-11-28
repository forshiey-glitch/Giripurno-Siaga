import { useEffect, useState } from 'react';
import { BellOff, CheckCircle2, Send } from 'lucide-react';

type PushState =
  | 'checking'
  | 'unsupported'
  | 'idle'
  | 'subscribing'
  | 'subscribed'
  | 'denied'
  | 'error';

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

export function PushAlertButton() {
  const [pushState, setPushState] = useState<PushState>('checking');
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkExistingSubscription() {
      if (
        typeof window === 'undefined' ||
        !('serviceWorker' in navigator) ||
        !('PushManager' in window) ||
        !('Notification' in window)
      ) {
        if (active) setPushState('unsupported');
        return;
      }

      if (Notification.permission === 'denied') {
        if (active) setPushState('denied');
        return;
      }

      try {
        const reg = await navigator.serviceWorker.getRegistration('/sw.js');
        if (reg) {
          const existing = await reg.pushManager.getSubscription();
          if (existing && active) {
            setEndpoint(existing.endpoint);
            setPushState('subscribed');
            return;
          }
        }
        if (active) setPushState('idle');
      } catch {
        if (active) setPushState('idle');
      }
    }

    checkExistingSubscription();
    return () => {
      active = false;
    };
  }, []);

  async function handleActivatePush() {
    setFeedback(null);

    if (
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      setPushState('unsupported');
      setFeedback('Browser ini belum mendukung Web Push Notification.');
      return;
    }

    setPushState('subscribing');

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushState(permission === 'denied' ? 'denied' : 'idle');
        setFeedback(
          permission === 'denied'
            ? 'Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan browser Anda.'
            : 'Izin notifikasi belum diberikan.'
        );
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      const keyResponse = await fetch('/api/vapid-public-key');
      if (!keyResponse.ok) {
        throw new Error('Gagal mengambil kunci VAPID dari server.');
      }
      const { publicKey } = (await keyResponse.json()) as { publicKey: string };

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

      if (!saveRes.ok) {
        const errBody = (await saveRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Gagal menyimpan langganan ke server.');
      }

      setEndpoint(subscription.endpoint);
      setPushState('subscribed');
      setFeedback('Peringatan aktif. Anda akan menerima notifikasi bila suhu ekstrem atau titik panas terdeteksi.');
    } catch (err) {
      setPushState('error');
      setFeedback(
        err instanceof Error
          ? err.message
          : 'Terjadi kendala saat mendaftarkan notifikasi.'
      );
    }
  }

  async function handleTestNotification() {
    if (!endpoint) return;
    setTesting(true);
    setFeedback('Menunggu 2 detik sebelum mengirim notifikasi uji coba...');
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const currentSub = reg ? await reg.pushManager.getSubscription() : null;

      const res = await fetch('/api/test-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint,
          subscription: currentSub ? currentSub.toJSON() : undefined,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Gagal mengirim notifikasi uji coba.');
      }
      setFeedback('Notifikasi tes berhasil dikirim melalui Service Worker.');
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Gagal mengirim notifikasi uji coba.'
      );
    } finally {
      setTesting(false);
    }
  }

  async function handleUnsubscribe() {
    setFeedback(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const existing = reg ? await reg.pushManager.getSubscription() : null;
      const targetEndpoint = existing?.endpoint || endpoint;
      if (existing) {
        await existing.unsubscribe();
      }
      if (targetEndpoint) {
        await fetch('/api/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: targetEndpoint }),
        });
      }
      setEndpoint(null);
      setPushState('idle');
      setFeedback('Peringatan pada perangkat ini dinonaktifkan.');
    } catch {
      setFeedback('Gagal menonaktifkan langganan notifikasi.');
    }
  }

  return (
    <div className="space-y-3">
      {pushState === 'subscribed' ? (
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5 space-y-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-700 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-base font-bold text-slate-900">
                Peringatan Kebakaran Hutan Aktif
              </p>
              <p className="text-sm text-slate-600 mt-0.5">
                Perangkat ini terdaftar untuk menerima notifikasi darurat Desa Giripurno.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleTestNotification}
              disabled={testing}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{testing ? 'Mengirim (2 Detik)...' : 'Coba Tes Notifikasi (2 Detik)'}</span>
            </button>
            <button
              type="button"
              onClick={handleUnsubscribe}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BellOff className="h-4 w-4 shrink-0" aria-hidden="true" />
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
          onClick={handleActivatePush}
          disabled={pushState === 'subscribing' || pushState === 'checking'}
          className="w-full min-h-[56px] rounded-2xl bg-slate-950 px-6 py-4 text-base sm:text-lg font-bold text-white shadow-sm hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer flex items-center justify-center gap-2.5"
        >
          <span>
            {pushState === 'subscribing'
              ? 'Mendaftarkan Notifikasi...'
              : '🔔 Aktifkan Peringatan Kebakaran Hutan'}
          </span>
        </button>
      )}

      {feedback && (
        <p className="text-sm text-slate-700 px-1 leading-relaxed" role="status">
          {feedback}
        </p>
      )}

      {pushState === 'unsupported' && (
        <p className="text-xs text-slate-600 px-1 leading-relaxed">
          Untuk iPhone/iPad (iOS 16.4+), tambahkan halaman ini ke Layar Utama (Add to Home Screen) melalui Safari agar notifikasi Web Push dapat diaktifkan.
        </p>
      )}
    </div>
  );
}
