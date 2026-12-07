import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

/** Light status bar icons while this page, drawn on the Mint field, is the one in front. */
export function FieldStatusBar() {
  return useIsFocused() ? <StatusBar style="light" /> : null;
}
