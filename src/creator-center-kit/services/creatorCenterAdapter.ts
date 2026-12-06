import {
  CreatorCenterSnapshot,
  PremiumApplicationPayload,
  PremiumApplicationResult,
} from '../types/creatorCenter';
import { DEMO_CREATOR_CENTER_SNAPSHOT } from '../data/demoCreatorCenterData';

/**
 * Read-only Creator Center service contract.
 *
 * Production implementations must derive ownership from the verified Supabase
 * session on the server. The authenticatedCreatorId argument is a navigation
 * context only and must never be trusted as authorization.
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
 * Fail-closed service used until a verified authenticated backend is injected.
 * It never returns demo balances or creates success-shaped application tickets.
 */
export class UnavailableCreatorCenterService implements ICreatorCenterService {
  async fetchCreatorCenterSnapshot(
    _authenticatedCreatorId: string
  ): Promise<CreatorCenterSnapshot> {
    throw new Error(
      'Creator Center data is not connected to the authenticated backend yet.'
    );
  }

  async submitPremiumCreatorApplication(
    _payload: PremiumApplicationPayload
  ): Promise<PremiumApplicationResult> {
    return {
      acceptedForReview: false,
      referenceTicketId: '',
      message:
        'Premium applications are unavailable until the secure Creator Center backend is connected.',
    };
  }
}

/**
 * Explicit demo-only adapter for isolated UI previews. Never use as the
 * default service for an authenticated app route.
 */
export class DemoCreatorCenterAdapter implements ICreatorCenterService {
  async fetchCreatorCenterSnapshot(
    _authenticatedCreatorId: string
  ): Promise<CreatorCenterSnapshot> {
    return {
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
            (b) => ({ ...b })
          ),
      },
    };
  }

  async submitPremiumCreatorApplication(
    _payload: PremiumApplicationPayload
  ): Promise<PremiumApplicationResult> {
    return {
      acceptedForReview: false,
      referenceTicketId: '',
      message:
        'This is demo preview data. No application was sent to MEEi Admin.',
    };
  }
}

export const unavailableCreatorCenterService: ICreatorCenterService =
  new UnavailableCreatorCenterService();

let activeCreatorCenterService: ICreatorCenterService =
  unavailableCreatorCenterService;

/**
 * The original Premium screen imports this stable proxy directly. The
 * Navigator points it at the same injected service instance used for snapshot
 * loading, without modifying the supplied screen source.
 */
export const defaultCreatorCenterService: ICreatorCenterService = {
  fetchCreatorCenterSnapshot: (authenticatedCreatorId) =>
    activeCreatorCenterService.fetchCreatorCenterSnapshot(
      authenticatedCreatorId
    ),
  submitPremiumCreatorApplication: (payload) =>
    activeCreatorCenterService.submitPremiumCreatorApplication(payload),
};

export const setDefaultCreatorCenterService = (
  service?: ICreatorCenterService
): void => {
  activeCreatorCenterService = service ?? unavailableCreatorCenterService;
};
