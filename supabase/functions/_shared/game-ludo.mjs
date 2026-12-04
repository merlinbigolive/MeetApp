export const LUDO_PLAYER_COUNT = 4;
export const LUDO_TOKEN_COUNT = 4;
export const LUDO_TRACK_LENGTH = 52;
export const LUDO_FINISH_PROGRESS = 57;
const START_OFFSETS = [0, 13, 26, 39];
const SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export function createLudoState(players) {
  if (!Array.isArray(players) || players.length !== LUDO_PLAYER_COUNT
    || players.some(player => typeof player?.userId !== "string" || !player.userId.trim())
    || new Set(players.map(player => player.userId)).size !== LUDO_PLAYER_COUNT) {
    throw new Error("Ludo requires exactly four distinct players.");
  }
  return {
    game: "ludo",
    status: "active",
    turn: 0,
    dice: null,
    consecutiveSixes: 0,
    legalMoves: [],
    winnerUserId: null,
    players: players.map((player, seat) => ({
      userId: player.userId,
      username: player.username,
      color: ["red", "yellow", "green", "blue"][seat],
      tokens: [-1, -1, -1, -1],
    })),
  };
}

function globalSquareFor(seat, progress) {
  return (START_OFFSETS[seat] + progress) % LUDO_TRACK_LENGTH;
}

function tokensOnSquare(state, globalSquare) {
  const occupants = [];
  for (let seat = 0; seat < (state.players || []).length; seat += 1) {
    const tokens = state.players[seat]?.tokens || [];
    for (let tokenIndex = 0; tokenIndex < tokens.length; tokenIndex += 1) {
      const progress = tokens[tokenIndex];
      if (progress >= 0 && progress < LUDO_TRACK_LENGTH
        && globalSquareFor(seat, progress) === globalSquare) {
        occupants.push({ seat, tokenIndex });
      }
    }
  }
  return occupants;
}

function canMoveToken(state, seat, tokenIndex, progress, dice) {
  const nextProgress = progress === -1 ? 0 : progress + dice;
  if (nextProgress > LUDO_FINISH_PROGRESS) return false;

  // A blockade is two tokens of the same colour on one track square.
  // No token may pass through or land on it. A pair may be broken by moving
  // one of its own tokens away, but a third token cannot join the pair.
  const firstTrackStep = progress === -1 ? 0 : progress + 1;
  const lastTrackStep = Math.min(nextProgress, LUDO_TRACK_LENGTH - 1);
  for (let step = firstTrackStep; step <= lastTrackStep; step += 1) {
    const square = globalSquareFor(seat, step);
    const occupants = tokensOnSquare(state, square)
      .filter(item => item.seat !== seat || item.tokenIndex !== tokenIndex);
    const counts = new Map();
    for (const occupant of occupants) counts.set(occupant.seat, (counts.get(occupant.seat) || 0) + 1);
    if ([...counts.values()].some(count => count >= 2)) return false;
  }
  return true;
}

export function getLudoLegalMoves(state, dice = state?.dice) {
  if (!state || !Number.isInteger(dice) || dice < 1 || dice > 6
    || !Array.isArray(state.players) || state.players.length !== LUDO_PLAYER_COUNT
    || !Number.isInteger(state.turn) || state.turn < 0 || state.turn >= LUDO_PLAYER_COUNT) return [];
  const player = state.players[state.turn];
  if (!player || !Array.isArray(player.tokens) || player.tokens.length !== LUDO_TOKEN_COUNT) return [];
  return player.tokens.flatMap((progress, tokenIndex) => {
    if (!Number.isInteger(progress) || progress < -1 || progress > LUDO_FINISH_PROGRESS) return [];
    if (progress === -1 && dice !== 6) return [];
    return canMoveToken(state, state.turn, tokenIndex, progress, dice) ? [tokenIndex] : [];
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
  if (!Array.isArray(state.players) || state.players.length !== LUDO_PLAYER_COUNT
    || !Number.isInteger(state.turn) || state.turn < 0 || state.turn >= LUDO_PLAYER_COUNT
    || state.players.some(candidate => !candidate || typeof candidate.userId !== "string"
      || !Array.isArray(candidate.tokens) || candidate.tokens.length !== LUDO_TOKEN_COUNT
      || candidate.tokens.some(progress => !Number.isInteger(progress)
        || progress < -1 || progress > LUDO_FINISH_PROGRESS))
    || new Set(state.players.map(candidate => candidate.userId)).size !== LUDO_PLAYER_COUNT) {
    throw new Error("Invalid Ludo game state.");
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
      state.legalMoves = [];
      nextTurn(state);
      return { state, result: { dice, skipped: true, legalMoves: [] } };
    }
    const legalMoves = getLudoLegalMoves(state, dice);
    if (legalMoves.length === 0) {
      state.dice = null;
      state.legalMoves = [];
      if (dice !== 6) nextTurn(state);
      return { state, result: { dice, skipped: true, legalMoves: [] } };
    }
    state.legalMoves = [...legalMoves];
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
  state.legalMoves = [];
  let captured = false;
  if (nextProgress >= 0 && nextProgress < LUDO_TRACK_LENGTH) {
    const globalSquare = globalSquareFor(state.turn, nextProgress);
    if (!SAFE_SQUARES.has(globalSquare)) {
      const opponents = tokensOnSquare(state, globalSquare)
        .filter(occupant => occupant.seat !== state.turn);
      if (opponents.length > 1) {
        throw new Error("Invalid Ludo position: multiple opponents occupy one unsafe square.");
      }
      if (opponents.length === 1) {
        const opponent = opponents[0];
        state.players[opponent.seat].tokens[opponent.tokenIndex] = -1;
        captured = true;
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
