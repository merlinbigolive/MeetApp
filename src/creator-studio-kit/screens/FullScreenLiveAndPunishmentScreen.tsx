import React, { useState } from "react";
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
  DEMO_VIEWERS,
  EMOJI_COLLECTION,
  FREE_GIFTS,
  INITIAL_CHAT_MESSAGES,
  PAID_GIFTS,
  PK_CANDIDATES,
  PUNISHMENT_RULE_OPTIONS,
  VIDEO_FILTERS,
} from "../data/demoCreatorStudioData";
import { studioTheme } from "../theme/creatorStudioTheme";
import {
  CameraFacing,
  LiveChatMessage,
  UIStateMode,
  VideoFilterId,
  ViewerIdentity,
} from "../types/creatorStudio";
import { ConfirmActionModal, GoldButton, UIStateBanner } from "../components/StudioPrimitives";
import { ViewerProfileAndManageModals } from "../components/ViewerProfileAndManageModals";

interface Props {
  liveConfig: {
    title: string;
    category: string;
    cameraFacing: CameraFacing;
    filterId: VideoFilterId;
    camOn: boolean;
    micOn: boolean;
  };
  punishmentModalOpen: boolean;
  onSetPunishmentModalOpen: (open: boolean) => void;
  onExitLive: () => void;
  uiState: UIStateMode;
  onResetState: () => void;
}

