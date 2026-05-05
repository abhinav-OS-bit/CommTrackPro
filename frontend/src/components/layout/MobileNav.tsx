'use client';

import { useUIStore } from '@/store/ui';
import { Menu } from 'lucide-react';

export function MobileNav() {
  const { toggleSidebar } = useUIStore();

  return (
    <button
      id="mobile-nav-hamburger"
      onClick={toggleSidebar}
      className="md:hidden flex items-center justify-center w-10 h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
      aria-label="Toggle navigation menu"
    >
      <Menu className="w-5 h-5" />
    </button>
  );
}
