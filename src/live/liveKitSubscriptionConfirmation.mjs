import { RoomEvent } from "livekit-client";

/**
 * Bridges LiveKit Room events to the confirmation callbacks required by
 * createExclusiveLiveAudioSubscriptionController().
 *
 * Register this adapter once per connected Room instance. Dispose it when the
 * room is replaced or the viewer leaves.
 */
export function createLiveKitSubscriptionConfirmation(room, options = {}) {
  const timeoutMs = options.timeoutMs ?? 10000;
  if (!room || typeof room.on !== "function" || typeof room.off !== "function") {
    throw new TypeError("A LiveKit Room with on/off event methods is required");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new TypeError("timeoutMs must be a positive finite number");
  }

  let disposed = false;
  const pending = new Set();

  function waitForTrackEvent(trackSid, mode) {
    if (disposed) return Promise.reject(new Error("LiveKit confirmation adapter is disposed"));
    if (typeof trackSid !== "string" || trackSid.trim().length === 0) {
      return Promise.reject(new TypeError("trackSid must be a non-empty string"));
    }

    return new Promise((resolve, reject) => {
      let settled = false;
      let timer;

      const cleanup = () => {
        clearTimeout(timer);
        room.off(RoomEvent.TrackSubscribed, onSubscribed);
        room.off(RoomEvent.TrackUnsubscribed, onUnsubscribed);
        room.off(RoomEvent.TrackSubscriptionFailed, onSubscriptionFailed);
        room.off(RoomEvent.TrackUnpublished, onUnpublished);
        room.off(RoomEvent.Disconnected, onDisconnected);
        pending.delete(cancel);
      };

      const finish = (error) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) reject(error);
        else resolve();
      };

      const onSubscribed = (_track, publication) => {
        if (mode === "subscribe" && publication?.trackSid === trackSid) finish();
      };
      const onUnsubscribed = (_track, publication) => {
        if (mode === "unsubscribe" && publication?.trackSid === trackSid) finish();
      };
      const onSubscriptionFailed = (failedTrackSid) => {
        if (mode === "subscribe" && failedTrackSid === trackSid) {
          finish(new Error(`LiveKit subscription failed for track ${trackSid}`));
        }
      };
      const onUnpublished = (publication) => {
        if (publication?.trackSid !== trackSid) return;
        if (mode === "unsubscribe") finish();
        else finish(new Error(`LiveKit track ${trackSid} was unpublished before subscription`));
      };
      const onDisconnected = () => {
        finish(new Error("LiveKit room disconnected before audio switching completed"));
      };
      const cancel = () => finish(new Error("LiveKit confirmation adapter was disposed"));

      room.on(RoomEvent.TrackSubscribed, onSubscribed);
      room.on(RoomEvent.TrackUnsubscribed, onUnsubscribed);
      room.on(RoomEvent.TrackSubscriptionFailed, onSubscriptionFailed);
      room.on(RoomEvent.TrackUnpublished, onUnpublished);
      room.on(RoomEvent.Disconnected, onDisconnected);
      pending.add(cancel);

      timer = setTimeout(() => {
        finish(new Error(`Timed out waiting for LiveKit track ${trackSid} to ${mode}`));
      }, timeoutMs);
    });
  }

  return {
    waitForSubscribed(trackSid) {
      return waitForTrackEvent(trackSid, "subscribe");
    },
    waitForUnsubscribed(trackSid) {
      return waitForTrackEvent(trackSid, "unsubscribe");
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const cancel of [...pending]) cancel();
    },
  };
}
