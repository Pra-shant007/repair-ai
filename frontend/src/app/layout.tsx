import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/Navbar';
import CircuitBackground from '@/components/CircuitBackground';

export const metadata: Metadata = {
  title: 'RepairAI Copilot - AI-Powered Live Device Repair Assistant',
  description: 'Identify electronics from a camera snapshot, follow repair checklists, and save your progress.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col relative text-gray-200">
        {/* Animated circuit background behind all pages */}
        <CircuitBackground />
        
        {/* Global sticky header navbar */}
        <Navbar />
        
        {/* Main page content area */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-6 md:py-10 z-10">
          {children}
        </main>
      </body>
    </html>
  );
}
