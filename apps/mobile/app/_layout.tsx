import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
  type Theme,
} from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useUniwind } from 'uniwind';

import '../global.css';

import { AuthGuard } from '@/components/providers/auth-guard';
import { EveningNotificationTaps } from '@/components/habit/evening-sync';
import { ReviewNotificationTaps } from '@/components/review/notification-taps';
import { StoreSyncActivator } from '@/components/providers/store-sync-activator';
import { GuideLoader } from '@/components/onboarding/guide-loader';
import { ForegroundTokenRefresh } from '@/components/providers/foreground-token-refresh';
import { SheetHost } from '@/components/ui/sheet/sheet-host';
import { textFonts } from '@/components/ui/text';
import { ToastHost } from '@/components/ui/toast';
import { useCaptureRetry } from '@/hooks/use-capture-retry';
import {
  ThemeTokensContext,
  useResolvedThemeTokens,
} from '@/hooks/use-theme-tokens';
import { AuthProvider } from '@/lib/auth/auth-context';
import { markAppMounted } from '@/lib/observability/capture-span';
import { reportError } from '@/lib/observability/sentry';
import { drainImageUploadQueue } from '@/lib/receipts/upload-queue';
import { pruneIncompleteProposals } from '@/lib/supabase/proposed-transactions';
import { pruneReviewHistoryDaily } from '@/lib/proposals/review-history';
import { refreshPlaceCoordsDaily } from '@/lib/places/refresh-coords';
import { applyStoredThemePreference } from '@/lib/theme/preference';
import { useRevealHeldTheme } from '@/lib/theme/reveal';
import { useThemeCommit } from '@/lib/theme/theme-commit';
import { prepareOfflineSpeechModel } from '@/lib/speech/speech-recognition';
import { SplashVeil } from '@/components/brand/splash-veil';
import {
  coverSplash,
  hideNativeSplash,
  holdSplash,
  useSplashGone,
} from '@/lib/splash';

applyStoredThemePreference();
holdSplash();

export const unstable_settings = {
  anchor: '(tabs)',
};

/**
 * Keeps the old theme's icons until the reveal has opened over them. Its own component, so the
 * reveal's start and end re-render the status bar, not the whole root.
 */
function ThemeStatusBar({ theme }: { theme: string }) {
  const shown = useRevealHeldTheme() ?? theme;
  return <StatusBar style={shown === 'dark' ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  const { theme } = useUniwind();
  const reduceMotion = useReducedMotion();
  const tokens = useResolvedThemeTokens();
  const [fontsLoaded, fontError] = useFonts(textFonts);
  const fontsSettled = fontsLoaded || fontError !== null;
  // The app still starts on the system font, so a font that fails to load is reported rather than lost.
  useEffect(() => {
    if (fontError) reportError(fontError, 'fonts');
  }, [fontError]);
  const uploadAppState = useRef<string>(
    AppState.currentState ?? 'active',
  );
  const [veiled] = useState(coverSplash);
  // A veiled mount draws only the veil until the native splash is cut onto it.
  const [covered, setCovered] = useState(!veiled);
  const appShown = fontsSettled && covered;
  // Under the veil a signed-out start swaps Home for Welcome at once, so the veil fades onto Welcome.
  const splashGone = useSplashGone();

  const navigationTheme = useMemo<Theme>(() => {
    const base = theme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: tokens.primary,
        background: tokens.background,
        card: tokens.background,
        text: tokens.foreground,
        border: tokens.border,
        notification: tokens.danger,
      },
      fonts: {
        regular: {
          fontFamily: 'FunnelDisplay_400Regular',
          fontWeight: '400',
        },
        medium: {
          fontFamily: 'FunnelDisplay_600SemiBold',
          fontWeight: '600',
        },
        bold: {
          fontFamily: 'FunnelDisplay_700Bold',
          fontWeight: '700',
        },
        heavy: {
          fontFamily: 'FunnelDisplay_700Bold',
          fontWeight: '700',
        },
      },
    };
  }, [theme, tokens]);

  useThemeCommit(theme);
  // Before useCaptureRetry's first run, so it counts as the app's.
  useEffect(markAppMounted, []);
  useCaptureRetry();

  // Drain pending image uploads whenever the app comes to foreground
  useEffect(() => {
    pruneIncompleteProposals().catch(() => {});
    pruneReviewHistoryDaily();
    void refreshPlaceCoordsDaily().catch(() => {});
    drainImageUploadQueue().catch(() => {});
    prepareOfflineSpeechModel().catch(() => {});

    const sub = AppState.addEventListener('change', (nextState) => {
      if (
        uploadAppState.current.match(/inactive|background/) &&
        nextState === 'active'
      ) {
        pruneReviewHistoryDaily();
        void refreshPlaceCoordsDaily().catch(() => {});
        drainImageUploadQueue().catch(() => {});
        prepareOfflineSpeechModel().catch(() => {});
      }
      uploadAppState.current = nextState;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (fontsSettled && !veiled) hideNativeSplash();
  }, [fontsSettled, veiled]);

  if (!fontsSettled && !veiled) return null;

  return (
    <GestureHandlerRootView style={StyleSheet.absoluteFill}>
      {appShown ? (
        <ThemeTokensContext value={tokens}>
          <SafeAreaProvider>
            <ThemeProvider value={navigationTheme}>
              <AuthProvider>
                {/* First, so a page's own status bar (Home's field) mounts after it and wins on a cold start. */}
                <ThemeStatusBar theme={theme} />
                <ForegroundTokenRefresh />
                <StoreSyncActivator />
                <GuideLoader />
                <AuthGuard>
                  <Stack
                    screenOptions={{
                      // A theme change recolours every mounted screen, so hidden ones wait until they show.
                      freezeOnBlur: true,
                      headerShown: false,
                      animation: reduceMotion
                        ? 'fade'
                        : 'slide_from_right',
                    }}
                  >
                    <Stack.Screen
                      name="(auth)"
                      options={{
                        animation: splashGone ? 'fade' : 'none',
                      }}
                    />
                    <Stack.Screen
                      name="(tabs)"
                      options={{ animation: 'fade' }}
                    />
                  </Stack>
                  <SheetHost />
                  <ReviewNotificationTaps />
                  <EveningNotificationTaps />
                </AuthGuard>
                <ToastHost />
              </AuthProvider>
            </ThemeProvider>
          </SafeAreaProvider>
        </ThemeTokensContext>
      ) : null}
      {veiled && (
        <SplashVeil
          onCovered={() => setCovered(true)}
          appMounted={appShown}
        />
      )}
    </GestureHandlerRootView>
  );
}
