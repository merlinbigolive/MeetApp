import React, { useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { studioTheme } from "../theme/creatorStudioTheme";
import { ViewerIdentity } from "../types/creatorStudio";
import { ConfirmActionModal, GoldButton } from "./StudioPrimitives";

interface Props {
  viewer: ViewerIdentity | null;
  onClose: () => void;
  onKickOut: (viewer: ViewerIdentity) => void;
  onToggleMute: (viewer: ViewerIdentity) => void;
  onMakeAdmin: (viewer: ViewerIdentity) => void;
}

export const ViewerProfileAndManageModals: React.FC<Props> = ({
  viewer,
  onClose,
  onKickOut,
  onToggleMute,
  onMakeAdmin,
}) => {
  const [manageOpen, setManageOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    null | "kick" | "mute" | "admin" | "slot4"
  >(null);

  if (!viewer) return null;

  const handleCloseAll = () => {
    setManageOpen(false);
    setPendingAction(null);
    onClose();
  };

  const executeConfirmedAction = () => {
    if (pendingAction === "kick") {
      onKickOut(viewer);
      handleCloseAll();
      return;
    }
    if (pendingAction === "mute") {
      onToggleMute(viewer);
      setPendingAction(null);
      return;
    }
    if (pendingAction === "admin") {
      onMakeAdmin(viewer);
      setPendingAction(null);
      return;
    }
    setPendingAction(null);
  };

  return (
    <>
      <Modal visible={Boolean(viewer)} transparent animationType="fade" onRequestClose={handleCloseAll}>
        <View style={styles.backdrop}>
          <View style={styles.profileCard}>
            <View style={styles.topRow}>
              <Text style={styles.headerLabel}>Viewer Profile</Text>
              <TouchableOpacity onPress={handleCloseAll}>
                <Ionicons name="close" size={22} color={studioTheme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.centerBlock}>
              <View style={[styles.avatarCircle, { backgroundColor: viewer.avatarBg }]}>
                <Text style={styles.avatarText}>{viewer.avatarInitials}</Text>
              </View>
              <Text style={styles.username}>{viewer.username}</Text>
              <Text style={styles.publicId}>MEEi Public ID: {viewer.publicUserId}</Text>

              <View
                style={[
                  styles.typePill,
                  {
                    backgroundColor: viewer.isBot
                      ? studioTheme.colors.botBadgeBg
                      : studioTheme.colors.realBadgeBg,
                  },
                ]}
              >
                <Text
                  style={{
                    color: viewer.isBot ? studioTheme.colors.info : studioTheme.colors.success,
                    fontSize: 11,
                    fontWeight: "700",
                  }}
                >
                  {viewer.isBot ? "System Bot ID (Sample)" : "Real User ID (Sample)"}
                </Text>
              </View>
            </View>

            <View style={styles.metaStrip}>
              <Text style={styles.metaText}>Role: {viewer.role.toUpperCase()}</Text>
              <Text style={styles.metaText}>Joined: {viewer.joinedAgo}</Text>
            </View>

            <GoldButton
              label="Manage"
              iconName="shield-half-outline"
              onPress={() => setManageOpen((prev) => !prev)}
            />

            {manageOpen ? (
              <View style={styles.manageBox}>
                <Text style={styles.manageHeading}>Moderation Actions</Text>

                <TouchableOpacity
                  style={styles.actionRow}
                  onPress={() => setPendingAction("kick")}
                >
                  <Ionicons name="exit-outline" size={18} color={studioTheme.colors.danger} />
                  <Text style={[styles.actionLabel, { color: studioTheme.colors.danger }]}>
                    Kick Out
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionRow}
                  onPress={() => setPendingAction("mute")}
                >
                  <Ionicons
                    name={viewer.isMuted ? "mic-outline" : "mic-off-outline"}
                    size={18}
                    color={studioTheme.colors.warning}
                  />
                  <Text style={styles.actionLabel}>
                    {viewer.isMuted ? "Unmute" : "Mute / Unmute"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionRow}
                  onPress={() => setPendingAction("admin")}
                >
                  <Ionicons
                    name="key-outline"
                    size={18}
                    color={studioTheme.colors.goldBright}
                  />
                  <Text style={styles.actionLabel}>Make Admin</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionRow, styles.slot4Row]}
                  onPress={() => setPendingAction("slot4")}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={18}
                    color={studioTheme.colors.textSecondary}
                  />
                  <Text style={[styles.actionLabel, { color: studioTheme.colors.textSecondary }]}>
                    Action Slot 4 (Reserved for Confirmation)
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      <ConfirmActionModal
        visible={Boolean(pendingAction)}
        title={
          pendingAction === "kick"
            ? `Kick Out ${viewer.username}?`
            : pendingAction === "mute"
            ? `${viewer.isMuted ? "Unmute" : "Mute"} ${viewer.username}?`
            : pendingAction === "admin"
            ? `Make ${viewer.username} Admin?`
            : "Confirm Action Slot 4"
        }
        message={
          pendingAction === "kick"
            ? `Remove ${viewer.username} (${viewer.publicUserId}) from this room.`
            : pendingAction === "mute"
            ? `Update chat/mic mute status for ${viewer.username}.`
            : pendingAction === "admin"
            ? `Grant room moderator privileges to ${viewer.username}.`
            : "This 4th moderation slot is reserved and requires explicit confirmation before activation."
        }
        destructive={pendingAction === "kick"}
        confirmLabel="Confirm"
        onCancel={() => setPendingAction(null)}
        onConfirm={executeConfirmedAction}
      />
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.74)",
    justifyContent: "center",
    padding: 18,
  },
  profileCard: {
    backgroundColor: studioTheme.colors.bgSurface,
    borderRadius: studioTheme.radii.xl,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
    padding: 18,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLabel: {
    color: studioTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  centerBlock: {
    alignItems: "center",
    marginVertical: 12,
  },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: studioTheme.colors.goldPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: studioTheme.colors.goldBright,
    fontSize: 22,
    fontWeight: "700",
  },
  username: {
    color: studioTheme.colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 10,
  },
  publicId: {
    color: studioTheme.colors.goldPrimary,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 3,
  },
  typePill: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: studioTheme.radii.pill,
  },
  metaStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: studioTheme.colors.bgElevated,
    borderRadius: studioTheme.radii.md,
    padding: 10,
    marginBottom: 12,
  },
  metaText: {
    color: studioTheme.colors.textSecondary,
    fontSize: 12,
  },
  manageBox: {
    marginTop: 12,
    backgroundColor: studioTheme.colors.bgElevated,
    borderRadius: studioTheme.radii.lg,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    padding: 10,
    gap: 8,
  },
  manageHeading: {
    color: studioTheme.colors.goldBright,
    fontSize: 12,
    fontWeight: "700",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: studioTheme.radii.md,
    backgroundColor: studioTheme.colors.bgSurface,
  },
  slot4Row: {
    borderStyle: "dashed",
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  actionLabel: {
    color: studioTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: "600",
  },
});
