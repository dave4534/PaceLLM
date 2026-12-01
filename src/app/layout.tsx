import type {Metadata, Viewport} from 'next';
import {Suspense} from 'react';
import './globals.css';
import {Providers} from './providers';
import {Shell} from '@/components/Shell';
import {LogoIntro} from '@/components/intro/LogoIntro';

export const metadata: Metadata = {
  title: 'PaceLLM',
  description: 'Monthly AI budgets for people and groups.',
};

// Pace is light only. Telling the browser up front keeps the page white from the very first
// paint, even on a Mac in dark mode, before any of the styles have loaded.
export const viewport: Viewport = {
  colorScheme: 'light',
};

export default function RootLayout({children}: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        <LogoIntro />
        <Providers>
          <Suspense>
            <Shell>{children}</Shell>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
