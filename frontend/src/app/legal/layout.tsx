import type { ReactNode } from 'react';
import Navbar from '../(marketing)/components/Navbar';
import Footer from '../(marketing)/components/Footer';

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0f131d] text-[#dfe2f1] selection:bg-[#3b82f6]/30 selection:text-white">
      <Navbar />
      <main className="pt-32 pb-24 min-h-screen">
        <div className="max-w-[800px] mx-auto px-6 md:px-8">
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
}
