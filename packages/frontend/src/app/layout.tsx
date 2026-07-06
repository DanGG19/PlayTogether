import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Music Room',
    template: '%s | Music Room',
  },
  description: 'Escucha y comparte música con tus amigos.',
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({
  children,
}: Readonly<RootLayoutProps>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}