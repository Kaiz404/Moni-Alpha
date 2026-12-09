import { Image } from 'expo-image';
import { useEffect, useEffectEvent, useRef } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { isE2eBuild } from '@/lib/app-variant';
import { SPLASH, hideNativeSplash, markSplashGone, useSplashGone } from '@/lib/splash';

/** The native splash waits for this copy to show; if it never does, the app still opens. */
const SHOW_ANYWAY_MS = 1500;

/**
 * The native splash, drawn again where Android draws it: its cat centred in the whole window. It
 * mounts alone, so its cat is ready while JS is still idle, and the native splash is cut onto it
 * then; `onCovered` lets the root mount the app under it. It fades once the app has drawn a frame,
 * so the native splash is long gone and the fade is seen whole.
 */
export function SplashVeil({ onCovered, appMounted }: { onCovered: () => void; appMounted: boolean }) {
  const gone = useSplashGone();
  const opacity = useSharedValue(1);
  const covered = useRef(false);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  const cover = (path: 'display' | 'error' | 'timeout') => {
    if (covered.current) return;
    covered.current = true;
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
    const frame = requestAnimationFrame(() => {
      opacity.set(
        withTiming(0, { duration: SPLASH.fadeMs, easing: Easing.in(Easing.quad) }, () => {
          scheduleOnRN(markSplashGone);
        }),
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [appMounted, opacity]);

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
