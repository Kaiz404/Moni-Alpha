import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  I18nManager,
  Keyboard,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
  type TextStyle,
} from 'react-native';

import type { IconSymbolName } from '@/components/ui/icon-symbol';
import { FieldGlyph } from '@/components/ui/picker-field';
import { fieldValueText, Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import type { TestId } from '@/lib/test-ids';

/** An `AmountPage` listens here, so its keypad steps aside and its button rides above the keyboard while a tile is typed in. */
export const TypingContext = createContext<((typing: boolean) => void) | null>(null);

type TextTileProps = Pick<
  TextInputProps,
  | 'value'
  | 'onChangeText'
  | 'placeholder'
  | 'autoCapitalize'
  | 'autoComplete'
  | 'maxLength'
  | 'multiline'
  | 'onBlur'
  | 'onFocus'
  | 'keyboardType'
  | 'returnKeyType'
  | 'accessibilityLabel'
> & {
  testID: TestId;
  label: string;
  icon: IconSymbolName;
  /** Before the input on its line, such as a currency symbol. */
  prefix?: string;
  /** Beside the input, inside the tile, such as a button that fills it. */
  trailing?: ReactNode;
};

/**
 * Android draws a placeholder without the line-height span a typed value gets, padded for the font's
 * tallest glyphs, so without this it sits about 1 dp above a `FieldValue` beside it.
 */
const inputLine: TextStyle = { includeFontPadding: false, textAlignVertical: 'center' };

/**
 * The first glyph of a resting name lost its left edge on an Android 15 right-to-left phone at text size
 * 1.15: the text view clips what overhangs its box, and its box ended where the glyph began. Both layers
 * pad by this and the wrapper pulls out by the same, so they hold their place and the glyph has room.
 */
const GLYPH_ROOM = 2;
const glyphRoom: TextStyle = { paddingHorizontal: GLYPH_ROOM };

/**
 * The typed field, shaped like `PickerField`
 * (V2A-CaptureType): 60 tall, a 32 bubble, label 12/16 over a 15/20 600 input.
 */
export function TextTile({
  testID,
  label,
  icon,
  prefix,
  trailing,
  ...input
}: TextTileProps) {
  const tokens = useThemeTokens();
  const setTyping = useContext(TypingContext);
  const ref = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) return;
    // Android keeps a field focused after Back closes the keyboard, which would leave the keypad away.
    const hide = Keyboard.addListener('keyboardDidHide', () => ref.current?.blur());
    return () => hide.remove();
  }, [focused]);
  // An Android input can't end a long line with … and scrolls it to its end, so at rest the value is
  // drawn as text from its start, cut at the end (C7), over the input hidden beneath for the next tap.
  const textAlign = I18nManager.isRTL ? 'right' : 'left';
  const atRest = !focused && !input.multiline && !!input.value;
  const field = (layout: string) => (
    <View className={layout} style={{ marginHorizontal: -GLYPH_ROOM }}>
      <TextInput
        ref={ref}
        testID={testID}
        accessibilityLabel={label}
        className={`p-0 ${fieldValueText} text-foreground`}
        style={[
          inputLine,
          glyphRoom,
          // An Android input puts Latin text on the left even on a right-to-left phone, where the
          // label and the resting text start on the right.
          { textAlign, opacity: atRest ? 0 : 1 },
        ]}
        placeholderTextColor={tokens.muted}
        {...input}
        onFocus={(event) => {
          setFocused(true);
          setTyping?.(true);
          input.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          setTyping?.(false);
          input.onBlur?.(event);
        }}
      />
      {atRest ? (
        <Text
          pointerEvents="none"
          importantForAccessibility="no"
          numberOfLines={1}
          className={`absolute inset-0 ${fieldValueText} text-foreground`}
          style={[inputLine, glyphRoom, { textAlign }]}
        >
          {input.value}
        </Text>
      ) : null}
    </View>
  );
  return (
    <View className="min-h-[60px] flex-row items-center gap-2.5 rounded-tile bg-sand py-2 pl-2.5 pr-3">
      <FieldGlyph name={icon} />
      <View className="min-w-[72px] flex-1 gap-px">
        <Text className="text-[12px] leading-[16px] text-ink-2">
          {label}
        </Text>
        {prefix ? (
          <View className="flex-row items-center">
            <Text className={`${fieldValueText} text-muted`}>
              {prefix}
            </Text>
            {field('min-w-0 flex-1')}
          </View>
        ) : (
          field('')
        )}
      </View>
      {trailing}
    </View>
  );
}
