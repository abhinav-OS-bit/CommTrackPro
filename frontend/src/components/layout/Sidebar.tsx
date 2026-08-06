'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { getCarriers, getDashboard, getPolicies, getStatements, getTransactions, getMissingPayments, getProducers } from '@/lib/api';
import { useUIStore } from '@/store/ui';
import {
  LayoutDashboard,
  Building2,
  FileText,
  Upload,
  List,
  AlertCircle,
  Users,
  BarChart2,
  Settings,
  X,
  DollarSign,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useUser } from '@/hooks/useUser';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  alert?: boolean;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Carriers', href: '/carriers', icon: Building2 },
  { label: 'Policies', href: '/policies', icon: FileText },
  { label: 'Statements', href: '/statements', icon: Upload },
  { label: 'Ledger', href: '/ledger', icon: List },
  { label: 'Missing Payments', href: '/missing', icon: AlertCircle, alert: true },
  { label: 'Producers', href: '/producers', icon: Users },
  { label: 'Reports', href: '/reports', icon: BarChart2 },
];

const bottomItems = [
  { label: 'Settings', href: '/settings', icon: Settings },
] as const;

export function Sidebar() {
  const { data: user } = useUser();
  const missingCount = user?.missingCount ?? 0;
  const pathname = usePathname();
  const { sidebarOpen, setSidebarOpen } = useUIStore();
  const queryClient = useQueryClient();

  const handlePrefetch = (href: string) => {
    if (href === '/dashboard') {
      queryClient.prefetchQuery({ queryKey: ['dashboard'], queryFn: getDashboard, staleTime: 2 * 60 * 1000 });
    } else if (href === '/carriers') {
      queryClient.prefetchQuery({ queryKey: ['carriers', { includeArchived: false }], queryFn: () => getCarriers(false), staleTime: 5 * 60 * 1000 });
    } else if (href === '/policies') {
      queryClient.prefetchQuery({ queryKey: ['policies', { status: 'ACTIVE', page: 1, pageSize: 50 }], queryFn: () => getPolicies({ status: 'ACTIVE', page: 1, pageSize: 50 }), staleTime: 2 * 60 * 1000 });
    } else if (href === '/statements') {
      queryClient.prefetchQuery({ queryKey: ['statements', { page: 1, pageSize: 20 }], queryFn: () => getStatements({ page: 1, pageSize: 20 }), staleTime: 2 * 60 * 1000 });
    } else if (href === '/ledger') {
      queryClient.prefetchQuery({ queryKey: ['transactions', { page: 1, pageSize: 50, sortBy: 'transactionDate', sortOrder: 'desc' }], queryFn: () => getTransactions({ page: 1, pageSize: 50, sortBy: 'transactionDate', sortOrder: 'desc' }), staleTime: 2 * 60 * 1000 });
    } else if (href === '/missing') {
      queryClient.prefetchQuery({ queryKey: ['missing-payments', { page: 1, pageSize: 50 }], queryFn: () => getMissingPayments({ page: 1, pageSize: 50 }), staleTime: 2 * 60 * 1000 });
    } else if (href === '/producers') {
      queryClient.prefetchQuery({ queryKey: ['producers'], queryFn: getProducers, staleTime: 5 * 60 * 1000 });
    }
  };

  // Close on route change (mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname, setSidebarOpen]);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 border-r border-slate-800">
      {/* Brand */}
      <div data-tour="sidebar-brand" className="flex items-center gap-3 px-4 h-16 border-b border-slate-800 flex-shrink-0">
        <div className="flex items-center justify-center w-8 h-8 bg-blue-600 rounded-lg">
          <DollarSign className="w-4 h-4 text-white" />
        </div>
        <span className="font-bold text-white text-sm tracking-tight">
          CommiFlow
        </span>
        {/* Close button — mobile only */}
        <button
          onClick={() => setSidebarOpen(false)}
          className="ml-auto md:hidden text-slate-400 hover:text-white p-1"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Nav */}
      <nav data-tour="sidebar-nav" className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
        {navItems.map(({ label, href, icon: Icon, alert }) => {
          const isActive =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              onMouseEnter={() => handlePrefetch(href)}
              onFocus={() => handlePrefetch(href)}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 group',
                isActive
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              )}
            >
              <Icon
                className={cn(
                  'w-4 h-4 flex-shrink-0',
                  isActive ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-300'
                )}
              />
              <span className="flex-1">{label}</span>
              {alert && missingCount > 0 && (
                <Badge className="bg-red-500 hover:bg-red-500 text-white text-[10px] px-1.5 py-0 h-4 min-w-[16px]">
                  {missingCount > 99 ? '99+' : missingCount}
                </Badge>
              )}
            </Link>
          );
        })}

        <div className="my-3 border-t border-slate-800" />

        {bottomItems.map(({ label, href, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 group',
                isActive
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              )}
            >
              <Icon
                className={cn(
                  'w-4 h-4 flex-shrink-0',
                  isActive
                    ? 'text-blue-400'
                    : 'text-slate-500 group-hover:text-slate-300'
                )}
              />
              <span>{label}</span>
            </Link>
          );
        })}
        
        <button
          onClick={() => useUIStore.getState().startWalkthrough()}
          className="w-full mt-2 flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 text-indigo-400 hover:bg-indigo-500/10 hover:text-indigo-300 group"
        >
          <Sparkles className="w-4 h-4 flex-shrink-0 text-indigo-400 group-hover:text-indigo-300" />
          <span>Take a Tour</span>
        </button>
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-[240px] flex-shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/60 z-40 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-[240px] z-50 md:hidden flex flex-col shadow-2xl">
            {sidebarContent}
          </aside>
        </>
      )}
    </>
  );
}
