import { getNetworkStateAsync } from 'expo-network';

export const OFFLINE_TRY_AGAIN = "You're offline. Try again when you're back online.";

/** True when the phone knows it has no connection. An unknown state counts as online, as the sync banner reads it. */
export async function isOffline(): Promise<boolean> {
  try {
    const network = await getNetworkStateAsync();
    return network.isConnected === false || network.isInternetReachable === false;
  } catch {
    return false;
  }
}
