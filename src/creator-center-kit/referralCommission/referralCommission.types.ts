export type ReferralOrigin = 'DIRECT_INVITE' | 'INDIRECT_NETWORK';

export type CommissionPayoutStatus = 'PENDING_CLEARANCE' | 'PAYABLE_READY' | 'PAID';

export interface DirectReferredCreator {
  creatorId: string;
  displayName: string;
  handle: string;
  referralOrigin: ReferralOrigin;
  joinedDateIso: string;
  referredCreatorBeansEarned: number;
  milestoneTargetBeans: number;
  commissionProgressPct: number;
  serverComputedCommissionBeans: number;
  serverComputedCommissionInr: number;
  payoutStatus: CommissionPayoutStatus;
  readonly isServerCalculated: true;
  readonly allowManualEdit: false;
}

export interface ReferralCommissionSummary {
  directReferredCount: number;
  totalCommissionBeans: number;
  totalCommissionInr: number;
  pendingCommissionBeans: number;
  pendingCommissionInr: number;
  payableCommissionBeans: number;
  payableCommissionInr: number;
  lastServerSyncIso: string;
  readonly serverAuthoritative: true;
  readonly userEditable: false;
}

export interface ReferralCommissionPayload {
  summary: ReferralCommissionSummary;
  directCreators: ReadonlyArray<DirectReferredCreator>;
}
