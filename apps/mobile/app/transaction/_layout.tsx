import { Stack } from 'expo-router';

export default function TransactionLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="new"
        options={{ title: 'New Transaction' }}
      />
      <Stack.Screen
        name="[id]/index"
        options={{ title: 'Edit Transaction' }}
      />
      <Stack.Screen
        name="[id]/split"
        options={{ title: 'Split' }}
      />
    </Stack>
  );
}
