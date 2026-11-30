import { createExclusiveLiveAudioSubscriptionController } from "./exclusiveLiveAudioSubscription.mjs";
import { createLiveKitSubscriptionConfirmation } from "./liveKitSubscriptionConfirmation.mjs";

/**
 * Creates the event-confirmed exclusive audio controller for one LiveKit Room.
 * The caller remains responsible for selecting the correct original or
 * translated RemoteTrackPublication and for disposing this controller when
 * the room connection is replaced or closed.
 */
export function createLiveKitExclusiveAudioController(room, options = {}) {
  const confirmation = createLiveKitSubscriptionConfirmation(room, options);
  const controller = createExclusiveLiveAudioSubscriptionController(confirmation);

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
    dispose() {
      confirmation.dispose();
    },
  };
}
