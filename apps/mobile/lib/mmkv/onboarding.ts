import { createMMKV } from 'react-native-mmkv';

/** Each account's onboarding record as this phone last knew it, and the marks not yet stored. */
export const onboardingMMKV = createMMKV({ id: 'moni-onboarding' });
