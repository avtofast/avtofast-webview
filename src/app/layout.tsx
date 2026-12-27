import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Inter } from 'next/font/google';
import './globals.css';
import { TelegramProvider } from '@/context/TelegramContext';
import { AppProvider } from '@/context/AppContext';
import { LanguageProvider } from '@/i18n';
import { SNOW_SCRIPT } from '@/lib/snowScript';

const inter = Inter({
  // Cyrillic for Russian; cyrillic-ext for Uzbek Cyrillic (ў, қ, ғ, ҳ).
  subsets: ['latin', 'cyrillic', 'cyrillic-ext'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "Avtofast — Aqlli o'rgan. Tez natija.",
  description: "Yodlash emas. Tushunish. O'zbekiston haydovchilik guvohnomasi imtihoniga tayyorlovchi AI platforma.",
  icons: {
    icon: '/brand/icon.png',
    apple: '/brand/icon-square.png',
  },
  applicationName: 'Avtofast',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Avtofast',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8FAFC' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0F19' },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Telegram's script writes viewport CSS variables onto <html> before
    // React hydrates; that difference is expected, not a bug. lang is set to
    // the learner's language on the client (LanguageProvider).
    <html lang="uz" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SNOW_SCRIPT }} />
        {/* Our own copy, renewed with every image (Dockerfile): the page
            starts only when this has loaded, and telegram.org does not
            always answer. */}
        <Script
          src="/telegram-web-app.js"
          strategy="beforeInteractive"
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <TelegramProvider>
          <LanguageProvider>
            <AppProvider>{children}</AppProvider>
          </LanguageProvider>
        </TelegramProvider>
      </body>
    </html>
  );
}
