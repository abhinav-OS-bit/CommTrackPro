'use client';

import AnimatedElement from './AnimatedElement';
import Link from 'next/link';
import { useUIStore } from '@/store/ui';
import { cn } from '@/lib/utils';

const tiers = [
  {
    name: 'Starter',
    description: 'Essential tools for independent agents starting their tracking journey.',
    features: [
      'Up to 500 active policies',
      'Basic commission ledgers',
      'Standard reporting',
    ],
    cta: 'Get Started',
    popular: false,
  },
  {
    name: 'Professional',
    description: 'Advanced analytics and full carrier integration for growing agencies.',
    features: [
      'Unlimited active policies',
      'Automated statement ingestion',
      'Missing payment alerts',
      'Custom reporting dashboards',
    ],
    cta: 'Start Free Trial',
    popular: true,
  },
  {
    name: 'Enterprise',
    description: 'Bespoke infrastructure and dedicated support for large-scale operations.',
    features: [
      'White-label options',
      'API access & webhooks',
      'Dedicated account manager',
      'SLA guarantees',
    ],
    cta: 'Contact Sales',
    popular: false,
  },
];

export default function PricingSection() {
  const { openAuthModal } = useUIStore();

  return (
    <section id="pricing" className="py-24 relative">
      {/* Background glow behind popular tier */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[600px] bg-[#3b82f6]/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-[1280px] mx-auto px-6 md:px-8 relative z-10">
        <AnimatedElement className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-4">
            Pricing & Plans
          </h2>
          <p className="text-lg text-[#8c909f] leading-relaxed">
            Precision tracking solutions tailored for professional analysts and growing enterprises. No hidden fees, just uncompromising clarity.
          </p>
        </AnimatedElement>

        <div className="grid md:grid-cols-3 gap-8 items-center">
          {tiers.map((tier, i) => (
            <AnimatedElement key={tier.name} delay={i * 150}>
              <div 
                className={cn(
                  "glass-card rounded-3xl p-8 h-full flex flex-col relative transition-transform duration-300 hover:-translate-y-2",
                  tier.popular && "border-[#3b82f6]/50 shadow-[0_0_40px_-10px_rgba(59,130,246,0.3)] bg-gradient-to-b from-white/[0.05] to-transparent"
                )}
              >
                {tier.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] rounded-full text-xs font-bold text-white tracking-wider uppercase shadow-lg">
                    Most Popular
                  </div>
                )}
                
                <h3 className="text-2xl font-bold text-white mb-2">{tier.name}</h3>
                <p className="text-sm text-[#8c909f] mb-8 min-h-[40px]">{tier.description}</p>
                
                <div className="mb-8">
                  <p className="text-sm font-medium text-white mb-4 uppercase tracking-wider">Core Features</p>
                  <ul className="space-y-4">
                    {tier.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3">
                        <svg className="w-5 h-5 text-[#3b82f6] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                        <span className="text-[#c2c6d6] text-sm leading-relaxed">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-auto pt-8">
                  {tier.popular ? (
                    <button
                      onClick={() => openAuthModal('signup')}
                      className="block w-full text-center py-3 px-6 rounded-xl font-semibold transition-all duration-300 bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] text-white shadow-lg hover:shadow-blue-500/25 cta-button"
                    >
                      {tier.cta}
                    </button>
                  ) : (
                    <Link
                      href="/contact"
                      className="block w-full text-center py-3 px-6 rounded-xl font-semibold transition-all duration-300 bg-white/[0.05] border border-white/[0.1] text-white hover:bg-white/[0.1]"
                    >
                      {tier.cta}
                    </Link>
                  )}
                </div>
              </div>
            </AnimatedElement>
          ))}
        </div>
      </div>
    </section>
  );
}
