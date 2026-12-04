import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { supabase } from "./supabase";

type Gender = "male" | "female" | "undisclosed";

export default function GamesMatchmakingSettings({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [optedIn, setOptedIn] = useState(false);
  const [gender, setGender] = useState<Gender>("undisclosed");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible || !supabase) return;
    let active = true;
    setLoading(true); setError("");
    void supabase.functions.invoke("games-matchmaking", { body: { action: "get_preferences" } })
      .then(({ data, error: invokeError }) => {
        if (!active) return;
        if (invokeError) { setError(invokeError.message); return; }
        setOptedIn(data?.gender_matchmaking_opt_in === true);
        setGender(["male", "female", "undisclosed"].includes(data?.matchmaking_gender) ? data.matchmaking_gender : "undisclosed");
      })
      .catch(loadError => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load matchmaking preferences.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [visible]);

  const save = async () => {
    if (!supabase || saving) return;
    setSaving(true); setError("");
    try {
      const { error: invokeError } = await supabase.functions.invoke("games-matchmaking", {
        body: {
          action: "set_preferences",
          gender_matchmaking_opt_in: optedIn,
          matchmaking_gender: optedIn ? gender : "undisclosed",
        },
      });
      if (invokeError) { setError(invokeError.message); return; }
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save matchmaking preferences.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.card}>
          <Text style={s.kicker}>OPTIONAL · PRIVATE</Text>
          <Text style={s.title}>Matchmaking preferences</Text>
          <Text style={s.copy}>If you opt in, MEEi may prefer balanced player groups when enough people are waiting. This information is private and is never shown to opponents.</Text>
          {loading ? <ActivityIndicator color="#2878D8" /> : (
            <>
              <View style={s.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>Gender-balanced matching</Text>
                  <Text style={s.note}>You can turn this off at any time.</Text>
                </View>
                <Switch value={optedIn} onValueChange={setOptedIn} />
              </View>
              {optedIn ? (
                <View style={s.choices}>
                  {([{ value: "male", label: "Male" }, { value: "female", label: "Female" }, { value: "undisclosed", label: "Prefer not to say" }] as const).map(item => (
                    <Pressable key={item.value} onPress={() => setGender(item.value)} style={[s.choice, gender === item.value && s.choiceSelected]}>
                      <View style={[s.radio, gender === item.value && s.radioSelected]} />
                      <Text style={s.choiceText}>{item.label}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </>
          )}
          {!!error && <Text style={s.error}>{error}</Text>}
          <View style={s.actions}>
            <Pressable onPress={onClose} style={s.cancel}><Text style={s.cancelText}>Cancel</Text></Pressable>
            <Pressable onPress={save} disabled={loading || saving} style={[s.save, (loading || saving) && s.disabled]}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.saveText}>Save preferences</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "#10213B88", justifyContent: "center", padding: 20 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 22, padding: 20, gap: 13 },
  kicker: { color: "#2878D8", fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  title: { color: "#14233B", fontSize: 21, fontWeight: "900" },
  copy: { color: "#71819A", fontSize: 12, lineHeight: 18 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 7 },
  label: { color: "#14233B", fontSize: 13, fontWeight: "800" },
  note: { color: "#71819A", fontSize: 10, marginTop: 3 },
  choices: { gap: 8 },
  choice: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderWidth: 1, borderColor: "#DCE7F5", borderRadius: 11 },
  choiceSelected: { borderColor: "#2878D8", backgroundColor: "#EEF5FF" },
  radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: "#9AA8BA" },
  radioSelected: { borderColor: "#2878D8", backgroundColor: "#2878D8" },
  choiceText: { color: "#263B57", fontSize: 12, fontWeight: "700" },
  error: { color: "#B33B3B", fontSize: 11 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 9, marginTop: 5 },
  cancel: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 11, backgroundColor: "#F1F4F8" },
  cancelText: { color: "#4D5D72", fontSize: 11, fontWeight: "800" },
  save: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 11, backgroundColor: "#2878D8", minWidth: 132, alignItems: "center" },
  saveText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
  disabled: { opacity: 0.5 },
});
