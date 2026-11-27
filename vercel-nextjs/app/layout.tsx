import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export const viewport: Viewport = {
  themeColor: '#0F291E',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'Siaga Karhutla Giripurno — Peringatan Dini Kebakaran Hutan',
  description:
    'Sistem peringatan dini kebakaran hutan untuk Desa Giripurno, Kecamatan Bumiaji, Kota Batu menggunakan data BMKG dan NASA FIRMS.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
