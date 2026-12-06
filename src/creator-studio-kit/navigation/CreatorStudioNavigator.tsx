import React, { useState } from "react";
import { Alert, SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { studioTheme } from "../theme/creatorStudioTheme";
import { StudioModeId, UIStateMode } from "../types/creatorStudio";
import { StudioHomeAndSetupsScreen } from "../screens/StudioHomeAndSetupsScreen";

interface Props {
  onExit: () => void;
}

export const CreatorStudioNavigator: React.FC<Props> = ({ onExit }) => {
  const [activeMode, setActiveMode] = useState<StudioModeId>("live");
  const [uiState] = useState<UIStateMode>("default");

  const explainUnavailable = () => Alert.alert(
    "Live setup preview",
    "Creator Studio ka original UI ab app mein connected hai. Real Live, PK, Audio Room, viewer moderation aur gifts abhi server-authorized backend se connected nahi hain. Safety ke liye real session start nahi kiya gaya."
  );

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
        onStartFullScreenLive={explainUnavailable}
        onOpenPunishmentPk={explainUnavailable}
        uiState={uiState}
        onResetState={() => undefined}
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
