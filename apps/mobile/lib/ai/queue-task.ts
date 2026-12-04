import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

export const QUEUE_TASK = 'moni-queue-retry';
/** WorkManager's floor. It also waits for a network, so a capture missed offline goes once back online. */
const INTERVAL_MINUTES = 15;

/**
 * The safety net under the queue: a capture the listener's run could not finish (no network in
 * Doze, the backend down, the process stopped) is tried again with Moni closed. Defined at startup
 * in every runtime, headless included, so WorkManager finds the task when it wakes the app. It takes
 * the processor as a function so index.js loads the processor only when the task runs.
 */
export function defineQueueTask(processQueue: () => Promise<void>) {
  TaskManager.defineTask(QUEUE_TASK, async () => {
    await processQueue();
    return BackgroundTask.BackgroundTaskResult.Success;
  });
}

/** Only the first launch registers: registering again would restart the task and its wait. */
export async function registerQueueTask(): Promise<void> {
  if (await TaskManager.isTaskRegisteredAsync(QUEUE_TASK)) return;
  await BackgroundTask.registerTaskAsync(QUEUE_TASK, { minimumInterval: INTERVAL_MINUTES });
}
