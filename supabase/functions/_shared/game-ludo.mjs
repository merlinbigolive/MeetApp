export const LUDO_PLAYER_COUNT = 4;
export const LUDO_TOKEN_COUNT = 4;
export const LUDO_TRACK_LENGTH = 52;
export const LUDO_FINISH_PROGRESS = 57;
const START_OFFSETS = [0, 13, 26, 39];
const SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export function createLudoState(players) {
  if (!Array.isArray(players) || players.length !== LUDO_PLAYER_COUNT) {
    throw new Error("Ludo requires exactly four players.");
  }
  return {
    game: "ludo",
    status: "active",
    turn: 0,
    dice: null,
    consecutiveSixes: 0,
    winnerUserId: null,
    players: players.map((player, seat) => ({
      userId: player.userId,
      username: player.username,
      color: ["red", "yellow", "green", "blue"][seat],
      tokens: [-1, -1, -1, -1],
    })),
  };
}

export function getLudoLegalMoves(state, dice = state?.dice) {
  if (!state || !Number.isInteger(dice) || dice < 1 || dice > 6) return [];
  const player = state.players?.[state.turn];
  if (!player) return [];
  return player.tokens.flatMap((progress, tokenIndex) => {
    if (progress === -1) return dice === 6 ? [tokenIndex] : [];
    return progress + dice <= LUDO_FINISH_PROGRESS ? [tokenIndex] : [];
  });
}

function nextTurn(state) {
  state.turn = (state.turn + 1) % LUDO_PLAYER_COUNT;
  state.consecutiveSixes = 0;
}

function secureDiceRoll(randomUint32) {
  const range = 0x100000000;
  const limit = range - (range % 6);
  let value;
  do { value = randomUint32() >>> 0; } while (value >= limit);
  return (value % 6) + 1;
}

export function applyLudoAction(inputState, actorUserId, action, randomUint32 = () => crypto.getRandomValues(new Uint32Array(1))[0]) {
  const state = structuredClone(inputState);
  if (!state || state.game !== "ludo" || state.status !== "active" || state.winnerUserId) {
    throw new Error("This Ludo game is not active.");
  }
  const player = state.players[state.turn];
  if (!player || player.userId !== actorUserId) throw new Error("It is not your turn.");

  if (action?.type === "roll") {
    if (state.dice !== null) throw new Error("Move a token before rolling again.");
    const dice = secureDiceRoll(randomUint32);
    state.dice = dice;
    state.consecutiveSixes = dice === 6 ? state.consecutiveSixes + 1 : 0;
    if (state.consecutiveSixes >= 3) {
      state.dice = null;
      nextTurn(state);
      return { state, result: { dice, skipped: true, legalMoves: [] } };
    }
    const legalMoves = getLudoLegalMoves(state, dice);
    if (legalMoves.length === 0) {
      state.dice = null;
      if (dice !== 6) nextTurn(state);
      return { state, result: { dice, skipped: true, legalMoves: [] } };
    }
    return { state, result: { dice, skipped: false, legalMoves } };
  }

  if (action?.type !== "move" || !Number.isInteger(action.tokenIndex) || action.tokenIndex < 0 || action.tokenIndex >= LUDO_TOKEN_COUNT) {
    throw new Error("Invalid Ludo action.");
  }
  if (!Number.isInteger(state.dice) || state.dice < 1 || state.dice > 6) {
    throw new Error("Roll the dice before moving.");
  }
  const tokenIndex = action.tokenIndex;
  const current = player.tokens[tokenIndex];
  const dice = state.dice;
  if (!getLudoLegalMoves(state, dice).includes(tokenIndex)) throw new Error("That token cannot move with this dice roll.");

  const nextProgress = current === -1 ? 0 : current + dice;
  player.tokens[tokenIndex] = nextProgress;
  let captured = false;
  if (nextProgress >= 0 && nextProgress < LUDO_TRACK_LENGTH) {
    const globalSquare = (START_OFFSETS[state.turn] + nextProgress) % LUDO_TRACK_LENGTH;
    if (!SAFE_SQUARES.has(globalSquare)) {
      for (let seat = 0; seat < state.players.length; seat += 1) {
        if (seat === state.turn) continue;
        for (let index = 0; index < state.players[seat].tokens.length; index += 1) {
          const opponentProgress = state.players[seat].tokens[index];
          if (opponentProgress >= 0 && opponentProgress < LUDO_TRACK_LENGTH
            && (START_OFFSETS[seat] + opponentProgress) % LUDO_TRACK_LENGTH === globalSquare) {
            state.players[seat].tokens[index] = -1;
            captured = true;
          }
        }
      }
    }
  }

  const won = player.tokens.every(progress => progress === LUDO_FINISH_PROGRESS);
  state.winnerUserId = won ? actorUserId : null;
  state.status = won ? "completed" : "active";
  state.dice = null;
  if (!won && dice !== 6 && !captured) nextTurn(state);
  else if (!won && dice !== 6) state.consecutiveSixes = 0;
  return { state, result: { captured, won, nextTurnUserId: state.players[state.turn]?.userId || null } };
}
