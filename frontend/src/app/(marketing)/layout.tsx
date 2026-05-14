import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'CommTrack Pro — Commission Tracking for the Modern Agency',
  description: 'Precision analytics, automated ledger reconciliation, and real-time insights engineered for high-stakes insurance environments.',
};

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#0f131d] text-[#dfe2f1] selection:bg-[#3b82f6]/30 selection:text-white">
      {children}
    </div>
  );
}
