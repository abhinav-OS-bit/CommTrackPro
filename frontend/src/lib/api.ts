/**
 * Typed API client for CommiFlow frontend.
 * All requests go to the Express backend at NEXT_PUBLIC_API_URL.
 * The Supabase access token is automatically attached as a Bearer header.
 */
import { createClient } from '@/lib/supabase/client';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

// ─── Helper ───────────────────────────────────────────────────────────────────

// Cache auth headers to avoid calling getSession() on every API call
let cachedAuthHeaders: { headers: HeadersInit; expires: number } | null = null;
const AUTH_HEADERS_TTL = 30 * 1000; // 30 seconds

async function getAuthHeaders(): Promise<HeadersInit> {
  // Return cached headers if still valid
  if (cachedAuthHeaders && cachedAuthHeaders.expires > Date.now()) {
    return cachedAuthHeaders.headers;
  }

  const supabase = createClient();
  // Use getSession() for token (faster than getUser() which makes a network request)
  const { data: { session } } = await supabase.auth.getSession();

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
  }

  // Cache the result
  cachedAuthHeaders = { headers, expires: Date.now() + AUTH_HEADERS_TTL };

  return headers;
}

/**
 * Clear the cached auth headers. Call this after login/signup so that
 * subsequent API calls pick up the fresh Supabase session token.
 */
export function clearAuthCache() {
  cachedAuthHeaders = null;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  isRetry = false
): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      clearAuthCache();
      if (!isRetry) {
        // Retry once to let Supabase auto-refresh the token
        return apiFetch<T>(path, options, true);
      }
      const supabase = createClient();
      supabase.auth.signOut().catch(() => {});
      window.location.href = '/?auth=login';
    }

    const body = await res.json().catch(() => ({ error: res.statusText }));
    const err = new Error(body.error ?? `API error ${res.status}`) as Error & {
      status: number;
      details?: Record<string, string>;
      upgradeUrl?: string;
    };
    err.status = res.status;
    if (body.details) err.details = body.details;
    if (body.upgradeUrl) err.upgradeUrl = body.upgradeUrl;
    throw err;
  }

  return res.json() as Promise<T>;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MeResponse {
  name: string;
  email: string;
  agencyId: string;
  role: string;
  missingCount: number;
  onboardingCompleted: boolean;
  planTier: string;
  trialEndsAt: string | null;
  upcomingRenewals7d: number;
  notificationPrefs?: {
    weeklySummary: boolean;
    renewalAlerts: boolean;
    paymentAlerts: boolean;
  };
}

export interface OnboardingStep {
  id: string;
  label: string;
  completed: boolean;
  href: string;
}

export interface OnboardingStatusResponse {
  steps: OnboardingStep[];
}

export interface OnboardingCreateResponse {
  agencyId: string;
}

// Carrier types
export interface CommissionSchedule {
  id: string;
  carrierId: string;
  productType: string;
  policyYear: number;
  rateType: 'PERCENTAGE' | 'FLAT';
  rateValue: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  notes: string | null;
  createdAt: string;
}

export interface Carrier {
  id: string;
  agencyId: string;
  name: string;
  naic: string | null;
  lineOfBusiness: string[];
  paymentFrequency: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  portalUrl: string | null;
  notes: string | null;
  isArchived: boolean;
  schedules: CommissionSchedule[];
  _count?: { policies: number };
  createdAt: string;
  updatedAt: string;
}

export interface CarrierCreateData {
  name: string;
  naic?: string;
  lineOfBusiness: string[];
  paymentFrequency: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  portalUrl?: string;
  notes?: string;
}

export interface ScheduleCreateData {
  productType: string;
  policyYear: number;
  rateType: 'PERCENTAGE' | 'FLAT';
  rateValue: number;
  effectiveFrom?: string;
  effectiveTo?: string;
  notes?: string;
}

