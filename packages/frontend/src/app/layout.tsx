import type { Metadata } from 'next';
import { Toaster } from 'sonner';

import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Music Room',
    template: '%s | Music Room',
  },
  description: 'Escucha y comparte musica con tus amigos.',
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({
  children,
}: Readonly<RootLayoutProps>) {
  return (
    <html lang="es" className="dark">
      <body>
        {children}

        <Toaster
          theme="dark"
          position="bottom-right"
          richColors
          closeButton
          toastOptions={{
            style: {
              background: 'var(--surface-2)',
              border: '1px solid var(--border-soft)',
              color: 'var(--text-primary)',
              borderRadius: '0.9rem',
            },
          }}
        />
      </body>
    </html>
  );
}
