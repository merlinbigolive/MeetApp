export const GAME_CHAT_EMOJIS = Object.freeze(["😁", "😍", "🥳", "🤪", "😡", "🤬", "🧐", "👋"]);

const UNSUPPORTED_EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}]|[#*0-9]\uFE0F?\u20E3/u;

export function containsUnsupportedGameEmoji(value) {
  if (typeof value !== "string") return false;
  const withoutAllowed = GAME_CHAT_EMOJIS.reduce(
    (text, emoji) => text.split(emoji).join(""),
    value,
  );
  return UNSUPPORTED_EMOJI.test(withoutAllowed);
}
