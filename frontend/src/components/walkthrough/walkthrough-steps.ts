import {
  DollarSign,
  LayoutDashboard,
  Bell,
  BarChart2,
  Building2,
  FileText,
  Upload,
  List,
  AlertCircle,
  Users,
  Settings,
  Search,
  Plus,
  Download,
  Filter,
  TrendingUp,
  Calendar,
  CreditCard,
  Sparkles,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface WalkthroughStep {
  /** The data-tour attribute value on the target element */
  target: string;
  /** Page path this step belongs to */
  page: string;
  /** Step title */
  title: string;
  /** Rich description */
  description: string;
  /** Lucide icon component */
  icon: LucideIcon;
  /** Tooltip placement preference */
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'auto';
}

export const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  // ── Welcome & Navigation (Steps 0-2) ──
  {
    target: 'sidebar-brand',
    page: '/dashboard',
    title: 'CommTrack Pro',
    description:
      'Welcome! This is your command center for insurance commission tracking. All sections of the app are organized in this sidebar — let\'s walk through each one.',
    icon: DollarSign,
    placement: 'right',
  },
  {
    target: 'sidebar-nav',
    page: '/dashboard',
    title: 'Navigation',
    description:
      'Click any item here to navigate between sections. The active page is highlighted in white. Let\'s start with the Dashboard.',
    icon: LayoutDashboard,
    placement: 'right',
  },
  {
    target: 'header-notifications',
    page: '/dashboard',
    title: 'Renewal Alerts',
    description:
      'This bell icon shows upcoming policy renewals. Click it to see policies renewing in the next 7 days — never miss a renewal again.',
    icon: Bell,
    placement: 'bottom',
  },

  // ── Dashboard Page (Steps 3-6) ──
  {
    target: 'dashboard-stat-cards',
    page: '/dashboard',
    title: 'Key Metrics',
    description:
      'Your top-line numbers at a glance — commissions this month with trend arrows, year-to-date totals, missing commissions that need attention, and total active policies.',
    icon: TrendingUp,
    placement: 'bottom',
  },
  {
    target: 'dashboard-chart',
    page: '/dashboard',
    title: 'Commission Trends',
    description:
      'This chart shows your monthly commission trends over time. Spot seasonal patterns, track your growth, and identify any dips that need investigation.',
    icon: BarChart2,
    placement: 'top',
  },
  {
    target: 'dashboard-recent-transactions',
    page: '/dashboard',
    title: 'Recent Transactions',
    description:
      'Your latest commission transactions appear here — carrier name, policy number, insured name, payment type, and the amount received. Click "View All" for the full ledger.',
    icon: List,
    placement: 'top',
  },
  {
    target: 'dashboard-upcoming-renewals',
    page: '/dashboard',
    title: 'Upcoming Renewals',
    description:
      'Policies that are about to renew show up here with their premium amounts. Click any to view the full policy details and prepare for the renewal.',
    icon: Calendar,
    placement: 'top',
  },

  // ── Carriers Page (Steps 7-9) ──
  {
    target: 'carriers-add-btn',
    page: '/carriers',
    title: 'Add Carrier',
    description:
      'Click here to add a new insurance carrier. You\'ll enter their name, lines of business (Health, Life, Property, etc.), and how often they pay commissions.',
    icon: Plus,
    placement: 'bottom',
  },
  {
    target: 'carriers-search',
    page: '/carriers',
    title: 'Search & Filter',
    description:
      'Quickly find any carrier by name. Toggle "Show Archived" to view inactive carriers you\'ve retired but want to keep for historical records.',
    icon: Search,
    placement: 'bottom',
  },
  {
    target: 'carriers-grid',
    page: '/carriers',
    title: 'Carrier Cards',
    description:
      'Each card shows the carrier name, color-coded lines of business, payment frequency, and the number of policies & commission schedules. Click the pencil icon to edit.',
    icon: Building2,
    placement: 'top',
  },

  // ── Policies Page (Steps 10-13) ──
  {
    target: 'policies-add-btn',
    page: '/policies',
    title: 'Add Policy',
    description:
      'Add policies manually here. Enter the policy number, insured name, carrier, annual premium, effective date, and renewal date.',
    icon: Plus,
    placement: 'bottom',
  },
  {
    target: 'policies-filters',
    page: '/policies',
    title: 'Filter & Search',
    description:
      'Powerful filters — search by policy number or insured name, filter by carrier, status (Active, Lapsed, Cancelled), or find policies renewing in the next 30 days.',
    icon: Filter,
    placement: 'bottom',
  },
  {
    target: 'policies-export-btn',
    page: '/policies',
    title: 'Export Policies',
    description:
      'Export your entire policy list to CSV for offline analysis, sharing with your team, or importing into other tools.',
    icon: Download,
    placement: 'bottom',
  },
  {
    target: 'policies-table',
    page: '/policies',
    title: 'Policy Table',
    description:
      'Your complete book of business in one sortable table. Click any row to view full policy details, edit information, or see commission history for that policy.',
    icon: FileText,
    placement: 'top',
  },

  // ── Statements Page (Steps 14-16) ──
  {
    target: 'statements-upload-btn',
    page: '/statements',
    title: 'Upload Statement',
    description:
      'This is the heart of CommTrack Pro! Upload any carrier commission statement — PDF, Excel, or CSV — and our AI will parse and match it to your policies automatically.',
    icon: Upload,
    placement: 'bottom',
  },
  {
    target: 'statements-filters',
    page: '/statements',
    title: 'Filter Statements',
    description:
      'Filter by carrier, parse status (Pending, Processing, Needs Review, Confirmed, Failed), or statement period to find specific uploads.',
    icon: Filter,
    placement: 'bottom',
  },
  {
    target: 'statements-table',
    page: '/statements',
    title: 'Statement History',
    description:
      'Every uploaded statement is tracked here — filename, carrier, period, parse status, row count, and total amount. Click "Review" to verify AI-parsed data before confirming.',
    icon: FileText,
    placement: 'top',
  },

  // ── Ledger Page (Steps 17-19) ──
  {
    target: 'ledger-export-btns',
    page: '/ledger',
    title: 'Export Data',
    description:
      'Export your complete transaction ledger to CSV or Excel. All active filters apply to the export — so filter first, then export exactly what you need.',
    icon: Download,
    placement: 'bottom',
  },
  {
    target: 'ledger-filters',
    page: '/ledger',
    title: 'Advanced Filters',
    description:
      'Filter transactions by carrier, payment type (New Business, Renewal, Bonus, Chargeback, etc.), date range, or search by policy number or insured name.',
    icon: Filter,
    placement: 'bottom',
  },
  {
    target: 'ledger-table',
    page: '/ledger',
    title: 'Transaction Table',
    description:
      'The immutable record of every commission payment. Click any row to expand and see the statement period, linked policy, and notes. The totals row at the bottom sums your filtered view.',
    icon: List,
    placement: 'top',
  },

  // ── Missing Payments Page (Steps 20-22) ──
  {
    target: 'missing-summary',
    page: '/missing',
    title: 'Missing Summary',
    description:
      'This banner shows your total missing commissions — how much money you may be owed. Track cases as Open, Investigating, Disputed with Carrier, or Resolved.',
    icon: AlertCircle,
    placement: 'bottom',
  },
  {
    target: 'missing-filters',
    page: '/missing',
    title: 'Filter & Investigate',
    description:
      'Filter by carrier, status (Open, Investigating, Disputed, Resolved, False Positive), or period to focus on the most important cases first.',
    icon: Search,
    placement: 'bottom',
  },
  {
    target: 'missing-table',
    page: '/missing',
    title: 'Missing Payments Table',
    description:
      'Each row is a potential missing payment. Update statuses as you investigate, dispute with carriers, or mark as resolved when payment comes through.',
    icon: AlertCircle,
    placement: 'top',
  },

  // ── Producers Page (Steps 23-24) ──
  {
    target: 'producers-add-btn',
    page: '/producers',
    title: 'Add Producer',
    description:
      'Add sub-producers to your agency. Set up their NPN, email, and commission split rules to automatically calculate what each producer earns.',
    icon: Plus,
    placement: 'bottom',
  },
  {
    target: 'producers-table',
    page: '/producers',
    title: 'Producer Overview',
    description:
      'See each producer\'s NPN, email, active policies count, and commission earnings — this month and year-to-date. Click a name to view their full profile and history.',
    icon: Users,
    placement: 'top',
  },

  // ── Reports Page (Steps 25-26) ──
  {
    target: 'reports-selector',
    page: '/reports',
    title: 'Report Types',
    description:
      'Choose from 6 report types: Commission by Carrier, by Producer, by Policy Type, Chargeback Summary, Year-over-Year trends, or Missing Payments summaries.',
    icon: BarChart2,
    placement: 'right',
  },
  {
    target: 'reports-view',
    page: '/reports',
    title: 'Report View',
    description:
      'Your generated report appears here with charts and data tables. Each report can be filtered by date range and exported for your records.',
    icon: BarChart2,
    placement: 'left',
  },

  // ── Settings Page (Steps 27-29) ──
  {
    target: 'settings-billing-link',
    page: '/settings',
    title: 'Membership & Billing',
    description:
      'Manage your subscription plan, view usage details, and update payment information from this card.',
    icon: CreditCard,
    placement: 'bottom',
  },
  {
    target: 'settings-tabs',
    page: '/settings',
    title: 'Profile & Notifications',
    description:
      'Switch between tabs to update your profile name, configure email notification preferences (weekly summaries, renewal alerts, payment alerts), or manage your team.',
    icon: Settings,
    placement: 'bottom',
  },
  {
    target: 'settings-team-section',
    page: '/settings',
    title: 'Team Management',
    description:
      'Invite team members, assign roles (Admin, Producer, Viewer), and manage access control for your agency. That\'s the end of the tour — you\'re all set! 🎉',
    icon: Sparkles,
    placement: 'top',
  },
];
