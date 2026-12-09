import { Image } from 'expo-image';
import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SPLASH, hideNativeSplash, markSplashGone, useSplashGone } from '@/lib/splash';

/** The native splash waits for this copy to show; if it never does, the app still opens. */
const SHOW_ANYWAY_MS = 1500;

/**
 * The native splash, drawn again where Android draws it: its cat centred in the whole window. The
 * native one is cut only once this copy is on screen, so the swap can't be seen, and this one fades
 * as the native one did.
 */
export function SplashVeil() {
  const gone = useSplashGone();
  const opacity = useSharedValue(1);
  const shown = useRef(false);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  const reveal = () => {
    if (shown.current) return;
    shown.current = true;
    hideNativeSplash();
    opacity.set(
      withTiming(0, { duration: SPLASH.fadeMs, easing: Easing.in(Easing.quad) }, () => {
        scheduleOnRN(markSplashGone);
      }),
    );
  };

  useEffect(() => {
    const timer = setTimeout(reveal, SHOW_ANYWAY_MS);
    return () => clearTimeout(timer);
  });

  if (gone) return null;
  return (
    <Animated.View style={[styles.veil, style]}>
      <Image
        testID="splash.cat"
        source={require('@/assets/images/splash-icon.png')}
        style={styles.cat}
        onDisplay={reveal}
        onError={reveal}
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
