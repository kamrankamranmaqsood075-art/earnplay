import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'EarnPlay',
  description: 'EarnPlay account, wallet and sponsored rewards portal.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
