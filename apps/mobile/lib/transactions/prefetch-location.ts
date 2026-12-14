import * as Location from 'expo-location';

import { OWN_COORDS, type SavedPlace } from '@/lib/places/coords';

export type TransactionLocationSnapshot = SavedPlace;

/** What Type it knows about where the phone is. `none` means nothing can be saved. */
export type EntryLocation =
  | { status: 'none' }
  | { status: 'finding' }
  | { status: 'found'; location: TransactionLocationSnapshot };

/** How long Type it waits for a fresh fix before it falls back to the last known position. */
export const ENTRY_FIX_TIMEOUT_MS = 8_000;
const LAST_KNOWN_MAX_AGE_MS = 5 * 60_000;

/** A geocoder part that is only the "Off" of a Malaysian "Off Jalan …" address, not a name. */
const CONNECTOR = /^\s*off\s*$/i;

/** The device geocoder's "name, street, city, region" for a spot, or null. */
export async function placeName(position: {
  latitude: number;
  longitude: number;
}): Promise<string | null> {
  try {
    const [first] = await Location.reverseGeocodeAsync(position);
    if (!first) return null;
    return (
      [first.name, first.street, first.city, first.region]
        .filter((part) => part && !CONNECTOR.test(part))
        .join(', ')
        .trim() || null
    );
  } catch {
    return null;
  }
}

/** A fresh fix, else once the wait runs out the last position the phone knew, if it is recent. */
async function entryPosition(): Promise<Location.LocationObject | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ENTRY_FIX_TIMEOUT_MS);
  });
  try {
    const fresh = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      timedOut,
    ]);
    return fresh ?? (await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS }));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Best-effort position for a new transaction, reported as it firms up: coordinates first, then
 * the place name. Only reads a permission the user already gave; it never asks.
 */
export async function prefetchTransactionLocation(
  onChange: (location: EntryLocation) => void,
): Promise<void> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      onChange({ status: 'none' });
      return;
    }
    onChange({ status: 'finding' });
    const fix = await entryPosition();
    if (!fix) {
      onChange({ status: 'none' });
      return;
    }
    const position = {
      latitude: fix.coords.latitude,
      longitude: fix.coords.longitude,
    };
    onChange({ status: 'found', location: { ...position, name: null, coords: OWN_COORDS } });
    const name = await placeName(position);
    if (name) onChange({ status: 'found', location: { ...position, name, coords: OWN_COORDS } });
  } catch {
    onChange({ status: 'none' });
  }
}