// Policy types
export interface Policy {
  id: string;
  agencyId: string;
  carrierId: string;
  producerId: string | null;
  policyNumber: string;
  insuredName: string;
  insuredDob: string | null;
  productType: string;
  effectiveDate: string;
  renewalDate: string | null;
  annualPremium: number;
  status: string;
  notes: string | null;
  carrier?: { id: string; name: string };
  producer?: { id: string; name: string } | null;
  transactions?: unknown[];
  missingPayments?: unknown[];
  createdAt: string;
  updatedAt: string;
}

export interface PolicyCreateData {
  carrierId: string;
  producerId?: string;
  policyNumber: string;
  insuredName: string;
  insuredDob?: string;
  productType: string;
  effectiveDate: string;
  renewalDate?: string;
  annualPremium: number;
  status?: string;
  notes?: string;
}

export interface PoliciesResponse {
  data: Policy[];
  total: number;
  page: number;
  pageSize: number;
}

// Dashboard types
export interface DashboardData {
  commissionsThisMonth: number;
  commissionsLastMonth: number;
  commissionsYTD: number;
  missingCommissionsTotal: number;
  missingCommissionsCount: number;
  totalActivePolicies: number;
  recentTransactions: Array<{
    id: string;
    transactionDate: string;
    paymentType: string;
    policyNumber: string;
    insuredName: string;
    productType: string;
    premium: number;
    agencyCommission: number;
    carrier: { name: string };
    producer: { name: string } | null;
  }>;
  upcomingRenewals: Array<{
    id: string;
    policyNumber: string;
    insuredName: string;
    renewalDate: string;
    annualPremium: number;
    carrier: { name: string };
  }>;
  commissionsByMonth: Array<{ month: string; amount: number }>;
  topCarriers: Array<{ carrierId: string; carrierName: string; total: number }>;
  coverage: {
    carriersWithStatements: number;
    totalCarriers: number;
    period: string;
  };
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

/** Fetch the current user's DB profile + missing payment count. */
export async function getMe(): Promise<MeResponse> {
  return apiFetch<MeResponse>('/api/auth/me');
}

export async function updateProfile(data: { name?: string; notificationPrefs?: any }): Promise<MeResponse> {
  return apiFetch<MeResponse>('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// ─── Onboarding ───────────────────────────────────────────────────────────────

/** Create Agency + User records after Supabase sign-up. */
export async function createOnboarding(data: {
  agencyName: string;
  userName: string;
}): Promise<OnboardingCreateResponse> {
  return apiFetch<OnboardingCreateResponse>('/api/onboarding', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** Fetch the onboarding checklist steps. */
export async function getOnboardingStatus(): Promise<OnboardingStatusResponse> {
  return apiFetch<OnboardingStatusResponse>('/api/onboarding');
}

// ─── Carriers ─────────────────────────────────────────────────────────────────

export async function getCarriers(includeArchived = false): Promise<Carrier[]> {
  return apiFetch<Carrier[]>(`/api/carriers?includeArchived=${includeArchived}`);
}

export async function getCarrier(id: string): Promise<Carrier> {
  return apiFetch<Carrier>(`/api/carriers/${id}`);
}

export async function createCarrier(data: CarrierCreateData): Promise<Carrier> {
  return apiFetch<Carrier>('/api/carriers', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateCarrier(
  id: string,
  data: Partial<CarrierCreateData>
): Promise<Carrier> {
  return apiFetch<Carrier>(`/api/carriers/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function archiveCarrier(id: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/api/carriers/${id}`, {
    method: 'DELETE',
  });
}

export async function createSchedule(
  carrierId: string,
  data: ScheduleCreateData
): Promise<CommissionSchedule> {
  return apiFetch<CommissionSchedule>(`/api/carriers/${carrierId}/schedule`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function deleteSchedule(
  carrierId: string,
  scheduleId: string
): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(
    `/api/carriers/${carrierId}/schedule/${scheduleId}`,
    { method: 'DELETE' }
  );
}

// ─── Policies ─────────────────────────────────────────────────────────────────

export async function getPolicies(params?: {
  carrierId?: string;
  status?: string;
  search?: string;
  renewingIn?: number;
  page?: number;
  pageSize?: number;
}): Promise<PoliciesResponse> {
  const searchParams = new URLSearchParams();
  if (params?.carrierId) searchParams.set('carrierId', params.carrierId);
  if (params?.status) searchParams.set('status', params.status);
  if (params?.search) searchParams.set('search', params.search);
  if (params?.renewingIn) searchParams.set('renewingIn', String(params.renewingIn));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.pageSize) searchParams.set('pageSize', String(params.pageSize));

  const qs = searchParams.toString();
  return apiFetch<PoliciesResponse>(`/api/policies${qs ? `?${qs}` : ''}`);
}

export async function getPolicy(id: string): Promise<Policy> {
  return apiFetch<Policy>(`/api/policies/${id}`);
}

export async function createPolicy(data: PolicyCreateData): Promise<Policy> {
  return apiFetch<Policy>('/api/policies', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updatePolicy(
  id: string,
  data: Partial<PolicyCreateData>
): Promise<Policy> {
  return apiFetch<Policy>(`/api/policies/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function deletePolicy(id: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/api/policies/${id}`, {
    method: 'DELETE',
  });
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export async function getDashboard(): Promise<DashboardData> {
  return apiFetch<DashboardData>('/api/dashboard');
}

// ─── Statement types ──────────────────────────────────────────────────────────

export interface StatementRow {
  id: string;
  statementId: string;
  rowIndex: number;
  parsedPolicyNumber: string | null;
  parsedInsuredName: string | null;
  parsedProductType: string | null;
  parsedPremium: number | null;
  parsedCommission: number | null;
  parsedPaymentType: string | null;
  parsedEffectiveDate: string | null;
  confidenceScore: number;
  matchedPolicyId: string | null;
  carrierId?: string | null;
  reviewStatus: 'PENDING' | 'CONFIRMED' | 'CORRECTED' | 'SKIPPED';
  transactionId: string | null;
  matchedPolicy?: { id: string; policyNumber: string; insuredName: string } | null;
  createdAt: string;
}

export interface Statement {
  id: string;
  agencyId: string;
  carrierId: string | null;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath: string | null;
  statementPeriod: string | null;
  parseStatus: 'PENDING' | 'PROCESSING' | 'NEEDS_REVIEW' | 'CONFIRMED' | 'FAILED';
  totalRows: number;
  confirmedRows: number;
  skippedRows: number;
  totalAmount: number | null;
  parseError: string | null;
  carrier?: { id: string; name: string } | null;
  _count?: { rows: number };
  rows?: StatementRow[];
  createdAt: string;
  updatedAt: string;
}

export interface StatementsResponse {
  data: Statement[];
  total: number;
  page: number;
  pageSize: number;
}

export interface UploadStatementResponse {
  statementId: string;
  status: string;
}

export interface ConfirmStatementResponse {
  transactionsCreated: number;
  totalAmount: number;
  missingPaymentsFound: number;
}

// ─── Statements ───────────────────────────────────────────────────────────────

export async function getStatements(params?: {
  carrierId?: string;
  period?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<StatementsResponse> {
  const searchParams = new URLSearchParams();
  if (params?.carrierId) searchParams.set('carrierId', params.carrierId);
  if (params?.period) searchParams.set('period', params.period);
  if (params?.status) searchParams.set('status', params.status);
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.pageSize) searchParams.set('pageSize', String(params.pageSize));
  const qs = searchParams.toString();
  return apiFetch<StatementsResponse>(`/api/statements${qs ? `?${qs}` : ''}`);
}

export async function getStatement(id: string): Promise<Statement> {
  return apiFetch<Statement>(`/api/statements/${id}`);
}

export interface StatementRowsResponse {
  data: StatementRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  counts: {
    all: number;
    matched: number;
    needsReview: number;
    noMatch: number;
    skipped: number;
  };
}

export async function getStatementRows(
  statementId: string,
  params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }
): Promise<StatementRowsResponse> {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  if (params?.status) searchParams.set('status', params.status);
  if (params?.search) searchParams.set('search', params.search);
  const qs = searchParams.toString();
  return apiFetch<StatementRowsResponse>(`/api/statements/${statementId}/rows${qs ? `?${qs}` : ''}`);
}

export async function batchUpdateStatementRows(
  statementId: string,
  rowIds: string[],
  data: Partial<StatementRow>
): Promise<{ success: boolean; count: number }> {
  return apiFetch<{ success: boolean; count: number }>(`/api/statements/${statementId}/rows-batch`, {
    method: 'PATCH',
    body: JSON.stringify({ rowIds, data }),
  });
}

export async function uploadStatement(formData: FormData): Promise<UploadStatementResponse> {
  // Custom fetch — no JSON content-type header for multipart
  const supabase = (await import('@/lib/supabase/client')).createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: { session } } = await supabase.auth.getSession();

  const headers: HeadersInit = {};
  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
  }

  const res = await fetch(`${API_URL}/api/statements/upload`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error ?? `Upload failed (${res.status})`);
  }

  return res.json();
}

export async function updateStatementRow(
  statementId: string,
  rowId: string,
  data: Partial<StatementRow>
): Promise<StatementRow> {
  return apiFetch<StatementRow>(`/api/statements/${statementId}/rows/${rowId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function confirmStatement(
  statementId: string,
  carrierId?: string
): Promise<{ transactionsCreated: number; totalAmount: number; missingPaymentsFound: number }> {
  return apiFetch<{ transactionsCreated: number; totalAmount: number; missingPaymentsFound: number }>(`/api/statements/${statementId}/confirm`, {
    method: 'POST',
    body: carrierId ? JSON.stringify({ carrierId }) : undefined,
  });
}

// ─── Transaction types ────────────────────────────────────────────────────────

export interface Transaction {
  id: string;
  agencyId: string;
  carrierId: string;
  policyId: string | null;
  statementId: string | null;
  producerId: string | null;
  transactionDate: string;
  statementPeriod: string;
  paymentType: string;
  policyNumber: string;
  insuredName: string;
  productType: string;
  premium: number;
  commissionRate: number | null;
  agencyCommission: number;
  producerAmount: number;
  agencyNet: number;
  isReconciled: boolean;
  notes: string | null;
  carrier: { id: string; name: string };
  policy?: { id: string; policyNumber: string; insuredName: string } | null;
  producer?: { id: string; name: string } | null;
  statement?: { id: string; fileName: string } | null;
  createdAt: string;
}

export interface TransactionsResponse {
  data: Transaction[];
  total: number;
  page: number;
  pageSize: number;
  totals: {
    agencyCommission: number;
    producerAmount: number;
    agencyNet: number;
  };
}

export interface TransactionFilters {
  carrierId?: string;
  producerId?: string;
  paymentType?: string;
  statementPeriod?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// ─── Missing Payment types ──────────────────────────────────────────────────

export interface MissingPayment {
  id: string;
  agencyId: string;
  carrierId: string;
  policyId: string;
  statementPeriod: string;
  expectedAmount: number;
  actualAmount: number;
  variance: number;
  reason: string;
  status: string;
  notes: string | null;
  resolvedAt: string | null;
  carrier: { id: string; name: string };
  policy: {
    id: string;
    policyNumber: string;
    insuredName: string;
    productType: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface MissingPaymentsResponse {
  data: MissingPayment[];
  summary: {
    totalOpenVariance: number;
    openCount: number;
    investigatingCount: number;
    disputedCount: number;
    resolvedCount: number;
  };
  total: number;
  page: number;
}

export interface MissingPaymentFilters {
  carrierId?: string;
  status?: string;
  startPeriod?: string;
  endPeriod?: string;
  page?: number;
  pageSize?: number;
}

export interface DisputeExportData {
  agencyName: string;
  agencyNpn: string | null;
  carrierName: string;
  carrierContactName: string | null;
  carrierContactEmail: string | null;
  generatedDate: string;
  policy: {
    policyNumber: string;
    insuredName: string;
    productType: string;
    effectiveDate: string;
    annualPremium: number;
    producerName: string | null;
  };
  commissionSchedule: {
    productType: string;
    policyYear: number;
    rateType: string;
    rateValue: number;
  } | null;
  period: string;
  expectedAmount: number;
  actualAmount: number;
  variance: number;
  transactionHistory: {
    period: string;
    amount: number;
    paymentType: string;
  }[];
}

// ─── Transactions ─────────────────────────────────────────────────────────────

export async function getTransactions(
  filters?: TransactionFilters
): Promise<TransactionsResponse> {
  const searchParams = new URLSearchParams();
  if (filters?.carrierId) searchParams.set('carrierId', filters.carrierId);
  if (filters?.producerId) searchParams.set('producerId', filters.producerId);
  if (filters?.paymentType) searchParams.set('paymentType', filters.paymentType);
  if (filters?.statementPeriod) searchParams.set('statementPeriod', filters.statementPeriod);
  if (filters?.startDate) searchParams.set('startDate', filters.startDate);
  if (filters?.endDate) searchParams.set('endDate', filters.endDate);
  if (filters?.search) searchParams.set('search', filters.search);
  if (filters?.page) searchParams.set('page', String(filters.page));
  if (filters?.pageSize) searchParams.set('pageSize', String(filters.pageSize));
  if (filters?.sortBy) searchParams.set('sortBy', filters.sortBy);
  if (filters?.sortOrder) searchParams.set('sortOrder', filters.sortOrder);
  const qs = searchParams.toString();
  return apiFetch<TransactionsResponse>(`/api/transactions${qs ? `?${qs}` : ''}`);
}

export async function getTransaction(id: string): Promise<Transaction> {
  return apiFetch<Transaction>(`/api/transactions/${id}`);
}

export async function updateTransaction(
  id: string,
  data: { notes?: string; producerId?: string }
): Promise<Transaction> {
  return apiFetch<Transaction>(`/api/transactions/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function getTransactionExportUrl(
  format: 'csv' | 'excel',
  filters?: TransactionFilters
): string {
  const searchParams = new URLSearchParams();
  searchParams.set('format', format);
  if (filters?.carrierId) searchParams.set('carrierId', filters.carrierId);
  if (filters?.producerId) searchParams.set('producerId', filters.producerId);
  if (filters?.paymentType) searchParams.set('paymentType', filters.paymentType);
  if (filters?.statementPeriod) searchParams.set('statementPeriod', filters.statementPeriod);
  if (filters?.startDate) searchParams.set('startDate', filters.startDate);
  if (filters?.endDate) searchParams.set('endDate', filters.endDate);
  if (filters?.search) searchParams.set('search', filters.search);
  return `${API_URL}/api/transactions/export?${searchParams.toString()}`;
}

// ─── Missing Payments ─────────────────────────────────────────────────────────

export async function getMissingPayments(
  filters?: MissingPaymentFilters
): Promise<MissingPaymentsResponse> {
  const searchParams = new URLSearchParams();
  if (filters?.carrierId) searchParams.set('carrierId', filters.carrierId);
  if (filters?.status) searchParams.set('status', filters.status);
  if (filters?.startPeriod) searchParams.set('startPeriod', filters.startPeriod);
  if (filters?.endPeriod) searchParams.set('endPeriod', filters.endPeriod);
  if (filters?.page) searchParams.set('page', String(filters.page));
  if (filters?.pageSize) searchParams.set('pageSize', String(filters.pageSize));
  const qs = searchParams.toString();
  return apiFetch<MissingPaymentsResponse>(`/api/missing-payments${qs ? `?${qs}` : ''}`);
}

export async function updateMissingPayment(
  id: string,
  data: { status?: string; notes?: string }
): Promise<MissingPayment> {
  return apiFetch<MissingPayment>(`/api/missing-payments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function getDisputeExport(id: string): Promise<DisputeExportData> {
  return apiFetch<DisputeExportData>(`/api/missing-payments/${id}/dispute-export`);
}

export async function getMissingPaymentCount(): Promise<{ openCount: number }> {
  return apiFetch<{ openCount: number }>('/api/missing-payments/count');
}

// ─── Producer types ───────────────────────────────────────────────────────────

export interface SplitRule {
  id: string;
  agencyId: string;
  producerId: string;
  carrierId: string | null;
  policyId: string | null;
  splitType: 'PERCENTAGE' | 'FLAT';
  splitValue: number;
  priority: number;
  createdAt: string;
}

export interface Producer {
  id: string;
  agencyId: string;
  userId: string | null;
  name: string;
  email: string | null;
  npn: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  user?: { id: string; email: string; name: string } | null;
  splitRules?: SplitRule[];
  ytdCommission?: number;
  thisMonthCommission?: number;
  activePolicies?: number;
  _count?: { policies: number };
  recentTransactions?: Transaction[];
  commissionSummary?: {
    thisMonth: number;
    lastMonth: number;
    ytd: number;
    totalPolicies: number;
  };
}

export interface ProducerCreateData {
  name: string;
  email?: string;
  npn?: string;
  phone?: string;
}

export interface SplitRuleCreateData {
  carrierId?: string;
  policyId?: string;
  splitType: 'PERCENTAGE' | 'FLAT';
  splitValue: number;
  priority?: number;
}

export interface ProducerStatementResponse {
  producer: Producer;
  period: string;
  periodRaw: string;
  agencyName: string;
  transactions: {
    date: string;
    policyNumber: string;
    insuredName: string;
    carrier: string;
    productType: string;
    agencyCommission: number;
    splitPercent: number | null;
    producerAmount: number;
  }[];
  totals: {
    agencyCommission: number;
    producerAmount: number;
  };
}

// ─── Producers ────────────────────────────────────────────────────────────────

export async function getProducers(): Promise<Producer[]> {
  return apiFetch<Producer[]>('/api/producers');
}

export async function getProducer(id: string): Promise<Producer> {
  return apiFetch<Producer>(`/api/producers/${id}`);
}

export async function createProducer(data: ProducerCreateData): Promise<Producer> {
  return apiFetch<Producer>('/api/producers', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateProducer(
  id: string,
  data: Partial<ProducerCreateData> & { isActive?: boolean }
): Promise<Producer> {
  return apiFetch<Producer>(`/api/producers/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function deleteProducer(id: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/api/producers/${id}`, {
    method: 'DELETE',
  });
}

export async function createSplitRule(
  producerId: string,
  data: SplitRuleCreateData
): Promise<SplitRule> {
  return apiFetch<SplitRule>(`/api/producers/${producerId}/split-rules`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function deleteSplitRule(
  producerId: string,
  ruleId: string
): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(
    `/api/producers/${producerId}/split-rules/${ruleId}`,
    { method: 'DELETE' }
  );
}

export async function getProducerStatement(
  producerId: string,
  period: string
): Promise<ProducerStatementResponse> {
  return apiFetch<ProducerStatementResponse>(
    `/api/producers/${producerId}/statement?period=${period}`
  );
}

export function getProducerStatementPdfUrl(producerId: string, period: string): string {
  return `${API_URL}/api/producers/${producerId}/statement/send`;
}

// ─── Report types ─────────────────────────────────────────────────────────────

export interface ReportResponse {
  reportType: string;
  generatedAt: string;
  period: { start: string | null; end: string | null };
  data: Record<string, unknown>[];
  totals: Record<string, number>;
}

export interface ReportFilters {
  type: string;
  startDate?: string;
  endDate?: string;
  carrierId?: string;
  producerId?: string;
}

// ─── Reports ──────────────────────────────────────────────────────────────────

export async function getReport(filters: ReportFilters): Promise<ReportResponse> {
  const searchParams = new URLSearchParams();
  searchParams.set('type', filters.type);
  if (filters.startDate) searchParams.set('startDate', filters.startDate);
  if (filters.endDate) searchParams.set('endDate', filters.endDate);
  if (filters.carrierId) searchParams.set('carrierId', filters.carrierId);
  if (filters.producerId) searchParams.set('producerId', filters.producerId);
  return apiFetch<ReportResponse>(`/api/reports?${searchParams.toString()}`);
}

export async function exportReport(filters: ReportFilters, format: 'csv' | 'excel'): Promise<void> {
  const searchParams = new URLSearchParams();
  searchParams.set('type', filters.type);
  searchParams.set('format', format);
  if (filters.startDate) searchParams.set('startDate', filters.startDate);
  if (filters.endDate) searchParams.set('endDate', filters.endDate);
  if (filters.carrierId) searchParams.set('carrierId', filters.carrierId);
  if (filters.producerId) searchParams.set('producerId', filters.producerId);

  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}/api/reports/export?${searchParams.toString()}`, {
    headers,
  });

  if (!res.ok) {
    throw new Error(`Failed to export report: ${res.statusText}`);
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  
  const contentDisposition = res.headers.get('Content-Disposition');
  let filename = `${filters.type}-${new Date().toISOString().split('T')[0]}.${format === 'excel' ? 'xlsx' : 'csv'}`;
  if (contentDisposition) {
    const match = contentDisposition.match(/filename="?([^"]+)"?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

// ─── Forecast types ───────────────────────────────────────────────────────────

export interface ForecastMonth {
  period: string;
  projected: number;
  scheduleBased: number;
  historicalBased: number;
}

export interface ForecastData {
  months: ForecastMonth[];
  total90Day: number;
  activePolicyCount: number;
  carrierCount: number;
}

// ─── Forecast ─────────────────────────────────────────────────────────────────

export async function getForecast(): Promise<ForecastData> {
  return apiFetch<ForecastData>('/api/forecast');
}

// ─── Onboarding (additional) ──────────────────────────────────────────────────

export async function completeOnboarding(): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>('/api/onboarding/complete', {
    method: 'PATCH',
  });
}

// ─── Team types ───────────────────────────────────────────────────────────────

export interface TeamMember {
  id: string;
  authId: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'PRODUCER' | 'VIEWER';
  isActive: boolean;
  createdAt: string;
}

// ─── Team ─────────────────────────────────────────────────────────────────────

export async function getTeam(): Promise<TeamMember[]> {
  return apiFetch<TeamMember[]>('/api/team');
}

export async function inviteTeamMember(data: {
  email: string;
  name: string;
  role: 'ADMIN' | 'PRODUCER' | 'VIEWER';
}): Promise<TeamMember> {
  return apiFetch<TeamMember>('/api/team/invite', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateTeamMemberRole(
  userId: string,
  role: 'ADMIN' | 'PRODUCER' | 'VIEWER'
): Promise<TeamMember> {
  return apiFetch<TeamMember>(`/api/team/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export async function removeTeamMember(userId: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/api/team/${userId}`, {
    method: 'DELETE',
  });
}

// ─── Billing / Membership ─────────────────────────────────────────────────────

export interface BillingPlan {
  tier: string;
  name: string;
  limits: {
    maxCarriers: number | string;
    maxProducers: number | string;
    maxUsers: number | string;
  };
  pricing: { monthly: number; annual: number };
  isCurrent: boolean;
}

export interface BillingUsage {
  carriers: { used: number; limit: number | null };
  producers: { used: number; limit: number | null };
  users: { used: number; limit: number | null };
}

export interface BillingResponse {
  currentPlan: string;
  trialEndsAt: string | null;
  memberSince: string;
  hasPaymentMethod: boolean;
  usage: BillingUsage;
  plans: BillingPlan[];
}

export async function getBilling(): Promise<BillingResponse> {
  return apiFetch<BillingResponse>('/api/billing');
}

export async function changePlan(
  planTier: string
): Promise<{ success: boolean; newPlan: string; message: string }> {
  return apiFetch<{ success: boolean; newPlan: string; message: string }>(
    '/api/billing/change-plan',
    {
      method: 'POST',
      body: JSON.stringify({ planTier }),
    }
  );
}

export async function cancelPlan(): Promise<{
  success: boolean;
  message: string;
  trialEndsAt: string;
}> {
  return apiFetch<{ success: boolean; message: string; trialEndsAt: string }>(
    '/api/billing/cancel',
    { method: 'POST' }
  );
}
