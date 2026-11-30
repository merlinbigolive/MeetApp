/**
 * LiveKit-confirmed exclusive viewer audio switching.
 *
 * setSubscribed() only requests an SFU transition. A missing or failed
 * confirmation leaves the real media state unknown, so this controller
 * fails closed and refuses all later selections. The room owner must retire
 * the entire Room and create a fresh one before allowing another selection.
 */

/** @typedef {{ trackSid: string, setSubscribed: (subscribed: boolean) => void }} AudioPublication */

/** @param {AudioPublication | null} publication */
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
 * @param {{ onFault?: (error: Error) => void }} options
 */
export function createExclusiveLiveAudioSubscriptionController(confirmation, options = {}) {
  if (
    !confirmation ||
    typeof confirmation.waitForSubscribed !== "function" ||
    typeof confirmation.waitForUnsubscribed !== "function"
  ) {
    throw new TypeError("Event-backed subscribed and unsubscribed confirmation callbacks are required");
  }
  if (options.onFault !== undefined && typeof options.onFault !== "function") {
    throw new TypeError("onFault must be a function when provided");
  }

  /** @type {AudioPublication | null} */
  let activePublication = null;
  /** @type {AudioPublication | null} */
  let desiredPublication = null;
  /** @type {Error | null} */
  let faultError = null;
  let queue = Promise.resolve();

  function enterFault(error) {
    if (faultError) return faultError;
    faultError = error instanceof Error ? error : new Error(String(error));
    try {
      options.onFault?.(faultError);
    } catch {
      // Fault notification must never hide the original media-state failure.
    }
    return faultError;
  }

  async function requestAndConfirm(publication, subscribed, waitForConfirmation) {
    const confirmationPromise = waitForConfirmation(publication.trackSid);
    try {
      publication.setSubscribed(subscribed);
    } catch (error) {
      // Keep a rejection handler attached if the room owner's onFault handler
      // disconnects the Room and causes the pending event wait to reject.
      confirmationPromise.catch(() => undefined);
      throw error;
    }
    await confirmationPromise;
  }

  async function reconcile() {
    while (activePublication?.trackSid !== desiredPublication?.trackSid) {
      if (activePublication) {
        const previous = activePublication;
        await requestAndConfirm(
          previous,
          false,
          confirmation.waitForUnsubscribed.bind(confirmation)
        );
        activePublication = null;
      }

      const next = desiredPublication;
      if (next) {
        await requestAndConfirm(
          next,
          true,
          confirmation.waitForSubscribed.bind(confirmation)
        );
        activePublication = next;
      }
    }
  }

  return {
    /**
     * Select exactly one publication, or null for silence.
     * After any failed/unknown SFU transition this controller is permanently
     * faulted. Retire its Room; never reset and reuse it.
     * @param {AudioPublication | null} publication
     */
    select(publication) {
      validatePublication(publication);
      if (faultError) return Promise.reject(faultError);

      desiredPublication = publication;
      const operation = queue.then(reconcile, reconcile);
      const guarded = operation.catch((error) => {
        throw enterFault(error);
      });
      queue = guarded.catch(() => undefined);
      return guarded;
    },

    getActiveTrackSid() {
      return activePublication?.trackSid ?? null;
    },

    getDesiredTrackSid() {
      return desiredPublication?.trackSid ?? null;
    },

    isFaulted() {
      return faultError !== null;
    },

    getFaultError() {
      return faultError;
    },
  };
}
