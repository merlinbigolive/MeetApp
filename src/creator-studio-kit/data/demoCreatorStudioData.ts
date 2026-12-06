import {
  CreatorCandidate,
  GiftItem,
  LiveChatMessage,
  PunishmentRuleOption,
  SeatJoinRequest,
  SeatParticipant,
  VideoFilterPreset,
  ViewerIdentity,
} from "../types/creatorStudio";

export const DEMO_CREATOR = {
  name: "Aarav Sharma",
  handle: "@aarav.live",
  publicId: "MEEI-104920",
  country: "India (IST)",
  timezoneLabel: "Asia/Kolkata (UTC+05:30)",
  utcOffsetMinutes: 330,
  avatarInitials: "AS",
  followersCount: "148.4K",
};

export const LIVE_CATEGORIES = [
  "Music & Acoustic",
  "Talk & Late Night",
  "Gaming & Esports",
  "Dance & Stage",
  "Lifestyle & Q&A",
];

export const VIDEO_FILTERS: VideoFilterPreset[] = [
  { id: "none", label: "Original", badge: "RAW", overlayColor: "transparent" },
  { id: "espresso_glow", label: "Espresso Glow", badge: "WARM", overlayColor: "rgba(231, 186, 94, 0.14)" },
  { id: "golden_hour", label: "Golden Hour", badge: "GOLD", overlayColor: "rgba(245, 158, 11, 0.18)" },
  { id: "velvet_crisp", label: "Velvet Crisp", badge: "HD+", overlayColor: "rgba(255, 247, 236, 0.06)" },
  { id: "noir_soft", label: "Noir Lounge", badge: "MOOD", overlayColor: "rgba(13, 8, 6, 0.28)" },
];

export const EMOJI_COLLECTION = [
  "🔥", "✨", "💎", "🎁", "👑", "🎶", "👏", "❤️",
  "🙌", "🤩", "⚡", "🎯", "🏆", "💬", "🎉", "🌟",
  "😎", "🫶", "🎤", "📸", "💫", "🌹", "🍀", "🔔",
];

export const PK_CANDIDATES: CreatorCandidate[] = [
  {
    id: "cand-1",
    publicId: "MEEI-552109",
    name: "Rhea Kapoor",
    handle: "@rheak",
    country: "India",
    timezoneLabel: "IST (UTC+05:30)",
    utcOffsetMinutes: 330,
    avatarInitials: "RK",
    avatarBg: "#3A2214",
    isOnline: true,
    level: 42,
    bio: "Acoustic sets & high-energy evening PK battles.",
  },
  {
    id: "cand-2",
    publicId: "MEEI-778341",
    name: "Tariq Mansoor",
    handle: "@tariq.stage",
    country: "UAE",
    timezoneLabel: "GST (UTC+04:00)",
    utcOffsetMinutes: 240,
    avatarInitials: "TM",
    avatarBg: "#2C1D14",
    isOnline: true,
    level: 38,
    bio: "Host & vocal entertainer from Dubai.",
  },
  {
    id: "cand-3",
    publicId: "MEEI-912044",
    name: "Nadia Al-Mansoor",
    handle: "@nadia.vibe",
    country: "Saudi Arabia",
    timezoneLabel: "AST (UTC+03:00)",
    utcOffsetMinutes: 180,
    avatarInitials: "NM",
    avatarBg: "#3F2617",
    isOnline: true,
    level: 47,
    bio: "Interactive talk shows & community challenges.",
  },
  {
    id: "cand-4",
    publicId: "MEEI-309812",
    name: "Devon Brooks",
    handle: "@devonb",
    country: "United Kingdom",
    timezoneLabel: "GMT (UTC+00:00)",
    utcOffsetMinutes: 0,
    avatarInitials: "DB",
    avatarBg: "#261A13",
    isOnline: false,
    level: 35,
    bio: "DJ sets & late-session streams.",
  },
];

export const DEMO_VIEWERS: ViewerIdentity[] = [
  {
    id: "v-1",
    publicUserId: "MEEI-882910",
    username: "Kabir Verma",
    isBot: false,
    avatarInitials: "KV",
    avatarBg: "#3D2618",
    role: "viewer",
    isMuted: false,
    joinedAgo: "4m ago",
    country: "India",
  },
  {
    id: "v-2",
    publicUserId: "MEEI-640128",
    username: "Ananya Sen",
    isBot: false,
    avatarInitials: "AS",
    avatarBg: "#4A2E1B",
    role: "moderator",
    isMuted: false,
    joinedAgo: "11m ago",
    country: "India",
  },
  {
    id: "v-3",
    publicUserId: "BOT-SYS-781",
    username: "RoomGreeter_01",
    isBot: true,
    botTag: "System Bot",
    avatarInitials: "B1",
    avatarBg: "#1A293B",
    role: "viewer",
    isMuted: false,
    joinedAgo: "Live start",
    country: "System",
  },
  {
    id: "v-4",
    publicUserId: "BOT-SYS-782",
    username: "StreamPulse_02",
    isBot: true,
    botTag: "System Bot",
    avatarInitials: "B2",
    avatarBg: "#1A293B",
    role: "viewer",
    isMuted: false,
    joinedAgo: "Live start",
    country: "System",
  },
  {
    id: "v-5",
    publicUserId: "MEEI-419820",
    username: "Zaid Siddiqui",
    isBot: false,
    avatarInitials: "ZS",
    avatarBg: "#352115",
    role: "viewer",
    isMuted: false,
    joinedAgo: "2m ago",
    country: "UAE",
  },
];

