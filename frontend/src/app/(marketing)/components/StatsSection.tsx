'use client';

import AnimatedElement from './AnimatedElement';

const stats = [
  { label: 'Agencies', value: '500+' },
  { label: 'Policies Tracked', value: '2M+' },
  { label: 'Commissions Reconciled', value: '$1.2B' },
  { label: 'Uptime', value: '99.99%' },
];

export default function StatsSection() {
  return (
    <section className="py-20 border-y border-white/[0.04] bg-white/[0.01]">
      <div className="max-w-[1280px] mx-auto px-6 md:px-8">
        <AnimatedElement>
          <p className="text-center text-sm font-medium text-[#8c909f] uppercase tracking-widest mb-10">
            Trusted by top agencies & carriers
          </p>
        </AnimatedElement>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12 text-center">
          {stats.map((stat, i) => (
            <AnimatedElement key={stat.label} delay={i * 100}>
              <div className="flex flex-col items-center justify-center p-6 glass-card rounded-2xl hover:bg-white/[0.04] transition-colors duration-300">
                <span className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-white to-[#c2c6d6] mb-2">
                  {stat.value}
                </span>
                <span className="text-sm font-medium text-[#8c909f]">
                  {stat.label}
                </span>
              </div>
            </AnimatedElement>
          ))}
        </div>
      </div>
    </section>
  );
}
