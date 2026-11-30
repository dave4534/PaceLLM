import type {Metadata} from 'next';
import './globals.css';
import {Providers} from './providers';
import {Shell} from '@/components/Shell';

export const metadata: Metadata = {
  title: 'PaceLLM',
  description: 'Monthly AI budgets for people and groups.',
};

export default function RootLayout({children}: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
