import test from "node:test";
import assert from "node:assert/strict";
import {
  countryCodeToFlag,
  isValidMonthDay,
  isValidTimeZone,
  normalizeMarqueeMessage,
} from "../supabase/functions/_shared/game-marquee.mjs";

test("birthday month/day accepts real calendar dates without storing a birth year", () => {
  assert.equal(isValidMonthDay("02-29"), true);
  assert.equal(isValidMonthDay("02-30"), false);
  assert.equal(isValidMonthDay("13-01"), false);
  assert.equal(isValidMonthDay("00-10"), false);
  assert.equal(isValidMonthDay("1-01"), false);
});

test("country flags are generated only from two-letter ISO codes", () => {
  assert.equal(countryCodeToFlag("IN"), "🇮🇳");
  assert.equal(countryCodeToFlag("us"), "🇺🇸");
  assert.equal(countryCodeToFlag("IND"), "🌐");
  assert.equal(countryCodeToFlag(null), "🌐");
});

test("admin announcements are trimmed plain text with a 240 character limit", () => {
  assert.equal(normalizeMarqueeMessage("  Hello MEEi  "), "Hello MEEi");
  assert.equal(normalizeMarqueeMessage(""), null);
  assert.equal(normalizeMarqueeMessage("x".repeat(241)), null);
  assert.equal(normalizeMarqueeMessage("hello\nworld"), null);
  assert.equal(normalizeMarqueeMessage("<b>hello</b>"), "<b>hello</b>");
});

test("time zone names are validated using the runtime IANA database", () => {
  assert.equal(isValidTimeZone("Asia/Kolkata"), true);
  assert.equal(isValidTimeZone("UTC"), true);
  assert.equal(isValidTimeZone("Not/A_Real_Zone"), false);
  assert.equal(isValidTimeZone(""), false);
});
