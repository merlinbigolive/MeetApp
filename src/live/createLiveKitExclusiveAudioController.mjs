import { createExclusiveLiveAudioSubscriptionController } from "./exclusiveLiveAudioSubscription.mjs";
import { createLiveKitSubscriptionConfirmation } from "./liveKitSubscriptionConfirmation.mjs";

/**
 * Creates a fail-closed, event-confirmed controller scoped to exactly one
 * viewer Room instance. The room owner must dispose this controller before
 * replacing or leaving the Room.
 *
 * A disposed controller rejects all later selections. Its event adapter has
 * already removed its listeners, so late events from the retired Room cannot
 * be observed by a controller created for a replacement Room.
 */
export function createLiveKitExclusiveAudioController(room, options = {}) {
  const confirmation = createLiveKitSubscriptionConfirmation(room, options);
  let disposed = false;

  const controller = createExclusiveLiveAudioSubscriptionController(confirmation, {
    onFault(error) {
      // Disposing a room intentionally rejects pending confirmations. That is
      // teardown, not a live-room fault that should trigger another reconnect.
      if (!disposed) options.onFault?.(error);
    },
  });

  return {
    select(publication) {
      if (disposed) {
        return Promise.reject(new Error("LiveKit audio controller is disposed"));
      }
      return controller.select(publication);
    },
    getActiveTrackSid() {
      return controller.getActiveTrackSid();
    },
    getDesiredTrackSid() {
      return controller.getDesiredTrackSid();
    },
    isFaulted() {
      return controller.isFaulted();
    },
    getFaultError() {
      return controller.getFaultError();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      confirmation.dispose();
    },
  };
}
