'use client';

import AnimatedElement from './AnimatedElement';

const features = [
  {
    title: 'Carrier Management',
    description: 'Centralize all carrier relationships in one unified dashboard. Track master contracts, monitor overriding commission rates, and manage compliance documents with cryptographic certainty.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    ),
  },
  {
    title: 'Policy Tracking',
    description: 'Real-time lifecycle monitoring from application to renewal. Never miss a trail commission or chargeback event with our automated alerts and status tracking.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
  },
  {
    title: 'Statement Reconciliation',
    description: 'Automated ingesting and parsing of complex carrier statements. Our reconciliation engine highlights discrepancies instantly, reducing audit time by up to 80%.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
  },
  {
    title: 'Producer Payouts',
    description: 'Execute complex hierarchical commission splits with absolute precision. Generate transparent, audit-ready statements for every producer in your downline automatically.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

export default function FeaturesSection() {
  return (
    <section id="features" className="py-24 relative">
      <div className="absolute inset-0 bg-[#3b82f6]/[0.02] pointer-events-none" />
      
      <div className="max-w-[1280px] mx-auto px-6 md:px-8 relative z-10">
        <AnimatedElement className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-4">
            What We Offer
          </h2>
          <p className="text-lg text-[#8c909f] leading-relaxed">
            CommTrack Pro delivers a command-center experience for managing complex commission structures. Eliminate discrepancies, automate reconciliation, and gain total financial visibility.
          </p>
        </AnimatedElement>

        <div className="grid md:grid-cols-2 gap-6 lg:gap-8">
          {features.map((feature, i) => (
            <AnimatedElement key={feature.title} delay={i * 100}>
              <div className="glass-card p-8 rounded-2xl h-full flex flex-col group hover:bg-white/[0.04] transition-all duration-300">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#3b82f6]/20 to-[#8b5cf6]/20 border border-white/[0.08] flex items-center justify-center text-[#adc6ff] mb-6 group-hover:scale-110 transition-transform duration-300">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-semibold text-white mb-3">
                  {feature.title}
                </h3>
                <p className="text-[#c2c6d6] leading-relaxed flex-grow">
                  {feature.description}
                </p>
              </div>
            </AnimatedElement>
          ))}
        </div>
      </div>
    </section>
  );
}
