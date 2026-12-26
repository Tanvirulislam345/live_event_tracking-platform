import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteHeader } from '@/features/auth/site-header';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Live Event Ticketing',
  description: 'Choose your seats and book tickets for live events.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-slate-50 text-slate-900 antialiased">
        <Providers>
          <SiteHeader />
          {children}
        </Providers>
      </body>
    </html>
  );
}
