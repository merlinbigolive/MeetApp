import React, { useState } from "react";
import { SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { studioTheme } from "../theme/creatorStudioTheme";
import { CameraFacing, StudioModeId, UIStateMode, VideoFilterId } from "../types/creatorStudio";
import { StudioHomeAndSetupsScreen } from "../screens/StudioHomeAndSetupsScreen";
import { FullScreenLiveAndPunishmentScreen } from "../screens/FullScreenLiveAndPunishmentScreen";

const UI_STATES: UIStateMode[] = [
  "default",
  "loading",
  "empty",
  "error",
  "permission",
  "reconnecting",
];

export const CreatorStudioNavigator: React.FC = () => {
  const [activeMode, setActiveMode] = useState<StudioModeId>("live");
  const [isFullScreenLive, setIsFullScreenLive] = useState(false);
  const [punishmentModalOpen, setPunishmentModalOpen] = useState(false);
  const [uiState, setUiState] = useState<UIStateMode>("default");

  const [liveConfig, setLiveConfig] = useState<{
    title: string;
    category: string;
    cameraFacing: CameraFacing;
    filterId: VideoFilterId;
    camOn: boolean;
    micOn: boolean;
  }>({
    title: "Evening Acoustic & Lounge Session",
    category: "Music & Acoustic",
    cameraFacing: "front",
    filterId: "espresso_glow",
    camOn: true,
    micOn: true,
  });

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={studioTheme.colors.bgCanvas} />

      {/* Preview State Simulator Bar (for testing Loading / Empty / Error / Permission / Reconnecting) */}
      <View style={styles.stateBar}>
        <Text style={styles.stateBarLabel}>UI State:</Text>
        {UI_STATES.map((st) => {
          const active = uiState === st;
          return (
            <TouchableOpacity
              key={st}
              onPress={() => setUiState(st)}
              style={[styles.stateChip, active && styles.stateChipActive]}
            >
              <Text style={[styles.stateChipText, active && styles.stateChipTextActive]}>
                {st}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {isFullScreenLive ? (
        <FullScreenLiveAndPunishmentScreen
          liveConfig={liveConfig}
          punishmentModalOpen={punishmentModalOpen}
          onSetPunishmentModalOpen={setPunishmentModalOpen}
          onExitLive={() => setIsFullScreenLive(false)}
          uiState={uiState}
          onResetState={() => setUiState("default")}
        />
      ) : (
        <StudioHomeAndSetupsScreen
          activeMode={activeMode}
          onSelectMode={(mode) => setActiveMode(mode)}
          onStartFullScreenLive={(cfg) => {
            setLiveConfig(cfg);
            setIsFullScreenLive(true);
          }}
          onOpenPunishmentPk={() => {
            setIsFullScreenLive(true);
            setPunishmentModalOpen(true);
          }}
          uiState={uiState}
          onResetState={() => setUiState("default")}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: studioTheme.colors.bgCanvas,
  },
  stateBar: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: studioTheme.colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: studioTheme.colors.borderSubtle,
  },
  stateBarLabel: {
    color: studioTheme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "700",
    marginRight: 2,
  },
  stateChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: studioTheme.radii.sm,
    backgroundColor: studioTheme.colors.bgElevated,
  },
  stateChipActive: {
    backgroundColor: studioTheme.colors.goldPrimary,
  },
  stateChipText: {
    color: studioTheme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "600",
  },
  stateChipTextActive: {
    color: "#160E09",
    fontWeight: "700",
  },
});
