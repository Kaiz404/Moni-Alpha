import { Canvas, Circle, Group, LinearGradient, Rect, RoundedRect, rect, rrect, vec } from '@shopify/react-native-skia';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useUniwind } from 'uniwind';
import {
  backgroundIds,
  backgrounds,
  springs,
  themeIds,
  themes,
  type BackgroundId,
  type ThemeId,
} from '@repo/design';

import { FieldTexture } from '@/components/home/field-art';
import { fieldTones } from '@/components/home/field-geometry';
import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Segmented } from '@/components/ui/segmented';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { closeCustomise, useCustomiseOpen } from '@/lib/theme/customise';
import { setHomeBackground, setHomeTheme, useHomeLook } from '@/lib/theme/home-look';
import { switchTheme } from '@/lib/theme/reveal';

const SWATCH = 60;
/** A swatch, its 14 gap to the next one. */
const STEP = SWATCH + 14;
/** A drag past this pulls the drawer away. */
const CLOSE_DRAG = 80;
const OFFSCREEN = 700;

type Tab = 'theme' | 'background';
const TABS = [
  { value: 'theme', label: 'Theme' },
  { value: 'background', label: 'Background' },
] as const;

const STILL = backgroundIds.filter((id) => !backgrounds[id].moving);
const MOVING = backgroundIds.filter((id) => backgrounds[id].moving);

/**
 * CU-C2: the Customise drawer, low over Home so the page above it changes as the user picks. Theme
 * recolours the field and the accent; Background picks the field's texture; the moon flips dark mode.
 * Nothing dims the page. Done, Back, or a drag down puts it away.
 */
export function CustomiseDrawer() {
  const open = useCustomiseOpen();
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  if (!shown) return null;
  return (
    <Drawer
      open={open}
      onGone={() => setShown(false)}
    />
  );
}

function Drawer({ open, onGone }: { open: boolean; onGone: () => void }) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [tab, setTab] = useState<Tab>('theme');
  const y = useSharedValue(reduceMotion ? 0 : OFFSCREEN);
  const fade = useSharedValue(reduceMotion ? 0 : 1);

  useEffect(() => {
    if (reduceMotion) {
      fade.set(withTiming(open ? 1 : 0, { duration: 180 }, (done) => {
        if (done && !open) scheduleOnRN(onGone);
      }));
      return;
    }
    y.set(
      withSpring(open ? 0 : OFFSCREEN, springs.sheet, (done) => {
        if (done && !open) scheduleOnRN(onGone);
      }),
    );
  }, [open, reduceMotion, y, fade, onGone]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeCustomise();
      return true;
    });
    return () => sub.remove();
  }, [open]);

  const drag = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((event) => {
      y.set(Math.max(0, event.translationY));
    })
    .onEnd((event) => {
      if (event.translationY > CLOSE_DRAG || event.velocityY > 800) scheduleOnRN(closeCustomise);
      else y.set(withSpring(0, springs.sheet));
    });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.get() }],
    opacity: fade.get(),
  }));

  return (
    <Animated.View
      testID={tid('home', 'customise')}
      accessibilityLabel="Customise"
      layout={reduceMotion ? undefined : LinearTransition.springify()}
      className="absolute bottom-0 left-0 right-0 rounded-t-[36px] bg-card px-5 pt-2.5"
      style={[
        style,
        { paddingBottom: insets.bottom + 26, boxShadow: '0 -12px 40px rgba(0,0,0,0.22)' },
      ]}
    >
      <GestureDetector gesture={drag}>
        <View>
          <View className="mx-auto mb-3.5 h-[5px] w-10 rounded-full bg-hairline" />
          <View className="flex-row items-center gap-2.5">
            <View className="min-w-0 flex-1">
              <Segmented
                screen="home"
                name="customise-tab"
                options={TABS}
                value={tab}
                onChange={setTab}
                accessibilityLabel="Customise"
              />
            </View>
            <MoonButton />
          </View>
        </View>
      </GestureDetector>
      <Animated.View
        key={tab}
        entering={reduceMotion ? undefined : FadeIn.duration(180)}
        className="mt-[18px]"
      >
        {tab === 'theme' ? <ThemeRail /> : <BackgroundRails />}
      </Animated.View>
      <Button
        testID={tid('home', 'customise', 'done')}
        className="mt-6"
        pinned
        label="Done"
        onPress={closeCustomise}
      />
    </Animated.View>
  );
}

function MoonButton() {
  const { theme } = useUniwind();
  const tokens = useThemeTokens();
  const dark = theme === 'dark';
  return (
    <Press
      testID={tid('home', 'customise', 'dark')}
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
      contentOffset={{ x: Math.max(0, picked - 3) * STEP, y: 0 }}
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

/** A theme as a small Home: its field over the page's colour, its key colour as a dot. */
function ThemeOrb({ id, selected }: { id: ThemeId; selected: boolean }) {
  const { theme } = useUniwind();
  const tokens = useThemeTokens();
  const colors = themes[id][theme === 'dark' ? 'dark' : 'light'];
  const split = SWATCH * 0.62;
  const dot = SWATCH * 0.18;
  return (
    <Press
      testID={tid('home', 'customise', 'theme', id)}
      accessibilityRole="radio"
      accessibilityLabel={themes[id].name}
      accessibilityState={{ selected }}
      pressedClassName=""
      className="items-center gap-1.5"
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
              <Rect x={0} y={split} width={SWATCH} height={SWATCH - split} color={tokens.canvas} />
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

function BackgroundRails() {
  const look = useHomeLook();
  return (
    <View className="gap-3">
      {[
        { label: 'STILL', ids: STILL },
        { label: 'MOVING', ids: MOVING },
      ].map((rail) => (
        <View
          key={rail.label}
          accessibilityRole="radiogroup"
        >
          <Text
            variant="caps"
            className="mb-1 text-muted"
            accessibilityRole="header"
          >
            {rail.label}
          </Text>
          <Rail picked={rail.ids.indexOf(look.background)}>
            {rail.ids.map((id) => (
              <BackgroundTile
                key={id}
                id={id}
                selected={id === look.background}
              />
            ))}
          </Rail>
        </View>
      ))}
    </View>
  );
}

/** The tile's window onto a 390 by 520 field: 140 square from 150 across, 50 down. */
const TILE_VIEW = { x: 150, y: 50, size: 140, fh: 520 };

/** A background in the current theme's colours, still; a moving one carries a play badge. */
function BackgroundTile({ id, selected }: { id: BackgroundId; selected: boolean }) {
  const tokens = useThemeTokens();
  const clock = useSharedValue(0);
  const tones = fieldTones(tokens);
  const k = SWATCH / TILE_VIEW.size;
  const moving = backgrounds[id].moving;
  return (
    <Press
      testID={tid('home', 'customise', 'background', id)}
      accessibilityRole="radio"
      accessibilityLabel={moving ? `${backgrounds[id].name}, moving` : backgrounds[id].name}
      accessibilityState={{ selected }}
      pressedClassName=""
      className="items-center gap-1.5"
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
