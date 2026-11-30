/**
 * Normalize only the LiveKit webhook fields required for trusted presence analytics.
 * The caller must verify the signed raw body with WebhookReceiver before using this.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PRESENCE_EVENTS = new Set([
  "participant_joined",
  "participant_left",
  "participant_connection_aborted",
  "room_finished",
]);

export function normalizeLiveKitWebhookEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    throw new TypeError("Webhook event must be an object");
  }
  if (typeof event.id !== "string" || !UUID.test(event.id)) {
    throw new TypeError("Webhook event id must be a UUID");
  }
  if (typeof event.event !== "string" || !event.event.trim()) {
    throw new TypeError("Webhook event name is required");
  }
  const createdAt = Number(event.createdAt);
  if (!Number.isSafeInteger(createdAt) || createdAt <= 0) {
    throw new TypeError("Webhook createdAt must be a positive Unix timestamp");
  }

  if (!PRESENCE_EVENTS.has(event.event)) {
    return { eventId: event.id, eventName: event.event, ignored: true };
  }

  const roomName = event.room?.name;
  if (typeof roomName !== "string" || !roomName.trim() || roomName.length > 255) {
    throw new TypeError("Webhook room name is invalid");
  }

  if (event.event === "room_finished") {
    return {
      eventId: event.id,
      eventName: event.event,
      createdAt,
      roomName,
      participantIdentity: null,
      participantSid: null,
      ignored: false,
    };
  }

  const participant = event.participant;
  if (!participant || typeof participant !== "object" ||
      typeof participant.identity !== "string" || !UUID.test(participant.identity) ||
      typeof participant.sid !== "string" || !participant.sid.trim() ||
      participant.sid.length > 128) {
    // Service participants and non-account identities are deliberately excluded.
    return { eventId: event.id, eventName: event.event, ignored: true };
  }

  return {
    eventId: event.id,
    eventName: event.event,
    createdAt,
    roomName,
    participantIdentity: participant.identity,
    participantSid: participant.sid,
    ignored: false,
  };
}
