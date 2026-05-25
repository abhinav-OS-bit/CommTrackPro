'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useUIStore } from '@/store/ui';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Menu, User, CreditCard, LogOut, ChevronDown, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUser } from '@/hooks/useUser';

const pageTitles: Record<string, string> = {
  dashboard: 'Dashboard',
  carriers: 'Carriers',
  policies: 'Policies',
  statements: 'Statements',
  ledger: 'Commission Ledger',
  missing: 'Missing Payments',
  producers: 'Producers',
  reports: 'Reports',
  settings: 'Settings',
};

export function Header() {
  const { data: user } = useUser();
  const userEmail = user?.email;
  const userName = user?.name;
  const upcomingRenewals = user?.upcomingRenewals7d ?? 0;
  const router = useRouter();
  const pathname = usePathname();
  const { toggleSidebar } = useUIStore();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const segments = pathname.split('/').filter(Boolean);
  const last = segments[segments.length - 1] ?? 'dashboard';
  const title = pageTitles[last] ?? 'CommTrack Pro';

  const initials = userName
    ? userName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : userEmail?.charAt(0).toUpperCase() ?? 'U';

  return (
    <header className="flex items-center justify-between h-16 px-6 bg-white border-b border-slate-200 flex-shrink-0">
      {/* Left: Hamburger (mobile) + Page title */}
      <div className="flex items-center gap-3">
        <Button
          id="mobile-menu-btn"
          variant="ghost"
          size="icon"
          className="md:hidden text-slate-500 hover:text-slate-900"
          onClick={toggleSidebar}
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 tracking-tight">
          {title}
        </h1>
      </div>

      {/* Right: Notifications + User menu */}
      <div className="flex items-center gap-2">
        {/* Renewal notification bell */}
        <button
          id="renewal-bell-btn"
          data-tour="header-notifications"
          onClick={() => router.push('/policies?renewingIn=7')}
          className="relative p-2 rounded-lg hover:bg-slate-100 transition-colors"
          aria-label="Upcoming renewals"
        >
          <Bell className="w-5 h-5 text-slate-400" />
          {upcomingRenewals > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center w-4.5 h-4.5 min-w-[18px] px-1 py-0.5 text-[10px] font-bold bg-red-500 text-white rounded-full">
              {upcomingRenewals > 9 ? '9+' : upcomingRenewals}
            </span>
          )}
        </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            id="user-menu-btn"
            data-tour="header-user-menu"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 transition-colors group"
          >
            <div className="flex items-center justify-center w-8 h-8 bg-blue-600 rounded-full text-white text-xs font-bold flex-shrink-0">
              {initials}
            </div>
            <div className="hidden sm:flex flex-col items-start leading-none">
              {userName && (
                <span className="text-sm font-medium text-slate-900 truncate max-w-[140px]">
                  {userName}
                </span>
              )}
              {userEmail && (
                <span className="text-xs text-slate-500 truncate max-w-[140px]">
                  {userEmail}
                </span>
              )}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem
            id="menu-my-profile"
            onClick={() => router.push('/settings')}
            className="cursor-pointer"
          >
            <User className="w-4 h-4 mr-2" />
            My Profile
          </DropdownMenuItem>
          <DropdownMenuItem
            id="menu-billing"
            onClick={() => router.push('/settings/billing')}
            className="cursor-pointer"
          >
            <CreditCard className="w-4 h-4 mr-2" />
            Billing
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            id="menu-sign-out"
            onClick={handleSignOut}
            className="cursor-pointer text-red-600 focus:text-red-600"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      </div>
    </header>
  );
}
