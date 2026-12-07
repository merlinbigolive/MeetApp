const { replaceVideoPlayerSource } = require('./videoPlayerSource');

async function recoverProfileVideoSourceOnError({
  client,
  player,
  storagePath,
  uri,
  shouldResumeAfterRecovery = false,
  isActive = () => true,
  replaceSource = replaceVideoPlayerSource,
}) {
  if (!client?.auth?.getSession || !client?.storage?.from || !player || !storagePath || !uri) {
    throw new TypeError('A signed-in client, player, URI, and storage path are required.');
  }
  if (!isActive()) return { status: 'inactive' };

  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  if (!isActive()) return { status: 'inactive' };

  const userId = sessionData?.session?.user?.id;
  const storageOwnerId = String(storagePath).split('/')[0];
  if (!userId) return { status: 'no-session' };
  if (!storageOwnerId || storageOwnerId !== userId) {
    return { status: 'owner-mismatch' };
  }

  const { data, error: signedUrlError } = await client.storage
    .from('usay-media')
    .createSignedUrl(storagePath, 60 * 60);
  if (signedUrlError) throw signedUrlError;
  if (!isActive()) return { status: 'inactive' };
  if (!data?.signedUrl || data.signedUrl === uri) return { status: 'unchanged' };

  await replaceSource(player, data.signedUrl);
  if (isActive() && shouldResumeAfterRecovery) player.play();
  return { status: 'refreshed' };
}

module.exports = { recoverProfileVideoSourceOnError };
