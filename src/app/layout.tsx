import type {Metadata} from 'next';
import {Suspense} from 'react';
import './globals.css';
import {Providers} from './providers';
import {Shell} from '@/components/Shell';
import {LogoIntro} from '@/components/intro/LogoIntro';

export const metadata: Metadata = {
  title: 'PaceLLM',
  description: 'Monthly AI budgets for people and groups.',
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