export const FullScreenLiveAndPunishmentScreen: React.FC<Props> = ({
  liveConfig,
  punishmentModalOpen,
  onSetPunishmentModalOpen,
  onExitLive,
  uiState,
  onResetState,
}) => {
  const [following, setFollowing] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<CameraFacing>(liveConfig.cameraFacing);
  const [camOn, setCamOn] = useState(liveConfig.camOn);
  const [micOn, setMicOn] = useState(liveConfig.micOn);

  const [viewers, setViewers] = useState<ViewerIdentity[]>(DEMO_VIEWERS);
  const [viewerListModalOpen, setViewerListModalOpen] = useState(false);
  const [selectedViewer, setSelectedViewer] = useState<ViewerIdentity | null>(null);

  const [messages, setMessages] = useState<LiveChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [draftMessage, setDraftMessage] = useState("");
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

  // Three-line menu drawer (contains Front/Back cam, Cam On/Off, Mic On/Off inside it)
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);
  const [guestLiveOpen, setGuestLiveOpen] = useState(false);
  const [pkMenuOpen, setPkMenuOpen] = useState(false);
  const [giftDrawerOpen, setGiftDrawerOpen] = useState(false);
  const [giftTab, setGiftTab] = useState<"free" | "paid">("free");
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

  // Punishment PK state
  const [punishmentOpponent, setPunishmentOpponent] = useState(PK_CANDIDATES[0]);
  const [punishmentDurationMin, setPunishmentDurationMin] = useState<5 | 10>(5);
  const [selectedRuleId, setSelectedRuleId] = useState(PUNISHMENT_RULE_OPTIONS[0].id);
  const [customPunishmentNote, setCustomPunishmentNote] = useState("");
  const [punishmentConfirmOpen, setPunishmentConfirmOpen] = useState(false);
  const [punishmentResultVisible, setPunishmentResultVisible] = useState(false);

  // Dynamic viewer count display (sample baseline 788, updates when viewers are kicked)
  const totalViewersCount = 788 - (DEMO_VIEWERS.length - viewers.length);

  const filterPreset =
    VIDEO_FILTERS.find((f) => f.id === liveConfig.filterId) ?? VIDEO_FILTERS[0];

  const sendMessage = () => {
    const trimmed = draftMessage.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-${Date.now()}`,
        senderName: DEMO_CREATOR.name,
        senderPublicId: DEMO_CREATOR.publicId,
        isBot: false,
        text: trimmed,
        timestamp: "Now",
      },
    ]);
    setDraftMessage("");
    setEmojiPickerOpen(false);
  };

  const handleKickViewer = (target: ViewerIdentity) => {
    setViewers((prev) => prev.filter((item) => item.id !== target.id));
  };

  const handleToggleMuteViewer = (target: ViewerIdentity) => {
    setViewers((prev) =>
      prev.map((item) =>
        item.id === target.id ? { ...item, isMuted: !item.isMuted } : item
      )
    );
    setSelectedViewer((prev) =>
      prev && prev.id === target.id ? { ...prev, isMuted: !prev.isMuted } : prev
    );
  };

  const handleMakeAdminViewer = (target: ViewerIdentity) => {
    setViewers((prev) =>
      prev.map((item) =>
        item.id === target.id ? { ...item, role: "moderator" } : item
      )
    );
    setSelectedViewer((prev) =>
      prev && prev.id === target.id ? { ...prev, role: "moderator" } : prev
    );
  };

  const realUsers = viewers.filter((v) => !v.isBot);
  const botUsers = viewers.filter((v) => v.isBot);

  return (
    <View style={styles.fullScreenContainer}>
      {/* Full-Screen Live Video Canvas */}
      <View style={styles.videoCanvas}>
        {filterPreset.overlayColor !== "transparent" ? (
          <View
            pointerEvents="none"
            style={[styles.filterTintLayer, { backgroundColor: filterPreset.overlayColor }]}
          />
        ) : null}

        {!camOn ? (
          <View style={styles.camOffPlaceholder}>
            <Ionicons name="videocam-off" size={40} color={studioTheme.colors.goldPrimary} />
            <Text style={styles.camOffText}>Camera Off in Live Stream</Text>
          </View>
        ) : (
          <View style={styles.videoCenterWatermark}>
            <Text style={styles.videoModeText}>
              FULL-SCREEN LIVE • {cameraFacing.toUpperCase()} CAM
            </Text>
            <Text style={styles.videoTitleText}>{liveConfig.title}</Text>
          </View>
        )}
      </View>

      {/* Top Overlay: Creator Name + Follow directly below (no "LIVE" text under name) & Total Viewers */}
      <View style={styles.topOverlay}>
        <View style={styles.topLeftBlock}>
          <Text style={styles.creatorName}>{DEMO_CREATOR.name}</Text>
          {/* Minimal vertical gap directly underneath creator name */}
          <TouchableOpacity
            onPress={() => setFollowing((f) => !f)}
            style={[styles.followBtnUnderName, following && styles.followingBtnActive]}
          >
            <Text style={[styles.followBtnText, following && styles.followingBtnTextActive]}>
              {following ? "Following" : "Follow"}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.topRightBlock}>
          <TouchableOpacity
            onPress={() => setViewerListModalOpen(true)}
            style={styles.viewerCountPill}
          >
            <Ionicons name="eye-outline" size={14} color={studioTheme.colors.goldBright} />
            <Text style={styles.viewerCountText}>{totalViewersCount}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setExitConfirmOpen(true)}
            style={styles.closeLiveBtn}
          >
            <Ionicons name="close" size={18} color={studioTheme.colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ paddingHorizontal: 12, marginTop: 8 }}>
        <UIStateBanner stateMode={uiState} onResetState={onResetState} />
      </View>

      {/* Clean Chat Stream Over Lower-Left Video */}
      <View style={styles.chatFeedContainer}>
        {messages.slice(-4).map((msg) => (
          <TouchableOpacity
            key={msg.id}
            activeOpacity={0.75}
            onPress={() => {
              const found = viewers.find((v) => v.publicUserId === msg.senderPublicId);
              if (found) {
                setSelectedViewer(found);
              } else {
                setSelectedViewer({
                  id: msg.id,
                  publicUserId: msg.senderPublicId,
                  username: msg.senderName,
                  isBot: msg.isBot,
                  avatarInitials: msg.senderName.slice(0, 2).toUpperCase(),
                  avatarBg: "#352115",
                  role: "viewer",
                  isMuted: false,
                  joinedAgo: "Active",
                  country: "India",
                });
              }
            }}
            style={styles.chatBubble}
          >
            <Text style={styles.chatSender}>
              {msg.senderName}
              {msg.isBot ? " [BOT]" : ""}:{" "}
            </Text>
            <Text style={styles.chatBody}>{msg.text}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {emojiPickerOpen ? (
        <View style={styles.liveEmojiBar}>
          {EMOJI_COLLECTION.map((em) => (
            <TouchableOpacity
              key={em}
              onPress={() => setDraftMessage((prev) => `${prev}${em}`)}
              style={styles.emojiBtn}
            >
              <Text style={{ fontSize: 18 }}>{em}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {/* Bottom Bar — Exact Left-to-Right Order:
          1. Write a message... (with emoji icon)
          2. Three-line menu
          3. Guest Live
          4. PK icon
          5. Gift 🎁 */}
      <View style={styles.bottomNavBar}>
        <View style={styles.messageBoxWrap}>
          <TextInput
            value={draftMessage}
            onChangeText={setDraftMessage}
            onSubmitEditing={sendMessage}
            placeholder="Write a message..."
            placeholderTextColor={studioTheme.colors.textSecondary}
            style={styles.messageInput}
          />
          <TouchableOpacity
            onPress={() => setEmojiPickerOpen((e) => !e)}
            style={styles.inlineEmojiIcon}
          >
            <Ionicons name="happy-outline" size={18} color={studioTheme.colors.goldBright} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => setMenuDrawerOpen(true)}
          style={styles.bottomIconBtn}
          accessibilityLabel="Three-line menu"
        >
          <Ionicons name="menu" size={20} color={studioTheme.colors.textPrimary} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setGuestLiveOpen(true)}
          style={styles.bottomIconBtn}
          accessibilityLabel="Guest Live"
        >
          <Ionicons name="people-outline" size={19} color={studioTheme.colors.goldBright} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setPkMenuOpen(true)}
          style={styles.bottomIconBtn}
          accessibilityLabel="PK menu"
        >
          <Ionicons name="flash-outline" size={19} color={studioTheme.colors.goldPrimary} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setGiftDrawerOpen(true)}
          style={styles.bottomIconBtn}
          accessibilityLabel="Gift"
        >
          <Text style={{ fontSize: 17 }}>🎁</Text>
        </TouchableOpacity>
      </View>

      {/* Viewer List Modal (Separating Real User IDs & System Bot IDs) */}
      <Modal
        visible={viewerListModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setViewerListModalOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Viewers ({totalViewersCount} • Sample)</Text>
              <TouchableOpacity onPress={() => setViewerListModalOpen(false)}>
                <Ionicons name="close" size={22} color={studioTheme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 360 }}>
              <Text style={styles.groupHeading}>Real User IDs ({realUsers.length})</Text>
              {realUsers.map((u) => (
                <TouchableOpacity
                  key={u.id}
                  onPress={() => {
                    setViewerListModalOpen(false);
                    setSelectedViewer(u);
                  }}
                  style={styles.viewerRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.viewerName}>{u.username}</Text>
                    <Text style={styles.viewerIdText}>{u.publicUserId}</Text>
                  </View>
                  <Text style={styles.realLabel}>REAL USER</Text>
                </TouchableOpacity>
              ))}

              <Text style={[styles.groupHeading, { marginTop: 12 }]}>
                System Bot IDs ({botUsers.length})
              </Text>
              {botUsers.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  onPress={() => {
                    setViewerListModalOpen(false);
                    setSelectedViewer(b);
                  }}
                  style={styles.viewerRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.viewerName}>{b.username}</Text>
                    <Text style={styles.viewerIdText}>{b.publicUserId}</Text>
                  </View>
                  <Text style={styles.botLabel}>SYSTEM BOT</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Three-Line Menu Drawer: Front/Back Camera, Cam On/Off, Mic On/Off live ONLY here */}
      <Modal
        visible={menuDrawerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setMenuDrawerOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Creator Studio Menu</Text>
              <TouchableOpacity onPress={() => setMenuDrawerOpen(false)}>
                <Ionicons name="close" size={22} color={studioTheme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.groupHeading}>Camera & Microphone Controls</Text>
            <View style={styles.menuControlGrid}>
              <TouchableOpacity
                onPress={() => setCameraFacing((f) => (f === "front" ? "back" : "front"))}
                style={styles.menuActionTile}
              >
                <Ionicons name="camera-reverse" size={18} color={studioTheme.colors.goldBright} />
                <Text style={styles.menuActionLabel}>
                  Front / Back ({cameraFacing.toUpperCase()})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setCamOn((c) => !c)}
                style={styles.menuActionTile}
              >
                <Ionicons
                  name={camOn ? "videocam" : "videocam-off"}
                  size={18}
                  color={camOn ? studioTheme.colors.goldBright : studioTheme.colors.danger}
                />
                <Text style={styles.menuActionLabel}>{camOn ? "Cam On" : "Cam Off"}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setMicOn((m) => !m)}
                style={styles.menuActionTile}
              >
                <Ionicons
                  name={micOn ? "mic" : "mic-off"}
                  size={18}
                  color={micOn ? studioTheme.colors.goldBright : studioTheme.colors.danger}
                />
                <Text style={styles.menuActionLabel}>{micOn ? "Mic On" : "Mic Off"}</Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.groupHeading, { marginTop: 12 }]}>Creator Tools</Text>
            <TouchableOpacity
              onPress={() => {
                setMenuDrawerOpen(false);
                onSetPunishmentModalOpen(true);
              }}
              style={styles.menuListRow}
            >
              <Ionicons name="flame-outline" size={18} color={studioTheme.colors.goldPrimary} />
              <Text style={styles.menuListText}>Punishment PK Setup</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setMenuDrawerOpen(false);
                setExitConfirmOpen(true);
              }}
              style={styles.menuListRow}
            >
              <Ionicons name="log-out-outline" size={18} color={studioTheme.colors.danger} />
              <Text style={[styles.menuListText, { color: studioTheme.colors.danger }]}>
                End Live Broadcast
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Guest Live Modal */}
      <Modal
        visible={guestLiveOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setGuestLiveOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Guest Live Controls</Text>
              <TouchableOpacity onPress={() => setGuestLiveOpen(false)}>
                <Ionicons name="close" size={22} color={studioTheme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.sheetSub}>
              Invite co-hosts, toggle guest seats, and manage guest audio/video permissions.
            </Text>
            <View style={{ marginTop: 12 }}>
              <GoldButton label="Done" onPress={() => setGuestLiveOpen(false)} />
            </View>
          </View>
        </View>
      </Modal>

      {/* PK Menu Modal */}
      <Modal
        visible={pkMenuOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPkMenuOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>PK Functions</Text>
              <TouchableOpacity onPress={() => setPkMenuOpen(false)}>
                <Ionicons name="close" size={22} color={studioTheme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              onPress={() => {
                setPkMenuOpen(false);
                onExitLive();
              }}
              style={styles.menuListRow}
            >
              <Text style={styles.menuListText}>1V1 PK</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setPkMenuOpen(false);
                onExitLive();
              }}
              style={styles.menuListRow}
            >
              <Text style={styles.menuListText}>Multi PK</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setPkMenuOpen(false);
                onSetPunishmentModalOpen(true);
              }}
              style={styles.menuListRow}
            >
              <Text style={styles.menuListText}>Punishment PK</Text>
            </TouchableOpacity>
            <View style={styles.pkTimingBox}>
              <Text style={styles.groupHeading}>PK Timing Settings</Text>
              <Text style={styles.sheetSub}>
                Standard rounds: 5 / 10 / 15 min • Configurable timer rules
              </Text>
            </View>
          </View>
        </View>
      </Modal>

      {/* Gift Drawer Modal */}
      <Modal
        visible={giftDrawerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setGiftDrawerOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Gifts 🎁 (Preview UI Only)</Text>
              <TouchableOpacity onPress={() => setGiftDrawerOpen(false)}>
                <Ionicons name="close" size={22} color={studioTheme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
              <TouchableOpacity
                onPress={() => setGiftTab("free")}
                style={[styles.giftTabBtn, giftTab === "free" && styles.giftTabActive]}
              >
                <Text style={styles.giftTabText}>Free Gifts 🎁</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setGiftTab("paid")}
                style={[styles.giftTabBtn, giftTab === "paid" && styles.giftTabActive]}
              >
                <Text style={styles.giftTabText}>Paid Gifts 💎🎁</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.giftGrid}>
              {(giftTab === "free" ? FREE_GIFTS : PAID_GIFTS).map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => {
                    setMessages((prev) => [
                      ...prev,
                      {
                        id: `gift-${Date.now()}`,
                        senderName: DEMO_CREATOR.name,
                        senderPublicId: DEMO_CREATOR.publicId,
                        isBot: false,
                        text: `Sent ${item.icon} ${item.name} (preview)`,
                        timestamp: "Now",
                      },
                    ]);
                    setGiftDrawerOpen(false);
                  }}
                  style={styles.giftTile}
                >
                  <Text style={{ fontSize: 22 }}>{item.icon}</Text>
                  <Text style={styles.giftName}>{item.name}</Text>
                  <Text style={styles.giftSub}>{item.displayLabel}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* Punishment PK Setup, Confirmation & Result Modal */}
      <Modal
        visible={punishmentModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => onSetPunishmentModalOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Punishment PK Setup</Text>
              <TouchableOpacity onPress={() => onSetPunishmentModalOpen(false)}>
                <Ionicons name="close" size={22} color={studioTheme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              <Text style={styles.groupHeading}>Select Opponent</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                {PK_CANDIDATES.slice(0, 3).map((opp) => {
                  const active = punishmentOpponent.id === opp.id;
                  return (
                    <TouchableOpacity
                      key={opp.id}
                      onPress={() => setPunishmentOpponent(opp)}
                      style={[styles.oppChip, active && styles.oppChipActive]}
                    >
                      <Text style={[styles.oppText, active && styles.oppTextActive]}>
                        {opp.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.groupHeading}>PK Timing Settings</Text>
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
                {([5, 10] as const).map((mins) => (
                  <TouchableOpacity
                    key={mins}
                    onPress={() => setPunishmentDurationMin(mins)}
                    style={[styles.oppChip, punishmentDurationMin === mins && styles.oppChipActive]}
                  >
                    <Text style={[styles.oppText, punishmentDurationMin === mins && styles.oppTextActive]}>
                      {mins} Minutes
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.groupHeading}>Punishment Configuration (Configurable Slots)</Text>
              {PUNISHMENT_RULE_OPTIONS.map((opt) => {
                const chosen = selectedRuleId === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => setSelectedRuleId(opt.id)}
                    style={[styles.ruleCard, chosen && styles.ruleCardActive]}
                  >
                    <Text style={styles.viewerName}>{opt.title}</Text>
                    <Text style={styles.sheetSub}>{opt.description}</Text>
                    <Text style={styles.ruleNote}>{opt.statusNote}</Text>
                  </TouchableOpacity>
                );
              })}

              <TextInput
                value={customPunishmentNote}
                onChangeText={setCustomPunishmentNote}
                placeholder="Optional custom note..."
                placeholderTextColor={studioTheme.colors.textMuted}
                style={styles.punishmentInput}
              />

              <View style={{ marginTop: 12 }}>
                <GoldButton
                  label="Confirm & Start Punishment PK"
                  onPress={() => setPunishmentConfirmOpen(true)}
                />
              </View>

              {punishmentResultVisible ? (
                <View style={styles.resultBox}>
                  <Text style={styles.groupHeading}>PK Result Preview</Text>
                  <Text style={styles.sheetSub}>
                    Match vs {punishmentOpponent.name} ({punishmentDurationMin}m) • Active rule slot:{" "}
                    {PUNISHMENT_RULE_OPTIONS.find((r) => r.id === selectedRuleId)?.title}
                  </Text>
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ConfirmActionModal
        visible={punishmentConfirmOpen}
        title="Confirm Punishment PK Start"
        message={`Start ${punishmentDurationMin}-minute Punishment PK with ${punishmentOpponent.name} using the selected configurable prompt?`}
        confirmLabel="Start PK"
        onCancel={() => setPunishmentConfirmOpen(false)}
        onConfirm={() => {
          setPunishmentConfirmOpen(false);
          setPunishmentResultVisible(true);
        }}
      />

      <ConfirmActionModal
        visible={exitConfirmOpen}
        title="Leave Live Screen?"
        message="Return to Creator Studio setup screen?"
        confirmLabel="Leave Live"
        onCancel={() => setExitConfirmOpen(false)}
        onConfirm={() => {
          setExitConfirmOpen(false);
          onExitLive();
        }}
      />

      <ViewerProfileAndManageModals
        viewer={selectedViewer}
        onClose={() => setSelectedViewer(null)}
        onKickOut={handleKickViewer}
        onToggleMute={handleToggleMuteViewer}
        onMakeAdmin={handleMakeAdminViewer}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  fullScreenContainer: {
    flex: 1,
    backgroundColor: "#090504",
    justifyContent: "space-between",
  },
  videoCanvas: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#190F0A",
    justifyContent: "center",
    alignItems: "center",
  },
  filterTintLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  camOffPlaceholder: {
    alignItems: "center",
    gap: 8,
  },
  camOffText: {
    color: studioTheme.colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  videoCenterWatermark: {
    alignItems: "center",
    paddingHorizontal: 24,
  },
  videoModeText: {
    color: studioTheme.colors.goldBright,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  videoTitleText: {
    color: studioTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 4,
    textAlign: "center",
  },
  topOverlay: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  topLeftBlock: {
    alignItems: "flex-start",
  },
  creatorName: {
    color: studioTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  followBtnUnderName: {
    marginTop: 3, // Very small vertical gap directly below creator name; no "LIVE" text
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: studioTheme.radii.pill,
    backgroundColor: studioTheme.colors.goldPrimary,
  },
  followingBtnActive: {
    backgroundColor: studioTheme.colors.bgGlassStrong,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
  },
  followBtnText: {
    color: "#160E09",
    fontSize: 11,
    fontWeight: "700",
  },
  followingBtnTextActive: {
    color: studioTheme.colors.goldBright,
  },
  topRightBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  viewerCountPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: studioTheme.radii.pill,
    backgroundColor: studioTheme.colors.bgGlassStrong,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
  },
  viewerCountText: {
    color: studioTheme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  closeLiveBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: studioTheme.colors.bgGlassStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  chatFeedContainer: {
    marginTop: "auto",
    paddingHorizontal: 12,
    paddingBottom: 8,
    gap: 6,
    maxWidth: "86%",
  },
  chatBubble: {
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: "rgba(13, 8, 6, 0.68)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: studioTheme.radii.md,
  },
  chatSender: {
    color: studioTheme.colors.goldBright,
    fontSize: 12,
    fontWeight: "700",
  },
  chatBody: {
    color: studioTheme.colors.textPrimary,
    fontSize: 12,
  },
  liveEmojiBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginHorizontal: 12,
    marginBottom: 6,
    padding: 8,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgGlassStrong,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  emojiBtn: {
    padding: 3,
  },
  bottomNavBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: studioTheme.colors.bgGlassStrong,
    borderTopWidth: 1,
    borderTopColor: studioTheme.colors.borderSubtle,
  },
  messageBoxWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: studioTheme.colors.bgElevated,
    borderRadius: studioTheme.radii.pill,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    paddingLeft: 12,
    paddingRight: 6,
    height: 38,
  },
  messageInput: {
    flex: 1,
    color: studioTheme.colors.textPrimary,
    fontSize: 12,
    paddingVertical: 0,
  },
  inlineEmojiIcon: {
    padding: 4,
  },
  bottomIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "flex-end",
  },
  sheetCard: {
    backgroundColor: studioTheme.colors.bgSurface,
    borderTopLeftRadius: studioTheme.radii.xl,
    borderTopRightRadius: studioTheme.radii.xl,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
    padding: 16,
    paddingBottom: 24,
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sheetTitle: {
    ...studioTheme.typography.titleMd,
    color: studioTheme.colors.textPrimary,
  },
  sheetSub: {
    color: studioTheme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  groupHeading: {
    color: studioTheme.colors.goldBright,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
  },
  viewerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    marginBottom: 6,
  },
  viewerName: {
    color: studioTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  viewerIdText: {
    color: studioTheme.colors.textSecondary,
    fontSize: 11,
  },
  realLabel: {
    color: studioTheme.colors.success,
    fontSize: 10,
    fontWeight: "700",
  },
  botLabel: {
    color: studioTheme.colors.info,
    fontSize: 10,
    fontWeight: "700",
  },
  menuControlGrid: {
    gap: 8,
  },
  menuActionTile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 11,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  menuActionLabel: {
    color: studioTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
  },
  menuListRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    marginBottom: 8,
  },
  menuListText: {
    color: studioTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
  },
  pkTimingBox: {
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    marginTop: 4,
  },
  giftTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    alignItems: "center",
  },
  giftTabActive: {
    backgroundColor: studioTheme.colors.goldSoftBg,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
  },
  giftTabText: {
    color: studioTheme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  giftGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  giftTile: {
    width: "47%",
    alignItems: "center",
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  giftName: {
    color: studioTheme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  giftSub: {
    color: studioTheme.colors.textSecondary,
    fontSize: 11,
  },
  oppChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: studioTheme.radii.pill,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  oppChipActive: {
    backgroundColor: studioTheme.colors.goldPrimary,
  },
  oppText: {
    color: studioTheme.colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  oppTextActive: {
    color: "#160E09",
    fontWeight: "700",
  },
  ruleCard: {
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    marginBottom: 8,
  },
  ruleCardActive: {
    borderColor: studioTheme.colors.borderGold,
  },
  ruleNote: {
    color: studioTheme.colors.goldBright,
    fontSize: 11,
    marginTop: 4,
  },
  punishmentInput: {
    backgroundColor: studioTheme.colors.bgElevated,
    color: studioTheme.colors.textPrimary,
    borderRadius: studioTheme.radii.md,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    marginTop: 4,
  },
  resultBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
  },
});
