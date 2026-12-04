import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { supabase } from "./supabase";
import GamesAnnouncementMarquee from "./GamesAnnouncementMarquee";

type GameKind = "Ludo" | "Chess";
type Room = { room_id: string; game_type: "ludo" | "chess"; status: string; state_version: number; state: any; players: any[] };
type ChatMessage = { id: string; username: string; body: string };

const COLORS = ["#E85D69", "#E8BB4E", "#45A77C", "#5689E8"];
const OFFSETS = [0, 13, 26, 39];
const TRACK: [number, number][] = [
  ...Array.from({ length: 13 }, (_, i) => [0, i + 1] as [number, number]),
  ...Array.from({ length: 13 }, (_, i) => [i + 1, 14] as [number, number]),
  ...Array.from({ length: 13 }, (_, i) => [14, 13 - i] as [number, number]),
  ...Array.from({ length: 13 }, (_, i) => [13 - i, 0] as [number, number]),
];
const LANES: [number, number][][] = [
  [[7,1],[7,2],[7,3],[7,4],[7,5]],
  [[1,7],[2,7],[3,7],[4,7],[5,7]],
  [[7,13],[7,12],[7,11],[7,10],[7,9]],
  [[13,7],[12,7],[11,7],[10,7],[9,7]],
];
const HOMES: [number, number][][] = [
  [[2,2],[2,4],[4,2],[4,4]],
  [[2,10],[2,12],[4,10],[4,12]],
  [[10,10],[10,12],[12,10],[12,12]],
  [[10,2],[10,4],[12,2],[12,4]],
];
const PIECES: Record<string, string> = { K:"♔", Q:"♕", R:"♖", B:"♗", N:"♘", P:"♙", k:"♚", q:"♛", r:"♜", b:"♝", n:"♞", p:"♟" };
const WHITE_CHESS_PIECES = new Set(["♔", "♕", "♖", "♗", "♘", "♙"]);
const GAME_CHAT_EMOJIS = ["😁", "😍", "🥳", "🤪", "😡", "🤬", "🧐", "👋"];

function chessRows(fen: string | undefined): string[][] {
  const board = (fen || "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR").split(" ")[0];
  return board.split("/").map(row => row.split("").flatMap(ch => /[1-8]/.test(ch) ? Array(Number(ch)).fill("") : [PIECES[ch] || ""]));
}
function coordFor(seat: number, progress: number, tokenIndex: number): [number, number] {
  if (progress < 0) return HOMES[seat][tokenIndex];
  if (progress < 52) return TRACK[(OFFSETS[seat] + progress) % 52];
  if (progress < 57) return LANES[seat][progress - 52];
  return [7, 7];
}
function cellBase(row: number, col: number): string {
  if (row < 6 && col < 6) return "#F8DDE0";
  if (row < 6 && col > 8) return "#F8EDCE";
  if (row > 8 && col > 8) return "#DCEFE6";
  if (row > 8 && col < 6) return "#DFE8FA";
  if ((row === 0 && col >= 1 && col <= 13) || (col === 14 && row >= 1 && row <= 13)
    || (row === 14 && col >= 1 && col <= 13) || (col === 0 && row >= 1 && row <= 13)
    || (row >= 6 && row <= 8 && col >= 6 && col <= 8)) return "#FFFFFF";
  if ((row === 7 && col >= 1 && col <= 5) || (row >= 1 && row <= 5 && col === 7)
    || (row === 7 && col >= 9 && col <= 13) || (row >= 9 && row <= 13 && col === 7)) return "#E8EDF5";
  return "#F5F7FB";
}

