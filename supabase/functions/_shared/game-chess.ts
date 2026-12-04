import { Chess, type Square } from "npm:chess.js@1.4.0";

const positionKey = (fen: string) => fen.split(" ").slice(0, 4).join(" ");

export type ChessGameState = {
  game: "chess";
  status: "active" | "completed";
  fen: string;
  turn: "w" | "b";
  winnerUserId: string | null;
  draw: boolean;
  positionHistory: string[];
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
  if (!/^[a-h][1-8]$/.test(action.from) || !/^[a-h][1-8]$/.test(action.to)) {
    throw new Error("That is not a legal chess move.");
  }
  const players = Array.isArray(stateInput.players) ? stateInput.players as Array<Record<string, unknown>> : [];
  const chess = new Chess(String(stateInput.fen || ""));
  const color = chess.turn();
  const currentPosition = positionKey(chess.fen());
  const positionHistory = Array.isArray(stateInput.positionHistory)
    ? stateInput.positionHistory.filter((value: unknown): value is string => typeof value === "string").slice()
    : [];
  if (positionHistory[positionHistory.length - 1] !== currentPosition) positionHistory.push(currentPosition);
  const currentPlayer = players.find(player => player.color === (color === "w" ? "white" : "black"));
  if (!currentPlayer || currentPlayer.userId !== actorUserId) throw new Error("It is not your turn.");

  const validPromotion = action.promotion === "q" || action.promotion === "r"
    || action.promotion === "b" || action.promotion === "n";
  if (action.promotion !== undefined && !validPromotion) {
    throw new Error("Choose a valid promotion piece.");
  }
  const candidate = chess.moves({ square: action.from as Square, verbose: true })
    .find((available: { to: string; flags: string }) => available.to === action.to);
  if (!candidate) throw new Error("That is not a legal chess move.");
  if (candidate.flags.includes("p") && !validPromotion) {
    throw new Error("Choose a promotion piece.");
  }

  let move;
  try {
    move = chess.move({
      from: action.from as Square,
      to: action.to as Square,
      ...(validPromotion ? { promotion: action.promotion as "q" | "r" | "b" | "n" } : {}),
    });
  } catch {
    throw new Error("That is not a legal chess move.");
  }
  if (!move) throw new Error("That is not a legal chess move.");

  const nextPosition = positionKey(chess.fen());
  positionHistory.push(nextPosition);
  const threefoldRepetition = positionHistory.filter(value => value === nextPosition).length >= 3;
  const checkmate = chess.isCheckmate();
  const isOver = chess.isGameOver() || threefoldRepetition;
  return {
    game: "chess",
    status: isOver ? "completed" : "active",
    fen: chess.fen(),
    turn: chess.turn(),
    winnerUserId: checkmate ? actorUserId : null,
    draw: isOver && !checkmate,
    positionHistory,
    players,
  };
}
