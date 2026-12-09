import { Image } from 'expo-image';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { isE2eBuild } from '@/lib/app-variant';
import { SPLASH, hideNativeSplash, markSplashGone, useFirstScreenDrawn, useSplashGone } from '@/lib/splash';

/** The native splash waits for this copy to show; if it never does, the app still opens. */
const SHOW_ANYWAY_MS = 1500;
/** How long the veil waits for the first screen to draw what it shows before it fades anyway. */
const SCREEN_WAIT_MS = 1800;

/**
 * The native splash, drawn again where Android draws it: its cat centred in the whole window. It
 * mounts alone, so its cat is ready while JS is still idle, and the native splash is cut onto it
 * then; `onCovered` lets the root mount the app under it. It fades a frame after the screen the
 * start lands on has drawn (`markFirstScreenDrawn`), or once that has taken `SCREEN_WAIT_MS`.
 */
export function SplashVeil({ onCovered, appMounted }: { onCovered: () => void; appMounted: boolean }) {
  const gone = useSplashGone();
  const screenDrawn = useFirstScreenDrawn();
  const [waited, setWaited] = useState(false);
  const cutAt = useRef(0);
  const opacity = useSharedValue(1);
  const covered = useRef(false);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  const cover = (path: 'display' | 'error' | 'timeout') => {
    if (covered.current) return;
    covered.current = true;
    cutAt.current = Date.now();
    if (__DEV__ || isE2eBuild()) console.log(`[splash] cut on ${path}`);
    hideNativeSplash();
    onCovered();
  };
  const showAnyway = useEffectEvent(() => cover('timeout'));

  useEffect(() => {
    const timer = setTimeout(showAnyway, SHOW_ANYWAY_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!appMounted) return;
    const timer = setTimeout(() => setWaited(true), SCREEN_WAIT_MS);
    return () => clearTimeout(timer);
  }, [appMounted]);

  const fading = appMounted && (screenDrawn || waited);
  const logFade = useEffectEvent(() => {
    const on = screenDrawn ? 'screen' : 'wait';
    if (__DEV__ || isE2eBuild()) console.log(`[splash] fade on ${on} +${Date.now() - cutAt.current}ms`);
  });
  useEffect(() => {
    if (!fading) return;
    logFade();
    const frame = requestAnimationFrame(() => {
      opacity.set(
        withTiming(0, { duration: SPLASH.fadeMs, easing: Easing.out(Easing.quad) }, () => {
          scheduleOnRN(markSplashGone);
        }),
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [fading, opacity]);

  if (gone) return null;
  return (
    <Animated.View style={[styles.veil, style]}>
      <Image
        testID="splash.cat"
        source={require('@/assets/images/splash-icon.png')}
        style={styles.cat}
        onDisplay={() => cover('display')}
        onError={() => cover('error')}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  veil: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SPLASH.backgroundColor,
    pointerEvents: 'none',
  },
  cat: { width: SPLASH.imageWidth, height: SPLASH.imageWidth },
});
