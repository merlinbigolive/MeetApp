import React, { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from "react-native";
import { supabase } from "./supabase";

type Item = { item_id: string; item_type: "birthday" | "admin"; username: string | null; country_flag: string | null; message: string | null };

export default function GamesAnnouncementMarquee({ gameType }: { gameType: "ludo" | "chess" }) {
  const offset = useRef(new Animated.Value(360)).current;
  const [items, setItems] = useState<Item[]>([]);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => { if (active) setReduceMotion(enabled); })
      .catch(() => { if (active) setReduceMotion(false); });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!supabase) return;
      try {
        const { data, error } = await supabase.functions.invoke("games-marquee", { body: { action: "feed", game_type: gameType } });
        if (active && !error && Array.isArray(data?.items)) setItems(data.items);
      } catch {
        // Keep the last successful ticker data during a temporary network failure.
      }
    };
    void load();
    const timer = setInterval(() => { void load(); }, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [gameType]);

  const ordered = useMemo(() => {
    const birthdays = items.filter(item => item.item_type === "birthday");
    const notices = items.filter(item => item.item_type === "admin");
    const result: Item[] = [];
    for (let i = 0; i < Math.max(birthdays.length, notices.length); i += 1) {
      if (birthdays[i]) result.push(birthdays[i]);
      if (notices[i]) result.push(notices[i]);
    }
    return result;
  }, [items]);
  const fallback = "🎂 Birthday wishes and MEEi announcements";
  const line = ordered.length ? ordered.map(item => item.item_type === "birthday"
    ? "🎂 Happy Birthday, @" + (item.username || "MEEi member") + " " + (item.country_flag || "🌐")
    : "📢 " + (item.message || "")).join("　•　") : fallback;
  const renderedLine = ordered.length ? ordered.map((item, index) => (
    <React.Fragment key={item.item_id}>
      {item.item_type === "birthday" ? (
        <>🎂 Happy Birthday, <Text style={s.username}>@{item.username || "MEEi member"}</Text> {item.country_flag || "🌐"}</>
      ) : <>📢 {item.message || ""}</>}
      {index < ordered.length - 1 ? "　•　" : ""}
    </React.Fragment>
  )) : fallback;
  const width = Math.max(420, line.length * 8);
  useEffect(() => {
    offset.setValue(reduceMotion ? 0 : 360);
    if (reduceMotion) return;
    const animation = Animated.loop(Animated.timing(offset, {
      toValue: -width, duration: Math.max(12000, width * 22), easing: Easing.linear, useNativeDriver: true,
    }));
    animation.start();
    return () => animation.stop();
  }, [offset, width, line, reduceMotion]);
  return (
    <View style={s.wrap}>
      <Text style={s.brand}>MEEi</Text>
      <View style={s.viewport}>
        <Animated.Text accessible accessibilityLabel={line} numberOfLines={1} style={[s.line, { width, transform: [{ translateX: offset }] }]}>{renderedLine}</Animated.Text>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  wrap: { minHeight: 38, flexDirection: "row", alignItems: "center", backgroundColor: "#10213B", borderRadius: 10, overflow: "hidden" },
  brand: { color: "#E8B85B", fontSize: 10, fontWeight: "900", paddingHorizontal: 11 },
  viewport: { flex: 1, overflow: "hidden", height: 38, justifyContent: "center" },
  line: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  username: { color: "#FFFFFF", fontWeight: "900" },
});
