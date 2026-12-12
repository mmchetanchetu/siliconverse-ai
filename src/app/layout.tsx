import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { SpeedInsights } from '@vercel/speed-insights/next';
import './globals.css';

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
      <body className={`${inter.variable} antialiased`}>
        {children}
        <SpeedInsights />
      </body>
    </html>
  );
}

