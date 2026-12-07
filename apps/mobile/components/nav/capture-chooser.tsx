import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUniwind } from 'uniwind';

import { Mascot } from '@/components/brand/mascot';
import {
  PlusButton,
  plusRingBottom,
  plusTop,
} from '@/components/nav/plus-button';
import {
  IconSymbol,
  type IconSymbolName,
} from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { RiseIn, RiseInGroup } from '@/components/ui/rise-in';
import {
  Sheet,
  type SheetFrameProps,
} from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import {
  openSheet,
  type CaptureChoice,
} from '@/lib/sheet/sheet-store';
import { openWithAi } from '@/lib/ai/consent/use-ai-gate';
import { changeAiConsent, currentAiConsent } from '@/lib/ai/consent/state';
import { GuideRing } from '@/components/onboarding/guide-glow';
import { currentGuide, useGuide, type GuideNow } from '@/lib/onboarding/guide-store';
import { turnOnFor } from '@repo/core';
import { tid } from '@/lib/test-ids';

type Choice = {
  label: string;
  bubble: string;
  href: Href;
} & ({ icon: IconSymbolName; glyph: 'onCategory' } | { icon: 'moni' });

const CHOICES = {
  type: {
    label: 'Type it',
    icon: 'dialpad',
    bubble: 'bg-mint',
    glyph: 'onCategory',
    href: '/transaction/new',
  },
  scan: {
    label: 'Scan a receipt',
    icon: 'line-scan',
    bubble: 'bg-peach',
    glyph: 'onCategory',
    href: '/capture/scan',
  },
  say: {
    label: 'Say it',
    icon: 'microphone',
    bubble: 'bg-sky',
    glyph: 'onCategory',
    href: '/capture/say',
  },
  ask: {
    label: 'Ask Moni',
    icon: 'moni',
    bubble: 'bg-primary',
    href: { pathname: '/chat', params: { focus: '1' } },
  },
} as const satisfies Record<CaptureChoice, Choice>;

const ORDER = [
  'type',
  'scan',
  'say',
  'ask',
] as const satisfies readonly CaptureChoice[];

/** The circle's top sits 23 below the last row, as V2A-Capture draws it. */
const ROWS_TO_CLOSE = 23;
/** The sheet's own bottom padding above the inset. */
const SHEET_BOTTOM_PADDING = 20;

/**
 * The + opens the chooser. A pick settles the sheet, which starts its drop, and
 * the push follows in the same task, so the page slides in over the falling
 * sheet (V2A-CaptureFlow-VA): the tabs layout hosts the chooser, under pushed
 * pages, with no frame of the bare origin between them.
 */
export async function openCaptureChooser() {
  const choice = await openSheet({ kind: 'chooser' });
  if (!choice) return;
  const open = () => router.push(CHOICES[choice].href);
  if (choice === 'scan' || choice === 'say') {
    const use = choice === 'scan' ? 'receipts' : 'add';
    // In onboarding the chooser says the one AI line, and the tap is the yes.
    if (isFirstEntryStep(currentGuide())) await changeAiConsent(turnOnFor(await currentAiConsent(), use)).catch(() => {});
    return openWithAi(use, open);
  }
  open();
}

function isFirstEntryStep(guide: GuideNow): boolean {
  return guide.kind === 'step' && guide.step === 'first_entry';
}

/** Onboarding's first entry is Say it or Scan, read by Moni; the other two wait until it is in. */
const GUIDED_CHOICES = new Set<CaptureChoice>(['type', 'scan', 'say']);

type CaptureChooserSheetProps = SheetFrameProps & {
  onPick: (choice: CaptureChoice) => void;
};

/**
 * "Add a transaction" from V2A-Capture: four Paper capsule rows over a scrim
 * that covers the tab bar. Only the + stays above it, turned into the ×.
 */
export function CaptureChooserSheet({
  onPick,
  ...frame
}: CaptureChooserSheetProps) {
  const insets = useSafeAreaInsets();
  const tokens = useThemeTokens();
  const dark = useUniwind().theme === 'dark';
  const guided = isFirstEntryStep(useGuide());

  return (
    <>
      <Sheet
        {...frame}
        size="fit"
        title="Add a transaction"
        gap={16}
      >
        <RiseInGroup
          delay={120}
          stagger={50}
          spring="control"
        >
          <View className="gap-2">
            {ORDER.map((id, index) => {
              const choice = CHOICES[id];
              const waits = guided && !GUIDED_CHOICES.has(id);
              return (
                <RiseIn
                  key={id}
                  index={index}
                >
                  <Press
                    testID={tid('nav', 'chooser', id)}
                    accessibilityLabel={choice.label}
                    radius={{ rest: 30, pressed: 16 }}
                    className={`h-[60px] flex-row items-center gap-3.5 bg-card pl-2 pr-5 ${waits ? 'opacity-40' : ''}`}
                    disabled={waits}
                    onPress={() => onPick(id)}
                  >
                    <View
                      className={`h-11 w-11 items-center justify-center rounded-full ${choice.bubble}`}
                    >
                      {choice.icon === 'moni' ? (
                        <Mascot
                          decorative
                          size={32}
                          variant={dark ? 'light' : 'dark'}
                        />
                      ) : (
                        <IconSymbol
                          name={choice.icon}
                          size={22}
                          color={tokens[choice.glyph]}
                        />
                      )}
                    </View>
                    <Text
                      variant="cardTitle"
                      className="flex-1 text-foreground"
                    >
                      {choice.label}
                    </Text>
                    <IconSymbol
                      name="chevron-right"
                      size={22}
                      color={tokens.muted}
                    />
                  </Press>
                  {guided && id === 'say' ? (
                    <GuideRing
                      name="chooser.say"
                      radius={30}
                    />
                  ) : null}
                </RiseIn>
              );
            })}
          </View>
        </RiseInGroup>
        {guided ? (
          <Text
            variant="meta"
            className="mt-2 text-center text-ink-2"
          >
            Moni uses AI providers that don&apos;t keep your data.
          </Text>
        ) : null}
        <View
          style={{
            height:
              plusTop(insets.bottom) +
              ROWS_TO_CLOSE -
              SHEET_BOTTOM_PADDING -
              insets.bottom,
          }}
        />
      </Sheet>
      <View
        pointerEvents="box-none"
        className="absolute inset-x-0 items-center"
        style={{ bottom: plusRingBottom(insets.bottom) }}
      >
        <PlusButton
          testID={tid('nav', 'chooser', 'close')}
          open={frame.open}
          onPress={frame.onDismiss}
        />
      </View>
    </>
  );
}
