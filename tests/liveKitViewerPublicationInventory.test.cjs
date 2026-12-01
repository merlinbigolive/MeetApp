const test = require('node:test');
const assert = require('node:assert/strict');
const { RoomEvent, Track } = require('livekit-client');

let createLiveKitViewerPublicationInventory;

test.before(async () => {
  ({ createLiveKitViewerPublicationInventory } = await import(
    '../src/live/liveKitViewerPublicationInventory.mjs'
  ));
});

class FakeRoom {
  listeners = new Map();
  remoteParticipants = new Map();

  on(event, callback) {
    const set = this.listeners.get(event) ?? new Set();
    set.add(callback);
    this.listeners.set(event, set);
  }
  off(event, callback) {
    this.listeners.get(event)?.delete(callback);
  }
  emit(event, ...args) {
    for (const callback of [...(this.listeners.get(event) ?? [])]) callback(...args);
  }
  listenerCount() {
    return [...this.listeners.values()].reduce((count, set) => count + set.size, 0);
  }
}

function publication(trackSid, kind, source, extra = {}) {
  const calls = [];
  return {
    trackSid,
    kind,
    source,
    name: extra.name,
    isSubscribed: false,
    calls,
    setSubscribed(value) { calls.push(value); },
  };
}

function participant(sid, publications = []) {
  return {
    sid,
    trackPublications: new Map(publications.map((pub) => [pub.trackSid, pub])),
  };
}

test('subscribes existing camera while surfacing original and translated audio without subscribing either', () => {
  const room = new FakeRoom();
  const camera = publication('TR_camera', Track.Kind.Video, Track.Source.Camera);
  const original = publication('TR_mic', Track.Kind.Audio, Track.Source.Microphone);
  const translated = publication('TR_hi_female', Track.Kind.Audio, Track.Source.Unknown, {
    name: 'meei-translation-hi-female',
  });
  const remote = participant('PA_creator', [camera, original, translated]);
  room.remoteParticipants.set(remote.sid, remote);

  const audio = [];
  const cameras = [];
  const inventory = createLiveKitViewerPublicationInventory(room, {
    onCameraPublication: (pub) => cameras.push(pub.trackSid),
    onAudioPublication: (pub, _participant, metadata) => audio.push([pub.trackSid, metadata.type]),
  });

  assert.deepEqual(camera.calls, [true]);
  assert.deepEqual(cameras, ['TR_camera']);
  assert.deepEqual(audio, [
    ['TR_mic', 'original'],
    ['TR_hi_female', 'translation'],
  ]);
  assert.deepEqual(inventory.getCameraPublications().map((pub) => pub.trackSid), ['TR_camera']);
  assert.deepEqual(inventory.getAudioPublications().map((pub) => pub.trackSid), ['TR_mic', 'TR_hi_female']);
  assert.deepEqual(original.calls, []);
  assert.deepEqual(translated.calls, []);
  inventory.dispose();
});

test('handles future participants and future publications without duplicate subscriptions', () => {
  const room = new FakeRoom();
  const calls = [];
  const inventory = createLiveKitViewerPublicationInventory(room, {
    onCameraPublication: (pub) => calls.push(pub.trackSid),
  });
  const remote = participant('PA_late');
  room.remoteParticipants.set(remote.sid, remote);
  room.emit(RoomEvent.ParticipantConnected, remote);

  const camera = publication('TR_future_camera', Track.Kind.Video, Track.Source.Camera);
  remote.trackPublications.set(camera.trackSid, camera);
  room.emit(RoomEvent.TrackPublished, camera, remote);
  room.emit(RoomEvent.TrackPublished, camera, remote);

  assert.deepEqual(camera.calls, [true]);
  assert.deepEqual(calls, ['TR_future_camera']);
  inventory.dispose();
});

test('removes unpublished tracks and all tracks when a participant leaves', () => {
  const room = new FakeRoom();
  const camera = publication('TR_camera', Track.Kind.Video, Track.Source.Camera);
  const original = publication('TR_mic', Track.Kind.Audio, Track.Source.Microphone);
  const remote = participant('PA_creator', [camera, original]);
  room.remoteParticipants.set(remote.sid, remote);
  const removed = [];
  const inventory = createLiveKitViewerPublicationInventory(room, {
    onCameraPublicationRemoved: (pub) => removed.push(pub.trackSid),
    onAudioPublicationRemoved: (pub) => removed.push(pub.trackSid),
  });

  room.emit(RoomEvent.TrackUnpublished, original, remote);
  assert.deepEqual(inventory.getAudioPublications(), []);
  room.emit(RoomEvent.ParticipantDisconnected, remote);
  assert.deepEqual(removed.sort(), ['TR_camera', 'TR_mic']);
  assert.deepEqual(inventory.getCameraPublications(), []);
  inventory.dispose();
});

test('reports camera subscription failures and cleans up on dispose', () => {
  const room = new FakeRoom();
  const errors = [];
  const inventory = createLiveKitViewerPublicationInventory(room, {
    onCameraSubscriptionError: (error, pub) => errors.push([error.message, pub.trackSid]),
  });
  const remote = participant('PA_creator');
  const camera = publication('TR_bad_camera', Track.Kind.Video, Track.Source.Camera);
  remote.trackPublications.set(camera.trackSid, camera);
  room.emit(RoomEvent.TrackPublished, camera, remote);
  room.emit(RoomEvent.TrackSubscriptionFailed, camera.trackSid, remote);

  assert.equal(errors.length, 1);
  assert.match(errors[0][0], /subscription failed/);
  inventory.dispose();
  assert.equal(room.listenerCount(), 0);
  room.emit(RoomEvent.TrackPublished, publication('TR_after_dispose', Track.Kind.Video, Track.Source.Camera), remote);
  assert.equal(inventory.getCameraPublications().length, 0);
});

test('rejects malformed room and callback configuration', () => {
  assert.throws(() => createLiveKitViewerPublicationInventory({}), /Room with on\/off/);
  assert.throws(() => createLiveKitViewerPublicationInventory(new FakeRoom(), {
    onAudioPublication: true,
  }), /must be a function/);
});
