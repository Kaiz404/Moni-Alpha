import { Stack } from 'expo-router';
import { View } from 'react-native';

import { markFirstScreenDrawn } from '@/lib/splash';
import { tid } from '@/lib/test-ids';

export default function AuthLayout() {
  return (
    <View
      testID={tid('auth', 'first-screen')}
      className="flex-1"
      onLayout={markFirstScreenDrawn}
    >
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="email" />
        <Stack.Screen name="password" />
        <Stack.Screen name="new-account" />
      </Stack>
    </View>
  );
}
