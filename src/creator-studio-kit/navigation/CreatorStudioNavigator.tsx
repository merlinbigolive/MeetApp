import React, { useEffect, useState } from "react";
import { Alert, BackHandler, SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { studioTheme } from "../theme/creatorStudioTheme";
import { CameraFacing, StudioModeId, UIStateMode, VideoFilterId } from "../types/creatorStudio";
import { StudioHomeAndSetupsScreen } from "../screens/StudioHomeAndSetupsScreen";
import { FullScreenLiveAndPunishmentScreen } from "../screens/FullScreenLiveAndPunishmentScreen";

interface Props {
  onExit: () => void;
}

type LiveConfig = {
  title: string;
  category: string;
  cameraFacing: CameraFacing;
  filterId: VideoFilterId;
  camOn: boolean;
  micOn: boolean;
};

const INITIAL_LIVE_CONFIG: LiveConfig = {
  title: "MEEi Live",
  category: "Creators",
  cameraFacing: "front",
  filterId: "espresso_glow",
  camOn: true,
  micOn: true,
};

export const CreatorStudioNavigator: React.FC<Props> = ({ onExit }) => {
  const [activeMode, setActiveMode] = useState<StudioModeId>("live");
  const [uiState] = useState<UIStateMode>("default");
  const [fullScreenLiveVisible, setFullScreenLiveVisible] = useState(false);
  const [punishmentModalOpen, setPunishmentModalOpen] = useState(false);
  const [liveConfig, setLiveConfig] = useState<LiveConfig>(INITIAL_LIVE_CONFIG);

  const explainUnavailable = () => Alert.alert(
    "Live setup preview",
    "Creator Studio ka original UI app mein connected hai. Real Live, PK, Audio Room, viewer moderation aur gifts abhi server-authorized backend se connected nahi hain. Safety ke liye real session start nahi kiya gaya."
  );

  const openFullScreenPreview = (config?: LiveConfig, openPunishment = false) => {
    Alert.alert(
      "UI preview only",
      "No real Live or PK session will start. The full-screen view uses sample preview viewers and chat so you can review the original layout.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Open Preview",
          onPress: () => {
            if (config) setLiveConfig(config);
            setPunishmentModalOpen(openPunishment);
            setFullScreenLiveVisible(true);
          },
        },
      ]
    );
  };

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (fullScreenLiveVisible) {
        setFullScreenLiveVisible(false);
        setPunishmentModalOpen(false);
        return true;
      }
      onExit();
      return true;
    });
    return () => subscription.remove();
  }, [fullScreenLiveVisible, onExit]);

  if (fullScreenLiveVisible) {
    return (
      <FullScreenLiveAndPunishmentScreen
        liveConfig={liveConfig}
        punishmentModalOpen={punishmentModalOpen}
        onSetPunishmentModalOpen={setPunishmentModalOpen}
        onExitLive={() => {
          setFullScreenLiveVisible(false);
          setPunishmentModalOpen(false);
        }}
        uiState={uiState}
        onResetState={() => {
          setLiveConfig(INITIAL_LIVE_CONFIG);
          setPunishmentModalOpen(false);
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={studioTheme.colors.bgCanvas} />
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back to Profile" onPress={onExit} style={styles.backButton}>
          <Ionicons name="arrow-back" size={21} color={studioTheme.colors.goldPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>CREATOR STUDIO</Text>
          <Text style={styles.headerSubtitle}>UI preview · Live services not connected</Text>
        </View>
      </View>
      <StudioHomeAndSetupsScreen
        activeMode={activeMode}
        onSelectMode={setActiveMode}
        onStartFullScreenLive={(config) => openFullScreenPreview(config)}
        onOpenPunishmentPk={() => openFullScreenPreview(undefined, true)}
        uiState={uiState}
        onResetState={() => {
          setActiveMode("live");
          setFullScreenLiveVisible(false);
          setPunishmentModalOpen(false);
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: studioTheme.colors.bgCanvas },
  header: {
    minHeight: 54,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: studioTheme.colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: studioTheme.colors.borderSubtle,
  },
  backButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  headerCopy: { flex: 1, marginLeft: 8 },
  headerTitle: { color: studioTheme.colors.goldPrimary, fontSize: 13, fontWeight: "800", letterSpacing: 1.2 },
  headerSubtitle: { color: studioTheme.colors.textMuted, fontSize: 10, marginTop: 2 },
});
