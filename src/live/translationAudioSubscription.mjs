/**
 * Serializes viewer audio publication changes so original and translated audio
 * are never intentionally subscribed at the same time.
 *
 * Pass LiveKit RemoteTrackPublication objects. The controller deliberately
 * does not decide which language/voice is preferred; callers choose the
 * publication and pass null to return to silence while switching.
 */

/** @typedef {{ sid: string, setSubscribed: (subscribed: boolean) => Promise<unknown> | unknown }} AudioPublication */

/**
 * @param {AudioPublication | null} publication
 */
function validatePublication(publication) {
  if (publication === null) return;
  if (
    !publication ||
    typeof publication.sid !== "string" ||
    publication.sid.trim().length === 0 ||
    typeof publication.setSubscribed !== "function"
  ) {
    throw new TypeError("Audio publication must have a non-empty sid and setSubscribed function");
  }
}

function publicationId(publication) {
  return publication?.sid ?? null;
}

/**
 * Creates a single-viewer audio subscription controller.
 *
 * Each selection is serialized. The currently active publication is
 * unsubscribed and awaited before the next publication is subscribed.
 * Rapid selections are coalesced to the latest requested publication.
 */
export function createExclusiveAudioSubscriptionController() {
  /** @type {AudioPublication | null} */
  let activePublication = null;
  /** @type {AudioPublication | null} */
  let desiredPublication = null;
  let queue = Promise.resolve();

  async function reconcile() {
    while (publicationId(activePublication) !== publicationId(desiredPublication)) {
      if (activePublication) {
        const previous = activePublication;
        await previous.setSubscribed(false);
        activePublication = null;
      }

      const next = desiredPublication;
      if (next) {
        await next.setSubscribed(true);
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
      // Keep the queue usable after a failed SDK operation; return the
      // original rejection to the caller so the UI can show an error.
      queue = operation.catch(() => undefined);
      return operation;
    },

    getActivePublicationId() {
      return publicationId(activePublication);
    },

    getDesiredPublicationId() {
      return publicationId(desiredPublication);
    },
  };
}