export const INITIAL_CHAT_MESSAGES: LiveChatMessage[] = [
  {
    id: "m-1",
    senderName: "Kabir Verma",
    senderPublicId: "MEEI-882910",
    isBot: false,
    text: "Audio and lighting look super clean tonight!",
    timestamp: "10:41",
  },
  {
    id: "m-2",
    senderName: "RoomGreeter_01",
    senderPublicId: "BOT-SYS-781",
    isBot: true,
    text: "Welcome to MEEi Live! Please keep chat respectful.",
    timestamp: "10:42",
  },
  {
    id: "m-3",
    senderName: "Ananya Sen",
    senderPublicId: "MEEI-640128",
    isBot: false,
    text: "Ready for the PK round whenever you are ✨",
    timestamp: "10:44",
  },
];

export const FREE_GIFTS: GiftItem[] = [
  { id: "fg-1", name: "Rose Spark", icon: "🌹", category: "free", displayLabel: "Free" },
  { id: "fg-2", name: "High Five", icon: "🙌", category: "free", displayLabel: "Free" },
  { id: "fg-3", name: "Good Vibes", icon: "🍀", category: "free", displayLabel: "Free" },
  { id: "fg-4", name: "Clap Burst", icon: "👏", category: "free", displayLabel: "Free" },
];

export const PAID_GIFTS: GiftItem[] = [
  { id: "pg-1", name: "Espresso Crown", icon: "👑", category: "paid", displayLabel: "Preview Pack A" },
  { id: "pg-2", name: "Golden Gem", icon: "💎", category: "paid", displayLabel: "Preview Pack B" },
  { id: "pg-3", name: "Starlight Chest", icon: "🎁", category: "paid", displayLabel: "Preview Pack C" },
  { id: "pg-4", name: "Thunder Stage", icon: "⚡", category: "paid", displayLabel: "Preview Pack D" },
];

export const INITIAL_MULTI_SEATS: SeatParticipant[] = [
  {
    seatIndex: 1,
    occupantName: "Aarav Sharma (Host)",
    publicUserId: "MEEI-104920",
    isHost: true,
    isMuted: false,
    isCameraOn: true,
    score: 1420,
    team: "Team A",
    avatarInitials: "AS",
  },
  {
    seatIndex: 2,
    occupantName: "Rhea Kapoor",
    publicUserId: "MEEI-552109",
    isHost: false,
    isMuted: false,
    isCameraOn: true,
    score: 1385,
    team: "Team B",
    avatarInitials: "RK",
  },
  {
    seatIndex: 3,
    occupantName: "Tariq Mansoor",
    publicUserId: "MEEI-778341",
    isHost: false,
    isMuted: true,
    isCameraOn: true,
    score: 1190,
    team: "Team A",
    avatarInitials: "TM",
  },
  {
    seatIndex: 4,
    occupantName: "Nadia Al-Mansoor",
    publicUserId: "MEEI-912044",
    isHost: false,
    isMuted: false,
    isCameraOn: false,
    score: 1250,
    team: "Team B",
    avatarInitials: "NM",
  },
];

export const INITIAL_SEAT_REQUESTS: SeatJoinRequest[] = [
  {
    id: "req-1",
    userId: "u-101",
    publicUserId: "MEEI-882910",
    username: "Kabir Verma",
    requestedSeat: 2,
    avatarInitials: "KV",
  },
  {
    id: "req-2",
    userId: "u-102",
    publicUserId: "MEEI-419820",
    username: "Zaid Siddiqui",
    requestedSeat: 3,
    avatarInitials: "ZS",
  },
];

export const PUNISHMENT_RULE_OPTIONS: PunishmentRuleOption[] = [
  {
    id: "rule-1",
    title: "Configurable Prompt A (Pending Approval)",
    description: "Placeholder creative prompt slot for post-PK stage activity.",
    statusNote: "Configurable • Awaiting policy sign-off",
  },
  {
    id: "rule-2",
    title: "Configurable Prompt B (Pending Approval)",
    description: "Placeholder friendly challenge slot with no financial deduction.",
    statusNote: "Configurable • No monetary rules in UI kit",
  },
  {
    id: "rule-3",
    title: "Custom Host Note",
    description: "Creator-entered custom text prompt for non-monetary stage play.",
    statusNote: "Custom draft text only",
  },
];
