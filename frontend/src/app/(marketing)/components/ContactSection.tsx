'use client';

import AnimatedElement from './AnimatedElement';
import Link from 'next/link';

export default function ContactSection() {
  return (
    <section id="contact" className="py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#0a0e18] pointer-events-none" />
      
      <div className="max-w-[1280px] mx-auto px-6 md:px-8 relative z-10">
        <div className="glass-card rounded-[2.5rem] p-8 md:p-16 overflow-hidden relative">
          {/* Decorative glow inside card */}
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#8b5cf6]/10 blur-[100px] rounded-full pointer-events-none" />
          
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-24 relative z-10">
            {/* Left Content */}
            <div>
              <AnimatedElement>
                <h2 className="text-3xl md:text-5xl font-bold text-white tracking-tight mb-6 leading-tight">
                  Precision Tracking.<br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#adc6ff] to-[#3b82f6]">Absolute Control.</span>
                </h2>
                <p className="text-[#8c909f] text-lg mb-10 leading-relaxed max-w-md">
                  Elevate your agency's financial operations with our high-stakes data environment. We provide the clarity and tools needed to dominate your commission structures.
                </p>

                <div className="space-y-6">
                  {[
                    { title: 'Real-Time Ledger Insights', desc: 'Instant visibility into missing payments and active policies.' },
                    { title: 'Enterprise-Grade Security', desc: 'Bank-level encryption safeguarding sensitive financial data.' },
                    { title: 'Seamless Integration', desc: 'Automated statement processing and reconciliation.' }
                  ].map((item, i) => (
                    <div key={item.title} className="flex gap-4">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#3b82f6] mt-2 shrink-0 animate-pulse-glow" />
                      <div>
                        <h4 className="text-white font-medium mb-1">{item.title}</h4>
                        <p className="text-[#8c909f] text-sm">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </AnimatedElement>
            </div>

            {/* Right Form */}
            <div className="lg:mt-4">
              <AnimatedElement delay={200} direction="left">
                <div className="bg-[#171b26]/50 backdrop-blur-md rounded-2xl p-8 border border-white/[0.08]">
                  <div className="mb-6 flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <h3 className="text-lg font-semibold text-white">Initialize Setup</h3>
                  </div>
                  
                  <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#8c909f] mb-1.5 uppercase tracking-wider">First Name</label>
                        <input type="text" className="w-full bg-[#0a0e18]/80 border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder-[#424754] focus:outline-none focus:border-[#3b82f6] transition-colors" placeholder="John" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#8c909f] mb-1.5 uppercase tracking-wider">Last Name</label>
                        <input type="text" className="w-full bg-[#0a0e18]/80 border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder-[#424754] focus:outline-none focus:border-[#3b82f6] transition-colors" placeholder="Doe" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#8c909f] mb-1.5 uppercase tracking-wider">Work Email</label>
                      <input type="email" className="w-full bg-[#0a0e18]/80 border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder-[#424754] focus:outline-none focus:border-[#3b82f6] transition-colors" placeholder="john@agency.com" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#8c909f] mb-1.5 uppercase tracking-wider">Agency Size</label>
                      <select className="w-full bg-[#0a0e18]/80 border border-white/[0.08] rounded-xl px-4 py-3 text-white appearance-none focus:outline-none focus:border-[#3b82f6] transition-colors">
                        <option>1-10 Producers</option>
                        <option>11-50 Producers</option>
                        <option>50+ Producers</option>
                      </select>
                    </div>
                    <button className="w-full cta-button text-white font-semibold py-3.5 rounded-xl mt-4 flex justify-center items-center gap-2">
                      Request Access
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12h14M12 5l7 7-7 7" />
                      </svg>
                    </button>
                    <p className="text-center text-[10px] text-[#8c909f] mt-4 flex items-center justify-center gap-1.5">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                      Secure connection established. Data is encrypted end-to-end.
                    </p>
                  </form>
                </div>
              </AnimatedElement>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
