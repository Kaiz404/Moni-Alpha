// Deletes the caller's account: their receipt photos and app icons, then the auth user, which every table
// cascades from, then their AI traces in Langfuse. Safe to retry: each step finds what an earlier,
// interrupted run left.
import { emptyFolder, type Bucket } from '../_shared/files.ts';
import { adminClient, callerId, fail, json, serve } from '../_shared/http.ts';
import { deleteUserTraces, langfuseFromEnv } from '../_shared/langfuse.ts';

serve(async (req) => {
  const admin = adminClient();
  const userId = await callerId(admin, req);
  if (!userId) return fail('Sign in again to delete your account', 401);

  for (const id of ['receipts', 'app-icons']) await emptyFolder(storageBucket(admin, id), userId);

  const { error } = await admin.auth.admin.deleteUser(userId);
  // A retry after the user went still reports success.
  if (error && error.status !== 404) throw error;

  // Last and best effort, so a slow or failing Langfuse never holds back the account's own data.
  const langfuse = langfuseFromEnv();
  if (!langfuse) {
    console.error('delete-account: Langfuse secrets are not set, traces were not deleted');
  } else {
    const traces = await deleteUserTraces(langfuse, userId);
    if (traces.error) {
      console.error(`delete-account: Langfuse trace deletion stopped after ${traces.requested} requested: ${traces.error}`);
    } else {
      console.log(`delete-account: Langfuse trace deletion requested: ${traces.requested}`);
    }
  }
  return json({ ok: true });
});

function storageBucket(admin: ReturnType<typeof adminClient>, id: string): Bucket {
  const files = admin.storage.from(id);
  return {
    async list(folder, limit) {
      const { data, error } = await files.list(folder, { limit, sortBy: { column: 'name', order: 'asc' } });
      // A bucket whose migration has not run yet holds nothing to delete.
      if (error && /bucket not found/i.test(error.message)) return [];
      if (error) throw error;
      // Storage lists a subfolder as an entry with no id.
      return data.map((entry) => ({ name: entry.name, folder: entry.id === null }));
    },
    async remove(paths) {
      const { data, error } = await files.remove(paths);
      if (error) throw error;
      return data.length;
    },
  };
}
