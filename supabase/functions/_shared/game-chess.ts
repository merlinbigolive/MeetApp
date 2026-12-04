import { Chess } from "npm:chess.js@1.4.0";

export type ChessGameState = {
  game: "chess";
  status: "active" | "completed";
  fen: string;
  turn: "w" | "b";
  winnerUserId: string | null;
  draw: boolean;
  players: Array<Record<string, unknown>>;
};

export function applyChessAction(
  stateInput: Record<string, unknown>,
  actorUserId: string,
  action: Record<string, unknown>,
): ChessGameState {
  if (action.type !== "move" || typeof action.from !== "string" || typeof action.to !== "string") {
    throw new Error("Choose a valid chess move.");
  }
  const players = Array.isArray(stateInput.players) ? stateInput.players as Array<Record<string, unknown>> : [];
  const chess = new Chess(String(stateInput.fen || ""));
  const color = chess.turn();
  const currentPlayer = players.find(player => player.color === (color === "w" ? "white" : "black"));
  if (!currentPlayer || currentPlayer.userId !== actorUserId) throw new Error("It is not your turn.");

  let move;
  try {
    move = chess.move({
      from: action.from,
      to: action.to,
      ...(action.promotion === "q" || action.promotion === "r" || action.promotion === "b" || action.promotion === "n"
        ? { promotion: action.promotion } : {}),
    });
  } catch {
    throw new Error("That is not a legal chess move.");
  }
  if (!move) throw new Error("That is not a legal chess move.");

  const isOver = chess.isGameOver();
  const checkmate = chess.isCheckmate();
  return {
    game: "chess",
    status: isOver ? "completed" : "active",
    fen: chess.fen(),
    turn: chess.turn(),
    winnerUserId: checkmate ? actorUserId : null,
    draw: isOver && !checkmate,
    players,
  };
}
