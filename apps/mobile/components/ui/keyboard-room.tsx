import { useEffect, useRef, useState } from 'react';
import { Keyboard, View, type ViewInstance } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { tid, type Screen } from '@/lib/test-ids';
import { springs } from '@repo/design';

/** The gap kept between a pinned button and the top of the keyboard. */
const KEYBOARD_GAP = 12;

/**
 * Room under a page's pinned button that opens while the keyboard is up, so the button rides just
 * above it (I10, L8). Android only pans the page far enough to show the caret, which leaves a
 * bottom button under the keyboard. Put it last on the page: its floor is the page's bottom, which
 * no spring moves, so measuring it mid-spring is safe.
 */
export function KeyboardRoom({ screen, active = true }: { screen: Screen; active?: boolean }) {
  const [room, setRoom] = useState(0);
  const floor = useRef<ViewInstance>(null);
  useEffect(() => {
    if (!active) return;
    const fit = () => {
      const keyboard = Keyboard.metrics();
      if (!keyboard) return;
      floor.current?.measureInWindow((_x, y, _width, height) => {
        setRoom(Math.max(y + height + KEYBOARD_GAP - keyboard.screenY, 0));
      });
    };
    fit();
    const show = Keyboard.addListener('keyboardDidShow', fit);
    const hide = Keyboard.addListener('keyboardDidHide', () => setRoom(0));
    return () => {
      show.remove();
      hide.remove();
      setRoom(0);
    };
  }, [active]);
  const roomStyle = useAnimatedStyle(() => ({
    height: withSpring(room, springs.sheet),
  }));
  return (
    <View ref={floor}>
      <Animated.View testID={tid(screen, 'keyboard-room')} style={roomStyle} />
    </View>
  );
}
