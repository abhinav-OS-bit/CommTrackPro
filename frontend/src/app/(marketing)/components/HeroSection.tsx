'use client';

import AnimatedElement from './AnimatedElement';
import { useUIStore } from '@/store/ui';

/* Tiny chart bar component for the dashboard mock */
function ChartBar({ height, delay }: { height: number; delay: number }) {
  return (
    <div
      className="w-6 rounded-t-md bg-gradient-to-t from-[#3b82f6] to-[#8b5cf6] chart-bar"
      style={{ height: `${height}%`, animationDelay: `${delay}ms` }}
    />
  );
}

export default function HeroSection() {
  const chartData = [40, 55, 35, 70, 60, 85, 50, 75, 90, 65, 80, 95];
  const { openAuthModal } = useUIStore();

  return (
    <section id="home" className="relative min-h-screen flex items-center pt-24 pb-16 overflow-hidden">
      {/* Background Effects */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Grid pattern */}
        <div className="absolute inset-0 hero-grid opacity-[0.04]" />
        {/* Floating orbs */}
        <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full bg-[#3b82f6]/[0.08] blur-[100px] animate-float-slow" />
        <div className="absolute bottom-[-15%] left-[-10%] w-[600px] h-[600px] rounded-full bg-[#8b5cf6]/[0.06] blur-[120px] animate-float-medium" />
        <div className="absolute top-[40%] left-[50%] w-[300px] h-[300px] rounded-full bg-[#3b82f6]/[0.04] blur-[80px] animate-float-fast" />
      </div>

      <div className="relative max-w-[1280px] mx-auto px-6 md:px-8 w-full">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left — Copy */}
          <div>
            <AnimatedElement delay={0}>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] backdrop-blur-sm mb-6">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse-glow" />
                <span className="text-xs font-medium text-[#c2c6d6] tracking-wide uppercase">System Online — v3.2</span>
              </div>
            </AnimatedElement>

            <AnimatedElement delay={100}>
              <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-bold text-white leading-[1.1] tracking-tight mb-6">
                Commission Tracking for the{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#adc6ff] via-[#3b82f6] to-[#8b5cf6]">
                  Modern Agency
                </span>
              </h1>
            </AnimatedElement>

            <AnimatedElement delay={200}>
              <p className="text-lg text-[#8c909f] leading-relaxed mb-8 max-w-lg">
                Precision analytics, automated ledger reconciliation, and real-time insights 
                engineered for high-stakes insurance environments. Take control of your revenue stream.
              </p>
            </AnimatedElement>

            <AnimatedElement delay={300}>
              <div className="flex flex-wrap gap-4">
                <button
                  onClick={() => openAuthModal('signup')}
                  className="cta-button inline-flex items-center gap-2 text-base font-semibold px-7 py-3.5 rounded-xl text-white"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" />
                    <path d="M2 17l10 5 10-5" />
                    <path d="M2 12l10 5 10-5" />
                  </svg>
                  Start Tracking
                </button>
                <a
                  href="#features"
                  onClick={(e) => {
                    e.preventDefault();
                    document.querySelector('#features')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 text-base font-medium px-7 py-3.5 rounded-xl text-[#c2c6d6] border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/[0.15] transition-all duration-300"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <polygon points="10,8 16,12 10,16 10,8" fill="currentColor" stroke="none" />
                  </svg>
                  Watch Demo
                </a>
              </div>
            </AnimatedElement>
          </div>

          {/* Right — Dashboard Preview Card */}
          <AnimatedElement delay={400} direction="left" distance={50}>
            <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
              {/* Card glow */}
              <div className="absolute -top-20 -right-20 w-40 h-40 bg-[#3b82f6]/20 rounded-full blur-[60px]" />
              
              {/* Header */}
              <div className="flex items-center justify-between mb-6 relative z-10">
                <div>
                  <p className="text-xs font-medium text-[#8c909f] uppercase tracking-widest mb-1">Last 12 Months</p>
                  <h3 className="text-lg font-semibold text-white">Commission Overview</h3>
                </div>
                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-medium text-emerald-400">Live</span>
                </div>
              </div>

              {/* Stats Row */}
              <div className="grid grid-cols-2 gap-4 mb-6 relative z-10">
                <div className="glass-card-inner p-4 rounded-xl">
                  <p className="text-xs text-[#8c909f] mb-1">YTD Commissions</p>
                  <p className="text-2xl font-bold text-white">$842,500</p>
                  <p className="text-xs text-emerald-400 mt-1 flex items-center gap-1">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 15l-6-6-6 6"/></svg>
                    +12.5%
                  </p>
                </div>
                <div className="glass-card-inner p-4 rounded-xl">
                  <p className="text-xs text-[#8c909f] mb-1">Missing Payments</p>
                  <p className="text-2xl font-bold text-amber-400">$12,450</p>
                  <p className="text-xs text-amber-400 mt-1 flex items-center gap-1">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6"/></svg>
                    3 flagged
                  </p>
                </div>
              </div>

              {/* Chart */}
              <div className="relative z-10">
                <p className="text-xs text-[#8c909f] mb-3">Monthly Revenue</p>
                <div className="flex items-end gap-2 h-32">
                  {chartData.map((h, i) => (
                    <ChartBar key={i} height={h} delay={i * 80} />
                  ))}
                </div>
                <div className="flex justify-between mt-2">
                  <span className="text-[10px] text-[#8c909f]">Jan</span>
                  <span className="text-[10px] text-[#8c909f]">Dec</span>
                </div>
              </div>
            </div>
          </AnimatedElement>
        </div>
      </div>
    </section>
  );
}