function LudoBoard({ state }: { state: any }) {
  const positions = new Map<string, { seat: number; token: number }[]>();
  state.players?.forEach((player: any, seat: number) => player.tokens?.forEach((progress: number, token: number) => {
    const [r, c] = coordFor(seat, progress, token);
    const key = r + ":" + c;
    positions.set(key, [...(positions.get(key) || []), { seat, token }]);
  }));
  return (
    <View style={s.ludoBoard}>
      {Array.from({ length: 15 }, (_, row) => (
        <View key={row} style={s.boardRow}>
          {Array.from({ length: 15 }, (_, col) => {
            const key = row + ":" + col;
            const tokens = positions.get(key) || [];
            const base = cellBase(row, col);
            return (
              <View key={key} style={[s.boardCell, { backgroundColor: base }]}>
                {row === 7 && col === 7 ? <Text style={s.centerStar}>★</Text> : null}
                {tokens.map(({ seat, token }) => (
                  <View key={seat + ":" + token} style={[s.tokenDot, { backgroundColor: COLORS[seat] }]}>
                    <Text style={s.tokenNumber}>{token + 1}</Text>
                  </View>
                ))}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export default function GamesMultiplayerRoom({ game, onClose }: { game: GameKind | null; onClose: () => void }) {
  const [queue, setQueue] = useState<"joining" | "waiting" | "matched" | "error">("joining");
  const [roomId, setRoomId] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [joiningNow, setJoiningNow] = useState(false);
  const joiningRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [promotionMove, setPromotionMove] = useState<{ from: string; to: string } | null>(null);
  const [userId, setUserId] = useState("");

  const gameType = game?.toLowerCase() as "ludo" | "chess" | undefined;
  const loadSnapshot = useCallback(async (id: string) => {
    if (!supabase) return;
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("games-action", { body: { action: "snapshot", room_id: id } });
      if (invokeError) { setError(invokeError.message); return; }
      if (data?.room) setRoom(data.room as Room);
    } catch (snapshotError) {
      setError(snapshotError instanceof Error ? snapshotError.message : "Could not refresh the game board.");
    }
  }, []);

  const loadChat = useCallback(async (id: string) => {
    if (!supabase) return;
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("games-chat", {
        body: { action: "list", room_id: id, limit: 50 },
      });
      if (invokeError || !Array.isArray(data?.messages)) return;
      setMessages(data.messages.map((m: any) => ({
        id: String(m.message_id), username: String(m.sender_username || "MEEi member"), body: String(m.message_body || ""),
      })));
    } catch {
      // Keep the last successfully loaded chat messages visible during a transient network failure.
    }
  }, []);

  const joinQueue = useCallback(async () => {
    if (joiningRef.current || cancelRequestedRef.current) return;
    if (!supabase || !gameType) { setQueue("error"); setError("Games service is unavailable."); return; }
    joiningRef.current = true;
    setJoiningNow(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("games-matchmaking", {
        body: { action: "join", game_type: gameType },
      });
      if (invokeError) { setQueue("error"); setError(invokeError.message); return; }
      if (data?.status === "matched" && typeof data.room_id === "string") {
        setRoomId(data.room_id);
        setQueue("matched");
        await loadSnapshot(data.room_id);
        return;
      }
      setQueue("waiting");
    } catch (joinError) {
      setQueue("error");
      setError(joinError instanceof Error ? joinError.message : "Matchmaking failed. Please try again.");
    } finally {
      joiningRef.current = false;
      setJoiningNow(false);
    }
  }, [gameType, loadSnapshot]);

  useEffect(() => {
    if (!game) return;
    let active = true;
    cancelRequestedRef.current = false;
    setQueue("joining"); setRoomId(null); setRoom(null); setMessages([]); setError(""); setSelected(null); setPromotionMove(null);
    void supabase?.auth.getUser().then(({ data }) => { if (active) setUserId(data.user?.id || ""); });
    void joinQueue();
    return () => { active = false; };
  }, [game, joinQueue]);

  useEffect(() => {
    if (!game || queue !== "waiting") return;
    const timer = setInterval(() => { void joinQueue(); }, 5000);
    return () => clearInterval(timer);
  }, [game, queue, joinQueue]);

  useEffect(() => {
    if (!roomId) return;
    void loadSnapshot(roomId); void loadChat(roomId);
    const poll = setInterval(() => { void loadSnapshot(roomId); void loadChat(roomId); }, 5000);
    const channel = supabase?.channel("game-room:" + roomId, { config: { private: true } })
      .on("broadcast", { event: "game_update" }, () => { void loadSnapshot(roomId); })
      .subscribe();
    return () => { clearInterval(poll); if (channel) void supabase?.removeChannel(channel); };
  }, [roomId, loadSnapshot, loadChat]);

  const cancelQueue = async () => {
    // Never race a queue cancellation against an in-flight join/retry request.
    if (joiningRef.current || cancelRequestedRef.current) return;
    cancelRequestedRef.current = true;
    try {
      if (supabase && gameType) {
        const { error: cancelError } = await supabase.functions.invoke("games-matchmaking", {
          body: { action: "cancel", game_type: gameType },
        });
        if (cancelError) { cancelRequestedRef.current = false; setError(cancelError.message); return; }
      }
      onClose();
    } catch (cancelError) {
      cancelRequestedRef.current = false;
      setError(cancelError instanceof Error ? cancelError.message : "Could not cancel matchmaking. Please try again.");
    }
  };
  const perform = async (body: Record<string, unknown>) => {
    if (!supabase || !roomId || busy) return;
    setBusy(true); setError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("games-action", { body: { room_id: roomId, ...body } });
      if (invokeError) {
        setError(invokeError.message);
        await loadSnapshot(roomId);
        return;
      }
      if (data?.room) setRoom(data.room as Room);
      setSelected(null);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Game action failed. Please try again.");
      try { await loadSnapshot(roomId); } catch { /* Keep the original action error visible. */ }
    } finally {
      setBusy(false);
    }
  };
  const sendMessage = async () => {
    const message = draft.trim();
    if (!supabase || !roomId || !message || busy) return;
    setBusy(true);
    try {
      const { error: invokeError } = await supabase.functions.invoke("games-chat", {
        body: { action: "send", room_id: roomId, message },
      });
      if (invokeError) setError(invokeError.message);
      else { setDraft(""); await loadChat(roomId); }
    } catch (chatError) {
      setError(chatError instanceof Error ? chatError.message : "Chat message could not be sent.");
    } finally {
      setBusy(false);
    }
  };

  const state = room?.state;
  const isMyTurn = game === "Ludo"
    ? state?.players?.[state?.turn]?.userId === userId
    : state?.players?.find((p: any) => p.userId === userId)?.color === (state?.turn === "w" ? "white" : "black");
  const rows = useMemo(() => chessRows(state?.fen), [state?.fen]);
  const onChessSquare = (row: number, col: number) => {
    const piece = rows[row]?.[col] || "";
    const files = "abcdefgh";
    const square = files[col] + (8 - row);
    const ownColor = state?.players?.find((p: any) => p.userId === userId)?.color;
    const isOwnPiece = (candidate: string) => candidate !== "" && (
      ownColor === "white" ? WHITE_CHESS_PIECES.has(candidate)
        : ownColor === "black" ? !WHITE_CHESS_PIECES.has(candidate)
          : false
    );

    if (!selected) {
      if (isMyTurn && isOwnPiece(piece)) setSelected([row, col]);
      return;
    }
    if (selected[0] === row && selected[1] === col) { setSelected(null); return; }
    if (isOwnPiece(piece)) { setSelected([row, col]); return; }

    const from = files[selected[1]] + (8 - selected[0]);
    const selectedPiece = rows[selected[0]]?.[selected[1]] || "";
    const needsPromotion = (selectedPiece === "♙" && row === 0)
      || (selectedPiece === "♟" && row === 7);
    setSelected(null);
    if (needsPromotion) {
      setPromotionMove({ from, to: square });
      return;
    }
    void perform({ action: "move", from, to: square });
  };
  const ownSeat = state?.players?.findIndex((p: any) => p.userId === userId) ?? -1;

  return (
    <Modal visible={!!game} animationType="slide" onRequestClose={queue === "waiting" || queue === "joining" || queue === "error" ? cancelQueue : onClose}>
      <View style={s.page}>
        <View style={s.header}>
          <Pressable disabled={joiningNow} onPress={queue === "waiting" || queue === "joining" || queue === "error" ? cancelQueue : onClose} style={[s.back, joiningNow && s.disabled]}><Text style={s.backText}>‹</Text></Pressable>
          <View style={{ flex: 1 }}>
            <Text style={s.kicker}>MEEi GAMES · FREE TO PLAY</Text>
            <Text style={s.title}>{game || "Game"}</Text>
          </View>
          <Text style={s.count}>{game === "Ludo" ? "4 PLAYERS" : "2 PLAYERS"}</Text>
        </View>
        {queue !== "matched" || !room ? (
          <View style={s.waiting}>
            <ActivityIndicator size="large" color="#2878D8" />
            <Text style={s.waitTitle}>{queue === "error" ? "Unable to join" : queue === "waiting" ? "Finding players…" : "Connecting…"}</Text>
            <Text style={s.muted}>{error || (game === "Ludo" ? "MEEi is finding 3 more players for your Ludo game." : "MEEi is finding 1 opponent for Chess.")}</Text>
            {game === "Chess" ? (
              <View style={s.chessSearchCard}>
                <View style={s.searchPlayer}>
                  <Text style={s.searchLabel}>YOUR SIDE</Text>
                  <Text style={s.searchValue}>Auto-assigned</Text>
                </View>
                <View style={s.searchDivider} />
                <View style={s.searchPlayer}>
                  <Text style={s.searchLabel}>OPPONENT</Text>
                  <Text style={s.searchValue}>{queue === "error" ? "Not connected" : "Searching for Opponent…"}</Text>
                </View>
              </View>
            ) : null}
            <Pressable disabled={joiningNow} onPress={cancelQueue} style={[s.cancel, joiningNow && s.disabled]}><Text style={s.cancelText}>Cancel matchmaking</Text></Pressable>
          </View>
        ) : (
          <ScrollView contentContainerStyle={s.content}>
            <GamesAnnouncementMarquee gameType={gameType!} />
            <View style={s.players}>
              {state?.players?.map((p: any, i: number) => <View key={p.userId} style={s.player}>
                <View style={[s.dot, { backgroundColor: game === "Ludo" ? COLORS[i] : p.color === "white" ? "#F6F8FC" : "#263B5B" }]} />
                <Text style={s.playerName} numberOfLines={1}>{p.username || "MEEi member"}</Text>
                <Text style={s.playerSeat}>{game === "Ludo" ? ["RED","YELLOW","GREEN","BLUE"][i] : p.color.toUpperCase()}</Text>
              </View>)}
            </View>
            {game === "Ludo" ? (
              <>
                <Text style={s.turn}>{state?.players?.[state?.turn]?.userId === userId ? "Your turn" : (state?.players?.[state?.turn]?.username || "Opponent") + "'s turn"}</Text>
                <LudoBoard state={state} />
                <View style={s.controls}>
                  <Text style={s.dice}>{state?.dice ? ["⚀","⚁","⚂","⚃","⚄","⚅"][state.dice - 1] : "🎲"}</Text>
                  {state?.dice == null ? (
                    <Pressable disabled={!isMyTurn || busy} onPress={() => void perform({ action: "roll" })} style={[s.actionButton, (!isMyTurn || busy) && s.disabled]}><Text style={s.actionText}>ROLL DICE</Text></Pressable>
                  ) : (
                    <Text style={s.muted}>Choose one of your tokens below</Text>
                  )}
                </View>
                <View style={s.tokenChoices}>
                  {state?.players?.[ownSeat]?.tokens?.map((progress: number, token: number) => (
                    <Pressable key={token} disabled={!isMyTurn || state?.dice == null || busy || !Array.isArray(state?.legalMoves) || !state.legalMoves.includes(token)}
                      onPress={() => void perform({ action: "move", token_index: token })}
                      style={[s.tokenChoice, { borderColor: COLORS[Math.max(0, ownSeat)] }, (!isMyTurn || state?.dice == null || !state?.legalMoves?.includes(token)) && s.disabled]}>
                      <Text style={s.tokenChoiceText}>Token {token + 1}</Text>
                      <Text style={s.muted}>{progress < 0 ? "Home" : progress === 57 ? "Finished" : "Position " + progress}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <>
                <Text style={s.turn}>{isMyTurn ? "Your move" : "Opponent's move"}</Text>
                <View style={s.chessBoard}>
                  {rows.map((row, r) => row.map((piece, c) => (
                    <Pressable key={r + ":" + c} onPress={() => onChessSquare(r, c)}
                      style={[s.square, { backgroundColor: (r + c) % 2 ? "#7794B8" : "#E8EEF6", borderWidth: selected?.[0] === r && selected?.[1] === c ? 3 : 0 }]}>
                      <Text style={[s.piece, { color: WHITE_CHESS_PIECES.has(piece) ? "#FFFFFF" : "#172A46" }]}>{piece}</Text>
                    </Pressable>
                  )))}
                </View>
                <Text style={s.muted}>Tap your piece, then its destination. Legal moves are checked by the game server.</Text>
                {promotionMove ? (
                  <View style={s.promotionPanel}>
                    <Text style={s.promotionTitle}>Choose your pawn promotion</Text>
                    <View style={s.promotionChoices}>
                      {([{ value: "q", label: "Queen" }, { value: "r", label: "Rook" }, { value: "b", label: "Bishop" }, { value: "n", label: "Knight" }] as const).map(choice => (
                        <Pressable key={choice.value} onPress={() => {
                          const move = promotionMove;
                          setPromotionMove(null);
                          void perform({ action: "move", from: move.from, to: move.to, promotion: choice.value });
                        }} style={s.promotionChoice}>
                          <Text style={s.promotionChoiceText}>{choice.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                    <Pressable onPress={() => setPromotionMove(null)}><Text style={s.promotionCancel}>Cancel promotion</Text></Pressable>
                  </View>
                ) : null}
              </>
            )}
            {state?.status === "completed" ? <Text style={s.finished}>{state?.winnerUserId ? "Game finished" : "Game drawn"}</Text> : null}
            {!!error && <Text style={s.error}>{error}</Text>}
            <View style={s.chat}>
              <View style={s.chatHeader}><Text style={s.chatTitle}>Game chat</Text><Text style={s.chatOnly}>TEXT ONLY</Text></View>
              <ScrollView style={s.messages} nestedScrollEnabled>
                {messages.length ? messages.map(m => <Text key={m.id} style={s.message}><Text style={s.username}>{m.username}: </Text>{m.body}</Text>) : <Text style={s.muted}>Messages from players will appear here.</Text>}
              </ScrollView>
              <View style={s.emojiRow}>
                {GAME_CHAT_EMOJIS.map(emoji => (
                  <Pressable key={emoji} onPress={() => setDraft(current => (current + emoji).slice(0, 300))} style={s.emojiButton}>
                    <Text style={s.emojiText}>{emoji}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={s.composer}>
                <TextInput value={draft} onChangeText={setDraft} placeholder="Write a message…" maxLength={300} style={s.input} onSubmitEditing={sendMessage} returnKeyType="send" />
                <Pressable onPress={sendMessage} disabled={!draft.trim() || busy} style={s.send}><Text style={s.sendText}>Send</Text></Pressable>
              </View>
            </View>
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F4F7FC" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 14, borderBottomWidth: 1, borderColor: "#DCE7F5" },
  back: { width: 38, height: 38, borderRadius: 14, backgroundColor: "#EAF2FC", alignItems: "center", justifyContent: "center" },
  backText: { color: "#14233B", fontSize: 28, lineHeight: 30 },
  kicker: { color: "#3B7EC9", fontSize: 10, fontWeight: "900", letterSpacing: 1.4 },
  title: { color: "#14233B", fontSize: 24, fontWeight: "900", fontFamily: "serif", letterSpacing: 2.8, marginTop: 3 },
  count: { color: "#2878D8", fontSize: 10, fontWeight: "900" },
  waiting: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28, gap: 14 },
  waitTitle: { color: "#14233B", fontSize: 20, fontWeight: "900" },
  muted: { color: "#71819A", fontSize: 12, textAlign: "center" },
  chessSearchCard: { width: "100%", maxWidth: 360, flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DCE7F5", borderRadius: 15, padding: 14, gap: 12 },
  searchPlayer: { flex: 1, gap: 5 },
  searchLabel: { color: "#71819A", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  searchValue: { color: "#14233B", fontSize: 12, fontWeight: "900" },
  searchDivider: { width: 1, height: 34, backgroundColor: "#DCE7F5" },
  cancel: { marginTop: 12, padding: 13, borderRadius: 12, backgroundColor: "#EAF2FC" },
  cancelText: { color: "#2878D8", fontWeight: "800" },
  content: { padding: 14, gap: 14, paddingBottom: 28 },
  players: { flexDirection: "row", justifyContent: "space-around", gap: 6 },
  player: { flex: 1, alignItems: "center", gap: 4, padding: 8, backgroundColor: "#FFFFFF", borderRadius: 12 },
  dot: { width: 15, height: 15, borderRadius: 8 },
  playerName: { color: "#14233B", fontSize: 10, fontWeight: "800" },
  playerSeat: { color: "#71819A", fontSize: 8, fontWeight: "900" },
  turn: { color: "#14233B", fontWeight: "900", textAlign: "center" },
  ludoBoard: { aspectRatio: 1, width: "100%", padding: 3, borderRadius: 12, backgroundColor: "#10213B", gap: 1 },
  boardRow: { flex: 1, flexDirection: "row", gap: 1 },
  boardCell: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  centerStar: { color: "#E8B85B", fontSize: 15, fontWeight: "900" },
  tokenDot: { width: "48%", height: "48%", borderRadius: 20, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#FFFFFF" },
  tokenNumber: { color: "#FFFFFF", fontSize: 7, fontWeight: "900" },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14 },
  dice: { fontSize: 34, color: "#14233B" },
  actionButton: { backgroundColor: "#2878D8", paddingHorizontal: 22, paddingVertical: 13, borderRadius: 13 },
  actionText: { color: "#FFFFFF", fontWeight: "900", fontSize: 12 },
  disabled: { opacity: 0.4 },
  tokenChoices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tokenChoice: { borderWidth: 1.5, borderRadius: 10, padding: 10, minWidth: "47%", backgroundColor: "#FFFFFF", gap: 3 },
  tokenChoiceText: { color: "#14233B", fontSize: 11, fontWeight: "900" },
  chessBoard: { width: "100%", aspectRatio: 1, flexDirection: "row", flexWrap: "wrap", borderWidth: 4, borderColor: "#FFFFFF", borderRadius: 8, overflow: "hidden" },
  square: { width: "12.5%", height: "12.5%", alignItems: "center", justifyContent: "center" },
  piece: { fontSize: 27, fontWeight: "700" },
  promotionPanel: { backgroundColor: "#FFFFFF", borderRadius: 13, padding: 12, gap: 9, borderWidth: 1, borderColor: "#DCE7F5" },
  promotionTitle: { color: "#14233B", fontSize: 12, fontWeight: "900" },
  promotionChoices: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  promotionChoice: { flex: 1, minWidth: "22%", paddingVertical: 10, borderRadius: 9, backgroundColor: "#EAF2FC", alignItems: "center" },
  promotionChoiceText: { color: "#2878D8", fontSize: 10, fontWeight: "900" },
  promotionCancel: { color: "#71819A", fontSize: 10, fontWeight: "800", textAlign: "center", padding: 5 },
  finished: { color: "#2878D8", textAlign: "center", fontWeight: "900", fontSize: 18 },
  error: { color: "#B33B3B", fontSize: 12, textAlign: "center" },
  chat: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 13, gap: 10, borderWidth: 1, borderColor: "#DCE7F5" },
  chatHeader: { flexDirection: "row", justifyContent: "space-between" },
  chatTitle: { color: "#14233B", fontSize: 14, fontWeight: "900" },
  chatOnly: { color: "#2878D8", fontSize: 9, fontWeight: "900" },
  messages: { maxHeight: 150, minHeight: 50 },
  emojiRow: { flexDirection: "row", justifyContent: "space-between", gap: 4 },
  emojiButton: { minWidth: 30, minHeight: 32, borderRadius: 9, backgroundColor: "#F1F5FA", alignItems: "center", justifyContent: "center" },
  emojiText: { fontSize: 16 },
  message: { color: "#263B57", fontSize: 12, marginBottom: 7 },
  username: { color: "#2878D8", fontWeight: "900" },
  composer: { flexDirection: "row", gap: 8 },
  input: { flex: 1, minHeight: 42, backgroundColor: "#F4F7FC", borderRadius: 10, paddingHorizontal: 12, color: "#14233B" },
  send: { backgroundColor: "#2878D8", borderRadius: 10, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  sendText: { color: "#FFFFFF", fontWeight: "900" },
});
