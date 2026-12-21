import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '@fontsource/manrope/800.css';
import '@fontsource/playfair-display/500.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/800.css';
import './globals.css';
import { dirFor, getDictionary, isLocale } from '@/i18n';
import { isCountryCode, DEFAULT_COUNTRY } from '@/lib/countries';
import { AppProvider } from '@/components/app-provider';
import type { LocaleCode } from '@/i18n';

export const metadata: Metadata = {
  title: {
    default: 'Seattle Harbor Bank — Online Banking Software',
    template: '%s · Seattle Harbor Bank',
  },
  description:
    'Ledger-native online banking software with double-entry accounting, TOTP security, and 14 complete languages. Banking software, not a licensed bank.',
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#06162c',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const rawLocale = jar.get('shb_locale')?.value;
  const locale: LocaleCode = isLocale(rawLocale) ? rawLocale : 'en';
  const rawCountry = jar.get('shb_country')?.value || DEFAULT_COUNTRY;
  const country = isCountryCode(rawCountry) ? rawCountry : DEFAULT_COUNTRY;
  const dir = dirFor(locale);
  const dict = getDictionary(locale);

  return (
    <html lang={locale} dir={dir}>
      <body>
        <AppProvider initialLocale={locale} initialCountry={country} initialDict={dict}>
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
