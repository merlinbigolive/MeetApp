/**
 * LiveKit-confirmed exclusive viewer audio switching.
 *
 * LiveKit RemoteTrackPublication.setSubscribed() returns void: it sends a
 * subscription request but does not await the SFU/media transition. Therefore
 * callers must provide event-backed confirmation promises before the next
 * publication is enabled.
 *
 * The wait callbacks must register their event listener immediately when
 * called and reject on timeout, disconnect, publication removal, or failure.
 */

/** @typedef {{ trackSid: string, setSubscribed: (subscribed: boolean) => void }} AudioPublication */

/**
 * @param {AudioPublication | null} publication
 */
function validatePublication(publication) {
  if (publication === null) return;
  if (
    !publication ||
    typeof publication.trackSid !== "string" ||
    publication.trackSid.trim().length === 0 ||
    typeof publication.setSubscribed !== "function"
  ) {
    throw new TypeError("Audio publication must have a non-empty trackSid and setSubscribed function");
  }
}

/**
 * @param {{ waitForSubscribed: (trackSid: string) => Promise<unknown>,
 *           waitForUnsubscribed: (trackSid: string) => Promise<unknown> }} confirmation
 */
export function createExclusiveLiveAudioSubscriptionController(confirmation) {
  if (
    !confirmation ||
    typeof confirmation.waitForSubscribed !== "function" ||
    typeof confirmation.waitForUnsubscribed !== "function"
  ) {
    throw new TypeError("Event-backed subscribed and unsubscribed confirmation callbacks are required");
  }

  /** @type {AudioPublication | null} */
  let activePublication = null;
  /** @type {AudioPublication | null} */
  let desiredPublication = null;
  let queue = Promise.resolve();

  async function reconcile() {
    while (activePublication?.trackSid !== desiredPublication?.trackSid) {
      if (activePublication) {
        const previous = activePublication;
        const confirmationPromise = confirmation.waitForUnsubscribed(previous.trackSid);
        previous.setSubscribed(false);
        await confirmationPromise;
        activePublication = null;
      }

      const next = desiredPublication;
      if (next) {
        const confirmationPromise = confirmation.waitForSubscribed(next.trackSid);
        next.setSubscribed(true);
        await confirmationPromise;
        activePublication = next;
      }
    }
  }

  return {
    /**
     * Select exactly one publication, or null for no audio.
     * @param {AudioPublication | null} publication
     */
    select(publication) {
      validatePublication(publication);
      desiredPublication = publication;

      const operation = queue.then(reconcile, reconcile);
      queue = operation.catch(() => undefined);
      return operation;
    },

    getActiveTrackSid() {
      return activePublication?.trackSid ?? null;
    },

    getDesiredTrackSid() {
      return desiredPublication?.trackSid ?? null;
    },
  };
}
