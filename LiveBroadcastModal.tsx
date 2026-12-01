import React, { useEffect, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator, Alert, Animated, Image, Modal, Pressable, ScrollView, StatusBar, StyleSheet,
  Text, TextInput, View,
} from "react-native";
import { AudioSession, LiveKitRoom, VideoTrack, useTracks, isTrackReference, useRoomContext } from "@livekit/react-native";
import { Track, LocalVideoTrack, createLocalVideoTrack } from "livekit-client";
import { RTCView } from "@livekit/react-native-webrtc";

const NativeRTCView = RTCView as unknown as React.ComponentType<any>;
import * as Localization from "expo-localization";
import { MEEI_COUNTRY_CODES, getCountryDisplayName } from "./countryCatalog";
import { supabase } from "./supabase";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

type RoomCredentials = { url: string; token: string; room_name: string; role: "creator" | "viewer" };
type LiveChatMessage = { id: string; user_id: string; username: string; body: string; created_at: string; avatar_path: string | null; origin_session_id?: string; side_label?: string };
type PKCreator = { session_id: string; user_id: string; username: string; display_name: string; title: string; country_code?: string; country_name?: string };
type PKInvite = { battle_id: string; opponent_session_id: string; opponent_user_id: string; opponent_username: string; opponent_display_name: string; duration_minutes: number; invite_expires_at: string };
type OfficialPKRequest = {
  request_id: string; sender_id: string; recipient_id: string;
  sender_session_id: string; recipient_session_id: string;
  scheduled_at: string; sender_timezone: string; duration_minutes: number;
  status: string; created_at: string; responded_at: string | null; battle_id: string | null;
};
const formatLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const getCalendarGrid = (month: Date) => {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = first.getDay();
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1;
    return day > 0 && day <= count ? new Date(month.getFullYear(), month.getMonth(), day) : null;
  });
};
const getDeviceTimezone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; }
  catch { return "UTC"; }
};

type MiniProfile = { user_id: string; username: string; display_name: string; bio: string | null; avatarUrl: string | null };
type LiveRoomPopupEvent = { event_id: string; event_type: string; title: string; message: string; expires_at: string };

type Props = {
  visible: boolean;
  sessionId?: string | null;
  creatorName: string;
  onClose: () => void;
  onFollow?: () => void;
  isFollowing?: boolean;
  onOpenGames?: () => void;
  onOpenInbox?: () => void;
};

