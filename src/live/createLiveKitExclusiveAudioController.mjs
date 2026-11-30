import { createExclusiveLiveAudioSubscriptionController } from "./exclusiveLiveAudioSubscription.mjs";
import { createLiveKitSubscriptionConfirmation } from "./liveKitSubscriptionConfirmation.mjs";

/**
 * Creates a fail-closed, event-confirmed controller for one viewer Room.
 * onFault is the room owner's signal to retire this entire Room and reconnect.
 * The factory deliberately does not disconnect a Room itself: ownership and
 * teardown belong to the LiveKitRoom component that created it.
 */
export function createLiveKitExclusiveAudioController(room, options = {}) {
  const confirmation = createLiveKitSubscriptionConfirmation(room, options);
  const controller = createExclusiveLiveAudioSubscriptionController(confirmation, {
    onFault: options.onFault,
  });

  return {
    select(publication) {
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
      confirmation.dispose();
    },
  };
}
