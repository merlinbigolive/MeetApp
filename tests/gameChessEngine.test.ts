import { assertEquals } from "jsr:@std/assert@1";

function expectError(run: () => unknown, pattern: RegExp) {
  let message = "";
  try { run(); } catch (error) { message = error instanceof Error ? error.message : String(error); }
  if (!pattern.test(message)) throw new Error("Expected error matching " + pattern + ", received: " + message);
}
import { applyChessAction } from "../supabase/functions/_shared/game-chess.ts";

function state(fen: string) {
  return {
    game: "chess",
    status: "active",
    fen,
    players: [
      { userId: "white-player", color: "white" },
      { userId: "black-player", color: "black" },
    ],
  };
}

Deno.test("Chess rejects out-of-turn and illegal moves", () => {
  const initial = state("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  expectError(() => applyChessAction(initial, "black-player", { type: "move", from: "e7", to: "e5" }), /not your turn/i);
  expectError(() => applyChessAction(initial, "white-player", { type: "move", from: "e2", to: "e5" }), /legal chess move/i);
  expectError(() => applyChessAction(initial, "white-player", { type: "move", from: "z9", to: "e5" }), /legal chess move/i);
});

Deno.test("Chess supports kingside castling and updates the rook", () => {
  const openBoard = state("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  const next = applyChessAction(openBoard, "white-player", { type: "move", from: "e1", to: "g1" });
  assertEquals(next.status, "active");
  assertEquals(next.fen.split(" ")[0], "r3k2r/8/8/8/8/8/8/R4RK1");
});

Deno.test("Chess supports queenside castling and updates the rook", () => {
  const openBoard = state("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  const next = applyChessAction(openBoard, "white-player", { type: "move", from: "e1", to: "c1" });
  assertEquals(next.fen.split(" ")[0], "r3k2r/8/8/8/8/8/8/2KR3R");
});

Deno.test("Chess requires and applies an explicit promotion choice", () => {
  const promotion = state("7k/P7/8/8/8/8/8/7K w - - 0 1");
  expectError(() => applyChessAction(promotion, "white-player", { type: "move", from: "a7", to: "a8" }), /promotion piece/i);
  expectError(() => applyChessAction(promotion, "white-player", { type: "move", from: "a7", to: "a8", promotion: "k" }), /valid promotion/i);
  const next = applyChessAction(promotion, "white-player", { type: "move", from: "a7", to: "a8", promotion: "q" });
  assertEquals(next.fen.split(" ")[0], "Q6k/8/8/8/8/8/8/7K");
  assertEquals(next.status, "active");
});

Deno.test("Chess supports en passant capture", () => {
  const position = state("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2");
  const next = applyChessAction(position, "white-player", { type: "move", from: "e5", to: "d6" });
  assertEquals(next.fen.split(" ")[0], "4k3/8/3P4/8/8/8/8/4K3");
});

Deno.test("Chess detects threefold repetition across server actions", () => {
  let position: any = state("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  const sequence: Array<[string, string, string]> = [
    ["white-player", "g1", "f3"], ["black-player", "g8", "f6"],
    ["white-player", "f3", "g1"], ["black-player", "f6", "g8"],
    ["white-player", "g1", "f3"], ["black-player", "g8", "f6"],
    ["white-player", "f3", "g1"], ["black-player", "f6", "g8"],
  ];
  for (const [actor, from, to] of sequence) {
    position = applyChessAction(position, actor, { type: "move", from, to });
  }
  assertEquals(position.status, "completed");
  assertEquals(position.winnerUserId, null);
  assertEquals(position.draw, true);
});

Deno.test("Chess detects checkmate and assigns the winner to the moving player", () => {
  const beforeMate = state("rnb1kbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2");
  const next = applyChessAction(beforeMate, "black-player", { type: "move", from: "d8", to: "h4" });
  assertEquals(next.status, "completed");
  assertEquals(next.winnerUserId, "black-player");
  assertEquals(next.draw, false);
});

Deno.test("Chess detects stalemate as a completed draw", () => {
  const beforeStalemate = state("7k/8/5KQ1/8/8/8/8/8 w - - 0 1");
  const next = applyChessAction(beforeStalemate, "white-player", { type: "move", from: "g6", to: "f7" });
  assertEquals(next.status, "completed");
  assertEquals(next.winnerUserId, null);
  assertEquals(next.draw, true);
});


Deno.test("Chess detects the fifty-move rule as a completed draw", () => {
  const beforeDraw = state("7k/8/8/8/8/8/8/R6K w - - 99 50");
  const next = applyChessAction(beforeDraw, "white-player", { type: "move", from: "a1", to: "a2" });
  assertEquals(next.status, "completed");
  assertEquals(next.winnerUserId, null);
  assertEquals(next.draw, true);
});

Deno.test("Chess detects insufficient-material draws after a legal move", () => {
  const beforeDraw = state("7k/8/8/8/3r4/2B5/8/7K w - - 0 1");
  const next = applyChessAction(beforeDraw, "white-player", { type: "move", from: "c3", to: "d4" });
  assertEquals(next.status, "completed");
  assertEquals(next.winnerUserId, null);
  assertEquals(next.draw, true);
});
