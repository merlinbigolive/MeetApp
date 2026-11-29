export function isValidIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
    && year >= 1900;
}

export function countryCodeToFlag(value) {
  if (typeof value !== "string" || !/^[A-Za-z]{2}$/.test(value)) return "🌐";
  return String.fromCodePoint(...value.toUpperCase().split("").map(letter => 127397 + letter.charCodeAt(0)));
}

export function normalizeMarqueeMessage(value) {
  if (typeof value !== "string") return null;
  const message = value.trim();
  if (message.length < 1 || message.length > 240 || /[\u0000-\u001F\u007F]/.test(message)) return null;
  return message;
}

export function isValidTimeZone(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 80) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
