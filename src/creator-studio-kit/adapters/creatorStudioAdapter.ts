import type {
  CameraFacing,
  StudioModeId,
  VideoFilterId,
} from "../types/creatorStudio";

/**
 * Contract only. No implementation is wired to the active MEEi app.
 * The authenticated Supabase session is the identity source; callers must
 * never supply a user ID, creator role, country-admin role, or entitlement.
 */

export type CreatorStudioAccessDecision =
  | {
      allowed: true;
      checkedAt: string;
    }
  | {
      allowed: false;
      reason:
        | "not_authenticated"
        | "application_required"
        | "pending_review"
        | "not_approved"
        | "suspended"
        | "account_restricted"
        | "unsupported_mode";
      message: string;
      checkedAt: string;
    };

export interface CreatorStudioLiveSetup {
  /** Only the existing public video-Live lifecycle is currently contractable. */
  mode: Extract<StudioModeId, "live">;
  title: string;
  countryCode: string;
  countryName: string;
  displayName: string;
  category: string;
  cameraFacing: CameraFacing;
  filterId: VideoFilterId;
  cameraEnabled: boolean;
  microphoneEnabled: boolean;
}

export interface CreatorStudioRoomCredentials {
  url: string;
  token: string;
  roomName: string;
  role: "creator";
}

export interface CreatorStudioStartedRoom {
  credentials: CreatorStudioRoomCredentials;
  /** Room is not publicly discoverable until video publication is verified. */
  activationRequired: true;
}

export interface CreatorStudioActivationInput {
  roomName: string;
  title: string;
  countryCode: string;
  countryName: string;
}

export interface CreatorStudioActiveSession {
  sessionId: string;
  status: "live";
}

export interface CreatorStudioAdapter {
  /**
   * Preflight UX only. startVideoLive and activateVideoLive MUST independently
   * re-check authorization on the server; this result is never an auth token.
   */
  checkCreatorAccess(): Promise<CreatorStudioAccessDecision>;

  /**
   * Server validates the current Supabase user, creator approval, account
   * standing, rate limits, and duplicate-session rules before issuing a room.
   */
  startVideoLive(
    setup: CreatorStudioLiveSetup,
  ): Promise<CreatorStudioStartedRoom>;

  /**
   * Call only after the SDK confirms the authenticated creator is publishing
   * camera video. Server must re-check approval/standing and room ownership.
   */
  activateVideoLive(
    input: CreatorStudioActivationInput,
  ): Promise<CreatorStudioActiveSession>;

  heartbeat(sessionId: string): Promise<void>;

  /** Ends an activated session; do not locally mark ended on server failure. */
  endLive(sessionId: string): Promise<void>;

  /** Cleans up a room that was created but never activated. */
  cancelUnactivatedLive(roomName: string): Promise<void>;
}

/**
 * Current backend mapping boundary:
 * - start: title, country_code, country_name, display_name
 * - activate: room_name, title, country_code, country_name
 * - heartbeat/end/cancel: existing session/room identifiers
 *
 * category, cameraFacing, filterId and local camera/microphone toggles are
 * setup/presentation inputs only in the inspected current API. Do not claim
 * they are persisted, server-enforced, or authorization signals.
 *
 * The current verified start/activate API has no creator approval check yet.
 * No concrete adapter may be enabled until the server-side eligibility and
 * scoped admin approval workflow has been implemented and tested.
 *
 * 1v1 PK invitations exist only for already-live sessions. Multi PK, public
 * audio room, private audio room, and private invite-code lifecycle are not
 * established by this adapter and must remain unavailable in production
 * until their own server-authoritative contracts exist.
 */
