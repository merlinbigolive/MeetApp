import React, { useEffect, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  DEMO_CREATOR,
  EMOJI_COLLECTION,
  FREE_GIFTS,
  INITIAL_SEAT_REQUESTS,
  LIVE_CATEGORIES,
  PAID_GIFTS,
  PK_CANDIDATES,
  PUNISHMENT_RULE_OPTIONS,
  VIDEO_FILTERS,
} from "../data/demoCreatorStudioData";
import { studioTheme } from "../theme/creatorStudioTheme";
import {
  CameraFacing,
  CreatorCandidate,
  NormalPkDuration,
  OfficialPkDuration,
  PreLiveModeNavId,
  PrivateSeatCapacity,
  SeatJoinRequest,
  StudioModeId,
  UIStateMode,
  VideoFilterId,
} from "../types/creatorStudio";
import {
  ConfirmActionModal,
  GoldButton,
  SectionHeader,
  StudioCard,
  UIStateBanner,
} from "../components/StudioPrimitives";

interface Props {
  activeMode: StudioModeId;
  onSelectMode: (mode: StudioModeId) => void;
  onStartFullScreenLive: (config: {
    title: string;
    category: string;
    cameraFacing: CameraFacing;
    filterId: VideoFilterId;
    camOn: boolean;
    micOn: boolean;
  }) => void;
  onOpenPunishmentPk: () => void;
  uiState: UIStateMode;
  onResetState: () => void;
}

