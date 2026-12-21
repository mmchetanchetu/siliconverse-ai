import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import 'highlight.js/styles/github-dark.css';
import { Providers } from '@/components/Providers';
import { ChunkLoadRecovery } from '@/components/ChunkLoadRecovery';
import { CHUNK_RECOVERY_SCRIPT } from '@/lib/chunk-recovery';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'SiliconVerse AI - VLSI Learning & Interview Platform',
  description: 'The world-class VLSI learning and interview platform for semiconductor engineers.',
  openGraph: {
    title: 'SiliconVerse AI - VLSI Learning & Interview Platform',
    description: 'Design Verification, RTL Design, Physical Design, Analog Layout, STA, DFT, FPGA, Embedded Systems, and more.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        {/* Recovers tabs left open across a deployment whose JS chunks now 404. */}
        <script dangerouslySetInnerHTML={{ __html: CHUNK_RECOVERY_SCRIPT }} />
      </head>
      <body className={`${inter.variable} antialiased`}>
        <Providers>
          <ChunkLoadRecovery />
          {children}
        </Providers>
      </body>
    </html>
  );
}
