import { Linking } from 'react-native';

import { Text } from '@/components/ui/text';
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/links';
import { tid, type Screen } from '@/lib/test-ids';

type TermsLineProps = {
  screen: Screen;
  /** What agrees, such as "By continuing". */
  lead: string;
};

/** The agreement line under account creation, with Terms and Privacy policy as links. */
export function TermsLine({ screen, lead }: TermsLineProps) {
  return (
    <Text className="text-center text-[13px] leading-[18px] text-ink-2">
      {lead}, you agree to Moni&apos;s{' '}
      <Text
        testID={tid(screen, 'terms')}
        accessibilityRole="link"
        className="text-foreground underline"
        onPress={() => void Linking.openURL(TERMS_URL)}
      >
        Terms
      </Text>{' '}
      and{' '}
      <Text
        testID={tid(screen, 'privacy-policy')}
        accessibilityRole="link"
        className="text-foreground underline"
        onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
      >
        Privacy policy
      </Text>
      .
    </Text>
  );
}
