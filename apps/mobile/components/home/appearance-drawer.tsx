import { Canvas, Circle, Group, LinearGradient, Rect, RoundedRect, rect, rrect, vec } from '@shopify/react-native-skia';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useUniwind } from 'uniwind';
import {
  backgroundIds,
  backgrounds,
  themeIds,
  themes,
  type BackgroundId,
  type ThemeId,
} from '@repo/design';

import { FieldTexture } from '@/components/home/field-art';
import { useFieldTones } from '@/components/home/field-geometry';
import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Segmented } from '@/components/ui/segmented';
import { Sheet, type SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { setHomeBackground, setHomeTheme, useHomeLook } from '@/lib/theme/home-look';
import { setThemePreference, useThemePreference, type ThemePreference } from '@/lib/theme/preference';
import { switchTheme } from '@/lib/theme/reveal';

const SWATCH = 60;
/** A swatch in its 5 pick ring, as wide as each tile is. */
const TILE = SWATCH + 10;
/** A tile, its 14 gap to the next one. */
const STEP = TILE + 14;

type Tab = 'theme' | 'background';
const TABS = [
  { value: 'theme', label: 'Theme' },
  { value: 'background', label: 'Background' },
] as const;

const MODES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

/** One row: the still backgrounds, then the moving ones. */
const BACKGROUND_ROW = [
  ...backgroundIds.filter((id) => !backgrounds[id].moving),
  ...backgroundIds.filter((id) => backgrounds[id].moving),
];

/**
 * CU-C2: Appearance, the app's sheet with no scrim, low over Home so the page above it changes as the
 * user picks. Theme recolours the field and the accent; Background picks the field's texture; the moon
 * flips dark mode; System, Light and Dark above them say whether the phone decides. Done, Back, or a drag down puts it away. Each tab is one side-scrolling row of the
 * same height, so the sheet stays short and never jumps as they swap.
 */
export function AppearanceDrawer(frame: SheetFrameProps) {
  const reduceMotion = useReducedMotion();
  const mode = useThemePreference();
  const [tab, setTab] = useState<Tab>('theme');
  /** 0 shows Theme, 1 shows Background; the two cross-fade. */
  const onBackground = useSharedValue(0);
  const pick = (next: Tab) => {
    setTab(next);
    const to = next === 'background' ? 1 : 0;
    onBackground.set(reduceMotion ? to : withTiming(to, { duration: 180 }));
  };
  const themeStyle = useAnimatedStyle(() => ({ opacity: 1 - onBackground.get() }));
  const backgroundStyle = useAnimatedStyle(() => ({ opacity: onBackground.get() }));

  return (
    <Sheet
      {...frame}
      size="fit"
      scrim={false}
      title="Appearance"
      header={
        <View
          testID={tid('home', 'appearance')}
          className="flex-row items-center gap-2.5"
        >
          <View className="min-w-0 flex-1">
            <Segmented
              screen="home"
              name="appearance-tab"
              options={TABS}
              value={tab}
              onChange={pick}
              accessibilityLabel="Appearance"
            />
          </View>
          <MoonButton />
        </View>
      }
      actions={
        <Button
          testID={tid('home', 'appearance', 'done')}
          className="flex-1"
          pinned
          label="Done"
          onPress={frame.onDismiss}
        />
      }
    >
      <View className="mt-1.5 gap-3">
        <Segmented<ThemePreference>
          screen="home"
          name="appearance-mode"
          options={MODES}
          value={mode}
          onChange={setThemePreference}
          accessibilityLabel="Mode"
          size="compact"
        />
        <View>
          <Animated.View
            style={backgroundStyle}
            pointerEvents={tab === 'background' ? 'auto' : 'none'}
            importantForAccessibility={tab === 'background' ? 'auto' : 'no-hide-descendants'}
            accessibilityElementsHidden={tab !== 'background'}
          >
            <BackgroundRail />
          </Animated.View>
          <Animated.View
            style={[StyleSheet.absoluteFill, themeStyle]}
            pointerEvents={tab === 'theme' ? 'auto' : 'none'}
            importantForAccessibility={tab === 'theme' ? 'auto' : 'no-hide-descendants'}
            accessibilityElementsHidden={tab !== 'theme'}
          >
            <ThemeRail />
          </Animated.View>
        </View>
      </View>
    </Sheet>
  );
}

function MoonButton() {
  const { theme } = useUniwind();
  const tokens = useThemeTokens();
  const dark = theme === 'dark';
  return (
    <Press
      testID={tid('home', 'appearance', 'dark')}
      accessibilityRole="switch"
      accessibilityLabel="Dark mode"
      accessibilityState={{ checked: dark }}
      className={`h-11 w-11 items-center justify-center rounded-full ${dark ? 'bg-foreground' : 'bg-sand'}`}
      pressedClassName=""
      onPress={(event) => {
        const { pageX, pageY } = event.nativeEvent;
        void switchTheme(dark ? 'light' : 'dark', { x: pageX, y: pageY });
      }}
    >
      <IconSymbol
        name="weather-night"
        size={22}
        color={dark ? tokens.card : tokens.foreground}
      />
    </Press>
  );
}

/** A side-scrolling row that opens scrolled so the pick shows. */
function Rail({ picked, children }: { picked: number; children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="-mx-5"
      contentContainerClassName="gap-3.5 px-5 py-1.5"
      contentOffset={{ x: Math.max(0, picked - 2) * STEP, y: 0 }}
    >
      {children}
    </ScrollView>
  );
}

function ThemeRail() {
  const look = useHomeLook();
  return (
    <View accessibilityRole="radiogroup">
      <Rail picked={themeIds.indexOf(look.theme)}>
        {themeIds.map((id) => (
          <ThemeOrb
            key={id}
            id={id}
            selected={id === look.theme}
          />
        ))}
      </Rail>
    </View>
  );
}

/** Ringed in Ink with a 2.5 gap, as the boards ring a pick. */
function Picked({ selected, round, children }: { selected: boolean; round: boolean; children: ReactNode }) {
  return (
    <View
      className={`p-[2.5px] ${round ? 'rounded-full' : 'rounded-[21px]'} border-[2.5px] ${selected ? 'border-foreground' : 'border-transparent'}`}
    >
      {children}
    </View>
  );
}

function SwatchName({ name, selected }: { name: string; selected: boolean }) {
  return (
    <Text
      className={`text-[13px] leading-4 ${selected ? 'font-display-bold text-foreground' : 'font-display-semibold text-muted'}`}
    >
      {name}
    </Text>
  );
}

/** A theme as a small Home: its field over a card, so it stands off the Cream sheet, and its key colour as a dot. */
function ThemeOrb({ id, selected }: { id: ThemeId; selected: boolean }) {
  const { theme } = useUniwind();
  const tokens = useThemeTokens();
  const colors = themes[id][theme === 'dark' ? 'dark' : 'light'];
  const split = SWATCH * 0.62;
  const dot = SWATCH * 0.18;
  return (
    <Press
      testID={tid('home', 'appearance', 'theme', id)}
      accessibilityRole="radio"
      accessibilityLabel={themes[id].name}
      accessibilityState={{ selected }}
      pressedClassName=""
      className="items-center gap-1.5"
      style={{ width: TILE }}
      onPress={() => setHomeTheme(id)}
    >
      <View>
        <Picked
          selected={selected}
          round
        >
          <Canvas style={{ width: SWATCH, height: SWATCH }}>
            <Group clip={rrect(rect(0, 0, SWATCH, SWATCH), SWATCH / 2, SWATCH / 2)}>
              <Rect x={0} y={0} width={SWATCH} height={split}>
                <LinearGradient
                  start={vec(0, 0)}
                  end={vec(0, split)}
                  colors={[colors.fieldTop, colors.fieldBottom]}
                />
              </Rect>
              <Rect x={0} y={split} width={SWATCH} height={SWATCH - split} color={tokens.card} />
              <Circle
                cx={SWATCH / 2}
                cy={SWATCH - SWATCH * 0.12 - dot / 2}
                r={dot / 2}
                color={colors.key}
              />
            </Group>
          </Canvas>
        </Picked>
        {selected ? (
          <View className="absolute right-0 top-0 h-[22px] w-[22px] items-center justify-center rounded-full bg-foreground">
            <IconSymbol
              name="check"
              size={14}
              color={tokens.card}
            />
          </View>
        ) : null}
      </View>
      <SwatchName name={themes[id].name} selected={selected} />
    </Press>
  );
}

function BackgroundRail() {
  const look = useHomeLook();
  return (
    <View accessibilityRole="radiogroup">
      <Rail picked={BACKGROUND_ROW.indexOf(look.background)}>
        {BACKGROUND_ROW.map((id) => (
          <BackgroundTile
            key={id}
            id={id}
            selected={id === look.background}
          />
        ))}
      </Rail>
    </View>
  );
}

/** The tile's window onto a 390 by 520 field: 140 square from 150 across, 50 down. */
const TILE_VIEW = { x: 150, y: 50, size: 140, fh: 520 };

/** A background in the current theme's colours, still; a moving one carries a play badge. */
function BackgroundTile({ id, selected }: { id: BackgroundId; selected: boolean }) {
  const tokens = useThemeTokens();
  const clock = useSharedValue(0);
  const tones = useFieldTones();
  const k = SWATCH / TILE_VIEW.size;
  const moving = backgrounds[id].moving;
  return (
    <Press
      testID={tid('home', 'appearance', 'background', id)}
      accessibilityRole="radio"
      accessibilityLabel={moving ? `${backgrounds[id].name}, moving` : backgrounds[id].name}
      accessibilityState={{ selected }}
      pressedClassName=""
      className="items-center gap-1.5"
      style={{ width: TILE }}
      onPress={() => setHomeBackground(id)}
    >
      <Picked
        selected={selected}
        round={false}
      >
        <View className="overflow-hidden rounded-[18px]">
          <Canvas style={{ width: SWATCH, height: SWATCH }}>
            <RoundedRect x={0} y={0} width={SWATCH} height={SWATCH} r={18}>
              <LinearGradient
                start={vec(0, -TILE_VIEW.y * k)}
                end={vec(0, (TILE_VIEW.fh - TILE_VIEW.y) * k)}
                colors={[tones.top, tones.bottom]}
              />
            </RoundedRect>
            <Group clip={rrect(rect(0, 0, SWATCH, SWATCH), 18, 18)}>
              <FieldTexture
                background={id}
                tones={tones}
                area={{ width: SWATCH, height: SWATCH }}
                transform={[{ scale: k }, { translateX: -TILE_VIEW.x }, { translateY: -TILE_VIEW.y }]}
                fh={TILE_VIEW.fh}
                clock={clock}
                still
                boost={0.3}
              />
            </Group>
          </Canvas>
          {moving ? (
            <View className="absolute bottom-[5px] right-[5px] h-5 w-5 items-center justify-center rounded-full bg-primary/55">
              <IconSymbol
                name="play"
                size={11}
                color={tokens.card}
              />
            </View>
          ) : null}
        </View>
      </Picked>
      <SwatchName name={backgrounds[id].name} selected={selected} />
    </Press>
  );
}
