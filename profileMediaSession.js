const { resolveProfileMediaPreview } = require('./profilePersistence');

async function resolveProfileMediaPreviewForSession({ client, record, isActive = () => true }) {
  if (!client?.auth?.getSession || !client?.storage?.from || !record?.storage_path) {
    throw new TypeError('An authenticated client and saved media record are required.');
  }
  if (!isActive()) return { status: 'inactive', media: null, errorMessage: null };

  const { data: beforeData, error: beforeError } = await client.auth.getSession();
  if (beforeError) throw beforeError;
  if (!isActive()) return { status: 'inactive', media: null, errorMessage: null };
  const beforeUserId = beforeData?.session?.user?.id;
  if (!beforeUserId) return { status: 'no-session', media: null, errorMessage: null };

  const result = await resolveProfileMediaPreview(record, storagePath =>
    client.storage.from('usay-media').createSignedUrl(storagePath, 60 * 60));

  if (!isActive()) return { status: 'inactive', media: null, errorMessage: null };
  const { data: afterData, error: afterError } = await client.auth.getSession();
  if (afterError) throw afterError;
  if (!isActive()) return { status: 'inactive', media: null, errorMessage: null };
  if (afterData?.session?.user?.id !== beforeUserId) {
    return { status: 'session-changed', media: null, errorMessage: null };
  }
  return { status: 'resolved', ...result };
}

module.exports = { resolveProfileMediaPreviewForSession };