export const StudioHomeAndSetupsScreen: React.FC<Props> = ({
  activeMode,
  onSelectMode,
  onStartFullScreenLive,
  onOpenPunishmentPk,
  uiState,
  onResetState,
}) => {
  // Mode A: Live Setup state (also serves Pre-Live view)
  const [liveTitle, setLiveTitle] = useState("Evening Acoustic & Lounge Session");
  const [category, setCategory] = useState(LIVE_CATEGORIES[0]);
  const [cameraFacing, setCameraFacing] = useState<CameraFacing>("front");
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState<VideoFilterId>("espresso_glow");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [liveSettingsOpen, setLiveSettingsOpen] = useState(false);
  const [preLiveModeNav, setPreLiveModeNav] = useState<PreLiveModeNavId>("live");

  // Mode B: 1V1 PK state
  const [pkTab, setPkTab] = useState<"normal" | "official">("normal");
  const [normalDuration, setNormalDuration] = useState<NormalPkDuration>(5);
  const [selectedNormalHost, setSelectedNormalHost] = useState<CreatorCandidate>(PK_CANDIDATES[0]);
  const [normalReqSecondsLeft, setNormalReqSecondsLeft] = useState<number>(0);
  const [normalIncomingStatus, setNormalIncomingStatus] = useState<"pending" | "accepted" | "rejected" | "expired">("pending");
  const [profilePreviewHost, setProfilePreviewHost] = useState<CreatorCandidate | null>(null);

  const [officialCountry, setOfficialCountry] = useState("India");
  const [selectedOfficialHost, setSelectedOfficialHost] = useState<CreatorCandidate>(PK_CANDIDATES[0]);
  const [officialDuration, setOfficialDuration] = useState<OfficialPkDuration>(15);
  const [scheduledSlotLabel] = useState("2026-12-06 • 20:30");
  const [officialReqHoursLeft, setOfficialReqHoursLeft] = useState<number>(0);

  // Independent 1V1 PK toggles
  const [allowNormalPk, setAllowNormalPk] = useState(true);
  const [allowOfficialPk, setAllowOfficialPk] = useState(true);

  // Mode C: Multi PK state
  const [participantLimit, setParticipantLimit] = useState<number>(4);
  const [teamLayout, setTeamLayout] = useState<"2 Teams" | "Free-For-All">("2 Teams");
  const [invitedIds, setInvitedIds] = useState<string[]>(["cand-1", "cand-2"]);
  const [multiLiveActive, setMultiLiveActive] = useState(false);
  const [multiResultOpen, setMultiResultOpen] = useState(false);

  // Mode D: Public Audio Room state
  const [audioTitle, setAudioTitle] = useState("Late Night Stories & Open Mic");
  const [audioMuted, setAudioMuted] = useState(false);
  const [audioComments, setAudioComments] = useState<string[]>([
    "Welcome to the public audio stage!",
    "Raise hand to request a speaker seat.",
  ]);
  const [audioInput, setAudioInput] = useState("");
  const [seatRequests, setSeatRequests] = useState<SeatJoinRequest[]>(INITIAL_SEAT_REQUESTS);
  const [endAudioConfirm, setEndAudioConfirm] = useState(false);

  // Mode E: Private Audio Room state (manual 5-digit code only)
  const [manualFiveDigitCode, setManualFiveDigitCode] = useState("48291");
  const [roomLocked, setRoomLocked] = useState(false);
  const [roomClosed, setRoomClosed] = useState(false);
  const [friendCodeInput, setFriendCodeInput] = useState("");
  const [failedCodeAttempts, setFailedCodeAttempts] = useState(0);
  const [rateLimitedUntilNextTry, setRateLimitedUntilNextTry] = useState(false);
  const [privateSeatCapacity, setPrivateSeatCapacity] = useState<PrivateSeatCapacity>(4);
  const [privateComment, setPrivateComment] = useState("");
  const [privateComments, setPrivateComments] = useState<string[]>([
    "Private room active (hidden from public discovery).",
  ]);
  const [privateEmojiOpen, setPrivateEmojiOpen] = useState(false);
  const [privateGiftTab, setPrivateGiftTab] = useState<"free" | "paid">("free");

  // 1-minute Normal PK request expiry timer (60s)
  useEffect(() => {
    if (normalReqSecondsLeft <= 0) return;
    const timer = setInterval(() => {
      setNormalReqSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [normalReqSecondsLeft]);

  const sendNormalPkRequest = () => {
    setNormalReqSecondsLeft(60);
    setNormalIncomingStatus("pending");
  };

  const sendOfficialPkRequest = () => {
    setOfficialReqHoursLeft(4);
  };

  const submitFriendPrivateCode = () => {
    if (roomClosed) return;
    if (failedCodeAttempts >= 3) {
      setRateLimitedUntilNextTry(true);
      return;
    }
    if (friendCodeInput.trim() === manualFiveDigitCode.trim() && manualFiveDigitCode.length === 5) {
      setFailedCodeAttempts(0);
      setRateLimitedUntilNextTry(false);
      setPrivateComments((prev) => [
        ...prev,
        `Code verified — join request sent to host (${DEMO_CREATOR.name}).`,
      ]);
      setFriendCodeInput("");
    } else {
      const nextCount = failedCodeAttempts + 1;
      setFailedCodeAttempts(nextCount);
      if (nextCount >= 3) {
        setRateLimitedUntilNextTry(true);
      }
    }
  };

  const resetRateLimitPreview = () => {
    setFailedCodeAttempts(0);
    setRateLimitedUntilNextTry(false);
  };

  const handlePreLiveModeSelect = (navId: PreLiveModeNavId) => {
    setPreLiveModeNav(navId);
    if (navId === "live") {
      onSelectMode("live");
    } else if (navId === "multi_pk") {
      onSelectMode("multi_pk");
    } else if (navId === "punishment_pk") {
      onOpenPunishmentPk();
    } else if (navId === "private_room") {
      onSelectMode("private_room");
    }
  };

  const countries = ["India", "UAE", "Saudi Arabia", "United Kingdom"];
  const filteredOfficialHosts = PK_CANDIDATES.filter((c) => c.country === officialCountry);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <UIStateBanner stateMode={uiState} onResetState={onResetState} />

      {/* Creator Studio Home: 5 Dedicated Modes */}
      <StudioCard style={{ marginBottom: 12 }}>
        <SectionHeader
          title="MEEi Creator Studio"
          subtitle="Independent UI Kit • Sample Preview Data Only"
          rightBadge="5 MODES"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modeRow}>
          {(
            [
              { id: "live", label: "Live", icon: "videocam" },
              { id: "1v1_pk", label: "1V1 PK", icon: "flash" },
              { id: "multi_pk", label: "Multi PK", icon: "people" },
              { id: "audio_room", label: "Audio Room", icon: "mic" },
              { id: "private_room", label: "Private", icon: "lock-closed" },
            ] as const
          ).map((item) => {
            const active = activeMode === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => onSelectMode(item.id)}
                style={[styles.modeChip, active && styles.modeChipActive]}
              >
                <Ionicons
                  name={item.icon}
                  size={15}
                  color={active ? "#160E09" : studioTheme.colors.goldPrimary}
                />
                <Text style={[styles.modeChipText, active && styles.modeChipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </StudioCard>

      {/* MODE A: LIVE SETUP & PRE-LIVE CONTROLS */}
      {activeMode === "live" ? (
        <View style={{ gap: 12 }}>
          <StudioCard>
            <SectionHeader
              title="A. Live Broadcast Setup"
              subtitle="Full-screen camera preview, filters above Go Live, mode bar below Go Live"
              rightBadge={cameraFacing.toUpperCase()}
            />

            <View style={styles.cameraStage}>
              <View style={styles.cameraTopBadges}>
                <View style={styles.miniPill}>
                  <Text style={styles.miniPillText}>
                    {cameraFacing === "front" ? "Front Camera" : "Back Camera"}
                  </Text>
                </View>
                <View style={styles.miniPill}>
                  <Text style={styles.miniPillText}>
                    {camOn ? "Cam ON" : "Cam OFF"} • {micOn ? "Mic ON" : "Mic MUTED"}
                  </Text>
                </View>
              </View>

              <View style={styles.cameraCenterPlaceholder}>
                <Ionicons
                  name={camOn ? "videocam" : "videocam-off"}
                  size={34}
                  color={studioTheme.colors.goldPrimary}
                />
                <Text style={styles.cameraTitle}>
                  {camOn ? "Live Camera Preview Ready" : "Camera Preview Off"}
                </Text>
                <Text style={styles.cameraSub}>
                  {liveTitle} • {category}
                </Text>
              </View>

              <View style={styles.cameraQuickRow}>
                <TouchableOpacity
                  style={styles.camControlBtn}
                  onPress={() => setCameraFacing((f) => (f === "front" ? "back" : "front"))}
                >
                  <Ionicons name="camera-reverse-outline" size={16} color={studioTheme.colors.goldBright} />
                  <Text style={styles.camControlText}>Front / Back</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.camControlBtn}
                  onPress={() => setCamOn((v) => !v)}
                >
                  <Ionicons
                    name={camOn ? "videocam-outline" : "videocam-off-outline"}
                    size={16}
                    color={camOn ? studioTheme.colors.goldBright : studioTheme.colors.danger}
                  />
                  <Text style={styles.camControlText}>{camOn ? "Cam On" : "Cam Off"}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.camControlBtn}
                  onPress={() => setMicOn((m) => !m)}
                >
                  <Ionicons
                    name={micOn ? "mic-outline" : "mic-off-outline"}
                    size={16}
                    color={micOn ? studioTheme.colors.goldBright : studioTheme.colors.danger}
                  />
                  <Text style={styles.camControlText}>{micOn ? "Mic On" : "Mic Off"}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.inputLabel}>Live Title</Text>
            <TextInput
              value={liveTitle}
              onChangeText={setLiveTitle}
              placeholder="Enter live stream title..."
              placeholderTextColor={studioTheme.colors.textMuted}
              style={styles.textInput}
            />

            <Text style={styles.inputLabel}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {LIVE_CATEGORIES.map((cat) => {
                const selected = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[styles.choicePill, selected && styles.choicePillActive]}
                  >
                    <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              onPress={() => setLiveSettingsOpen((o) => !o)}
              style={styles.settingsToggleRow}
            >
              <Ionicons name="options-outline" size={18} color={studioTheme.colors.goldPrimary} />
              <Text style={styles.settingsToggleText}>Live Settings & Stream Preferences</Text>
              <Ionicons
                name={liveSettingsOpen ? "chevron-up" : "chevron-down"}
                size={18}
                color={studioTheme.colors.textSecondary}
              />
            </TouchableOpacity>

            {liveSettingsOpen ? (
              <View style={styles.expandedSettingsBox}>
                <Text style={styles.smallNote}>• HD 1080p adaptive bitrate preset (preview)</Text>
                <Text style={styles.smallNote}>• Viewer comments enabled with moderation controls</Text>
                <Text style={styles.smallNote}>• 18+ & 13-day creator eligibility policy indicator</Text>
              </View>
            ) : null}

            {/* Filters icon immediately above Go Live */}
            <View style={styles.aboveGoLiveBlock}>
              <TouchableOpacity
                onPress={() => setFilterDrawerOpen((f) => !f)}
                style={styles.filterTriggerBtn}
              >
                <Ionicons name="color-wand-outline" size={18} color={studioTheme.colors.goldBright} />
                <Text style={styles.filterTriggerText}>Filters ({selectedFilter})</Text>
              </TouchableOpacity>

              {filterDrawerOpen ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 8 }}>
                  {VIDEO_FILTERS.map((flt) => {
                    const active = selectedFilter === flt.id;
                    return (
                      <TouchableOpacity
                        key={flt.id}
                        onPress={() => setSelectedFilter(flt.id)}
                        style={[styles.choicePill, active && styles.choicePillActive]}
                      >
                        <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                          {flt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>

            {/* Primary Go Live CTA */}
            <GoldButton
              label="Go Live"
              iconName="radio-outline"
              onPress={() =>
                onStartFullScreenLive({
                  title: liveTitle,
                  category,
                  cameraFacing,
                  filterId: selectedFilter,
                  camOn,
                  micOn,
                })
              }
            />

            {/* Mode bar immediately below Go Live: Live, Multi PK, Punishment PK, Private Room */}
            <View style={styles.belowGoLiveBar}>
              {(
                [
                  { id: "live", label: "Live" },
                  { id: "multi_pk", label: "Multi PK" },
                  { id: "punishment_pk", label: "Punishment PK" },
                  { id: "private_room", label: "Private Room" },
                ] as const
              ).map((navItem) => {
                const isSelected = preLiveModeNav === navItem.id;
                return (
                  <TouchableOpacity
                    key={navItem.id}
                    onPress={() => handlePreLiveModeSelect(navItem.id)}
                    style={[styles.belowNavItem, isSelected && styles.belowNavItemActive]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.belowNavText, isSelected && styles.belowNavTextActive]}
                    >
                      {navItem.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </StudioCard>
        </View>
      ) : null}

      {/* MODE B: 1V1 PK SETUP (NORMAL PK + OFFICIAL PK + INDEPENDENT TOGGLES) */}
      {activeMode === "1v1_pk" ? (
        <View style={{ gap: 12 }}>
          <StudioCard>
            <SectionHeader
              title="B. 1V1 PK Setup"
              subtitle="Normal PK (1m expiry) & Official PK (4h expiry, dual timezones)"
            />

            <View style={styles.segmentRow}>
              <TouchableOpacity
                onPress={() => setPkTab("normal")}
                style={[styles.segmentBtn, pkTab === "normal" && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, pkTab === "normal" && styles.segmentTextActive]}>
                  Normal PK
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setPkTab("official")}
                style={[styles.segmentBtn, pkTab === "official" && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, pkTab === "official" && styles.segmentTextActive]}>
                  Official PK
                </Text>
              </TouchableOpacity>
            </View>

            {pkTab === "normal" ? (
              <View style={{ gap: 10, marginTop: 12 }}>
                <Text style={styles.inputLabel}>Duration (Minutes)</Text>
                <View style={styles.rowGap}>
                  {([5, 10, 15] as const).map((mins) => (
                    <TouchableOpacity
                      key={mins}
                      onPress={() => setNormalDuration(mins)}
                      style={[styles.choicePill, normalDuration === mins && styles.choicePillActive]}
                    >
                      <Text style={[styles.choiceText, normalDuration === mins && styles.choiceTextActive]}>
                        {mins} min
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.inputLabel}>Select Live Creator</Text>
                {PK_CANDIDATES.slice(0, 3).map((host) => {
                  const chosen = selectedNormalHost.id === host.id;
                  return (
                    <View key={host.id} style={[styles.hostRow, chosen && styles.hostRowActive]}>
                      <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() => setSelectedNormalHost(host)}
                      >
                        <Text style={styles.hostName}>{host.name}</Text>
                        <Text style={styles.hostSub}>
                          {host.publicId} • {host.country}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setProfilePreviewHost(host)}
                        style={styles.smallOutlineBtn}
                      >
                        <Text style={styles.smallOutlineText}>View Profile</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}

                <GoldButton
                  label={
                    normalReqSecondsLeft > 0
                      ? `Request Sent • Expires in ${normalReqSecondsLeft}s`
                      : "Send PK Request"
                  }
                  disabled={normalReqSecondsLeft > 0}
                  onPress={sendNormalPkRequest}
                />

                {normalReqSecondsLeft === 0 && normalIncomingStatus === "pending" ? (
                  <Text style={styles.smallNote}>
                    Normal PK requests expire after 1 minute without response; you can send another after expiry.
                  </Text>
                ) : null}

                {/* Receiver Incoming Request Sample */}
                <View style={styles.incomingBox}>
                  <Text style={styles.incomingTitle}>Incoming Request Preview (Receiver)</Text>
                  <Text style={styles.smallNote}>
                    From {selectedNormalHost.name} ({normalDuration} min) • Status: {normalIncomingStatus}
                  </Text>
                  <View style={styles.rowGap}>
                    <TouchableOpacity
                      onPress={() => setProfilePreviewHost(selectedNormalHost)}
                      style={styles.smallOutlineBtn}
                    >
                      <Text style={styles.smallOutlineText}>View Profile</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setNormalIncomingStatus("accepted")}
                      style={styles.smallAcceptBtn}
                    >
                      <Text style={styles.smallAcceptText}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setNormalIncomingStatus("rejected")}
                      style={styles.smallRejectBtn}
                    >
                      <Text style={styles.smallRejectText}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : (
              <View style={{ gap: 10, marginTop: 12 }}>
                <Text style={styles.inputLabel}>Select Country</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {countries.map((cty) => (
                    <TouchableOpacity
                      key={cty}
                      onPress={() => {
                        setOfficialCountry(cty);
                        const match = PK_CANDIDATES.find((c) => c.country === cty);
                        if (match) setSelectedOfficialHost(match);
                      }}
                      style={[styles.choicePill, officialCountry === cty && styles.choicePillActive]}
                    >
                      <Text style={[styles.choiceText, officialCountry === cty && styles.choiceTextActive]}>
                        {cty}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={styles.inputLabel}>Live Hosts in {officialCountry}</Text>
                {filteredOfficialHosts.map((host) => {
                  const isSel = selectedOfficialHost.id === host.id;
                  return (
                    <View key={host.id} style={[styles.hostRow, isSel && styles.hostRowActive]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hostName}>{host.name}</Text>
                        <Text style={styles.hostSub}>
                          {host.publicId} • {host.timezoneLabel}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setProfilePreviewHost(host)}
                        style={styles.smallOutlineBtn}
                      >
                        <Text style={styles.smallOutlineText}>View Profile</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setSelectedOfficialHost(host)}
                        style={[styles.smallSelectBtn, isSel && styles.smallSelectBtnActive]}
                      >
                        <Text style={styles.smallSelectText}>{isSel ? "Selected" : "Select"}</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}

                <Text style={styles.inputLabel}>Duration (5, 10, 15 or 30 min)</Text>
                <View style={styles.rowGap}>
                  {([5, 10, 15, 30] as const).map((d) => (
                    <TouchableOpacity
                      key={d}
                      onPress={() => setOfficialDuration(d)}
                      style={[styles.choicePill, officialDuration === d && styles.choicePillActive]}
                    >
                      <Text style={[styles.choiceText, officialDuration === d && styles.choiceTextActive]}>
                        {d}m
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.timezoneCard}>
                  <Text style={styles.tzTitle}>Scheduled Slot: {scheduledSlotLabel}</Text>
                  <Text style={styles.smallNote}>
                    Your Local Time ({DEMO_CREATOR.timezoneLabel}): 20:30
                  </Text>
                  <Text style={styles.smallNote}>
                    {selectedOfficialHost.name}'s Local Time ({selectedOfficialHost.timezoneLabel}): Scheduled slot
                  </Text>
                </View>

                <GoldButton
                  label={
                    officialReqHoursLeft > 0
                      ? `Official Request Sent • ${officialReqHoursLeft}h Expiry Window`
                      : "Send Request"
                  }
                  onPress={sendOfficialPkRequest}
                />
                <Text style={styles.smallNote}>
                  Official PK requests expire after 4 hours without response; a new request can be sent after expiry.
                </Text>
              </View>
            )}
          </StudioCard>

          {/* Independent Request Toggles */}
          <StudioCard>
            <SectionHeader
              title="Independent PK Request Settings"
              subtitle="Toggling one setting never changes the other"
            />

            <TouchableOpacity
              onPress={() => setAllowNormalPk((v) => !v)}
              style={styles.toggleRow}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleTitle}>Receive Normal 1V1 PK Requests</Text>
                <Text style={styles.smallNote}>Independent toggle for instant 1V1 invitations</Text>
              </View>
              <View style={[styles.statusPill, allowNormalPk ? styles.pillOn : styles.pillOff]}>
                <Text style={styles.statusPillText}>{allowNormalPk ? "ON" : "OFF"}</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setAllowOfficialPk((v) => !v)}
              style={[styles.toggleRow, { marginTop: 8 }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleTitle}>Receive Official PK Requests</Text>
                <Text style={styles.smallNote}>Independent toggle for scheduled country PK requests</Text>
              </View>
              <View style={[styles.statusPill, allowOfficialPk ? styles.pillOn : styles.pillOff]}>
                <Text style={styles.statusPillText}>{allowOfficialPk ? "ON" : "OFF"}</Text>
              </View>
            </TouchableOpacity>
          </StudioCard>
        </View>
      ) : null}

      {/* MODE C: MULTI PK SETUP */}
      {activeMode === "multi_pk" ? (
        <StudioCard>
          <SectionHeader
            title="C. Multi PK Setup & Stage"
            subtitle="Configurable participant slots, team arrangement & host controls"
            rightBadge={multiLiveActive ? "LIVE PK" : "SETUP"}
          />

          <Text style={styles.inputLabel}>Configurable Participant Limit</Text>
          <View style={styles.rowGap}>
            {[2, 4, 6].map((limit) => (
              <TouchableOpacity
                key={limit}
                onPress={() => setParticipantLimit(limit)}
                style={[styles.choicePill, participantLimit === limit && styles.choicePillActive]}
              >
                <Text style={[styles.choiceText, participantLimit === limit && styles.choiceTextActive]}>
                  {limit} Slots
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.inputLabel}>Arrangement Mode</Text>
          <View style={styles.rowGap}>
            {(["2 Teams", "Free-For-All"] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                onPress={() => setTeamLayout(mode)}
                style={[styles.choicePill, teamLayout === mode && styles.choicePillActive]}
              >
                <Text style={[styles.choiceText, teamLayout === mode && styles.choiceTextActive]}>
                  {mode}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.inputLabel}>Invite & Manage Participants</Text>
          {PK_CANDIDATES.map((person) => {
            const isInvited = invitedIds.includes(person.id);
            return (
              <View key={person.id} style={styles.hostRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.hostName}>{person.name}</Text>
                  <Text style={styles.hostSub}>{person.publicId}</Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    setInvitedIds((prev) =>
                      prev.includes(person.id)
                        ? prev.filter((x) => x !== person.id)
                        : [...prev, person.id]
                    )
                  }
                  style={[styles.smallSelectBtn, isInvited && styles.smallSelectBtnActive]}
                >
                  <Text style={styles.smallSelectText}>{isInvited ? "Invited" : "Invite"}</Text>
                </TouchableOpacity>
              </View>
            );
          })}

          <View style={styles.multiStagePreview}>
            <Text style={styles.tzTitle}>
              PK Timer: 04:32 • Score Board ({teamLayout}) • Limit: {participantLimit}
            </Text>
            <View style={styles.gridTwoCol}>
              {invitedIds.slice(0, participantLimit).map((id) => {
                const p = PK_CANDIDATES.find((c) => c.id === id);
                if (!p) return null;
                return (
                  <View key={id} style={styles.miniSeatTile}>
                    <Text style={styles.hostName}>{p.name}</Text>
                    <Text style={styles.smallNote}>Mic & Cam Controls • Sample Score: 980</Text>
                    <TouchableOpacity
                      onPress={() => setInvitedIds((prev) => prev.filter((item) => item !== id))}
                      style={{ marginTop: 6 }}
                    >
                      <Text style={{ color: studioTheme.colors.danger, fontSize: 11, fontWeight: "700" }}>
                        Remove Participant
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
            <View style={{ flex: 1 }}>
              <GoldButton
                label={multiLiveActive ? "Pause Multi PK" : "Start Multi PK"}
                onPress={() => setMultiLiveActive((v) => !v)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <GoldButton
                label="Result Screen"
                variant="secondary"
                onPress={() => setMultiResultOpen(true)}
              />
            </View>
          </View>

          {multiResultOpen ? (
            <View style={styles.resultBanner}>
              <Text style={styles.tzTitle}>Multi PK Result Preview (Sample)</Text>
              <Text style={styles.smallNote}>
                Top Preview Score: {DEMO_CREATOR.name} • Final settlement rules configured server-side.
              </Text>
              <TouchableOpacity onPress={() => setMultiResultOpen(false)}>
                <Text style={{ color: studioTheme.colors.goldBright, fontSize: 12, marginTop: 6 }}>
                  Dismiss Result
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </StudioCard>
      ) : null}

      {/* MODE D: PUBLIC AUDIO ROOM (AUDIO-ONLY, NO VIDEO/CAMERA) */}
      {activeMode === "audio_room" ? (
        <StudioCard>
          <SectionHeader
            title="D. Public Audio Room"
            subtitle="Audio-only room • No camera or video controls"
            rightBadge="AUDIO ONLY"
          />

          <TextInput
            value={audioTitle}
            onChangeText={setAudioTitle}
            placeholder="Room title..."
            placeholderTextColor={studioTheme.colors.textMuted}
            style={styles.textInput}
          />

          <View style={styles.audioHostStrip}>
            <Text style={styles.hostName}>Host: {DEMO_CREATOR.name}</Text>
            <Text style={styles.smallNote}>Viewers (Sample): 214 • Share • Report</Text>
          </View>

          <Text style={styles.inputLabel}>Speaker Seats & Listener Area</Text>
          <View style={styles.rowGap}>
            <View style={styles.seatBox}>
              <Text style={styles.hostName}>Seat 1 (Host)</Text>
              <Text style={styles.smallNote}>{audioMuted ? "Muted" : "Speaking"}</Text>
            </View>
            <View style={styles.seatBox}>
              <Text style={styles.hostName}>Seat 2 (Open)</Text>
              <Text style={styles.smallNote}>Available</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => setAudioMuted((m) => !m)}
            style={[styles.settingsToggleRow, { marginTop: 10 }]}
          >
            <Ionicons
              name={audioMuted ? "mic-off-outline" : "mic-outline"}
              size={18}
              color={studioTheme.colors.goldPrimary}
            />
            <Text style={styles.settingsToggleText}>
              {audioMuted ? "Unmute Host Mic" : "Mute Host Mic"}
            </Text>
          </TouchableOpacity>

          <Text style={styles.inputLabel}>Seat Requests</Text>
          {seatRequests.map((req) => (
            <View key={req.id} style={styles.hostRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.hostName}>{req.username}</Text>
                <Text style={styles.smallNote}>Requests Seat #{req.requestedSeat}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setSeatRequests((list) => list.filter((r) => r.id !== req.id))}
                style={styles.smallAcceptBtn}
              >
                <Text style={styles.smallAcceptText}>Approve</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setSeatRequests((list) => list.filter((r) => r.id !== req.id))}
                style={styles.smallRejectBtn}
              >
                <Text style={styles.smallRejectText}>Reject</Text>
              </TouchableOpacity>
            </View>
          ))}

          <Text style={styles.inputLabel}>Room Comments & Emoji</Text>
          {audioComments.map((line, idx) => (
            <Text key={idx} style={styles.smallNote}>
              • {line}
            </Text>
          ))}
          <View style={styles.rowGap}>
            <TextInput
              value={audioInput}
              onChangeText={setAudioInput}
              placeholder="Write a comment..."
              placeholderTextColor={studioTheme.colors.textMuted}
              style={[styles.textInput, { flex: 1 }]}
            />
            <TouchableOpacity
              onPress={() => {
                if (!audioInput.trim()) return;
                setAudioComments((prev) => [...prev, audioInput.trim()]);
                setAudioInput("");
              }}
              style={styles.smallSelectBtnActive}
            >
              <Text style={styles.smallSelectText}>Send</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.inputLabel}>Free Gifts & Paid Gifts</Text>
          <View style={styles.rowGap}>
            {[...FREE_GIFTS.slice(0, 2), ...PAID_GIFTS.slice(0, 2)].map((g) => (
              <View key={g.id} style={styles.giftMiniTile}>
                <Text style={{ fontSize: 18 }}>{g.icon}</Text>
                <Text style={styles.smallNote}>{g.name}</Text>
              </View>
            ))}
          </View>

          <View style={{ marginTop: 12 }}>
            <GoldButton
              label="End Room"
              variant="danger"
              iconName="power-outline"
              onPress={() => setEndAudioConfirm(true)}
            />
          </View>

          <ConfirmActionModal
            visible={endAudioConfirm}
            title="End Public Audio Room?"
            message="Closing this audio room disconnects active listeners and ends the session."
            destructive
            confirmLabel="End Room"
            onCancel={() => setEndAudioConfirm(false)}
            onConfirm={() => {
              setEndAudioConfirm(false);
              onSelectMode("live");
            }}
          />
        </StudioCard>
      ) : null}

      {/* MODE E: PRIVATE AUDIO ROOM (MANUAL 5-DIGIT CODE, 4/8/12 SEATS, RATE LIMIT) */}
      {activeMode === "private_room" ? (
        <StudioCard>
          <SectionHeader
            title="E. Private Audio Room"
            subtitle="Audio-only • Manual 5-digit code • Hidden from public Live"
            rightBadge={roomClosed ? "CLOSED" : roomLocked ? "LOCKED" : "PRIVATE"}
          />

          <Text style={styles.inputLabel}>Manual 5-Digit Numeric Room Code (Host Chosen)</Text>
          <TextInput
            value={manualFiveDigitCode}
            onChangeText={(txt) => {
              const digitsOnly = txt.replace(/[^0-9]/g, "").slice(0, 5);
              setManualFiveDigitCode(digitsOnly);
              setRoomClosed(false);
            }}
            keyboardType="number-pad"
            maxLength={5}
            placeholder="5-digit code"
            placeholderTextColor={studioTheme.colors.textMuted}
            style={styles.textInput}
          />
          <Text style={styles.smallNote}>
            Never auto-generated. Code expires automatically when the room closes.
          </Text>

          <View style={[styles.rowGap, { marginTop: 8 }]}>
            <TouchableOpacity
              onPress={() => setRoomLocked((l) => !l)}
              style={styles.smallOutlineBtn}
            >
              <Text style={styles.smallOutlineText}>
                {roomLocked ? "Unlock Room" : "Lock Room"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setRoomClosed((c) => !c)}
              style={styles.smallRejectBtn}
            >
              <Text style={styles.smallRejectText}>
                {roomClosed ? "Reopen Room" : "Close Room (Expire Code)"}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.inputLabel}>Friend Code Entry & Rate Limit Preview</Text>
          <View style={styles.rowGap}>
            <TextInput
              value={friendCodeInput}
              onChangeText={(t) => setFriendCodeInput(t.replace(/[^0-9]/g, "").slice(0, 5))}
              keyboardType="number-pad"
              maxLength={5}
              placeholder="Enter 5-digit code"
              placeholderTextColor={studioTheme.colors.textMuted}
              style={[styles.textInput, { flex: 1 }]}
            />
            <TouchableOpacity
              onPress={submitFriendPrivateCode}
              style={styles.smallSelectBtnActive}
            >
              <Text style={styles.smallSelectText}>Request Access</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.smallNote}>
            Incorrect attempts: {failedCodeAttempts}/3
            {rateLimitedUntilNextTry ? " • Rate-limited after repeated wrong attempts" : ""}
          </Text>
          {rateLimitedUntilNextTry ? (
            <TouchableOpacity onPress={resetRateLimitPreview}>
              <Text style={{ color: studioTheme.colors.goldBright, fontSize: 12, marginTop: 4 }}>
                Reset Rate-Limit Preview
              </Text>
            </TouchableOpacity>
          ) : null}

          <Text style={styles.inputLabel}>Room Capacity (Select 4, 8, or 12 Seats)</Text>
          <View style={styles.rowGap}>
            {([4, 8, 12] as const).map((cap) => (
              <TouchableOpacity
                key={cap}
                onPress={() => setPrivateSeatCapacity(cap)}
                style={[styles.choicePill, privateSeatCapacity === cap && styles.choicePillActive]}
              >
                <Text style={[styles.choiceText, privateSeatCapacity === cap && styles.choiceTextActive]}>
                  {cap} Seats
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.seatGrid}>
            {Array.from({ length: privateSeatCapacity }).map((_, idx) => {
              const occupied = idx === 0 || idx === 1;
              return (
                <View key={idx} style={styles.privateSeatCell}>
                  <Ionicons
                    name={occupied ? "mic" : "person-add-outline"}
                    size={15}
                    color={occupied ? studioTheme.colors.goldBright : studioTheme.colors.textSecondary}
                  />
                  <Text style={styles.smallNote}>
                    Seat {idx + 1}: {occupied ? "Occupied" : "Available"}
                  </Text>
                </View>
              );
            })}
          </View>

          <Text style={styles.inputLabel}>Private Chat</Text>
          {privateComments.map((c, idx) => (
            <Text key={idx} style={styles.smallNote}>
              • {c}
            </Text>
          ))}
          <View style={styles.commentBoxRow}>
            <TextInput
              value={privateComment}
              onChangeText={setPrivateComment}
              placeholder="Write a comment..."
              placeholderTextColor={studioTheme.colors.textMuted}
              style={styles.commentInput}
            />
            <TouchableOpacity
              onPress={() => setPrivateEmojiOpen((e) => !e)}
              style={styles.emojiBesideBtn}
            >
              <Ionicons name="happy-outline" size={20} color={studioTheme.colors.goldBright} />
            </TouchableOpacity>
          </View>

          {privateEmojiOpen ? (
            <View style={styles.emojiTray}>
              {EMOJI_COLLECTION.map((em) => (
                <TouchableOpacity
                  key={em}
                  onPress={() => setPrivateComment((prev) => `${prev}${em}`)}
                  style={styles.emojiCell}
                >
                  <Text style={{ fontSize: 18 }}>{em}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          <Text style={styles.inputLabel}>Gifts (UI Preview Only)</Text>
          <View style={styles.rowGap}>
            <TouchableOpacity
              onPress={() => setPrivateGiftTab("free")}
              style={[styles.choicePill, privateGiftTab === "free" && styles.choicePillActive]}
            >
              <Text style={[styles.choiceText, privateGiftTab === "free" && styles.choiceTextActive]}>
                Free Gifts 🎁
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setPrivateGiftTab("paid")}
              style={[styles.choicePill, privateGiftTab === "paid" && styles.choicePillActive]}
            >
              <Text style={[styles.choiceText, privateGiftTab === "paid" && styles.choiceTextActive]}>
                Paid Gifts 💎🎁
              </Text>
            </TouchableOpacity>
          </View>
          <View style={[styles.rowGap, { marginTop: 8 }]}>
            {(privateGiftTab === "free" ? FREE_GIFTS : PAID_GIFTS).map((gift) => (
              <View key={gift.id} style={styles.giftMiniTile}>
                <Text style={{ fontSize: 18 }}>{gift.icon}</Text>
                <Text style={styles.smallNote}>{gift.name}</Text>
              </View>
            ))}
          </View>
        </StudioCard>
      ) : null}

      <Modal
        visible={Boolean(profilePreviewHost)}
        transparent
        animationType="fade"
        onRequestClose={() => setProfilePreviewHost(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {profilePreviewHost ? (
              <>
                <Text style={styles.hostName}>{profilePreviewHost.name}</Text>
                <Text style={styles.hostSub}>
                  {profilePreviewHost.publicId} • {profilePreviewHost.country} ({profilePreviewHost.timezoneLabel})
                </Text>
                <Text style={[styles.smallNote, { marginTop: 8 }]}>{profilePreviewHost.bio}</Text>
                <View style={{ marginTop: 14 }}>
                  <GoldButton label="Close Profile" onPress={() => setProfilePreviewHost(null)} />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: { padding: 14, paddingBottom: 28 },
  modeRow: { gap: 8, paddingVertical: 2 },
  modeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: studioTheme.radii.pill,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  modeChipActive: {
    backgroundColor: studioTheme.colors.goldPrimary,
    borderColor: studioTheme.colors.goldBright,
  },
  modeChipText: {
    color: studioTheme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "600",
  },
  modeChipTextActive: {
    color: "#160E09",
    fontWeight: "700",
  },
  cameraStage: {
    backgroundColor: "#120A07",
    borderRadius: studioTheme.radii.lg,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
    padding: 12,
    minHeight: 200,
    justifyContent: "space-between",
    marginBottom: 12,
  },
  cameraTopBadges: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  miniPill: {
    backgroundColor: studioTheme.colors.bgGlassStrong,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: studioTheme.radii.pill,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  miniPillText: {
    color: studioTheme.colors.goldBright,
    fontSize: 11,
    fontWeight: "600",
  },
  cameraCenterPlaceholder: {
    alignItems: "center",
    paddingVertical: 14,
  },
  cameraTitle: {
    color: studioTheme.colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
    marginTop: 6,
  },
  cameraSub: {
    color: studioTheme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  cameraQuickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  camControlBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 7,
    borderRadius: studioTheme.radii.sm,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  camControlText: {
    color: studioTheme.colors.textPrimary,
    fontSize: 11,
    fontWeight: "600",
  },
  inputLabel: {
    color: studioTheme.colors.goldBright,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 10,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: studioTheme.colors.bgElevated,
    color: studioTheme.colors.textPrimary,
    borderRadius: studioTheme.radii.md,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: studioTheme.radii.pill,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  choicePillActive: {
    backgroundColor: studioTheme.colors.goldPrimary,
    borderColor: studioTheme.colors.goldBright,
  },
  choiceText: {
    color: studioTheme.colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  choiceTextActive: {
    color: "#160E09",
    fontWeight: "700",
  },
  settingsToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  settingsToggleText: {
    flex: 1,
    color: studioTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
  },
  expandedSettingsBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    gap: 4,
  },
  smallNote: {
    color: studioTheme.colors.textSecondary,
    fontSize: 12,
  },
  aboveGoLiveBlock: {
    marginTop: 12,
    marginBottom: 10,
  },
  filterTriggerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: studioTheme.radii.pill,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
  },
  filterTriggerText: {
    color: studioTheme.colors.goldBright,
    fontSize: 12,
    fontWeight: "700",
  },
  belowGoLiveBar: {
    flexDirection: "row",
    marginTop: 10,
    backgroundColor: studioTheme.colors.bgElevated,
    borderRadius: studioTheme.radii.md,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    padding: 4,
    gap: 4,
  },
  belowNavItem: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: studioTheme.radii.sm,
    alignItems: "center",
  },
  belowNavItemActive: {
    backgroundColor: studioTheme.colors.goldSoftBg,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
  },
  belowNavText: {
    color: studioTheme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "600",
  },
  belowNavTextActive: {
    color: studioTheme.colors.goldBright,
    fontWeight: "700",
  },
  segmentRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    alignItems: "center",
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  segmentBtnActive: {
    backgroundColor: studioTheme.colors.goldPrimary,
  },
  segmentText: {
    color: studioTheme.colors.textSecondary,
    fontWeight: "700",
    fontSize: 13,
  },
  segmentTextActive: {
    color: "#160E09",
  },
  rowGap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  hostRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  hostRowActive: {
    borderColor: studioTheme.colors.borderGold,
  },
  hostName: {
    color: studioTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  hostSub: {
    color: studioTheme.colors.textSecondary,
    fontSize: 11,
  },
  smallOutlineBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: studioTheme.radii.sm,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
  },
  smallOutlineText: {
    color: studioTheme.colors.goldBright,
    fontSize: 11,
    fontWeight: "600",
  },
  smallSelectBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: studioTheme.radii.sm,
    backgroundColor: studioTheme.colors.bgSurface,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  smallSelectBtnActive: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: studioTheme.radii.sm,
    backgroundColor: studioTheme.colors.goldPrimary,
  },
  smallSelectText: {
    color: "#160E09",
    fontSize: 11,
    fontWeight: "700",
  },
  smallAcceptBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: studioTheme.radii.sm,
    backgroundColor: "rgba(52, 211, 153, 0.2)",
  },
  smallAcceptText: {
    color: studioTheme.colors.success,
    fontSize: 11,
    fontWeight: "700",
  },
  smallRejectBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: studioTheme.radii.sm,
    backgroundColor: "rgba(248, 113, 113, 0.2)",
  },
  smallRejectText: {
    color: studioTheme.colors.danger,
    fontSize: 11,
    fontWeight: "700",
  },
  incomingBox: {
    marginTop: 6,
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    gap: 6,
  },
  incomingTitle: {
    color: studioTheme.colors.goldBright,
    fontSize: 12,
    fontWeight: "700",
  },
  timezoneCard: {
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    gap: 3,
  },
  tzTitle: {
    color: studioTheme.colors.goldBright,
    fontSize: 13,
    fontWeight: "700",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    gap: 10,
  },
  toggleTitle: {
    color: studioTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: studioTheme.radii.pill,
  },
  pillOn: {
    backgroundColor: "rgba(52, 211, 153, 0.2)",
  },
  pillOff: {
    backgroundColor: "rgba(248, 113, 113, 0.2)",
  },
  statusPillText: {
    color: studioTheme.colors.textPrimary,
    fontSize: 11,
    fontWeight: "700",
  },
  multiStagePreview: {
    marginTop: 12,
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  gridTwoCol: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  miniSeatTile: {
    width: "48%",
    padding: 8,
    borderRadius: studioTheme.radii.sm,
    backgroundColor: studioTheme.colors.bgSurface,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  resultBanner: {
    marginTop: 12,
    padding: 12,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
  },
  audioHostStrip: {
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    marginTop: 10,
  },
  seatBox: {
    flex: 1,
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  giftMiniTile: {
    alignItems: "center",
    padding: 8,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    minWidth: 72,
  },
  seatGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  privateSeatCell: {
    width: "47%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 8,
    borderRadius: studioTheme.radii.sm,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  commentBoxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  commentInput: {
    flex: 1,
    backgroundColor: studioTheme.colors.bgElevated,
    color: studioTheme.colors.textPrimary,
    borderRadius: studioTheme.radii.md,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  emojiBesideBtn: {
    width: 40,
    height: 40,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
    alignItems: "center",
    justifyContent: "center",
  },
  emojiTray: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 8,
    padding: 8,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
  },
  emojiCell: {
    padding: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: studioTheme.colors.bgSurface,
    borderRadius: studioTheme.radii.xl,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
    padding: 18,
  },
});
