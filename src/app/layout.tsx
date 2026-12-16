import type { Metadata } from 'next';
import { Kanit } from 'next/font/google';
import ParticleBackground from '@/components/ParticleBackground';
import CursorThemeProvider from '@/components/CursorThemeProvider';
import { CURSOR_BOOT_SCRIPT } from '@/lib/cursor-theme';
import './globals.css';

const kanit = Kanit({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-kanit',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'WZLIST.TH | รวมเซิร์ฟ WarZ ไทย แจกโค้ด หาง่ายจบในที่เดียว',
  description: 'ศูนย์รวมเซิร์ฟเวอร์ WarZ ไทย แจกโค้ด และพื้นที่ปักหมุดเซิร์ฟเวอร์',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={kanit.variable} suppressHydrationWarning>
      <body className="wz-bg-charcoal-smoke font-sans antialiased text-zinc-100">
        <script dangerouslySetInnerHTML={{ __html: CURSOR_BOOT_SCRIPT }} />
        <ParticleBackground />
        <CursorThemeProvider />
        {children}
      </body>
    </html>
  );
}