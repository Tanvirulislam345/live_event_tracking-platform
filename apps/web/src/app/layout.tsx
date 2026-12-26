import type { Metadata, Viewport } from 'next';
import { Anek_Latin } from 'next/font/google';
import type { ReactNode } from 'react';
import { SiteHeader } from '@/features/auth/site-header';
import './globals.css';
import { Providers } from './providers';

/** Next.js downloads the font during the build and serves it itself. */
const anek = Anek_Latin({ subsets: ['latin'], axes: ['wdth'], variable: '--font-anek' });

export const metadata: Metadata = {
  title: 'Live Events',
  description: 'Choose your seats and book tickets for live events.',
};

export const viewport: Viewport = { themeColor: '#ffbe0b' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={anek.variable}>
      <body className="flex min-h-dvh flex-col bg-canvas font-sans text-ink antialiased">
        <Providers>
          <SiteHeader />
          {children}
        </Providers>
      </body>
    </html>
  );
}
