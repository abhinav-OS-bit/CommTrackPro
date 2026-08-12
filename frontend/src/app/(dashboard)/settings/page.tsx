'use client';

import { useState, useEffect } from 'react';
import {
  useUser,
  useTeam,
  useUpdateProfile,
  useInviteTeamMember,
  useUpdateTeamMemberRole,
  useRemoveTeamMember,
} from '@/hooks/useUser';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Settings,
  Users,
  UserPlus,
  Shield,
  Eye,
  Briefcase,
  Trash2,
  Loader2,
  CreditCard,
  ChevronRight,
  User,
  Bell,
} from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';

const ROLE_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  ADMIN: { label: 'Admin', icon: Shield, color: 'text-blue-600 bg-blue-50' },
  PRODUCER: { label: 'Producer', icon: Briefcase, color: 'text-purple-600 bg-purple-50' },
  VIEWER: { label: 'Viewer', icon: Eye, color: 'text-slate-600 bg-slate-50' },
};

export default function SettingsPage() {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'ADMIN' | 'PRODUCER' | 'VIEWER'>('VIEWER');

  const { data: team, isLoading: teamLoading } = useTeam();
  const { data: me, isLoading: meLoading } = useUser();

  const [name, setName] = useState('');
  const [notificationPrefs, setNotificationPrefs] = useState({
    weeklySummary: true,
    renewalAlerts: true,
    paymentAlerts: true,
  });

  useEffect(() => {
    if (me) {
      setName(me.name || '');
      if (me.notificationPrefs) {
        setNotificationPrefs(me.notificationPrefs);
      }
    }
  }, [me]);

  const profileMutation = useUpdateProfile();
  const inviteMutation = useInviteTeamMember();
  const roleMutation = useUpdateTeamMemberRole();
  const removeMutation = useRemoveTeamMember();

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="h-6 w-6 text-slate-400" />
          Settings
        </h1>
        <p className="text-slate-500 mt-1">
          Manage your profile, team, roles, and agency details.
        </p>
      </div>

      {/* Membership & Billing Quick Link */}
      <Link
        href="/settings/billing"
        data-tour="settings-billing-link"
        className="block bg-white rounded-xl border border-slate-200 shadow-sm p-5 hover:border-blue-300 hover:shadow-md transition-all group"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
              <CreditCard className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Membership & Billing
              </h2>
              <p className="text-sm text-slate-500">
                Manage your plan, view usage, and update payment details.
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-slate-400 group-hover:text-blue-600 transition-colors" />
        </div>
      </Link>

      <Tabs defaultValue="profile" className="space-y-6" data-tour="settings-tabs">
        <TabsList>
          <TabsTrigger value="profile">
            <User className="h-4 w-4 mr-2" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="h-4 w-4 mr-2" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="team">
            <Users className="h-4 w-4 mr-2" />
            Team
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Profile Information</h2>
            <div className="space-y-4 max-w-md">
              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Full Name</Label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-email">Email (Read Only)</Label>
                <Input
                  id="profile-email"
                  value={me?.email || ''}
                  disabled
                />
              </div>
              <Button
                onClick={() => profileMutation.mutate({ name }, {
                  onSuccess: () => toast.success('Profile updated'),
                  onError: (err: any) => toast.error(err.message),
                })}
                disabled={profileMutation.isPending || !name}
              >
                {profileMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Notification Preferences</h2>
            <div className="space-y-4 max-w-md">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="weeklySummary"
                  checked={notificationPrefs.weeklySummary}
                  onChange={(e) => {
                    const next = { ...notificationPrefs, weeklySummary: e.target.checked };
                    setNotificationPrefs(next);
                    profileMutation.mutate({ notificationPrefs: next }, {
                      onSuccess: () => toast.success('Preferences updated'),
                      onError: (err: any) => toast.error(err.message),
                    });
                  }}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="weeklySummary" className="font-normal">
                  Weekly Summary Email
                </Label>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="renewalAlerts"
                  checked={notificationPrefs.renewalAlerts}
                  onChange={(e) => {
                    const next = { ...notificationPrefs, renewalAlerts: e.target.checked };
                    setNotificationPrefs(next);
                    profileMutation.mutate({ notificationPrefs: next }, {
                      onSuccess: () => toast.success('Preferences updated'),
                      onError: (err: any) => toast.error(err.message),
                    });
                  }}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="renewalAlerts" className="font-normal">
                  Upcoming Renewal Alerts
                </Label>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="paymentAlerts"
                  checked={notificationPrefs.paymentAlerts}
                  onChange={(e) => {
                    const next = { ...notificationPrefs, paymentAlerts: e.target.checked };
                    setNotificationPrefs(next);
                    profileMutation.mutate({ notificationPrefs: next }, {
                      onSuccess: () => toast.success('Preferences updated'),
                      onError: (err: any) => toast.error(err.message),
                    });
                  }}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="paymentAlerts" className="font-normal">
                  Missing Payment Alerts
                </Label>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="team" className="space-y-6">
          <div data-tour="settings-team-section" className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-slate-400" />
                <h2 className="text-lg font-semibold text-slate-900">Team Members</h2>
                {team && (
                  <span className="text-xs bg-slate-100 text-slate-500 rounded-full px-2 py-0.5">
                    {team.filter((m: any) => m.isActive).length}
                  </span>
                )}
              </div>
              <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <UserPlus className="h-4 w-4 mr-1" />
                    Invite Member
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Invite Team Member</DialogTitle>
                    <DialogDescription>
                      Add a new member to your agency. They'll be able to access the platform based on their assigned role.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="invite-name">Full Name</Label>
                      <Input
                        id="invite-name"
                        placeholder="John Doe"
                        value={inviteName}
                        onChange={(e) => setInviteName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="invite-email">Email</Label>
                      <Input
                        id="invite-email"
                        type="email"
                        placeholder="john@agency.com"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Role</Label>
                      <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as any)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ADMIN">Admin — Full access</SelectItem>
                          <SelectItem value="PRODUCER">Producer — View own commissions</SelectItem>
                          <SelectItem value="VIEWER">Viewer — Read-only access</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setInviteOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={() =>
                        inviteMutation.mutate(
                          {
                            name: inviteName,
                            email: inviteEmail,
                            role: inviteRole,
                          },
                          {
                            onSuccess: () => {
                              setInviteOpen(false);
                              setInviteName('');
                              setInviteEmail('');
                              setInviteRole('VIEWER');
                              toast.success('Team member invited');
                            },
                            onError: (err: any) => toast.error(err.message),
                          }
                        )
                      }
                      disabled={!inviteName || !inviteEmail || inviteMutation.isPending}
                    >
                      {inviteMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                      ) : (
                        <UserPlus className="h-4 w-4 mr-1" />
                      )}
                      Send Invite
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            {/* Team list */}
            <div className="divide-y divide-slate-100">
              {teamLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-9 w-9 rounded-full" />
                      <div className="space-y-1">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-48" />
                      </div>
                    </div>
                    <Skeleton className="h-8 w-24" />
                  </div>
                ))
              ) : !team || team.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  <Users className="h-8 w-8 mx-auto mb-2" />
                  <p>No team members yet</p>
                </div>
              ) : (
                team
                  .filter((m: any) => m.isActive)
                  .map((member: any) => {
                    const roleConfig = ROLE_CONFIG[member.role] || ROLE_CONFIG.VIEWER;
                    const RoleIcon = roleConfig.icon;
                    const initials = member.name
                      .split(' ')
                      .map((n: string) => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2);

                    return (
                      <div
                        key={member.id}
                        className="flex items-center justify-between p-4 hover:bg-slate-50/50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-9 h-9 rounded-full bg-blue-600 text-white text-xs font-bold">
                            {initials}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              {member.name}
                            </p>
                            <p className="text-xs text-slate-500">{member.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Select
                            value={member.role}
                            onValueChange={(v) =>
                              roleMutation.mutate(
                                {
                                  userId: member.id,
                                  role: v as any,
                                },
                                {
                                  onSuccess: () => toast.success('Role updated'),
                                  onError: (err: any) => toast.error(err.message),
                                }
                              )
                            }
                          >
                            <SelectTrigger className="w-[130px] h-8 text-xs">
                              <div className="flex items-center gap-1.5">
                                <RoleIcon className={`h-3 w-3 ${roleConfig.color.split(' ')[0]}`} />
                                <SelectValue />
                              </div>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ADMIN">Admin</SelectItem>
                              <SelectItem value="PRODUCER">Producer</SelectItem>
                              <SelectItem value="VIEWER">Viewer</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-400 hover:text-red-600"
                            onClick={() => {
                              if (window.confirm(`Remove ${member.name} from your team?`)) {
                                removeMutation.mutate(member.id, {
                                  onSuccess: () => toast.success('Team member removed'),
                                  onError: (err: any) => toast.error(err.message),
                                });
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>

          {/* Role descriptions */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Role Permissions</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Object.entries(ROLE_CONFIG).map(([key, cfg]) => {
                const Icon = cfg.icon;
                return (
                  <div key={key} className={`rounded-lg p-3 border border-slate-100 ${cfg.color.split(' ')[1]}`}>
                    <div className="flex items-center gap-2 mb-1.5">
                      <Icon className={`h-4 w-4 ${cfg.color.split(' ')[0]}`} />
                      <span className="text-sm font-medium text-slate-900">{cfg.label}</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {key === 'ADMIN' && 'Full access to all features including team management, billing, carriers, policies, and statements.'}
                      {key === 'PRODUCER' && 'Can view their own commissions, policies, and transaction history. Cannot modify agency data.'}
                      {key === 'VIEWER' && 'Read-only access to dashboards, reports, and ledger. Cannot make any changes.'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
