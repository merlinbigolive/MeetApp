import React from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { studioTheme } from "../theme/creatorStudioTheme";
import { UIStateMode } from "../types/creatorStudio";

export const StudioCard: React.FC<{
  children: React.ReactNode;
  style?: object;
}> = ({ children, style }) => (
  <View style={[styles.card, style]}>{children}</View>
);

export const GoldButton: React.FC<{
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  iconName?: keyof typeof Ionicons.glyphMap;
}> = ({ label, onPress, disabled = false, variant = "primary", iconName }) => {
  const buttonStyle =
    variant === "primary"
      ? styles.btnPrimary
      : variant === "secondary"
      ? styles.btnSecondary
      : variant === "danger"
      ? styles.btnDanger
      : styles.btnGhost;

  const textStyle =
    variant === "primary"
      ? styles.btnTextPrimary
      : variant === "danger"
      ? styles.btnTextDanger
      : styles.btnTextSecondary;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      disabled={disabled}
      style={[styles.btnBase, buttonStyle, disabled && styles.btnDisabled]}
    >
      {iconName ? (
        <Ionicons
          name={iconName}
          size={16}
          color={variant === "primary" ? "#160E09" : variant === "danger" ? "#FCA5A5" : studioTheme.colors.goldPrimary}
          style={{ marginRight: 6 }}
        />
      ) : null}
      <Text style={textStyle}>{label}</Text>
    </TouchableOpacity>
  );
};

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  rightBadge?: string;
}> = ({ title, subtitle, rightBadge }) => (
  <View style={styles.sectionHeaderRow}>
    <View style={{ flex: 1 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
    {rightBadge ? (
      <View style={styles.rightBadge}>
        <Text style={styles.rightBadgeText}>{rightBadge}</Text>
      </View>
    ) : null}
  </View>
);

export const UIStateBanner: React.FC<{
  stateMode: UIStateMode;
  onResetState: () => void;
}> = ({ stateMode, onResetState }) => {
  if (stateMode === "default") return null;

  const config: Record<
    Exclude<UIStateMode, "default">,
    { title: string; desc: string; icon: keyof typeof Ionicons.glyphMap; color: string }
  > = {
    loading: {
      title: "Loading Studio Preview Data",
      desc: "Simulating skeleton/loading state while keeping layout structure intact.",
      icon: "hourglass-outline",
      color: studioTheme.colors.goldPrimary,
    },
    empty: {
      title: "Empty State Preview",
      desc: "No active invitations, seat requests, or items match the current view.",
      icon: "folder-open-outline",
      color: studioTheme.colors.textSecondary,
    },
    error: {
      title: "Preview Action Error State",
      desc: "Simulated non-fatal UI error banner for verification.",
      icon: "alert-circle-outline",
      color: studioTheme.colors.danger,
    },
    permission: {
      title: "Camera & Microphone Permission State",
      desc: "Android runtime permission prompt state shown before media access is granted.",
      icon: "shield-checkmark-outline",
      color: studioTheme.colors.warning,
    },
    reconnecting: {
      title: "Network Reconnecting Indicator",
      desc: "Connection briefly interrupted; attempting automatic stream recovery.",
      icon: "wifi-outline",
      color: studioTheme.colors.info,
    },
  };

  const active = config[stateMode];

  return (
    <View style={[styles.stateBanner, { borderColor: active.color }]}>
      <View style={styles.stateBannerTop}>
        <Ionicons name={active.icon} size={18} color={active.color} />
        <Text style={[styles.stateTitle, { color: active.color }]}>{active.title}</Text>
        {stateMode === "loading" ? (
          <ActivityIndicator size="small" color={active.color} style={{ marginLeft: "auto" }} />
        ) : null}
      </View>
      <Text style={styles.stateDesc}>{active.desc}</Text>
      <TouchableOpacity onPress={onResetState} style={styles.stateResetBtn}>
        <Text style={styles.stateResetText}>Return to Normal State</Text>
      </TouchableOpacity>
    </View>
  );
};

export const ConfirmActionModal: React.FC<{
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  visible,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
}) => (
  <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
    <View style={styles.modalBackdrop}>
      <View style={styles.confirmCard}>
        <Text style={styles.confirmTitle}>{title}</Text>
        <Text style={styles.confirmMessage}>{message}</Text>
        <View style={styles.confirmActions}>
          <GoldButton label={cancelLabel} variant="ghost" onPress={onCancel} />
          <GoldButton
            label={confirmLabel}
            variant={destructive ? "danger" : "primary"}
            onPress={onConfirm}
          />
        </View>
      </View>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: studioTheme.colors.bgSurface,
    borderRadius: studioTheme.radii.lg,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
    padding: studioTheme.spacing.md,
  },
  btnBase: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: studioTheme.radii.md,
  },
  btnPrimary: {
    backgroundColor: studioTheme.colors.goldPrimary,
  },
  btnSecondary: {
    backgroundColor: studioTheme.colors.goldSoftBg,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
  },
  btnDanger: {
    backgroundColor: "rgba(248, 113, 113, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(248, 113, 113, 0.5)",
  },
  btnGhost: {
    backgroundColor: studioTheme.colors.bgElevated,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  btnTextPrimary: {
    color: "#160E09",
    fontWeight: "700",
    fontSize: 13,
  },
  btnTextSecondary: {
    color: studioTheme.colors.goldBright,
    fontWeight: "600",
    fontSize: 13,
  },
  btnTextDanger: {
    color: "#FCA5A5",
    fontWeight: "700",
    fontSize: 13,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  sectionTitle: {
    ...studioTheme.typography.titleMd,
    color: studioTheme.colors.textPrimary,
  },
  sectionSubtitle: {
    ...studioTheme.typography.caption,
    color: studioTheme.colors.textSecondary,
    marginTop: 2,
  },
  rightBadge: {
    backgroundColor: studioTheme.colors.goldSoftBg,
    borderRadius: studioTheme.radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderSubtle,
  },
  rightBadgeText: {
    color: studioTheme.colors.goldBright,
    fontSize: 11,
    fontWeight: "700",
  },
  stateBanner: {
    backgroundColor: studioTheme.colors.bgElevated,
    borderRadius: studioTheme.radii.md,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  stateBannerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stateTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  stateDesc: {
    color: studioTheme.colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  stateResetBtn: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: studioTheme.radii.sm,
    backgroundColor: studioTheme.colors.goldSoftBg,
  },
  stateResetText: {
    color: studioTheme.colors.goldBright,
    fontSize: 11,
    fontWeight: "700",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    padding: 20,
  },
  confirmCard: {
    backgroundColor: studioTheme.colors.bgSurface,
    borderRadius: studioTheme.radii.xl,
    borderWidth: 1,
    borderColor: studioTheme.colors.borderGold,
    padding: 18,
  },
  confirmTitle: {
    ...studioTheme.typography.titleMd,
    color: studioTheme.colors.textPrimary,
  },
  confirmMessage: {
    ...studioTheme.typography.body,
    color: studioTheme.colors.textSecondary,
    marginTop: 8,
  },
  confirmActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 16,
  },
});
