import {
  CreatorCenterSnapshot,
  PremiumApplicationPayload,
  PremiumApplicationResult,
} from '../types/creatorCenter';
import { DEMO_CREATOR_CENTER_SNAPSHOT } from '../data/demoCreatorCenterData';

/**
 * Clean read-only + application-request adapter interface for MEEi Creator Center.
 *
 * SECURITY & ARCHITECTURE CONTRACT:
 * - Does NOT mutate existing MEEi Supabase tables, RLS policies, profiles, or balances.
 * - Creators can ONLY fetch their own scoped data (enforced server-side via auth.uid()).
 * - Creators CANNOT edit Beans, salary, withdrawal status, VIP/SVIP tier, or verification status.
 * - Wire `SupabaseCreatorCenterAdapter` later to read-only RPCs / Edge Functions.
 */
export interface ICreatorCenterService {
  fetchCreatorCenterSnapshot(
    authenticatedCreatorId: string
  ): Promise<CreatorCenterSnapshot>;

  submitPremiumCreatorApplication(
    payload: PremiumApplicationPayload
  ): Promise<PremiumApplicationResult>;
}

/**
 * Safe demo preview adapter returning clearly labelled placeholder data.
 * Prevents any accidental write or fake balance inflation.
 */
export class DemoCreatorCenterAdapter implements ICreatorCenterService {
  async fetchCreatorCenterSnapshot(
    _authenticatedCreatorId: string
  ): Promise<CreatorCenterSnapshot> {
    return Promise.resolve({
      ...DEMO_CREATOR_CENTER_SNAPSHOT,
      account: { ...DEMO_CREATOR_CENTER_SNAPSHOT.account },
      beans: {
        ...DEMO_CREATOR_CENTER_SNAPSHOT.beans,
        ledger: DEMO_CREATOR_CENTER_SNAPSHOT.beans.ledger.map((item) => ({
          ...item,
        })),
      },
      liveTargets: {
        ...DEMO_CREATOR_CENTER_SNAPSHOT.liveTargets,
        recentSessions:
          DEMO_CREATOR_CENTER_SNAPSHOT.liveTargets.recentSessions.map((s) => ({
            ...s,
          })),
      },
      premium: {
        ...DEMO_CREATOR_CENTER_SNAPSHOT.premium,
        criteria: DEMO_CREATOR_CENTER_SNAPSHOT.premium.criteria.map((c) => ({
          ...c,
        })),
      },
      salaryReports: DEMO_CREATOR_CENTER_SNAPSHOT.salaryReports.map((r) => ({
        ...r,
      })),
      withdrawals: DEMO_CREATOR_CENTER_SNAPSHOT.withdrawals.map((w) => ({
        ...w,
      })),
      subscriptionBenefits: {
        ...DEMO_CREATOR_CENTER_SNAPSHOT.subscriptionBenefits,
        benefits:
          DEMO_CREATOR_CENTER_SNAPSHOT.subscriptionBenefits.benefits.map(
            (b) => ({ ...b, iconName: b.icon, requirementLabel: b.requirement })
          ),
      },
    });
  }

  async submitPremiumCreatorApplication(
    payload: PremiumApplicationPayload
  ): Promise<PremiumApplicationResult> {
    if (!payload.creatorId || !payload.publicUserId) {
      return {
        acceptedForReview: false,
        referenceTicketId: 'ERR-UNAUTHENTICATED',
        message: 'Authenticated creator session is required.',
      };
    }

    return Promise.resolve({
      acceptedForReview: true,
      referenceTicketId: `PREM-REQ-${payload.publicUserId}`,
      message:
        'Application request queued in preview mode. Final eligibility & approval will be processed by MEEi Admin backend.',
    });
  }
}

export const defaultCreatorCenterService: ICreatorCenterService =
  new DemoCreatorCenterAdapter();
