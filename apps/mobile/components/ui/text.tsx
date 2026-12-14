import { FunnelDisplay_400Regular } from '@expo-google-fonts/funnel-display/400Regular';
import { FunnelDisplay_600SemiBold } from '@expo-google-fonts/funnel-display/600SemiBold';
import { FunnelDisplay_700Bold } from '@expo-google-fonts/funnel-display/700Bold';
import {
  fontFaces,
  typeScale,
  type TypeStyle,
  type TypeVariant,
} from '@repo/design';
import { Children, createContext, useContext, type ReactNode } from 'react';
import {
  Text as RNText,
  useWindowDimensions,
  type TextProps as RNTextProps,
  type TextStyle,
} from 'react-native';

export const textFonts = {
  FunnelDisplay_400Regular,
  FunnelDisplay_600SemiBold,
  FunnelDisplay_700Bold,
} satisfies Record<
  (typeof fontFaces)[keyof typeof fontFaces]['expo'],
  unknown
>;

function variantStyle({
  face,
  size,
  line,
  tracking,
  uppercase,
}: TypeStyle): TextStyle {
  return {
    fontFamily: fontFaces[face].expo,
    fontSize: size,
    lineHeight: line,
    ...(tracking ? { letterSpacing: size * tracking } : {}),
  };
}

const variantStyles = Object.fromEntries(
  Object.entries(typeScale).map(([variant, style]) => [
    variant,
    variantStyle(style),
  ]),
) as Record<TypeVariant, TextStyle>;

export type TextVariant = TypeVariant;

const capsVariants = new Set(
  (Object.entries(typeScale) as [string, TypeStyle][])
    .filter(([, style]) => style.uppercase)
    .map(([variant]) => variant),
);

/** Android's `textTransform` follows the phone's language, so Turkish turns "Aiman" into "AİMAN"; `toUpperCase` does not. */
function capitalised(children: ReactNode): ReactNode {
  if (typeof children === 'string') return children.toUpperCase();
  return Children.map(children, (child) =>
    typeof child === 'string' ? child.toUpperCase() : child,
  );
}

export type TextProps = RNTextProps & { variant?: TextVariant };

const familyClass = /(^|\s)font-display(-semibold|-bold)?(\s|$)/;

// React Native nested Text inherits its parent's style, so a default family here would override a bold parent.
const InsideText = createContext(false);

/**
 * Every app text renders in Funnel Display. `variant` sets family, size, line
 * height and tracking from the V2F-Bible type scale (−0.02em from 18 up,
 * −0.03em on the hero, +0.04em on caps); without one, the `font-display*`
 * class in `className` picks the weight and Regular is the default.
 */
export function Text({
  variant,
  className,
  style,
  children,
  ...props
}: TextProps) {
  const nested = useContext(InsideText);
  const caps = variant !== undefined && capsVariants.has(variant);
  const needsDefaultFamily =
    !variant && !nested && !familyClass.test(className ?? '');
  return (
    <RNText
      className={
        needsDefaultFamily
          ? `font-display ${className ?? ''}`
          : className
      }
      style={variant ? [variantStyles[variant], style] : style}
      {...props}
    >
      {typeof children === 'string' ||
      typeof children === 'number' ? (
        caps ? capitalised(children) : children
      ) : (
        <InsideText.Provider value>
          {caps ? capitalised(children) : children}
        </InsideText.Provider>
      )}
    </RNText>
  );
}

/** Larger than this and a name or title gets a second line: one line cut it short at the phone's large text sizes (C7). */
const LARGE_TEXT = 1.1;

/** The most a header control's text grows, so the tab title beside it keeps its full width (C7). */
export const HEADER_CONTROL_SCALE = LARGE_TEXT;

/** `lines` at the normal text size, one more at a large one, so a name wraps instead of ending in "…". */
export function useNameLines(lines = 1): number {
  return useWindowDimensions().fontScale > LARGE_TEXT ? lines + 1 : lines;
}

/** A field's value type, 15/20 600, shared by `FieldValue` in a picker and a text tile's input. */
export const fieldValueText = 'text-[15px] leading-[20px] font-display-semibold';

/**
 * A field's or tile's value at one size, wrapping between words onto a second line and never
 * hyphenating or shrinking. A lone word stays on one line (C7).
 */
export function FieldValue({
  children,
  ...props
}: Omit<TextProps, 'children' | 'numberOfLines'> & { children: string }) {
  const words = children.trim().split(/\s+/).length;
  return (
    <Text
      {...props}
      numberOfLines={words > 1 ? 2 : 1}
      android_hyphenationFrequency="none"
    >
      {children}
    </Text>
  );
}
