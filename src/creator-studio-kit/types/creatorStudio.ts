export type StudioModeId = "live" | "1v1_pk" | "multi_pk" | "audio_room" | "private_room";

export type PreLiveModeNavId = "live" | "multi_pk" | "punishment_pk" | "private_room";

export type UIStateMode =
  | "default"
  | "loading"
  | "empty"
  | "error"
  | "permission"
  | "reconnecting";

export type CameraFacing = "front" | "back";

export type VideoFilterId = "none" | "espresso_glow" | "golden_hour" | "velvet_crisp" | "noir_soft";

export interface VideoFilterPreset {
  id: VideoFilterId;
  label: string;
  badge: string;
  overlayColor: string;
}

export type NormalPkDuration = 5 | 10 | 15;
export type OfficialPkDuration = 5 | 10 | 15 | 30;
export type PrivateSeatCapacity = 4 | 8 | 12;

export interface CreatorCandidate {
  id: string;
  publicId: string;
  name: string;
  handle: string;
  country: string;
  timezoneLabel: string;
  utcOffsetMinutes: number;
  avatarInitials: string;
  avatarBg: string;
  isOnline: boolean;
  level: number;
  bio: string;
}

export interface ViewerIdentity {
  id: string;
  publicUserId: string;
  username: string;
  isBot: boolean;
  botTag?: string;
  avatarInitials: string;
  avatarBg: string;
  role: "viewer" | "moderator" | "guest";
  isMuted: boolean;
  joinedAgo: string;
  country: string;
}

export interface LiveChatMessage {
  id: string;
  senderName: string;
  senderPublicId: string;
  isBot: boolean;
  text: string;
  timestamp: string;
  giftBadge?: string;
}

export interface SeatParticipant {
  seatIndex: number;
  occupantName?: string;
  publicUserId?: string;
  isHost?: boolean;
  isMuted: boolean;
  isCameraOn?: boolean;
  score?: number;
  team?: "Team A" | "Team B" | "Solo";
  avatarInitials?: string;
}

export interface SeatJoinRequest {
  id: string;
  userId: string;
  publicUserId: string;
  username: string;
  requestedSeat: number;
  avatarInitials: string;
}

export interface GiftItem {
  id: string;
  name: string;
  icon: string;
  category: "free" | "paid";
  displayLabel: string;
}

export interface PunishmentRuleOption {
  id: string;
  title: string;
  description: string;
  statusNote: string;
}
