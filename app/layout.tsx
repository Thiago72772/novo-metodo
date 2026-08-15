import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import BottomNav from '@/components/BottomNav';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'Método Alice',
  description: 'Plataforma de estudo estratégico para o ENEM',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans`}>
        <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
          <main className="mx-auto max-w-md min-h-screen pb-24 px-4 pt-6">
            {children}
          </main>
          <BottomNav />
        </div>
      </body>
    </html>
  );
}
