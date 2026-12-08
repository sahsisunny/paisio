import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://paisio.sunnysahsi.com'),
  title: {
    default: 'Paisio — Offline-First Expenses, Group Splits & Loan Manager',
    template: '%s | Paisio',
  },
  description:
    'One private, 100% offline-first personal finance app to track expenses, split group bills like Splitwise, and manage loans & EMIs on Android and iOS.',
  keywords: [
    'Paisio',
    'offline expense tracker',
    'Splitwise alternative offline',
    'group expense splitter',
    'loan EMI tracker India',
    'personal finance app Android APK',
    'React Native Expo finance app',
    'private budget tracker no SMS',
  ],
  authors: [{ name: 'Sunny Sahsi', url: 'https://sunnysahsi.com' }],
  creator: 'Sunny Sahsi',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/icon.png',
    apple: '/icon.png',
  },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Paisio',
    title: 'Paisio — Offline-First Expenses, Group Splits & Loan Manager',
    description:
      '100% offline-first personal ledger, Splitwise CSV group splits, loan EMI prepayment simulator, and Android home widgets.',
    images: [{ url: '/screenshots/ios-latest.png', alt: 'Paisio App Preview' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Paisio — Offline-First Expenses, Group Splits & Loan Manager',
    description:
      'Private, offline-first personal ledger, group splits, and loan EMI manager for Android & iOS.',
    images: ['/screenshots/ios-latest.png'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={jakarta.className}>
      <body>{children}</body>
    </html>
  );
}
