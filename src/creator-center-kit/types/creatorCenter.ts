import { Ionicons } from '@expo/vector-icons';
import { ReferralCommissionPayload } from '../referralCommission/referralCommission.types';

export type CreatorScreenId =
  | 'HOME'
  | 'BEANS_HISTORY'
  | 'LIVE_TARGETS'
  | 'PREMIUM_ELIGIBILITY'
  | 'SALARY_REPORT'
  | 'WITHDRAWAL_HISTORY'
  | 'SUBSCRIPTION_BENEFITS'
  | 'REFERRAL_COMMISSION';

export type RecordStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';

export type SubscriptionTier = 'FREE' | 'VIP' | 'SVIP';

export interface CreatorAccountSummary {
  /** Internal authenticated user id; omitted in the isolated demo preview. */
  id?: string;
  publicUserId: string;
  countryCode: string;
  name: string;
  handle: string;
  tagline?: string;
  avatarUri?: string;
  verified: boolean;
  accountStatusLabel: string;
  accountAgeDays: number;
  subscriptionTier: SubscriptionTier;
  subscriptionValidUntilLabel: string;
}

export interface BeansLedgerItem {
  id: string;
  title: string;
  sourceLabel: string;
  beansAmount: number;
  referenceRateInr: number;
  recordedAtLabel: string;
  status: RecordStatus;
  note?: string;
}

export interface BeansOverview {
  availableBeans: number;
  pendingSettlementBeans: number;
  lifetimeEarnedBeans: number;
  approvedReferenceRateInr: number;
  referenceRateDisclaimer: string;
  ledger: BeansLedgerItem[];
}

export interface LiveSessionItem {
  id: string;
  dateLabel: string;
  durationMinutes: number;
  validForSalary: boolean;
  roomTypeLabel: string;
  beansReceived: number;
}

export interface MonthlyTargetProgress {
  cycleLabel: string;
  liveDaysCompleted: number;
  liveDaysTarget: number;
  eligibleHoursCompleted: number;
  eligibleHoursTarget: number;
  monthlyBeansCompleted: number;
  monthlyBeansTarget: number;
  minDailyMinutesRule: number;
  recentSessions: LiveSessionItem[];
}

export type PremiumEligibilityStatus =
  | 'NOT_ELIGIBLE'
  | 'ELIGIBLE_TO_APPLY'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED';

export interface PremiumCriterionItem {
  id: string;
  label: string;
  currentValueLabel: string;
  requiredValueLabel: string;
  met: boolean;
}

export interface PremiumEligibilityInfo {
  status: PremiumEligibilityStatus;
  statusNote: string;
  lastUpdatedLabel: string;
  canSubmitApplication: boolean;
  criteria: PremiumCriterionItem[];
}

export interface MonthlySalaryReportItem {
  id: string;
  monthLabel: string;
  eligibleDays: number;
  eligibleHours: number;
  qualifiedBeans: number;
  referenceRateInr: number;
  authoritativeNetSalaryInr: number | null;
  status: RecordStatus;
  reviewedByNote: string;
  settledDateLabel?: string;
}

export interface WithdrawalRecordItem {
  id: string;
  referenceCode: string;
  requestedAtLabel: string;
  beansDebited: number;
  referenceInrValue: number;
  payoutMethodLabel: string;
  maskedDestination: string;
  status: RecordStatus;
  remarks: string;
}

export interface CreatorBenefitItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  /** Compatibility aliases consumed by the supplied Creator Center screen. */
  iconName: keyof typeof Ionicons.glyphMap;
  unlocked: boolean;
  requirement: string;
  requirementLabel: string;
}

export interface SubscriptionAndBenefitsInfo {
  currentTier: SubscriptionTier;
  validityLabel: string;
  accountingSeparationNotice: string;
  benefits: CreatorBenefitItem[];
}

export interface CreatorCenterSnapshot {
  isDemoPreview: boolean;
  account: CreatorAccountSummary;
  beans: BeansOverview;
  liveTargets: MonthlyTargetProgress;
  premium: PremiumEligibilityInfo;
  salaryReports: MonthlySalaryReportItem[];
  withdrawals: WithdrawalRecordItem[];
  subscriptionBenefits: SubscriptionAndBenefitsInfo;
  /** Optional server-authoritative direct-referral ledger; never populated by demo defaults. */
  referralCommission?: ReferralCommissionPayload | null;
}

export interface PremiumApplicationRequest {
  publicUserId: string;
  primaryCategory: string;
  note?: string;
}

export interface PremiumApplicationSubmissionResult {
  queued: boolean;
  ticketReference: string;
  message: string;
}

/** Backward-compatible payload/result contract used by the supplied Premium screen. */
export interface PremiumApplicationPayload {
  creatorId?: string;
  publicUserId: string;
  preferredCategory: string;
  contactNote?: string;
}

export interface PremiumApplicationResult {
  acceptedForReview: boolean;
  referenceTicketId: string;
  message: string;
}
