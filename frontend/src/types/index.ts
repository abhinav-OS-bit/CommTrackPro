// ─── Enums (mirroring Prisma schema) ─────────────────────────────────────────

export type PlanTier = 'SOLO' | 'AGENCY' | 'AGENCY_PRO' | 'ENTERPRISE' | 'TRIAL';
export type UserRole = 'ADMIN' | 'PRODUCER' | 'VIEWER';
export type LineOfBusiness =
  | 'HEALTH'
  | 'LIFE'
  | 'PROPERTY'
  | 'CASUALTY'
  | 'ANNUITY'
  | 'DISABILITY'
  | 'DENTAL'
  | 'VISION'
  | 'MEDICARE_ADVANTAGE'
  | 'MEDICARE_SUPPLEMENT'
  | 'PART_D'
  | 'SMALL_GROUP'
  | 'LARGE_GROUP'
  | 'OTHER';
export type PaymentFreq = 'MONTHLY' | 'QUARTERLY' | 'ANNUALLY' | 'AS_EARNED';
export type RateType = 'PERCENTAGE' | 'FLAT';
export type PolicyStatus = 'ACTIVE' | 'LAPSED' | 'CANCELLED' | 'PENDING_RENEWAL' | 'TERMED';
export type SplitType = 'PERCENTAGE' | 'FLAT';
export type ParseStatus = 'PENDING' | 'PROCESSING' | 'NEEDS_REVIEW' | 'CONFIRMED' | 'FAILED';
export type RowStatus = 'PENDING' | 'CONFIRMED' | 'CORRECTED' | 'SKIPPED';
export type PaymentType =
  | 'NEW_BUSINESS'
  | 'RENEWAL'
  | 'BONUS'
  | 'OVERRIDE'
  | 'CHARGEBACK'
  | 'ADJUSTMENT';
export type MissingReason =
  | 'NO_PAYMENT_RECEIVED'
  | 'UNDERPAYMENT'
  | 'OVERPAYMENT'
  | 'LATE_PAYMENT'
  | 'CHARGEBACK_WITHOUT_NOTICE';
export type MissingStatus =
  | 'OPEN'
  | 'INVESTIGATING'
  | 'DISPUTED_WITH_CARRIER'
  | 'RESOLVED_PAID'
  | 'RESOLVED_WAIVED'
  | 'FALSE_POSITIVE';

// ─── Model Types (plain TS interfaces, no @prisma/client dependency) ──────────

export interface Agency {
  id: string;
  name: string;
  npn?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  planTier: PlanTier;
  stripeCustomerId?: string | null;
  stripeSubId?: string | null;
  trialEndsAt?: Date | null;
  isActive: boolean;
  onboardingCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  authId: string;
  agencyId: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Carrier {
  id: string;
  agencyId: string;
  name: string;
  naic?: string | null;
  lineOfBusiness: LineOfBusiness[];
  paymentFrequency: PaymentFreq;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  portalUrl?: string | null;
  notes?: string | null;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommissionSchedule {
  id: string;
  carrierId: string;
  productType: string;
  policyYear: number;
  rateType: RateType;
  rateValue: number;
  effectiveFrom: Date;
  effectiveTo?: Date | null;
  notes?: string | null;
  createdAt: Date;
}

export interface Policy {
  id: string;
  agencyId: string;
  carrierId: string;
  producerId?: string | null;
  policyNumber: string;
  insuredName: string;
  insuredDob?: Date | null;
  productType: string;
  effectiveDate: Date;
  renewalDate?: Date | null;
  annualPremium: number;
  status: PolicyStatus;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Producer {
  id: string;
  agencyId: string;
  userId?: string | null;
  name: string;
  email?: string | null;
  npn?: string | null;
  phone?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SplitRule {
  id: string;
  agencyId: string;
  producerId: string;
  carrierId?: string | null;
  policyId?: string | null;
  splitType: SplitType;
  splitValue: number;
  priority: number;
  createdAt: Date;
}

export interface Statement {
  id: string;
  agencyId: string;
  carrierId?: string | null;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath?: string | null;
  statementPeriod?: string | null;
  parseStatus: ParseStatus;
  totalRows: number;
  confirmedRows: number;
  skippedRows: number;
  totalAmount?: number | null;
  parseError?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StatementRow {
  id: string;
  statementId: string;
  rowIndex: number;
  parsedPolicyNumber?: string | null;
  parsedInsuredName?: string | null;
  parsedProductType?: string | null;
  parsedPremium?: number | null;
  parsedCommission?: number | null;
  parsedPaymentType?: PaymentType | null;
  parsedEffectiveDate?: Date | null;
  confidenceScore: number;
  matchedPolicyId?: string | null;
  reviewStatus: RowStatus;
  transactionId?: string | null;
  createdAt: Date;
}

export interface CommissionTransaction {
  id: string;
  agencyId: string;
  carrierId: string;
  policyId?: string | null;
  statementId?: string | null;
  producerId?: string | null;
  transactionDate: Date;
  statementPeriod: string;
  paymentType: PaymentType;
  policyNumber: string;
  insuredName: string;
  productType: string;
  premium: number;
  commissionRate?: number | null;
  agencyCommission: number;
  producerAmount: number;
  agencyNet: number;
  isReconciled: boolean;
  notes?: string | null;
  createdAt: Date;
}

export interface MissingPayment {
  id: string;
  agencyId: string;
  carrierId: string;
  policyId: string;
  statementPeriod: string;
  expectedAmount: number;
  actualAmount: number;
  variance: number;
  reason: MissingReason;
  status: MissingStatus;
  notes?: string | null;
  resolvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Composite / Relation Types ───────────────────────────────────────────────

export interface CarrierWithSchedules extends Carrier {
  schedules: CommissionSchedule[];
}

export interface PolicyWithRelations extends Policy {
  carrier: Carrier;
  producer: Producer | null;
}

export interface TransactionWithRelations extends CommissionTransaction {
  carrier: Carrier;
  policy: Policy | null;
  producer: Producer | null;
}

export interface MissingPaymentWithRelations extends MissingPayment {
  carrier: Carrier;
  policy: PolicyWithRelations;
}

export interface DashboardData {
  commissionsThisMonth: number;
  commissionsLastMonth: number;
  commissionsYTD: number;
  missingCommissionsTotal: number;
  missingCommissionsCount: number;
  totalActivePolicies: number;
  recentTransactions: TransactionWithRelations[];
  upcomingRenewals: PolicyWithRelations[];
  commissionsByMonth: { month: string; amount: number }[];
  topCarriers: { carrierId: string; carrierName: string; total: number }[];
}
