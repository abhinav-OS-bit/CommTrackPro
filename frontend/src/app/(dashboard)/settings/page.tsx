import type { Metadata } from 'next';
import { Settings } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Settings — CommTrack Pro',
  description: 'Account, billing, and team settings',
};

export default function SettingsPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center">
      <div className="flex items-center justify-center w-16 h-16 bg-slate-100 rounded-2xl">
        <Settings className="w-8 h-8 text-slate-600" />
      </div>
      <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
      <p className="text-slate-500 max-w-sm">
        Manage your account, subscription plan, team members, and agency
        details.
      </p>
      <span className="px-3 py-1 bg-slate-100 text-slate-500 rounded-full text-sm font-medium">
        Coming in Phase 6
      </span>
    </div>
  );
}