export default function LiveBroadcastModal({ visible, sessionId, creatorName, onClose, onFollow, isFollowing = false, onOpenGames, onOpenInbox }: Props) {
  const safeAreaInsets = useSafeAreaInsets();
  const [isMinimized, setIsMinimized] = useState(false);
  useEffect(() => { if (!visible) setIsMinimized(false); }, [visible]);
  const [title, setTitle] = useState("Come say hello!");
  const [countryCode, setCountryCode] = useState(() => (Localization.getLocales()[0]?.regionCode || "IN").toUpperCase());
  const [countryName, setCountryName] = useState(() => {
    const locale = Localization.getLocales()[0];
    const code = (locale?.regionCode || "IN").toUpperCase();
    try {
      const DisplayNames = (Intl as any).DisplayNames;
      return DisplayNames ? (new DisplayNames([locale?.languageTag || "en"], { type: "region" }).of(code) || code) : (code === "IN" ? "India" : code);
    } catch { return code === "IN" ? "India" : code; }
  });
  const [credentials, setCredentials] = useState<RoomCredentials | null>(null);
  const [previewTrack, setPreviewTrack] = useState<LocalVideoTrack | null>(null);
  const [previewStatus, setPreviewStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [previewRetryKey, setPreviewRetryKey] = useState(0);
  const previewTrackRef = useRef<LocalVideoTrack | null>(null);
  const previewRequestIdRef = useRef(0);
  const [creatorRoomConnected, setCreatorRoomConnected] = useState(false);
  const [roomName, setRoomName] = useState("");
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [liveStartedAt, setLiveStartedAt] = useState<number | null>(null);
  const [summaryDurationSeconds, setSummaryDurationSeconds] = useState(0);
  const [showLiveSummary, setShowLiveSummary] = useState(false);
  const [showGuidelinesNotice, setShowGuidelinesNotice] = useState(false);
  const [chatMessages, setChatMessages] = useState<LiveChatMessage[]>([]);
  useEffect(() => {
    if (!showGuidelinesNotice) return;
    const timeout = setTimeout(() => setShowGuidelinesNotice(false), 12000);
    return () => clearTimeout(timeout);
  }, [showGuidelinesNotice]);
  const [chatMembershipId, setChatMembershipId] = useState<string | null>(null);
  const [chatMembershipBusy, setChatMembershipBusy] = useState(false);
  const [roomPopup, setRoomPopup] = useState<LiveRoomPopupEvent | null>(null);
  const dismissedRoomPopupIdsRef = useRef<Set<string>>(new Set());
  const [pkBattle, setPkBattle] = useState<any | null>(null);
  const [pkOpponentCredentials, setPkOpponentCredentials] = useState<RoomCredentials | null>(null);
  const [pkInvites, setPkInvites] = useState<PKInvite[]>([]);
  const [pkCreators, setPkCreators] = useState<PKCreator[]>([]);
  const [pkCountryCode, setPkCountryCode] = useState(() => (Localization.getLocales()[0]?.regionCode || "IN").toUpperCase());
  const [pkCountryPickerVisible, setPkCountryPickerVisible] = useState(false);
  const [pkCountrySearch, setPkCountrySearch] = useState("");
  const [pkDuration, setPkDuration] = useState<3 | 5 | 10 | 15>(5);
  const [showPkPanel, setShowPkPanel] = useState(false);
  const [showPkSettings, setShowPkSettings] = useState(false);
  const [pkPreferences, setPkPreferences] = useState({ receive_1v1_pk_requests: true, receive_official_pk_requests: true });
  const [pkMode, setPkMode] = useState<"one_v_one" | "official">("one_v_one");
  const [officialPkDuration, setOfficialPkDuration] = useState<5 | 10 | 15 | 30>(5);
  const [officialPkHost, setOfficialPkHost] = useState<PKCreator | null>(null);
  const [officialPkDate, setOfficialPkDate] = useState(() => formatLocalDate(new Date(Date.now() + 60 * 60 * 1000)));
  const [officialPkHour, setOfficialPkHour] = useState("19");
  const [officialPkMinute, setOfficialPkMinute] = useState("00");
  const [officialPkCalendarMonth, setOfficialPkCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [officialPkDatePickerVisible, setOfficialPkDatePickerVisible] = useState(false);
  const [officialPkTimePickerVisible, setOfficialPkTimePickerVisible] = useState(false);
  const [officialPkRequests, setOfficialPkRequests] = useState<OfficialPKRequest[]>([]);


  const [showCreatorTools, setShowCreatorTools] = useState(false);
  const [pkBusy, setPkBusy] = useState(false);
  const [pkNow, setPkNow] = useState(Date.now());
  const [pkServerOffsetMs, setPkServerOffsetMs] = useState(0);
  const pkConnectRef = useRef<string | null>(null);
  const [chatDraft, setChatDraft] = useState("");
  const [showLiveComments, setShowLiveComments] = useState(true);
  const commentTouchStart = useRef<{ x: number; y: number } | null>(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [selectedViewer, setSelectedViewer] = useState<MiniProfile | null>(null);
  const [moderationBusy, setModerationBusy] = useState(false);
  const [showViewerMenu, setShowViewerMenu] = useState(false);
  const [moderationRole, setModerationRole] = useState<"creator" | "moderator" | "viewer">("viewer");
  const [selectedIsModerator, setSelectedIsModerator] = useState(false);
  const isCreator = !sessionId;
  const stopCameraPreview = () => {
    previewRequestIdRef.current += 1;
    const track = previewTrackRef.current;
    previewTrackRef.current = null;
    if (track) track.stop();
    setPreviewTrack(null);
    setPreviewStatus("idle");
  };

  useEffect(() => {
    if (!visible || !isCreator) {
      stopCameraPreview();
      return;
    }
    const requestId = ++previewRequestIdRef.current;
    let cancelled = false;
    setPreviewStatus("loading");
    void createLocalVideoTrack({ facingMode: "user" }).then(track => {
      if (cancelled || requestId !== previewRequestIdRef.current) { track.stop(); return; }
      previewTrackRef.current = track;
      setPreviewTrack(track);
      setPreviewStatus("ready");
    }).catch(error => {
      if (cancelled || requestId !== previewRequestIdRef.current) return;
      console.warn("MEEi pre-Live camera preview could not start.", error);
      setPreviewStatus("error");
    });
    return () => {
      cancelled = true;
      if (requestId === previewRequestIdRef.current) {
        previewRequestIdRef.current += 1;
        const track = previewTrackRef.current;
        previewTrackRef.current = null;
        if (track) track.stop();
        setPreviewTrack(null);
      }
    };
  }, [visible, isCreator, previewRetryKey]);

  useEffect(() => {
    if (!visible || !isCreator || !supabase) return;
    let cancelled = false;
    const loadCreatorHomeCountry = async () => {
      const { data: authData } = await supabase!.auth.getSession();
      const userId = authData.session?.user.id;
      if (!userId) return;
      const { data, error } = await supabase!.from("profiles")
        .select("country_code,country_name")
        .eq("id", userId).maybeSingle();
      if (cancelled || error) return;
      if (data?.country_code && data?.country_name) {
        setCountryCode(String(data.country_code).toUpperCase());
        setCountryName(String(data.country_name));
      }
    };
    void loadCreatorHomeCountry();
    return () => { cancelled = true; };
  }, [visible, isCreator]);

  useEffect(() => {
    const client = supabase;
    if (!visible || !sessionId || !client) return;
    let cancelled = false;
    const join = async () => {
      setBusy(true);
      const { data, error } = await client.functions.invoke("livekit-control", {
        body: { action: "join", session_id: sessionId },
      });
      if (cancelled) return;
      if (error || !data?.token || !data?.url || !data?.room_name) {
        Alert.alert("Unable to join Live", data?.error || error?.message || "Please try again.");
        setBusy(false);
        onClose();
        return;
      }
      setChatMessages([]);
      setChatMembershipId(null);
      setChatMembershipBusy(false);
      setCredentials({ url: data.url, token: data.token, room_name: data.room_name, role: "viewer" });
      setRoomName(data.room_name);
      setBusy(false);
    };
    void join();
    return () => { cancelled = true; };
  }, [visible, sessionId]);

  useEffect(() => {
    if (!visible || !activeSessionId || !isCreator || !supabase) return;
    const timer = setInterval(() => {
      void supabase!.functions.invoke("livekit-control", {
        body: { action: "heartbeat", session_id: activeSessionId },
      }).then(({ error, data }) => {
        if (error || data?.error) console.warn("MEEi Live heartbeat was not confirmed.");
      });
    }, 30_000);
    return () => clearInterval(timer);
  }, [visible, activeSessionId, isCreator]);

  const chatSessionId = sessionId || activeSessionId;
  const canModerate = isCreator || moderationRole === "moderator";
  const establishChatMembership = async () => {
    if (!supabase || isCreator || !sessionId || chatMembershipId || chatMembershipBusy) return;
    setChatMembershipBusy(true);
    const { data, error } = await supabase.functions.invoke("livekit-control", {
      body: { action: "chat_join", session_id: sessionId },
    });
    setChatMembershipBusy(false);
    if (error || data?.error || !data?.membership_id) {
      Alert.alert("Live chat unavailable", data?.error || error?.message || "Please retry joining chat.");
      return;
    }
    setChatMessages([]);
    setChatMembershipId(String(data.membership_id));
  };
  const pkSecondsRemaining = pkBattle?.ends_at
    ? Math.max(0, Math.ceil((new Date(pkBattle.ends_at).getTime() - (pkNow + pkServerOffsetMs)) / 1000))
    : 0;

  useEffect(() => {
    const client = supabase;
    const eligibleClientView = visible && !isCreator && !!sessionId && !!chatMembershipId
      && (moderationRole === "viewer" || moderationRole === "moderator") && pkBattle?.status !== "active" && !pkOpponentCredentials && !!client;
    if (!eligibleClientView || !client) {
      if (roomPopup) {
        dismissedRoomPopupIdsRef.current.add(roomPopup.event_id);
        if (client) void client.rpc("dismiss_my_live_room_popup_event", { p_event_id: roomPopup.event_id });
        setRoomPopup(null);
      }
      return;
    }
    let cancelled = false;
    const loadEligiblePopup = async () => {
      const { data, error } = await client.rpc("get_my_live_room_popup_event", {
        target_session_id: sessionId,
      });
      if (cancelled) return;
      if (error) {
        console.warn("Live room popup eligibility could not be checked.");
        setRoomPopup(null);
        return;
      }
      const row = Array.isArray(data) ? data[0] : null;
      if (!row?.event_id || !row?.expires_at || dismissedRoomPopupIdsRef.current.has(String(row.event_id))) {
        setRoomPopup(null);
        return;
      }
      setRoomPopup({
        event_id: String(row.event_id),
        event_type: String(row.event_type || "other"),
        title: String(row.title || ""),
        message: String(row.message || ""),
        expires_at: String(row.expires_at),
      });
    };
    void loadEligiblePopup();
    const timer = setInterval(() => { void loadEligiblePopup(); }, 1500);
    return () => { cancelled = true; clearInterval(timer); };
  }, [visible, isCreator, sessionId, chatMembershipId, moderationRole, pkBattle?.status, pkOpponentCredentials]);

  useEffect(() => {
    if (!roomPopup) return;
    const remaining = Math.max(0, Math.min(5000, new Date(roomPopup.expires_at).getTime() - Date.now()));
    const timer = setTimeout(() => {
      dismissedRoomPopupIdsRef.current.add(roomPopup.event_id);
      setRoomPopup(null);
      if (supabase) void supabase.rpc("dismiss_my_live_room_popup_event", { p_event_id: roomPopup.event_id });
    }, remaining);
    return () => clearTimeout(timer);
  }, [roomPopup?.event_id, roomPopup?.expires_at]);

  useEffect(() => {
    if (!visible || !sessionId || !supabase) { setModerationRole(isCreator ? "creator" : "viewer"); return; }
    let cancelled = false;
    void supabase.rpc("get_live_moderation_role", { target_session_id: sessionId }).then(({ data, error }) => {
      if (!cancelled && !error && (data === "creator" || data === "moderator" || data === "viewer")) setModerationRole(data);
    });
    return () => { cancelled = true; };
  }, [visible, sessionId, isCreator]);

  useEffect(() => {
    if (!visible || !chatSessionId || !supabase || (!isCreator && !chatMembershipId)) return;
    let cancelled = false;
    const loadChat = async () => {
      const rpcName = pkBattle?.status === "active" ? "get_live_pk_chat_messages" : "get_live_chat_messages";
      const args = pkBattle?.status === "active"
        ? { target_session_id: chatSessionId, target_membership_id: chatMembershipId, message_limit: 80 }
        : { target_session_id: chatSessionId, message_limit: 60, target_membership_id: chatMembershipId };
      const { data, error } = await supabase!.rpc(rpcName, args);
      if (!cancelled && !error && Array.isArray(data)) setChatMessages([...data].reverse() as LiveChatMessage[]);
    };
    void loadChat();
    const timer = setInterval(() => { void loadChat(); }, 3000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [visible, chatSessionId, chatMembershipId, isCreator, pkBattle?.status, pkBattle?.battle_id]);

  useEffect(() => {
    if (!visible || !chatSessionId || !supabase) return;
    let cancelled = false;
    const loadPkState = async () => {
      const { data, error } = await supabase!.rpc("get_live_pk_state", { target_session_id: chatSessionId });
      if (cancelled || error) return;
      const battle = Array.isArray(data) ? data[0] : null;
      setPkBattle(battle || null);
      if (battle?.server_now) setPkServerOffsetMs(new Date(battle.server_now).getTime() - Date.now());
      if (!battle || battle.status !== "active") {
        pkConnectRef.current = null;
        setPkOpponentCredentials(null);
        return;
      }
      setPkNow(Date.now());
      if (pkConnectRef.current === battle.battle_id) return;
      pkConnectRef.current = battle.battle_id;
      const { data: connected, error: connectError } = await supabase!.functions.invoke("livekit-control", {
        body: { action: "pk_join", session_id: chatSessionId },
      });
      if (cancelled) return;
      if (connectError || connected?.error || !connected?.opponent?.token) {
        pkConnectRef.current = null;
        console.warn("MEEi PK opponent connection was not confirmed.", connected?.error || connectError?.message);
        return;
      }
      setPkOpponentCredentials({
        url: connected.opponent.url,
        room_name: connected.opponent.room_name,
        token: connected.opponent.token,
        role: "viewer",
      });
    };
    void loadPkState();
    const timer = setInterval(() => { void loadPkState(); }, 5000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [visible, chatSessionId]);

  useEffect(() => {
    if (!visible || !chatSessionId || pkBattle?.status !== "active" || pkSecondsRemaining > 0 || !supabase) return;
    let cancelled = false;
    void supabase.rpc("get_live_pk_state", { target_session_id: chatSessionId }).then(({ data, error }) => {
      if (cancelled || error) return;
      const battle = Array.isArray(data) ? data[0] : null;
      if (!battle || battle.status !== "active") {
        setPkBattle(null);
        setPkOpponentCredentials(null);
        pkConnectRef.current = null;
      }
    });
    return () => { cancelled = true; };
  }, [visible, chatSessionId, pkBattle?.status, pkSecondsRemaining]);

  useEffect(() => {
    if (!visible || !isCreator || !activeSessionId || !supabase) {
      setPkInvites([]);
      setOfficialPkRequests([]);
      return;
    }
    let cancelled = false;
    const loadInvites = async () => {
      const [oneVOne, official] = await Promise.all([
        supabase!.functions.invoke("livekit-control", { body: { action: "pk_inbox" } }),
        supabase!.functions.invoke("livekit-control", { body: { action: "official_pk_inbox" } }),
      ]);
      if (cancelled) return;
      if (!oneVOne.error && Array.isArray(oneVOne.data?.invites)) setPkInvites(oneVOne.data.invites as PKInvite[]);
      if (!official.error && Array.isArray(official.data?.requests)) setOfficialPkRequests(official.data.requests as OfficialPKRequest[]);
    };
    void loadInvites();
    const timer = setInterval(() => { void loadInvites(); }, 5000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [visible, isCreator, activeSessionId]);

  useEffect(() => {
    const hasScheduledOfficial = officialPkRequests.some(request => request.status === "accepted");
    if (pkBattle?.status !== "active" && !hasScheduledOfficial) return;
    const timer = setInterval(() => setPkNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pkBattle?.status, pkBattle?.ends_at, officialPkRequests]);

  const loadPkCreatorsForCountry = async (selectedCountryCode: string) => {
    if (!supabase || !isCreator || !activeSessionId || pkBusy) return;
    setPkBusy(true);
    const [{ data, error }, { data: authData }] = await Promise.all([
      supabase.rpc("get_live_creators", { country_filter: selectedCountryCode }),
      supabase.auth.getUser(),
    ]);
    setPkBusy(false);
    if (error) {
      Alert.alert("PK creators unavailable", error.message || "Please try again.");
      return;
    }
    setPkCreators((Array.isArray(data) ? data : []).filter((item: PKCreator) => item.user_id !== authData.user?.id) as PKCreator[]);
  };

  const openPkPanel = async () => {
    if (!supabase || !isCreator || !activeSessionId) return;
    const initialCountry = countryCode.toUpperCase();
    setPkMode("one_v_one");
    setOfficialPkHost(null);
    setPkCountryCode(initialCountry);
    setPkCountrySearch("");
    setShowPkPanel(true);
    await loadPkCreatorsForCountry(initialCountry);
  };

  const selectPkCountry = async (selectedCountryCode: string) => {
    setPkCountryCode(selectedCountryCode);
    setOfficialPkHost(null);
    setPkCountryPickerVisible(false);
    await loadPkCreatorsForCountry(selectedCountryCode);
  };

  const openPkSettings = async () => {
    if (!supabase) return;
    setShowPkSettings(true);
    const { data, error } = await supabase.functions.invoke("livekit-control", {
      body: { action: "pk_preferences_get" },
    });
    if (error || data?.error) {
      Alert.alert("PK settings unavailable", data?.error || error?.message || "Please try again.");
      return;
    }
    setPkPreferences({
      receive_1v1_pk_requests: data?.receive_1v1_pk_requests !== false,
      receive_official_pk_requests: data?.receive_official_pk_requests !== false,
    });
  };

  const updatePkPreference = async (preference: "receive_1v1_pk_requests" | "receive_official_pk_requests", enabled: boolean) => {
    if (!supabase || pkBusy) return;
    const previous = pkPreferences[preference];
    setPkPreferences(current => ({ ...current, [preference]: enabled }));
    setPkBusy(true);
    const { data, error } = await supabase.functions.invoke("livekit-control", {
      body: { action: "pk_preferences_update", preference, enabled },
    });
    setPkBusy(false);
    if (error || data?.error || data?.ok !== true) {
      setPkPreferences(current => ({ ...current, [preference]: previous }));
      Alert.alert("Could not update PK setting", data?.error || error?.message || "Please try again.");
    }
  };

  const sendPkInvite = async (opponent: PKCreator) => {
    if (!supabase || pkBusy) return;
    setPkBusy(true);
    const { data, error } = await supabase.functions.invoke("livekit-control", {
      body: { action: "pk_invite", opponent_session_id: opponent.session_id, duration_minutes: pkDuration },
    });
    setPkBusy(false);
    if (error || data?.error) {
      Alert.alert("PK invite failed", data?.error || error?.message || "Please try again.");
      return;
    }
    setShowPkPanel(false);
    Alert.alert("PK invitation sent", `Invitation sent to @${opponent.username}. They have 45 seconds to accept.`);
  };

  const sendOfficialPkRequest = async () => {
    if (!supabase || pkBusy) return;
    if (!officialPkHost) {
      Alert.alert("Select a host", "Choose a Live creator before sending the Official PK request.");
      return;
    }
    const scheduledLocalTime = `${officialPkDate}T${officialPkHour}:${officialPkMinute}`;
    const localDate = new Date(scheduledLocalTime);
    if (!Number.isFinite(localDate.getTime()) || localDate.getTime() <= Date.now()) {
      Alert.alert("Choose a future time", "The Official PK date and time must be in the future in your local time zone.");
      return;
    }
    setPkBusy(true);
    const { data, error } = await supabase.functions.invoke("livekit-control", {
      body: {
        action: "official_pk_create",
        target_session_id: officialPkHost.session_id,
        scheduled_local_time: scheduledLocalTime,
        sender_timezone: getDeviceTimezone(),
        duration_minutes: officialPkDuration,
      },
    });
    setPkBusy(false);
    if (error || data?.error || data?.ok !== true) {
      Alert.alert("Official PK request failed", data?.error || error?.message || "Please try again.");
      return;
    }
    setShowPkPanel(false);
    setOfficialPkHost(null);
    Alert.alert("Official PK request sent", `Your ${officialPkDuration}-minute request was sent to @${officialPkHost.username} for ${localDate.toLocaleString()} (${getDeviceTimezone()}). They must accept before the scheduled time.`);
  };

  const respondOfficialPkRequest = async (request: OfficialPKRequest, accept: boolean) => {
    if (!supabase || pkBusy) return;
    setPkBusy(true);
    const { data, error } = await supabase.functions.invoke("livekit-control", {
      body: { action: "official_pk_respond", request_id: request.request_id, accept },
    });
    setPkBusy(false);
    if (error || data?.error) {
      Alert.alert("Official PK response failed", data?.error || error?.message || "Please try again.");
      return;
    }
    if (data?.ok !== true) {
      Alert.alert("Official PK unavailable", "A creator's Live session is no longer available. Please arrange a new request.");
    }
    setOfficialPkRequests(items => items.map(item => item.request_id === request.request_id
      ? { ...item, status: data?.status || "unavailable" } : item));
  };

  const startOfficialPkRequest = async (request: OfficialPKRequest) => {
    if (!supabase || pkBusy) return;
    setPkBusy(true);
    const { data, error } = await supabase.functions.invoke("livekit-control", {
      body: { action: "official_pk_start", request_id: request.request_id },
    });
    setPkBusy(false);
    if (error || data?.error || data?.ok !== true) {
      Alert.alert("Official PK could not start", data?.error || error?.message || "Both creators must be Live at the scheduled time. Please reschedule if needed.");
      return;
    }
    setOfficialPkRequests(items => items.map(item => item.request_id === request.request_id ? { ...item, status: "started", battle_id: data.battle_id } : item));
    Alert.alert("Official PK started", "Both creators are connected. The server-controlled PK timer is now running.");
  };

  const respondPkInvite = async (invite: PKInvite, accept: boolean) => {
    if (!supabase || pkBusy) return;
    setPkBusy(true);
    const { data, error } = await supabase.functions.invoke("livekit-control", {
      body: { action: "pk_respond", battle_id: invite.battle_id, accept },
    });
    setPkBusy(false);
    if (error || data?.error) {
      Alert.alert("PK response failed", data?.error || error?.message || "Please try again.");
      return;
    }
    if (data?.ok !== true) {
      Alert.alert("PK invitation unavailable", "The invitation expired or one creator left Live.");
      setPkInvites(items => items.filter(item => item.battle_id !== invite.battle_id));
      return;
    }
    setPkInvites(items => items.filter(item => item.battle_id !== invite.battle_id));
  };

  const endPkBattle = async () => {
    if (!supabase || !pkBattle?.battle_id || pkBusy) return;
    setPkBusy(true);
    const { data, error } = await supabase.functions.invoke("livekit-control", {
      body: { action: "pk_end", battle_id: pkBattle.battle_id },
    });
    setPkBusy(false);
    if (error || data?.error) {
      Alert.alert("Could not end PK", data?.error || error?.message || "Please try again.");
      return;
    }
    setPkBattle(null);
    setPkOpponentCredentials(null);
    pkConnectRef.current = null;
  };

  const sendLiveMessage = async () => {
    if (!supabase || !chatSessionId || !chatDraft.trim() || chatBusy || (!isCreator && !chatMembershipId)) return;
    setChatBusy(true);
    const { error } = await supabase.rpc("send_live_chat_message", {
      target_session_id: chatSessionId,
      message_body: chatDraft.trim(),
    });
    setChatBusy(false);
    if (error) {
      Alert.alert("Message not sent", error.message || "Please try again.");
      return;
    }
    setChatDraft("");
    const { data } = pkBattle?.status === "active"
      ? await supabase.rpc("get_live_pk_chat_messages", {
          target_session_id: chatSessionId, target_membership_id: chatMembershipId, message_limit: 80,
        })
      : await supabase.rpc("get_live_chat_messages", {
          target_session_id: chatSessionId, message_limit: 60, target_membership_id: chatMembershipId,
        });
    if (Array.isArray(data)) setChatMessages([...data].reverse() as LiveChatMessage[]);
  };

  const openViewerProfile = async (viewerId: string) => {
    if (!supabase || !chatSessionId || !viewerId) return;
    setShowViewerMenu(false);
    try {
      let profile: any = null;
      if (isCreator) {
        const { data, error } = await supabase.rpc("get_live_viewer_profile", {
          target_session_id: chatSessionId, target_viewer_id: viewerId,
        });
        if (error) throw error;
        profile = Array.isArray(data) ? data[0] : data;
      } else {
        const { data, error } = await supabase.from("profiles")
          .select("id,username,display_name,bio").eq("id", viewerId).maybeSingle();
        if (error) throw error;
        profile = data ? { user_id: data.id, ...data } : null;
      }
      if (!profile) throw new Error("This profile is unavailable.");
      let avatarUrl: string | null = null;
      const { data: avatarMedia } = await supabase.from("profile_media")
        .select("storage_path,media_type").eq("user_id", viewerId).eq("kind", "avatar")
        .order("position", { ascending: true }).limit(1).maybeSingle();
      const { data: coverMedia } = !profile.avatar_path && !avatarMedia?.storage_path
        ? await supabase.from("profile_media").select("storage_path,media_type")
            .eq("user_id", viewerId).eq("kind", "cover").eq("media_type", "image")
            .order("position", { ascending: true }).limit(1).maybeSingle()
        : { data: null };
      const path = profile.avatar_path || avatarMedia?.storage_path || coverMedia?.storage_path;
      if (path) {
        const { data: signed } = await supabase.storage.from("usay-media").createSignedUrl(path, 900);
        avatarUrl = signed?.signedUrl || null;
      }
      setSelectedViewer({
        user_id: viewerId,
        username: String(profile.username || "meei_user").replace(/^[@#]/, ""),
        display_name: String(profile.display_name || profile.username || "MEEi member"),
        bio: profile.bio || null,
        avatarUrl,
      });
      if (isCreator) {
        const { data: moderatorFlag } = await supabase.rpc("is_live_moderator", { target_session_id: chatSessionId, target_user_id: viewerId });
        setSelectedIsModerator(moderatorFlag === true);
      } else setSelectedIsModerator(false);
    } catch (error: any) {
      Alert.alert("Profile unavailable", error?.message || "Could not load this profile.");
    }
  };

  const toggleModerator = async () => {
    if (!isCreator || !selectedViewer || !chatSessionId || !supabase || moderationBusy) return;
    setModerationBusy(true);
    const { data, error } = await supabase.rpc("set_live_moderator", {
      target_session_id: chatSessionId,
      target_user_id: selectedViewer.user_id,
      make_moderator: !selectedIsModerator,
    });
    setModerationBusy(false);
    if (error || data !== true) {
      Alert.alert("Moderator update failed", error?.message || "Please try again.");
      return;
    }
    setSelectedIsModerator(!selectedIsModerator);
    Alert.alert("Live Admin", selectedIsModerator ? "Admin access removed." : "This viewer is now a Live Admin.");
  };

  const moderateViewer = (action: "mute" | "kickout" | "block") => {
    if (!selectedViewer || !chatSessionId || !supabase || !canModerate || moderationBusy) return;
    const labels = {
      mute: pkBattle?.status === "active" ? "Mute this viewer in both PK chats for 15 minutes?" : "Mute this viewer in Live chat for 15 minutes?",
      kickout: pkBattle?.status === "active" ? "Remove this viewer from both PK rooms?" : "Remove this viewer from this Live?",
      block: "Block this viewer from your future Lives and remove them from this Live?",
    };
    Alert.alert(action === "kickout" ? "Kick out viewer" : action === "block" ? "Block viewer" : "Mute viewer", labels[action], [
      { text: "Cancel", style: "cancel" },
      { text: action === "block" ? "Block" : action === "kickout" ? "Kick out" : "Mute", style: action === "block" ? "destructive" : "default", onPress: async () => {
        setModerationBusy(true);
        const { data, error } = pkBattle?.status === "active"
          ? await supabase!.functions.invoke("livekit-control", {
              body: { action: "pk_moderate", battle_id: pkBattle.battle_id, target_viewer_id: selectedViewer.user_id, moderation_action: action },
            })
          : await supabase!.functions.invoke("livekit-control", {
              body: { action: "moderate", session_id: chatSessionId, target_viewer_id: selectedViewer.user_id, moderation_action: action },
            });
        setModerationBusy(false);
        if (error || data?.error) {
          Alert.alert("Action failed", data?.error || error?.message || "Please try again.");
          return;
        }
        setSelectedViewer(null);
        const { data: refreshed } = pkBattle?.status === "active"
          ? await supabase!.rpc("get_live_pk_chat_messages", {
              target_session_id: chatSessionId, target_membership_id: chatMembershipId, message_limit: 80,
            })
          : await supabase!.rpc("get_live_chat_messages", {
              target_session_id: chatSessionId, message_limit: 60, target_membership_id: chatMembershipId,
            });
        if (Array.isArray(refreshed)) setChatMessages([...refreshed].reverse() as LiveChatMessage[]);
        if (action === "kickout" || action === "block") Alert.alert("Viewer removed", "The viewer has been removed from this Live.");
      } },
    ]);
  };

  useEffect(() => {
    if (!visible || !credentials) return;
    void AudioSession.startAudioSession();
    return () => { void AudioSession.stopAudioSession(); };
  }, [visible, credentials]);

  const startLive = async () => {
    if (busy) return;
    if (!previewTrackRef.current || previewStatus !== "ready") {
      Alert.alert("Camera not ready", "Wait for your camera preview or retry camera access before starting Live.");
      return;
    }
    if (!supabase) {
      Alert.alert("Not connected", "MEEi Supabase setup is unavailable.");
      return;
    }
    if (!title.trim() || countryName.trim().length < 2 || !/^[A-Za-z]{2,3}$/.test(countryCode.trim())) {
      Alert.alert("Check Live details", "Enter a title and a valid country name and 2–3 letter country code.");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("livekit-control", {
      body: {
        action: "start",
        title: title.trim(),
        country_code: countryCode.trim().toUpperCase(),
        country_name: countryName.trim(),
        display_name: creatorName,
      },
    });
    setBusy(false);
    if (error || !data?.token || !data?.url || !data?.room_name) {
      Alert.alert("Could not start Live", data?.error || error?.message || "Please try again.");
      return;
    }
    setRoomName(data.room_name);
    setCreatorRoomConnected(false);
    setLiveStartedAt(null);
    setCredentials({ url: data.url, token: data.token, room_name: data.room_name, role: "creator" });
  };

  const finishLive = async () => {
    if (ending) return;
    setEnding(true);
    if (roomPopup && supabase) {
      dismissedRoomPopupIdsRef.current.add(roomPopup.event_id);
      await supabase.rpc("dismiss_my_live_room_popup_event", { p_event_id: roomPopup.event_id });
      setRoomPopup(null);
    }
    if (supabase && !isCreator && chatMembershipId) {
      const { error: membershipEndError } = await supabase.rpc("end_live_chat_membership", {
        target_membership_id: chatMembershipId,
      });
      if (membershipEndError) console.warn("Live chat membership could not be closed on leave.");
    }
    if (supabase && isCreator && activeSessionId) {
      const { error, data } = await supabase.functions.invoke("livekit-control", {
        body: { action: "end", session_id: activeSessionId },
      });
      if (error || data?.error) {
        Alert.alert("Could not end Live", data?.error || error?.message || "Please retry.");
        setEnding(false);
        return;
      }
    } else if (supabase && isCreator && roomName) {
      await supabase.functions.invoke("livekit-control", {
        body: { action: "cancel", room_name: roomName },
      });
    }
    if (isCreator) stopCameraPreview();
    const endedAt = Date.now();
    const endedDuration = liveStartedAt ? Math.max(0, Math.floor((endedAt - liveStartedAt) / 1000)) : 0;
    if (isCreator && activeSessionId) {
      setSummaryDurationSeconds(endedDuration);
      setShowLiveSummary(true);
    }
    setCredentials(null);
    setCreatorRoomConnected(false);
    setRoomName("");
    setActiveSessionId(null);
    setChatMembershipId(null);
    setChatMembershipBusy(false);
    setChatMessages([]);
    setPkBattle(null);
    setPkOpponentCredentials(null);
    setPkInvites([]);
    pkConnectRef.current = null;
    setEnding(false);
    if (!(isCreator && activeSessionId)) onClose();
  };

  const handleActivated = (id: string) => {
    setActiveSessionId(id);
    setShowGuidelinesNotice(true);
    if (!supabase) return;
    void supabase.from("live_sessions").select("started_at").eq("id", id).maybeSingle()
      .then(({ data, error }) => {
        if (!error && data?.started_at) {
          const parsed = new Date(data.started_at).getTime();
          if (Number.isFinite(parsed)) setLiveStartedAt(parsed);
        }
      });
  };

  const closeLiveSummary = () => {
    setShowLiveSummary(false);
    setLiveStartedAt(null);
    setSummaryDurationSeconds(0);
    onClose();
  };

  const formatLiveDuration = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return hours > 0
      ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      : `00:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  return (
    <>
    <Modal visible={visible && !isMinimized} animationType="slide" onRequestClose={showLiveSummary ? closeLiveSummary : finishLive}>
      {showLiveSummary ? (
        <SafeAreaView edges={["top", "bottom"]} style={styles.summaryRoot}>
          <View style={styles.summaryTopBar}>
            <Pressable onPress={closeLiveSummary} style={styles.summaryCreatorCenter}>
              <Text style={styles.summaryCreatorCenterText}>♙  Creator Center</Text>
            </Pressable>
            <Pressable onPress={closeLiveSummary} style={styles.summaryClose}><Text style={styles.summaryCloseText}>×</Text></Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.summaryContent}>
            <Text style={styles.summaryQuality}>Live Summary</Text>
            <Text style={styles.summarySubtitle}>Your live session has ended. Here is your broadcast summary.</Text>
            <View style={styles.summaryDataCard}>
              <Text style={styles.summaryCardTitle}>Live Data</Text>
              <View style={styles.summaryStatsGrid}>
                <View style={styles.summaryStat}><Text style={styles.summaryStatValue}>{formatLiveDuration(summaryDurationSeconds)}</Text><Text style={styles.summaryStatLabel}>Live Time</Text></View>
                <View style={styles.summaryStat}><Text style={styles.summaryStatValue}>—</Text><Text style={styles.summaryStatLabel}>Verified Viewers</Text></View>
                <View style={styles.summaryStat}><Text style={styles.summaryStatValue}>—</Text><Text style={styles.summaryStatLabel}>New Beans</Text></View>
                <View style={styles.summaryStat}><Text style={styles.summaryStatValue}>—</Text><Text style={styles.summaryStatLabel}>Gift-givers</Text></View>
                <View style={styles.summaryStat}><Text style={styles.summaryStatValue}>—</Text><Text style={styles.summaryStatLabel}>New Fans</Text></View>
              </View>
              <Text style={styles.summaryDataNote}>Verified viewer, fan and gift statistics will appear when their secure analytics services are active.</Text>
            </View>
            <View style={styles.summaryInfoCard}>
              <Text style={styles.summaryInfoHeading}>💡  Live Improvement</Text>
              <Text style={styles.summaryInfoBody}>A clear cover and a welcoming live setup can help viewers discover your stream.</Text>
            </View>
            <View style={styles.summaryInfoCard}>
              <Text style={styles.summaryInfoHeading}>💗  Fans Group</Text>
              <Text style={styles.summaryInfoBody}>Fans Group statistics are not connected yet.</Text>
            </View>
            <View style={styles.summaryInfoCard}>
              <Text style={styles.summaryInfoHeading}>↗  Skill Improvement</Text>
              <Text style={styles.summaryInfoBody}>• Prepare your live topic and cover before going live\n\n• Keep your camera framing and lighting clear\n\n• Welcome viewers and follow MEEi community guidelines</Text>
            </View>
            <Pressable onPress={closeLiveSummary} style={styles.summaryDoneButton}><Text style={styles.summaryDoneText}>Done</Text></Pressable>
          </ScrollView>
        </SafeAreaView>
      ) : (
      <SafeAreaView edges={[]} style={styles.root}>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        {!credentials ? (
          isCreator ? (
            <View style={styles.previewFullScreenRoot}>
              {previewTrack ? (
                <NativeRTCView
                  streamURL={(previewTrack.mediaStream as unknown as { toURL?: () => string } | undefined)?.toURL?.() ?? ""}
                  objectFit="cover"
                  style={styles.previewFullScreenVideo}
                />
              ) : (
                <View style={styles.previewFullScreenPlaceholder}>
                  <ActivityIndicator size="large" color="#D6B45D" />
                  <Text style={styles.cameraText}>{previewStatus === "error" ? "Camera preview unavailable" : "Preparing your camera…"}</Text>
                  {previewStatus === "error" && <Pressable onPress={() => setPreviewRetryKey(value => value + 1)} style={styles.previewRetry}><Text style={styles.previewRetryText}>Retry Camera</Text></Pressable>}
                </View>
              )}
              <View pointerEvents="none" style={styles.previewFullScreenScrim} />
              <View style={[styles.previewTopBar, { paddingTop: Math.max(14, safeAreaInsets.top + 8) }]}>
                <Pressable accessibilityRole="button" accessibilityLabel="Close Go Live" onPress={finishLive} style={styles.previewCloseButton}>
                  <Ionicons name="close" size={24} color="#FFFFFF" />
                </Pressable>
                <View style={styles.previewTopTitle}>
                  <Text style={styles.previewEyebrow}>MEEi CREATOR STUDIO</Text>
                  <Text style={styles.previewHeading}>Camera Preview</Text>
                </View>
                <View style={styles.previewStatusPill}>
                  <View style={[styles.previewStatusDot, previewStatus === "ready" ? styles.previewStatusDotReady : null]} />
                  <Text style={styles.previewStatusText}>{previewStatus === "ready" ? "READY" : previewStatus === "error" ? "ERROR" : "CHECKING"}</Text>
                </View>
              </View>
              <View style={[styles.previewBottomPanel, { paddingBottom: Math.max(18, safeAreaInsets.bottom + 12) }]}>
                <Text style={styles.previewPanelLabel}>LIVE TITLE</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  maxLength={120}
                  placeholder="What are you going live about?"
                  placeholderTextColor="#AAB7C5"
                  returnKeyType="done"
                  style={styles.previewTitleInput}
                />
                <View style={styles.previewCountryPill}>
                  <Ionicons name="location-outline" size={16} color="#D6B45D" />
                  <Text style={styles.previewCountryText}>{countryName} ({countryCode})</Text>
                  <Text style={styles.previewCountryHint}>HOME COUNTRY</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={startLive}
                  disabled={busy || previewStatus !== "ready"}
                  style={[styles.previewStartButton, (busy || previewStatus !== "ready") && styles.primaryDisabled]}
                >
                  {busy ? <ActivityIndicator color="#101E2F" /> : <Ionicons name="radio-outline" size={19} color="#101E2F" />}
                  <Text style={styles.previewStartText}>{busy ? "PREPARING LIVE…" : "GO LIVE"}</Text>
                </Pressable>
                <Text style={styles.previewPrivacyNote}>Your preview camera will be reused for the broadcast. Microphone access starts when you go Live.</Text>
              </View>
            </View>
          ) : (
            <View style={styles.root}>
              <View style={styles.header}>
                <Text style={styles.headerTitle}>Joining Live</Text>
                <Pressable onPress={finishLive} style={styles.closeButton}><Text style={styles.closeText}>×</Text></Pressable>
              </View>
              <View style={styles.cameraPlaceholder}>
                <ActivityIndicator color="#FFFFFF" />
                <Text style={styles.cameraText}>Connecting to creator…</Text>
              </View>
            </View>
          )
        ) : (
          <View style={styles.room}>
            <View style={pkOpponentCredentials ? styles.pkVideoRow : styles.videoStageSingle}>
              <View style={styles.pkVideoPane}>
                <LiveKitRoom
                  serverUrl={credentials.url}
                  token={credentials.token}
                  connect={true}
                  audio={isCreator}
                  video={false}
                  options={{ adaptiveStream: { pixelDensity: "screen" } }}
                  onConnected={() => { setCreatorRoomConnected(true); if (!isCreator) { setShowGuidelinesNotice(true); void establishChatMembership(); } }}
                  onDisconnected={() => setCreatorRoomConnected(false)}
                  onError={() => setCreatorRoomConnected(false)}
                >
                  <RoomTracks
                    creator={isCreator}
                    roomName={roomName}
                    title={title}
                    countryCode={countryCode.toUpperCase()}
                    countryName={countryName}
                    connected={isCreator ? creatorRoomConnected : true}
                    previewTrack={isCreator ? previewTrack : null}
                    onActivated={handleActivated}
                  />
                </LiveKitRoom>
                {pkOpponentCredentials && <Text style={styles.pkSideBadge}>YOUR SIDE</Text>}
              </View>
              {pkOpponentCredentials && (
                <View style={styles.pkVideoPane}>
                  <LiveKitRoom
                    serverUrl={pkOpponentCredentials.url}
                    token={pkOpponentCredentials.token}
                    connect={true}
                    audio={false}
                    video={false}
                    options={{ adaptiveStream: { pixelDensity: "screen" } }}
                  >
                    <OpponentTracks />
                  </LiveKitRoom>
                  <Text style={styles.pkSideBadge}>OPPONENT</Text>
                </View>
              )}
            </View>
            {showGuidelinesNotice && <View pointerEvents="none" style={[styles.liveGuidelinesNotice, { bottom: isCreator ? 150 : 82 }]}>
              <Text style={styles.liveGuidelinesNoticeText}>Minors are strictly prohibited from using MEEi LIVE FUNCTION. The review team will monitor live content 24/7 to prevent the spread of content that may be harmful and violates our community guidelines. Misbehavior, harassment, threats, bullying, and abusive or offensive language are strictly prohibited. Please treat everyone respectfully. If you encounter any violations, please report the content promptly.</Text>
            </View>}
            <View style={styles.liveOverlay}>
              <View>
                <View style={styles.premiumCreatorCard}>
                  <Text style={styles.premiumCreatorEyebrow}>MEEi PREMIUM</Text>
                  <Text style={styles.premiumCreatorName} numberOfLines={1}>{creatorName || "MEEi Creator"}</Text>
                  {!!sessionId && !!onFollow && <Pressable onPress={onFollow} style={styles.liveFollowButton}><Text style={styles.liveFollowButtonText}>{isFollowing ? "Following ✓" : "Follow +"}</Text></Pressable>}
                </View>
                <Text style={styles.liveTitle}>{title}</Text>
                {pkBattle?.status === "active" && <Text style={styles.pkTimer}>⚔ PK {Math.floor(pkSecondsRemaining / 60)}:{String(pkSecondsRemaining % 60).padStart(2, "0")}</Text>}
                {pkBattle?.status === "invited" && isCreator && pkBattle?.invite_is_outgoing && <Text style={styles.pkTimer}>PK invitation sent…</Text>}
              </View>
              <View style={styles.liveHeaderActions}>
                {isCreator && <Pressable onPress={() => setShowCreatorTools(true)} style={styles.toolsButton}><Text style={styles.toolsButtonText}>Tools</Text></Pressable>}
                {isCreator && !!activeSessionId && !pkBattle && <Pressable onPress={openPkPanel} style={styles.pkButton}><Text style={styles.pkButtonText}>PK</Text></Pressable>}
                {isCreator && pkBattle?.status === "invited" && <Pressable onPress={endPkBattle} disabled={pkBusy} style={styles.pkEndButton}><Text style={styles.endText}>Cancel invite</Text></Pressable>}
                {isCreator && pkBattle?.status === "active" && <Pressable onPress={endPkBattle} disabled={pkBusy} style={styles.pkEndButton}><Text style={styles.endText}>End PK</Text></Pressable>}
                <Pressable onPress={finishLive} disabled={ending} style={styles.endButton}>
                  {ending ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.endText}>{isCreator ? "End Live" : "Leave"}</Text>}
                </Pressable>
              </View>
            </View>
            {roomPopup && !isCreator && (moderationRole === "viewer" || moderationRole === "moderator") && pkBattle?.status !== "active" && !pkOpponentCredentials && (
              <View pointerEvents="box-none" style={{ position: "absolute", top: 74, left: 18, right: 18, zIndex: 60, alignItems: "center" }}>
                <View style={{ width: "100%", backgroundColor: "#101C2A", borderColor: "#2799D6", borderWidth: 1, borderRadius: 16, padding: 14, elevation: 12 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                    <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "800", flex: 1 }}>{roomPopup.title}</Text>
                    <Pressable onPress={() => {
                      dismissedRoomPopupIdsRef.current.add(roomPopup.event_id);
                      setRoomPopup(null);
                      if (supabase) void supabase.rpc("dismiss_my_live_room_popup_event", { p_event_id: roomPopup.event_id });
                    }}><Text style={{ color: "#B9C9D8", fontSize: 20, fontWeight: "700" }}>×</Text></Pressable>
                  </View>
                  <Text style={{ color: "#E2EDF7", fontSize: 13, lineHeight: 18, marginTop: 6 }}>{roomPopup.message}</Text>
                </View>
              </View>
            )}
            {showLiveComments ? <View
              style={styles.liveChatComments}
              onTouchStart={event => { commentTouchStart.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY }; }}
              onTouchEnd={event => {
                const start = commentTouchStart.current;
                commentTouchStart.current = null;
                if (!start) return;
                const deltaX = event.nativeEvent.pageX - start.x;
                const deltaY = event.nativeEvent.pageY - start.y;
                const horizontalSwipe = Math.abs(deltaX) > 36 && Math.abs(deltaX) > Math.abs(deltaY);
                const tap = Math.abs(deltaX) < 8 && Math.abs(deltaY) < 8;
                if (horizontalSwipe || tap) setShowLiveComments(false);
              }}>
              <ScrollView style={styles.liveChatList} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
                {chatMessages.slice(-40).map((message) => (
                  <View key={message.id} style={styles.liveChatRow}>
                    <Pressable onPress={() => void openViewerProfile(message.user_id)}>
                      <Text style={styles.liveChatUsername}>{message.username.replace(/^[@#]/, "")}</Text>
                    </Pressable>
                    {!!message.side_label && <Text style={styles.pkSideLabel}>{message.side_label}</Text>}
                    <Text style={styles.liveChatBody}>{message.body}</Text>
                  </View>
                ))}
                {!isCreator && !chatMembershipId
                  ? <Pressable onPress={() => void establishChatMembership()} disabled={chatMembershipBusy}><Text style={styles.liveChatHint}>{chatMembershipBusy ? "Joining chat…" : "Tap to retry chat connection"}</Text></Pressable>
                  : chatMessages.length === 0 && <Text style={styles.liveChatHint}>Be the first to say hello!</Text>}
              </ScrollView>
            </View> : <Pressable accessibilityRole="button" accessibilityLabel="Show live comments" onPress={() => setShowLiveComments(true)} style={styles.liveChatToggle}><Text style={styles.liveChatToggleText}>Comments  ↗</Text></Pressable>}
            <View style={[styles.creatorLiveDock, { bottom: Math.max(18, safeAreaInsets.bottom + 10) }]}>
              <View style={styles.liveMessagePill}>
                <TextInput
                  value={chatDraft}
                  onChangeText={setChatDraft}
                  placeholder={isCreator ? "Write a Message" : "Write a Comment"}
                  placeholderTextColor="#D1DCE8"
                  maxLength={500}
                  accessibilityLabel={isCreator ? "Write a Message" : "Write a Comment"}
                  style={styles.liveMessageInput}
                  returnKeyType="send"
                  onSubmitEditing={sendLiveMessage}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Send live chat message"
                  onPress={sendLiveMessage}
                  disabled={!chatDraft.trim() || chatBusy || (!isCreator && !chatMembershipId)}
                  style={styles.liveMessageSend}
                >
                  <Ionicons name="send" size={16} color="#FFFFFF" />
                </Pressable>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Open live menu" onPress={() => setShowCreatorTools(true)} style={styles.creatorDockButton}>
                <Ionicons name="menu" size={25} color="#FFFFFF" />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Guest Live" onPress={() => Alert.alert("Guest Live", "Choose a guest mode.", [
                  { text: "Audio Guest", onPress: () => Alert.alert("Audio Guest", "Guest invitations are not connected yet. No guest session will be started.") },
                  { text: "Video Guest", onPress: () => Alert.alert("Video Guest", "Guest invitations are not connected yet. No guest session will be started.") },
                  { text: "Cancel", style: "cancel" },
                ])} style={styles.creatorDockButton}>
                <Ionicons name="people-outline" size={24} color="#FFFFFF" />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Open Live PK" disabled={!isCreator || !activeSessionId || pkBusy} onPress={() => isCreator && void openPkPanel()} style={[styles.creatorDockButton, (!isCreator || !activeSessionId || pkBusy) && { opacity: 0.45 }]}>
                <View style={styles.pkMark}><Text style={styles.pkMarkBlue}>P</Text><Text style={styles.pkMarkPink}>K</Text></View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Gifts unavailable" onPress={() => Alert.alert("Gifts are not active yet", "MEEi Live gifts are not connected to a verified server-side Diamonds and Beans ledger yet. No balance will be charged.")} style={styles.creatorDockButton}>
                <Text style={styles.creatorDockGift}>🎁</Text>
              </Pressable>
            </View>
            {isCreator && !activeSessionId && <Text style={styles.waiting}>Publishing camera… preparing Live discovery</Text>}
            {isCreator && !!activeSessionId && <Text style={styles.waiting}>Your broadcast is visible on MEEi Live.</Text>}
            <Modal visible={showCreatorTools} transparent animationType="slide" onRequestClose={() => setShowCreatorTools(false)}>
              <Pressable style={styles.profileBackdrop} onPress={() => setShowCreatorTools(false)}>
                <Pressable style={styles.creatorToolsCard} onPress={() => {}}>
                  <View style={styles.pkPanelHeader}>
                    <View>
                      <Text style={styles.creatorToolsTitle}>LIVE CREATOR TOOLS</Text>
                      <Text style={styles.creatorToolsSubtitle}>Everything here is for your active broadcast</Text>
                    </View>
                    <Pressable accessibilityRole="button" accessibilityLabel="Close creator tools" onPress={() => setShowCreatorTools(false)} style={styles.closeButton}><Text style={styles.closeText}>×</Text></Pressable>
                  </View>
                  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 4 }}>
                    <Pressable accessibilityRole="button" onPress={() => { setShowCreatorTools(false); if (onOpenInbox) { setIsMinimized(true); onOpenInbox(); } else Alert.alert("Inbox unavailable", "Inbox navigation is not connected here yet."); }} style={styles.creatorToolsRow}>
                      <Ionicons name="mail-outline" size={22} color="#D6B45D" />
                      <View style={{ flex: 1 }}><Text style={styles.creatorToolsRowTitle}>INBOX</Text><Text style={styles.creatorToolsRowHint}>Open messages without ending your Live</Text></View>
                      <Text style={styles.creatorToolsArrow}>›</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => { setShowCreatorTools(false); Alert.alert("Live Effects", "Live effects are being prepared. Your current camera feed remains unchanged."); }} style={styles.creatorToolsRow}>
                      <Ionicons name="color-wand-outline" size={22} color="#D6B45D" />
                      <View style={{ flex: 1 }}><Text style={styles.creatorToolsRowTitle}>LIVE EFFECTS</Text><Text style={styles.creatorToolsRowHint}>Filters and on-camera appearance</Text></View>
                      <Text style={styles.creatorToolsArrow}>›</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => { setShowCreatorTools(false); Alert.alert("Flip Camera", "Camera switching is not connected yet. Your current camera will remain active."); }} style={styles.creatorToolsRow}>
                      <Ionicons name="camera-reverse-outline" size={22} color="#D6B45D" />
                      <View style={{ flex: 1 }}><Text style={styles.creatorToolsRowTitle}>FLIP CAMERA</Text><Text style={styles.creatorToolsRowHint}>Switch between front and rear camera</Text></View>
                      <Text style={styles.creatorToolsArrow}>›</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => { setShowCreatorTools(false); Alert.alert("Microphone", "Microphone controls are not connected yet. Your current audio state is unchanged."); }} style={styles.creatorToolsRow}>
                      <Ionicons name="mic-outline" size={22} color="#D6B45D" />
                      <View style={{ flex: 1 }}><Text style={styles.creatorToolsRowTitle}>MICROPHONE</Text><Text style={styles.creatorToolsRowHint}>Mute or unmute your broadcast audio</Text></View>
                      <Text style={styles.creatorToolsArrow}>›</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => { setShowLiveComments(value => !value); setShowCreatorTools(false); }} style={styles.creatorToolsRow}>
                      <Ionicons name="chatbubbles-outline" size={22} color="#D6B45D" />
                      <View style={{ flex: 1 }}><Text style={styles.creatorToolsRowTitle}>COMMENTS · {showLiveComments ? "ON" : "OFF"}</Text><Text style={styles.creatorToolsRowHint}>Show or hide comments on your Live screen</Text></View>
                      <Text style={styles.creatorToolsArrow}>›</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => { setShowCreatorTools(false); Alert.alert("Share Live", "Live sharing is not connected yet. No link has been copied or shared."); }} style={styles.creatorToolsRow}>
                      <Ionicons name="share-social-outline" size={22} color="#D6B45D" />
                      <View style={{ flex: 1 }}><Text style={styles.creatorToolsRowTitle}>SHARE LIVE</Text><Text style={styles.creatorToolsRowHint}>Share your active broadcast with others</Text></View>
                      <Text style={styles.creatorToolsArrow}>›</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => { setShowCreatorTools(false); Alert.alert("Moderation", "Select a viewer or their comment to access the available moderation actions."); }} style={styles.creatorToolsRow}>
                      <Ionicons name="shield-checkmark-outline" size={22} color="#D6B45D" />
                      <View style={{ flex: 1 }}><Text style={styles.creatorToolsRowTitle}>MODERATION</Text><Text style={styles.creatorToolsRowHint}>Manage viewers and keep your room safe</Text></View>
                      <Text style={styles.creatorToolsArrow}>›</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => { setShowCreatorTools(false); Alert.alert("Live Settings", "Broadcast settings are not connected yet. Your current Live settings remain unchanged."); }} style={styles.creatorToolsRow}>
                      <Ionicons name="settings-outline" size={22} color="#D6B45D" />
                      <View style={{ flex: 1 }}><Text style={styles.creatorToolsRowTitle}>LIVE SETTINGS</Text><Text style={styles.creatorToolsRowHint}>Preferences for your current broadcast</Text></View>
                      <Text style={styles.creatorToolsArrow}>›</Text>
                    </Pressable>
                  </ScrollView>
                </Pressable>
              </Pressable>
            </Modal>
            <Modal visible={showPkPanel} transparent animationType="slide" onRequestClose={() => setShowPkPanel(false)}>
              <Pressable style={styles.profileBackdrop} onPress={() => setShowPkPanel(false)}>
                <Pressable style={styles.pkPanelCard} onPress={() => {}}>
                  <View style={styles.pkPanelHeader}>
                    <Text style={styles.pkPanelTitle}>Start a Live PK</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                      <Pressable onPress={() => void openPkSettings}><Text style={styles.pkCountrySelectAction}>⚙</Text></Pressable>
                      <Pressable onPress={() => setShowPkPanel(false)}><Text style={styles.moreButtonText}>×</Text></Pressable>
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", backgroundColor: "#EEF4FA", borderRadius: 12, padding: 4, gap: 4 }}>
                    <Pressable onPress={() => setPkMode("one_v_one")} style={{ flex: 1, paddingVertical: 10, borderRadius: 9, backgroundColor: pkMode === "one_v_one" ? "#168BE8" : "transparent", alignItems: "center" }}>
                      <Text style={{ color: pkMode === "one_v_one" ? "#FFFFFF" : "#456176", fontWeight: "800" }}>1V1</Text>
                    </Pressable>
                    <Pressable onPress={() => setPkMode("official")} style={{ flex: 1, paddingVertical: 10, borderRadius: 9, backgroundColor: pkMode === "official" ? "#168BE8" : "transparent", alignItems: "center" }}>
                      <Text style={{ color: pkMode === "official" ? "#FFFFFF" : "#456176", fontWeight: "800" }}>Official PK</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.pkPanelHint}>Find Live creators by country</Text>
                  <Pressable onPress={() => { setPkCountrySearch(""); setPkCountryPickerVisible(true); }} style={styles.pkCountrySelect}>
                    <Text style={styles.pkCountrySelectLabel}>{getCountryDisplayName(pkCountryCode, Localization.getLocales()[0]?.languageTag)} ({pkCountryCode})</Text>
                    <Text style={styles.pkCountrySelectAction}>Change country</Text>
                  </Pressable>
                  {pkMode === "one_v_one" ? <>
                    <Text style={styles.pkPanelHint}>Choose battle duration</Text>
                    <View style={styles.pkDurationRow}>
                      {([3,5,10,15] as const).map((minutes) => (
                        <Pressable key={minutes} onPress={() => setPkDuration(minutes)} style={[styles.pkDurationOption, pkDuration === minutes && styles.pkDurationSelected]}>
                          <Text style={[styles.pkDurationText, pkDuration === minutes && styles.pkDurationTextSelected]}>{minutes} min</Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text style={styles.pkPanelHint}>Choose a creator who is Live now</Text>
                    {pkBusy ? <ActivityIndicator color="#168BE8" /> : (
                      <ScrollView style={styles.pkCreatorList}>
                        {pkCreators.map((creator) => (
                          <Pressable key={creator.session_id} onPress={() => void sendPkInvite(creator)} style={styles.pkCreatorRow}>
                            <View style={styles.pkCreatorAvatar}><Text style={styles.pkCreatorAvatarText}>{(creator.display_name || creator.username || "M").slice(0,1).toUpperCase()}</Text></View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.pkCreatorName}>{creator.display_name || creator.username}</Text>
                              <Text style={styles.pkCreatorUsername}>@{creator.username} · {creator.title}</Text>
                            </View>
                            <Text style={styles.pkInviteAction}>Connect</Text>
                          </Pressable>
                        ))}
                        {pkCreators.length === 0 && <Text style={styles.pkPanelHint}>No other eligible creators are Live right now.</Text>}
                      </ScrollView>
                    )}
                  </> : <>
                    <Text style={styles.pkPanelHint}>1. Select Host</Text>
                    <ScrollView style={{ maxHeight: 142 }}>
                      {pkCreators.map((creator) => (
                        <Pressable key={creator.session_id} onPress={() => setOfficialPkHost(creator)} style={[styles.pkCreatorRow, officialPkHost?.session_id === creator.session_id && { backgroundColor: "#E6F3FF", borderRadius: 10 }]}>
                          <View style={styles.pkCreatorAvatar}><Text style={styles.pkCreatorAvatarText}>{(creator.display_name || creator.username || "M").slice(0,1).toUpperCase()}</Text></View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.pkCreatorName}>{creator.display_name || creator.username}</Text>
                            <Text style={styles.pkCreatorUsername}>@{creator.username} · {creator.title}</Text>
                          </View>
                          <Text style={styles.pkInviteAction}>{officialPkHost?.session_id === creator.session_id ? "Selected" : "Select"}</Text>
                        </Pressable>
                      ))}
                      {pkCreators.length === 0 && <Text style={styles.pkPanelHint}>No other eligible creators are Live right now.</Text>}
                    </ScrollView>
                    <Text style={styles.pkPanelHint}>2. Select Date</Text>
                    <Pressable onPress={() => { setOfficialPkCalendarMonth(new Date(new Date(officialPkDate + "T12:00:00").getFullYear(), new Date(officialPkDate + "T12:00:00").getMonth(), 1)); setOfficialPkDatePickerVisible(true); }} style={styles.pkCountrySelect}>
                      <Text style={styles.pkCountrySelectLabel}>{new Date(officialPkDate + "T12:00:00").toLocaleDateString()}</Text>
                      <Text style={styles.pkCountrySelectAction}>Select Date</Text>
                    </Pressable>
                    <Text style={styles.pkPanelHint}>3. Select Time</Text>
                    <Pressable onPress={() => setOfficialPkTimePickerVisible(true)} style={styles.pkCountrySelect}>
                      <Text style={styles.pkCountrySelectLabel}>{officialPkHour}:{officialPkMinute}</Text>
                      <Text style={styles.pkCountrySelectAction}>Select Time</Text>
                    </Pressable>
                    <Text style={styles.pkPanelHint}>4. Select PK Duration</Text>
                    <View style={styles.pkDurationRow}>
                      {([5,10,15,30] as const).map((minutes) => (
                        <Pressable key={minutes} onPress={() => setOfficialPkDuration(minutes)} style={[styles.pkDurationOption, officialPkDuration === minutes && styles.pkDurationSelected]}>
                          <Text style={[styles.pkDurationText, officialPkDuration === minutes && styles.pkDurationTextSelected]}>{minutes} min</Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text style={styles.pkPanelHint}>Times are selected in your local zone: {getDeviceTimezone()}</Text>
                    <Pressable disabled={pkBusy || !officialPkHost} onPress={() => void sendOfficialPkRequest()} style={{ backgroundColor: "#168BE8", borderRadius: 12, paddingVertical: 13, alignItems: "center", opacity: pkBusy || !officialPkHost ? 0.5 : 1 }}>
                      {pkBusy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: "#FFFFFF", fontWeight: "900" }}>Send Request</Text>}
                    </Pressable>
                  </>}
                </Pressable>
              </Pressable>
            </Modal>
            <Modal visible={showPkSettings} transparent animationType="fade" onRequestClose={() => setShowPkSettings(false)}>
              <Pressable style={styles.profileBackdrop} onPress={() => setShowPkSettings(false)}>
                <Pressable style={styles.pkPanelCard} onPress={() => {}}>
                  <View style={styles.pkPanelHeader}>
                    <Text style={styles.pkPanelTitle}>PK Request Settings</Text>
                    <Pressable onPress={() => setShowPkSettings(false)}><Text style={styles.moreButtonText}>×</Text></Pressable>
                  </View>
                  <Text style={styles.pkPanelHint}>Choose which incoming PK requests you want to receive. This does not affect requests you send.</Text>
                  {([
                    ["receive_1v1_pk_requests", "Receive 1V1 PK Requests"],
                    ["receive_official_pk_requests", "Receive Official PK Requests"],
                  ] as const).map(([key, label]) => (
                    <View key={key} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "rgba(120,145,165,0.22)" }}>
                      <Text style={styles.pkCreatorName}>{label}</Text>
                      <Pressable
                        disabled={pkBusy}
                        onPress={() => void updatePkPreference(key, !pkPreferences[key])}
                        style={{ minWidth: 58, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, alignItems: "center", backgroundColor: pkPreferences[key] ? "#168BE8" : "#64748B" }}
                      >
                        <Text style={{ color: "#FFFFFF", fontWeight: "800" }}>{pkPreferences[key] ? "ON" : "OFF"}</Text>
                      </Pressable>
                    </View>
                  ))}
                </Pressable>
              </Pressable>
            </Modal>
            <Modal visible={pkCountryPickerVisible} transparent animationType="slide" onRequestClose={() => setPkCountryPickerVisible(false)}>
              <Pressable style={styles.profileBackdrop} onPress={() => setPkCountryPickerVisible(false)}>
                <Pressable style={styles.pkPanelCard} onPress={() => {}}>
                  <View style={styles.pkPanelHeader}>
                    <Text style={styles.pkPanelTitle}>Select country</Text>
                    <Pressable onPress={() => setPkCountryPickerVisible(false)}><Text style={styles.moreButtonText}>×</Text></Pressable>
                  </View>
                  <TextInput value={pkCountrySearch} onChangeText={setPkCountrySearch} placeholder="Search country or code" placeholderTextColor="#71879A" style={styles.pkCountrySearch}/>
                  <ScrollView style={styles.pkCountryList} keyboardShouldPersistTaps="handled">
                    {MEEI_COUNTRY_CODES.map(code => ({ code, name: getCountryDisplayName(code, Localization.getLocales()[0]?.languageTag) }))
                      .filter(country => country.name.toLowerCase().includes(pkCountrySearch.trim().toLowerCase()) || country.code.toLowerCase().includes(pkCountrySearch.trim().toLowerCase()))
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map(country => (
                        <Pressable key={country.code} onPress={() => void selectPkCountry(country.code)} style={styles.pkCountryRow}>
                          <Text style={styles.pkCountryName}>{country.name}</Text>
                          <Text style={styles.pkCountryCode}>{country.code}</Text>
                        </Pressable>
                      ))}
                  </ScrollView>
                </Pressable>
              </Pressable>
            </Modal>
            <Modal visible={officialPkDatePickerVisible} transparent animationType="slide" onRequestClose={() => setOfficialPkDatePickerVisible(false)}>
              <Pressable style={styles.profileBackdrop} onPress={() => setOfficialPkDatePickerVisible(false)}>
                <Pressable style={styles.pkPanelCard} onPress={() => {}}>
                  <View style={styles.pkPanelHeader}>
                    <Text style={styles.pkPanelTitle}>Select Date</Text>
                    <Pressable onPress={() => setOfficialPkDatePickerVisible(false)}><Text style={styles.moreButtonText}>×</Text></Pressable>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <Pressable onPress={() => setOfficialPkCalendarMonth(month => new Date(month.getFullYear(), month.getMonth() - 1, 1))} disabled={officialPkCalendarMonth.getFullYear() === new Date().getFullYear() && officialPkCalendarMonth.getMonth() === new Date().getMonth()} style={{ padding: 10, opacity: officialPkCalendarMonth.getFullYear() === new Date().getFullYear() && officialPkCalendarMonth.getMonth() === new Date().getMonth() ? 0.3 : 1 }}>
                      <Text style={styles.pkCountrySelectAction}>‹</Text>
                    </Pressable>
                    <Text style={styles.pkCreatorName}>{officialPkCalendarMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Text>
                    <Pressable onPress={() => setOfficialPkCalendarMonth(month => new Date(month.getFullYear(), month.getMonth() + 1, 1))} style={{ padding: 10 }}>
                      <Text style={styles.pkCountrySelectAction}>›</Text>
                    </Pressable>
                  </View>
                  <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                      <View key={day} style={{ width: "14.28%", alignItems: "center", paddingVertical: 8 }}>
                        <Text style={styles.pkPanelHint}>{day}</Text>
                      </View>
                    ))}
                    {getCalendarGrid(officialPkCalendarMonth).map((date, index) => {
                      if (!date) return <View key={`blank-${index}`} style={{ width: "14.28%", aspectRatio: 1 }} />;
                      const dateValue = formatLocalDate(date);
                      const isPast = dateValue < formatLocalDate(new Date());
                      const selected = officialPkDate === dateValue;
                      return (
                        <Pressable key={dateValue} disabled={isPast} onPress={() => { setOfficialPkDate(dateValue); setOfficialPkDatePickerVisible(false); }} style={{ width: "14.28%", aspectRatio: 1, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: selected ? "#168BE8" : "transparent", opacity: isPast ? 0.25 : 1 }}>
                          <Text style={{ color: selected ? "#FFFFFF" : "#243B4D", fontWeight: selected ? "900" : "600" }}>{date.getDate()}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </Pressable>
              </Pressable>
            </Modal>
            <Modal visible={officialPkTimePickerVisible} transparent animationType="slide" onRequestClose={() => setOfficialPkTimePickerVisible(false)}>
              <Pressable style={styles.profileBackdrop} onPress={() => setOfficialPkTimePickerVisible(false)}>
                <Pressable style={styles.pkPanelCard} onPress={() => {}}>
                  <View style={styles.pkPanelHeader}>
                    <Text style={styles.pkPanelTitle}>Select Time</Text>
                    <Pressable onPress={() => setOfficialPkTimePickerVisible(false)}><Text style={styles.moreButtonText}>×</Text></Pressable>
                  </View>
                  <Text style={styles.pkPanelHint}>Choose hour and minute in your local time zone</Text>
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pkPanelHint, { textAlign: "center", marginBottom: 8 }]}>Hour</Text>
                      <ScrollView style={{ maxHeight: 250 }}>
                        {Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0")).map(hour => (
                          <Pressable key={hour} onPress={() => setOfficialPkHour(hour)} style={{ padding: 10, borderRadius: 8, backgroundColor: officialPkHour === hour ? "#168BE8" : "#F1F5F9", marginBottom: 4, alignItems: "center" }}>
                            <Text style={{ color: officialPkHour === hour ? "#FFFFFF" : "#243B4D", fontWeight: "800" }}>{hour}</Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pkPanelHint, { textAlign: "center", marginBottom: 8 }]}>Minute</Text>
                      <ScrollView style={{ maxHeight: 250 }}>
                        {Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, "0")).map(minute => (
                          <Pressable key={minute} onPress={() => setOfficialPkMinute(minute)} style={{ padding: 10, borderRadius: 8, backgroundColor: officialPkMinute === minute ? "#168BE8" : "#F1F5F9", marginBottom: 4, alignItems: "center" }}>
                            <Text style={{ color: officialPkMinute === minute ? "#FFFFFF" : "#243B4D", fontWeight: "800" }}>{minute}</Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                  </View>
                  <Pressable onPress={() => setOfficialPkTimePickerVisible(false)} style={{ backgroundColor: "#168BE8", borderRadius: 12, paddingVertical: 12, alignItems: "center", marginTop: 12 }}>
                    <Text style={{ color: "#FFFFFF", fontWeight: "900" }}>Done · {officialPkHour}:{officialPkMinute}</Text>
                  </Pressable>
                </Pressable>
              </Pressable>
            </Modal>
            <Modal visible={pkInvites.length > 0} transparent animationType="fade" onRequestClose={() => setPkInvites([])}>
              <View style={styles.profileBackdrop}>
                <View style={styles.pkPanelCard}>
                  <Text style={styles.pkPanelTitle}>PK invitation</Text>
                  {pkInvites.slice(0,3).map((invite) => (
                    <View key={invite.battle_id} style={styles.pkInviteCard}>
                      <Text style={styles.pkCreatorName}>@{invite.opponent_username} challenged you!</Text>
                      <Text style={styles.pkPanelHint}>{invite.duration_minutes}-minute Live PK battle</Text>
                      <View style={styles.pkDurationRow}>
                        <Pressable disabled={pkBusy} onPress={() => void respondPkInvite(invite, false)} style={styles.pkDeclineButton}><Text style={styles.pkDeclineText}>Decline</Text></Pressable>
                        <Pressable disabled={pkBusy} onPress={() => void respondPkInvite(invite, true)} style={styles.pkAcceptButton}><Text style={styles.pkAcceptText}>Accept PK</Text></Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            </Modal>
            <Modal
              visible={
                officialPkRequests.some(request => request.recipient_session_id === activeSessionId && request.status === "pending") ||
                officialPkRequests.some(request =>
                  [request.sender_session_id, request.recipient_session_id].includes(activeSessionId || "") &&
                  request.status === "accepted" && new Date(request.scheduled_at).getTime() <= pkNow
                )
              }
              transparent animationType="fade"
              onRequestClose={() => {}}
            >
              <View style={styles.profileBackdrop}>
                <View style={styles.pkPanelCard}>
                  <Text style={styles.pkPanelTitle}>Official PK</Text>
                  {officialPkRequests.filter(request =>
                    (request.recipient_session_id === activeSessionId && request.status === "pending") ||
                    ([request.sender_session_id, request.recipient_session_id].includes(activeSessionId || "") &&
                      request.status === "accepted" && new Date(request.scheduled_at).getTime() <= pkNow)
                  ).slice(0, 3).map(request => {
                    const incoming = request.recipient_session_id === activeSessionId && request.status === "pending";
                    const scheduled = new Date(request.scheduled_at);
                    return (
                      <View key={request.request_id} style={styles.pkInviteCard}>
                        <Text style={styles.pkCreatorName}>{incoming ? "Official PK request received" : "Your accepted Official PK is scheduled"}</Text>
                        <Text style={styles.pkPanelHint}>{request.duration_minutes}-minute PK · {scheduled.toLocaleString()}</Text>
                        <Text style={styles.pkPanelHint}>Displayed in your device's local time zone</Text>
                        <View style={styles.pkDurationRow}>
                          {incoming ? <>
                            <Pressable disabled={pkBusy} onPress={() => void respondOfficialPkRequest(request, false)} style={styles.pkDeclineButton}><Text style={styles.pkDeclineText}>Reject</Text></Pressable>
                            <Pressable disabled={pkBusy} onPress={() => void respondOfficialPkRequest(request, true)} style={styles.pkAcceptButton}><Text style={styles.pkAcceptText}>Accept</Text></Pressable>
                          </> : (
                            <Pressable disabled={pkBusy} onPress={() => void startOfficialPkRequest(request)} style={styles.pkAcceptButton}>
                              <Text style={styles.pkAcceptText}>Start Official PK</Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            </Modal>
            <Modal visible={!!selectedViewer} transparent animationType="fade" onRequestClose={() => { setSelectedViewer(null); setShowViewerMenu(false); }}>
              <Pressable style={styles.profileBackdrop} onPress={() => { setSelectedViewer(null); setShowViewerMenu(false); }}>
                <Pressable style={styles.profileCard} onPress={() => {}}>
                  <View style={styles.profileCardTop}>
                    {selectedViewer?.avatarUrl ? <Image source={{ uri: selectedViewer.avatarUrl }} style={styles.profileAvatar}/> : <View style={styles.profileAvatarFallback}><Text style={styles.profileAvatarLetter}>{selectedViewer?.display_name?.slice(0,1).toUpperCase() || "M"}</Text></View>}
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}><Text style={styles.profileDisplayName}>{selectedViewer?.display_name}</Text>{selectedIsModerator && <View style={{ backgroundColor: "#E8F1FF", borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}><Text style={{ color: "#2457A6", fontSize: 10, fontWeight: "800" }}>ADMIN</Text></View>}</View>
                      <Text style={styles.profileUsername}>@{selectedViewer?.username}</Text>
                    </View>
                    {canModerate && <Pressable onPress={() => setShowViewerMenu(v => !v)} style={styles.moreButton}><Text style={styles.moreButtonText}>⋮</Text></Pressable>}
                  </View>
                  {!!selectedViewer?.bio && <Text style={styles.profileBio}>{selectedViewer.bio}</Text>}
                  {showViewerMenu && canModerate && <View style={styles.viewerMenu}>
                    {isCreator && <Pressable disabled={moderationBusy} onPress={toggleModerator} style={styles.viewerMenuItem}><Text style={styles.viewerMenuText}>{selectedIsModerator ? "Remove Admin" : "Set as Admin"}</Text></Pressable>}
                    <Pressable disabled={moderationBusy} onPress={() => moderateViewer("mute")} style={styles.viewerMenuItem}><Text style={styles.viewerMenuText}>Mute for 12 hours</Text></Pressable>
                    <Pressable disabled={moderationBusy} onPress={() => moderateViewer("kickout")} style={styles.viewerMenuItem}><Text style={styles.viewerMenuText}>Kick out for 12 hours</Text></Pressable>
                    {pkBattle?.status !== "active" && <Pressable disabled={moderationBusy} onPress={() => moderateViewer("block")} style={styles.viewerMenuItem}><Text style={[styles.viewerMenuText,{color:"#D83B4B"}]}>Block permanently</Text></Pressable>}
                  </View>}
                </Pressable>
              </Pressable>
            </Modal>
          </View>
        )}
      </SafeAreaView>
      )}
    </Modal>
    {visible && isMinimized ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Return to Live"
        onPress={() => setIsMinimized(false)}
        style={{ position: "absolute", top: Math.max(18, safeAreaInsets.top + 8), right: 14, zIndex: 9999, backgroundColor: "#10243A", borderColor: "#D6B45D", borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 11, elevation: 12 }}
      >
        <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "900" }}>●  RETURN TO LIVE</Text>
      </Pressable>
    ) : null}
    </>
  );
}

function RoomTracks({
  creator, roomName, title, countryCode, countryName, connected, previewTrack, onActivated,
}: {
  creator: boolean; roomName: string; title: string; countryCode: string; countryName: string;
  connected: boolean; previewTrack: LocalVideoTrack | null; onActivated: (id: string) => void;
}) {
  const room = useRoomContext();
  const tracks = useTracks([Track.Source.Camera]);
  const localVideo = tracks.find((item) => isTrackReference(item) && item.participant.isLocal);
  const hasLocalVideo = !!localVideo;
  const publishedPreviewTrackIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!creator || !connected || !previewTrack) return;
    if (publishedPreviewTrackIdRef.current === previewTrack.id) return;
    publishedPreviewTrackIdRef.current = previewTrack.id;
    let cancelled = false;
    void room.localParticipant.publishTrack(previewTrack).catch(error => {
      if (publishedPreviewTrackIdRef.current === previewTrack.id) publishedPreviewTrackIdRef.current = null;
      if (!cancelled) Alert.alert("Camera publish failed", error?.message || "MEEi could not publish your preview camera. Please end this attempt and retry.");
    });
    return () => { cancelled = true; };
  }, [creator, connected, previewTrack, room]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const countdownScale = useRef(new Animated.Value(0.78)).current;
  const countdownOpacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (countdown === null) {
      Animated.timing(countdownOpacity, { toValue: 0, duration: 120, useNativeDriver: true }).start();
      return;
    }
    countdownScale.setValue(0.78);
    countdownOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(countdownScale, { toValue: 1, friction: 5, tension: 110, useNativeDriver: true }),
      Animated.timing(countdownOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
  }, [countdown, countdownOpacity, countdownScale]);
  const activationStarted = useRef(false);
  const activationRequestStarted = useRef(false);
  const onActivatedRef = useRef(onActivated);
  onActivatedRef.current = onActivated;

  useEffect(() => {
    if (!creator || !connected || !hasLocalVideo || !supabase) {
      setCountdown(null);
      if ((!connected || !hasLocalVideo) && !activationRequestStarted.current) activationStarted.current = false;
      return;
    }
    if (activationStarted.current) return;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const schedule = (callback: () => void, delay: number) => {
      timers.push(setTimeout(callback, delay));
    };

    activationStarted.current = true;
    const startCountdown = () => {
      if (cancelled) return;
      setCountdown(3);
      schedule(() => { if (!cancelled) setCountdown(2); }, 1000);
      schedule(() => { if (!cancelled) setCountdown(1); }, 2000);
      schedule(() => {
        if (cancelled) return;
        setCountdown(null);
        activationRequestStarted.current = true;
        void supabase!.functions.invoke("livekit-control", {
          body: {
            action: "activate",
            room_name: roomName,
            title,
            country_code: countryCode,
            country_name: countryName,
          },
        }).then(({ data, error }) => {
          if (error || !data?.session_id) {
            activationRequestStarted.current = false;
            activationStarted.current = false;
            if (!cancelled) Alert.alert("Live is not listed yet", data?.error || error?.message || "Camera publishing could not be verified. Please try again.");
            return;
          }
          if (cancelled) {
            void supabase!.functions.invoke("livekit-control", {
              body: { action: "end", session_id: data.session_id },
            });
            activationRequestStarted.current = false;
            activationStarted.current = false;
            return;
          }
          onActivatedRef.current(data.session_id);
        });
      }, 3000);
    };

    startCountdown();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      if (!activationRequestStarted.current) activationStarted.current = false;
      setCountdown(null);
    };
  }, [creator, connected, hasLocalVideo, roomName, title, countryCode, countryName]);

  const videoTracks = tracks.filter(isTrackReference);
  return (
    <View style={styles.trackStage}>
      {videoTracks.length ? videoTracks.map((trackRef) => (
        <VideoTrack key={trackRef.participant.identity} trackRef={trackRef} style={styles.video} />
      )) : <View style={styles.cameraPlaceholder}><ActivityIndicator color="#FFFFFF" /><Text style={styles.cameraText}>Waiting for camera video…</Text></View>}
      {creator && countdown !== null && (
        <Animated.View pointerEvents="none" style={[styles.countdownOverlay, { opacity: countdownOpacity }]}>
          <Animated.View style={[styles.countdownCard, { transform: [{ scale: countdownScale }] }]}>
            <Text style={styles.countdownEyebrow}>MEEi LIVE STARTING</Text>
            <Text style={styles.countdownNumber}>{countdown}</Text>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

function OpponentTracks() {
  const tracks = useTracks([Track.Source.Camera]);
  const videoTracks = tracks.filter(isTrackReference);
  return (
    <View style={styles.trackStage}>
      {videoTracks.length ? videoTracks.map((trackRef) => (
        <VideoTrack key={trackRef.participant.identity} trackRef={trackRef} style={styles.video} />
      )) : (
        <View style={styles.cameraPlaceholder}>
          <ActivityIndicator color="#FFFFFF" />
          <Text style={styles.cameraText}>Connecting opponent video…</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  summaryRoot: { flex: 1, backgroundColor: "#111111" },
  summaryTopBar: { minHeight: 82, paddingHorizontal: 22, paddingTop: 10, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 18 },
  summaryCreatorCenter: { borderRadius: 24, borderWidth: 1, borderColor: "#777777", backgroundColor: "#292929", paddingHorizontal: 22, paddingVertical: 11 },
  summaryCreatorCenterText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  summaryClose: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  summaryCloseText: { color: "#FFFFFF", fontSize: 34, fontWeight: "300" },
  summaryContent: { paddingHorizontal: 22, paddingTop: 16, paddingBottom: 28, gap: 16 },
  summaryQuality: { color: "#FFFFFF", fontSize: 25, fontWeight: "900" },
  summarySubtitle: { color: "#B8B8B8", fontSize: 14, lineHeight: 21, marginTop: -8 },
  summaryDataCard: { backgroundColor: "#3B3B3B", borderRadius: 22, padding: 18, gap: 22 },
  summaryCardTitle: { color: "#FFFFFF", fontSize: 18, fontWeight: "900" },
  summaryStatsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 26 },
  summaryStat: { width: "32%", minHeight: 68, alignItems: "center", justifyContent: "center", gap: 7 },
  summaryStatValue: { color: "#FFFFFF", fontSize: 23, fontWeight: "900", fontVariant: ["tabular-nums"] },
  summaryStatLabel: { color: "#D0D0D0", fontSize: 12, fontWeight: "700", textAlign: "center" },
  summaryDataNote: { color: "#C3C3C3", fontSize: 11, lineHeight: 16 },
  summaryInfoCard: { backgroundColor: "#383838", borderRadius: 20, padding: 17, gap: 10 },
  summaryInfoHeading: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
  summaryInfoBody: { color: "#C8C8C8", fontSize: 13, lineHeight: 20 },
  summaryDoneButton: { backgroundColor: "#16CFC7", borderRadius: 25, alignItems: "center", paddingVertical: 14, marginTop: 2 },
  summaryDoneText: { color: "#FFFFFF", fontSize: 15, fontWeight: "900" },
  root: { flex: 1, backgroundColor: "#071522" },
  header: { height: 58, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: "#1C3142" },
  headerTitle: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
  closeButton: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "#203447" },
  closeText: { color: "#FFFFFF", fontSize: 28, lineHeight: 30 },
  form: { padding: 22, gap: 12 },
  hero: { alignItems: "center", paddingVertical: 28, gap: 8 },
  heroIcon: { color: "#FF465B", fontSize: 34 },
  heroTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800" },
  heroText: { color: "#B7C6D3", fontSize: 13, textAlign: "center" },
  label: { color: "#D8E6F1", fontWeight: "700", marginTop: 8 },
  input: { color: "#FFFFFF", backgroundColor: "#142A3B", borderWidth: 1, borderColor: "#294358", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13 },
  primary: { backgroundColor: "#168BE8", borderRadius: 14, alignItems: "center", paddingVertical: 15, marginTop: 12 },
  primaryDisabled: { opacity: 0.45 },
  previewFrame: { height: 330, width: "100%", overflow: "hidden", borderRadius: 18, backgroundColor: "#000000", borderWidth: 1, borderColor: "#294358", position: "relative" },
  previewVideo: { flex: 1, width: "100%" },
  previewFullScreenRoot: { flex: 1, backgroundColor: "#050B12", overflow: "hidden" },
  previewFullScreenVideo: { ...StyleSheet.absoluteFillObject },
  previewFullScreenPlaceholder: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", gap: 14, backgroundColor: "#071522" },
  previewFullScreenScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: "#00000022" },
  previewTopBar: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 12 },
  previewCloseButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#071522B8", borderWidth: 1, borderColor: "#FFFFFF38", alignItems: "center", justifyContent: "center" },
  previewTopTitle: { flex: 1, gap: 2 },
  previewEyebrow: { color: "#D6B45D", fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  previewHeading: { color: "#FFFFFF", fontSize: 17, fontWeight: "900" },
  previewStatusPill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 18, paddingHorizontal: 11, paddingVertical: 8, backgroundColor: "#071522C9", borderWidth: 1, borderColor: "#FFFFFF38" },
  previewStatusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#E3A24B" },
  previewStatusDotReady: { backgroundColor: "#43D39E" },
  previewBottomPanel: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 34, backgroundColor: "#071522E8", borderTopWidth: 1, borderTopColor: "#D6B45D66", gap: 11 },
  previewPanelLabel: { color: "#D6B45D", fontSize: 10, fontWeight: "900", letterSpacing: 1.3 },
  previewTitleInput: { color: "#FFFFFF", fontSize: 16, fontWeight: "700", backgroundColor: "#FFFFFF12", borderWidth: 1, borderColor: "#FFFFFF35", borderRadius: 14, paddingHorizontal: 15, paddingVertical: 13 },
  previewCountryPill: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderRadius: 13, backgroundColor: "#FFFFFF10", borderWidth: 1, borderColor: "#FFFFFF24" },
  previewCountryText: { flex: 1, color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  previewCountryHint: { color: "#AAB7C5", fontSize: 8, fontWeight: "900", letterSpacing: 1 },
  previewStartButton: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 17, backgroundColor: "#D6B45D", marginTop: 3 },
  previewStartText: { color: "#101E2F", fontSize: 15, fontWeight: "900", letterSpacing: 1 },
  previewPrivacyNote: { color: "#B8C5D2", fontSize: 10, lineHeight: 15, textAlign: "center" },
  previewStatusPill: { position: "absolute", left: 10, bottom: 10, backgroundColor: "#071522DD", borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
  previewStatusText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  previewRetry: { alignSelf: "center", backgroundColor: "#203447", borderRadius: 18, paddingHorizontal: 18, paddingVertical: 10 },
  previewRetryText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  primaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  note: { color: "#9DB0C0", fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 6 },
  room: { flex: 1, backgroundColor: "#000000" },
  videoStageSingle: { flex: 1 },
  pkVideoRow: { flex: 1, flexDirection: "row" },
  pkVideoPane: { flex: 1, overflow: "hidden", backgroundColor: "#000000" },
  pkSideBadge: { position: "absolute", top: 74, left: 8, color: "#FFFFFF", backgroundColor: "#071522CC", overflow: "hidden", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, fontSize: 10, fontWeight: "900" },
  liveHeaderActions: { flexDirection: "row", alignItems: "center", gap: 7 },
  toolsButton: { backgroundColor: "#D6B45D", borderRadius: 20, paddingHorizontal: 13, paddingVertical: 11 },
  toolsButtonText: { color: "#102033", fontWeight: "900", fontSize: 12 },
  giftButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "#D6B45D" },
  giftButtonText: { fontSize: 19 },
  creatorToolsCard: { backgroundColor: "#101E2F", borderColor: "#D6B45D", borderWidth: 1, borderRadius: 24, padding: 18, gap: 12, maxHeight: "82%" },
  creatorToolsTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "900" },
  creatorToolsSubtitle: { color: "#A9BACB", fontSize: 12, marginTop: 3 },
  creatorToolsRow: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: "#294158", backgroundColor: "#172A3D", borderRadius: 15, padding: 13 },
  creatorToolsIcon: { fontSize: 23, width: 30, textAlign: "center" },
  creatorToolsRowTitle: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
  creatorToolsRowHint: { color: "#A9BACB", fontSize: 11, lineHeight: 16, marginTop: 3 },
  creatorToolsArrow: { color: "#D6B45D", fontSize: 25, fontWeight: "800" },
  pkButton: { backgroundColor: "#7C4DFF", borderRadius: 20, paddingHorizontal: 15, paddingVertical: 11 },
  pkButtonText: { color: "#FFFFFF", fontWeight: "900" },
  pkEndButton: { backgroundColor: "#A45B20", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 11 },
  pkTimer: { color: "#FFE28A", fontSize: 13, fontWeight: "900", marginTop: 6, textShadowColor: "#000000", textShadowRadius: 4 },
  pkSideLabel: { color: "#FFE28A", fontSize: 10, fontWeight: "900" },
  pkPanelCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 18, gap: 13, maxHeight: "75%" },
  pkPanelHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pkPanelTitle: { color: "#172B3A", fontSize: 19, fontWeight: "900" },
  pkPanelHint: { color: "#71879A", fontSize: 12 },
  pkDurationRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  pkDurationOption: { flex: 1, borderWidth: 1, borderColor: "#D8E6F1", borderRadius: 12, paddingVertical: 11, alignItems: "center" },
  pkDurationSelected: { backgroundColor: "#EAF3FF", borderColor: "#168BE8" },
  pkDurationText: { color: "#526B7D", fontWeight: "800" },
  pkDurationTextSelected: { color: "#168BE8" },
  pkCountrySelect: { borderWidth: 1, borderColor: "#D8E6F1", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pkCountrySelectLabel: { color: "#172B3A", fontSize: 13, fontWeight: "800" },
  pkCountrySelectAction: { color: "#168BE8", fontSize: 12, fontWeight: "900" },
  pkCountrySearch: { borderWidth: 1, borderColor: "#D8E6F1", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: "#172B3A" },
  pkCountryList: { maxHeight: 420 },
  pkCountryRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#EEF2F5", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pkCountryName: { color: "#172B3A", fontSize: 14, fontWeight: "700" },
  pkCountryCode: { color: "#71879A", fontSize: 12, fontWeight: "800" },
  pkCreatorList: { maxHeight: 320 },
  pkCreatorRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "#EEF2F5" },
  pkCreatorAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#EAF3FF", alignItems: "center", justifyContent: "center" },
  pkCreatorAvatarText: { color: "#168BE8", fontSize: 16, fontWeight: "900" },
  pkCreatorName: { color: "#172B3A", fontSize: 14, fontWeight: "900" },
  pkCreatorUsername: { color: "#71879A", fontSize: 11, marginTop: 2 },
  pkInviteAction: { color: "#168BE8", fontSize: 12, fontWeight: "900" },
  pkInviteCard: { borderTopWidth: 1, borderTopColor: "#EEF2F5", paddingTop: 12, gap: 8 },
  pkAcceptButton: { flex: 1, backgroundColor: "#168BE8", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  pkAcceptText: { color: "#FFFFFF", fontWeight: "900" },
  pkDeclineButton: { flex: 1, backgroundColor: "#F1F5F8", borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  pkDeclineText: { color: "#526B7D", fontWeight: "900" },
  trackStage: { flex: 1, backgroundColor: "#000000", justifyContent: "center" },
  countdownOverlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", zIndex: 40 },
  countdownCard: { minWidth: 176, minHeight: 176, borderRadius: 36, backgroundColor: "#071522E8", borderWidth: 1.5, borderColor: "#168BE8", alignItems: "center", justifyContent: "center", padding: 20 },
  countdownEyebrow: { color: "#9EDBFF", fontSize: 11, fontWeight: "900", letterSpacing: 1.6 },
  countdownNumber: { color: "#FFFFFF", fontSize: 88, lineHeight: 100, fontWeight: "900", fontVariant: ["tabular-nums"] },
  video: { flex: 1, width: "100%" },
  cameraPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  cameraText: { color: "#FFFFFF" },
  liveOverlay: { position: "absolute", left: 16, right: 16, top: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  premiumCreatorCard: { minWidth: 150, maxWidth: 230, backgroundColor: "#101E2FEE", borderColor: "#D6B45D", borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, gap: 4 },
  premiumCreatorEyebrow: { color: "#D6B45D", fontSize: 9, fontWeight: "900", letterSpacing: 1.1 },
  premiumCreatorName: { color: "#FFFFFF", fontSize: 14, fontWeight: "900" },
  liveFollowButton: { alignSelf: "flex-start", backgroundColor: "#9B16F5", borderRadius: 18, paddingHorizontal: 13, paddingVertical: 6, marginTop: 4 },
  liveFollowButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  liveTitle: { color: "#FFFFFF", fontWeight: "800", marginTop: 8, textShadowColor: "#000000", textShadowRadius: 5 },
  endButton: { backgroundColor: "#E5394D", borderRadius: 22, paddingHorizontal: 18, paddingVertical: 12, minWidth: 84, alignItems: "center" },
  endText: { color: "#FFFFFF", fontWeight: "800" },
  waiting: { position: "absolute", bottom: 24, left: 20, right: 20, color: "#FFFFFF", textAlign: "center", backgroundColor: "#00000088", padding: 10, borderRadius: 12 },
  liveChatComments: { position: "absolute", left: 12, bottom: 82, width: "78%", maxHeight: "36%", backgroundColor: "#071522AA", borderRadius: 16, padding: 10, gap: 8 },
  liveChatToggle: { position: "absolute", left: 12, bottom: 82, backgroundColor: "#071522DD", borderRadius: 18, borderWidth: 1, borderColor: "#FFFFFF66", paddingHorizontal: 14, paddingVertical: 9 },
  liveChatToggleText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
  liveChatList: { maxHeight: 150 },
  liveChatRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 7 },
  liveChatUsername: { color: "#8FD5FF", fontSize: 12, fontWeight: "900" },
  liveChatBody: { color: "#FFFFFF", fontSize: 12, flexShrink: 1 },
  liveChatHint: { color: "#FFFFFF", fontSize: 12, paddingVertical: 8 },
  liveGuidelinesNotice: { position: "absolute", left: 14, right: 14, zIndex: 55, backgroundColor: "#101820B8", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: "#FFFFFF30" },
  liveGuidelinesNoticeText: { color: "#FFFFFF", fontSize: 12, lineHeight: 17, fontWeight: "500" },
  creatorLiveDock: { position: "absolute", left: 10, right: 10, bottom: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#101E2FEF", borderRadius: 22, paddingHorizontal: 7, paddingVertical: 8, borderWidth: 1, borderColor: "#D6B45D88", shadowColor: "#000000", shadowOpacity: 0.28, shadowRadius: 16, shadowOffset: { width: 0, height: 5 }, elevation: 10, gap: 4 },
  liveMessagePill: { flex: 1.8, minWidth: 0, height: 38, flexDirection: "row", alignItems: "center", borderRadius: 8, borderWidth: 1, borderColor: "#D7E2EE88", backgroundColor: "#FFFFFF18", paddingLeft: 10, paddingRight: 5 },
  liveMessageInput: { flex: 1, minWidth: 0, color: "#FFFFFF", fontSize: 11, fontWeight: "600", paddingVertical: 0 },
  liveMessageSend: { width: 28, height: 28, alignItems: "center", justifyContent: "center", borderRadius: 7, backgroundColor: "#168BE8" },
  creatorDockButton: { flex: 0.62, minWidth: 0, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 13 },
  pkMark: { flexDirection: "row", alignItems: "center" },
  pkMarkBlue: { color: "#32B9FF", fontSize: 22, fontWeight: "900", letterSpacing: -1 },
  pkMarkPink: { color: "#FF4D91", fontSize: 22, fontWeight: "900", letterSpacing: -1 },
  creatorDockGift: { fontSize: 23 },
  profileBackdrop: { flex: 1, backgroundColor: "#0009", justifyContent: "center", padding: 22 },
  profileCard: { backgroundColor: "#FFFFFF", borderRadius: 26, padding: 18, gap: 14, borderWidth: 1, borderColor: "#DCE7F5" },
  profileCardTop: { flexDirection: "row", alignItems: "center", gap: 11 },
  profileAvatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#EAF5FF" },
  profileAvatarFallback: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#EAF5FF", alignItems: "center", justifyContent: "center" },
  profileAvatarLetter: { color: "#168BE8", fontSize: 22, fontWeight: "900" },
  profileDisplayName: { color: "#172B3A", fontSize: 15, fontWeight: "900" },
  profileUsername: { color: "#71879A", fontSize: 12 },
  profileBio: { color: "#526B7D", fontSize: 12, lineHeight: 18 },
  moreButton: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#EFF7FC" },
  moreButtonText: { color: "#172B3A", fontSize: 24, fontWeight: "900" },
  viewerMenu: { borderTopWidth: 1, borderTopColor: "#E8EEF3", paddingTop: 4 },
  viewerMenuItem: { paddingVertical: 12 },
  viewerMenuText: { color: "#172B3A", fontSize: 14, fontWeight: "700" },
});
