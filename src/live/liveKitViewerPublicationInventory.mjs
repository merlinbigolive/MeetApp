import { RoomEvent, Track } from "livekit-client";

const noop = () => {};

/**
 * Inventories the camera and audio publications in one viewer Room.
 *
 * Use only with a viewer Room configured for autoSubscribe: false. Camera
 * publications are explicitly subscribed; audio publications are surfaced to
 * the caller so its exclusive-audio controller can select exactly one.
 * Create a fresh inventory for every Room and dispose it before replacement.
 */
export function createLiveKitViewerPublicationInventory(room, options = {}) {
  if (!room || typeof room.on !== "function" || typeof room.off !== "function") {
    throw new TypeError("A LiveKit Room with on/off event methods is required");
  }

  const onCameraPublication = options.onCameraPublication ?? noop;
  const onCameraPublicationRemoved = options.onCameraPublicationRemoved ?? noop;
  const onCameraSubscriptionError = options.onCameraSubscriptionError ?? noop;
  const onAudioPublication = options.onAudioPublication ?? noop;
  const onAudioPublicationRemoved = options.onAudioPublicationRemoved ?? noop;
  const onAudioSubscriptionFailed = options.onAudioSubscriptionFailed ?? noop;
  const translationPrefix = options.translationPrefix ?? "meei-translation-";

  for (const [name, callback] of Object.entries({
    onCameraPublication,
    onCameraPublicationRemoved,
    onCameraSubscriptionError,
    onAudioPublication,
    onAudioPublicationRemoved,
    onAudioSubscriptionFailed,
  })) {
    if (typeof callback !== "function") {
      throw new TypeError(`${name} must be a function`);
    }
  }
  if (typeof translationPrefix !== "string" || translationPrefix.length === 0) {
    throw new TypeError("translationPrefix must be a non-empty string");
  }

  let disposed = false;
  const records = new Map();

  function notify(callback, ...args) {
    try {
      callback(...args);
    } catch {
      // Consumer callbacks must not break LiveKit's event emitter.
    }
  }

  function removePublication(trackSid, participant) {
    const record = records.get(trackSid);
    if (!record) return;
    if (participant && record.participant !== participant) return;
    records.delete(trackSid);
    if (record.type === "camera") {
      notify(onCameraPublicationRemoved, record.publication, record.participant);
    } else {
      notify(onAudioPublicationRemoved, record.publication, record.participant);
    }
  }

  function addPublication(publication, participant) {
    if (disposed || !publication || typeof publication.trackSid !== "string") return;
    if (!publication.trackSid || records.has(publication.trackSid)) return;

    if (
      publication.kind === Track.Kind.Video &&
      publication.source === Track.Source.Camera
    ) {
      const record = { type: "camera", publication, participant };
      records.set(publication.trackSid, record);
      try {
        if (publication.isSubscribed !== true) {
          if (typeof publication.setSubscribed !== "function") {
            throw new TypeError("Camera publication does not expose setSubscribed()");
          }
          publication.setSubscribed(true);
        }
        notify(onCameraPublication, publication, participant);
      } catch (error) {
        notify(onCameraSubscriptionError, error, publication, participant);
      }
      return;
    }

    const isOriginalAudio =
      publication.kind === Track.Kind.Audio &&
      publication.source === Track.Source.Microphone;
    const isTranslationAudio =
      publication.kind === Track.Kind.Audio &&
      typeof publication.name === "string" &&
      publication.name.startsWith(translationPrefix);

    if (isOriginalAudio || isTranslationAudio) {
      records.set(publication.trackSid, {
        type: "audio",
        publication,
        participant,
      });
      notify(onAudioPublication, publication, participant, {
        type: isTranslationAudio ? "translation" : "original",
      });
    }
  }

  function scanParticipant(participant) {
    if (disposed || !participant?.trackPublications) return;
    const publications = participant.trackPublications;
    const values = typeof publications.values === "function"
      ? publications.values()
      : [];
    for (const publication of values) addPublication(publication, participant);
  }

  function scanExistingParticipants() {
    const participants = room.remoteParticipants;
    if (!participants || typeof participants.values !== "function") return;
    for (const participant of participants.values()) scanParticipant(participant);
  }

  const onTrackPublished = (publication, participant) => {
    addPublication(publication, participant);
  };
  const onTrackUnpublished = (publication, participant) => {
    if (publication?.trackSid) removePublication(publication.trackSid, participant);
  };
  const onParticipantConnected = (participant) => scanParticipant(participant);
  const onParticipantDisconnected = (participant) => {
    for (const [trackSid, record] of [...records]) {
      if (record.participant === participant) removePublication(trackSid, participant);
    }
  };
  const onTrackSubscriptionFailed = (trackSid, participant) => {
    const record = records.get(trackSid);
    if (!record || (participant && record.participant !== participant)) return;
    if (record.type === "camera") {
      notify(
        onCameraSubscriptionError,
        new Error(`LiveKit camera subscription failed for track ${trackSid}`),
        record.publication,
        record.participant,
      );
    } else {
      notify(onAudioSubscriptionFailed, trackSid, record.publication, record.participant);
    }
  };

  room.on(RoomEvent.TrackPublished, onTrackPublished);
  room.on(RoomEvent.TrackUnpublished, onTrackUnpublished);
  room.on(RoomEvent.ParticipantConnected, onParticipantConnected);
  room.on(RoomEvent.ParticipantDisconnected, onParticipantDisconnected);
  room.on(RoomEvent.TrackSubscriptionFailed, onTrackSubscriptionFailed);

  // Register event listeners before scanning so publications added during the
  // initial inventory pass cannot be missed.
  scanExistingParticipants();

  return {
    getCameraPublications() {
      return [...records.values()]
        .filter((record) => record.type === "camera")
        .map((record) => record.publication);
    },
    getAudioPublications() {
      return [...records.values()]
        .filter((record) => record.type === "audio")
        .map((record) => record.publication);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      room.off(RoomEvent.TrackPublished, onTrackPublished);
      room.off(RoomEvent.TrackUnpublished, onTrackUnpublished);
      room.off(RoomEvent.ParticipantConnected, onParticipantConnected);
      room.off(RoomEvent.ParticipantDisconnected, onParticipantDisconnected);
      room.off(RoomEvent.TrackSubscriptionFailed, onTrackSubscriptionFailed);
      records.clear();
    },
  };
}
