import { Children, useRef, type ReactNode } from 'react';
import {
  ScrollView,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { Text } from '@/components/ui/text';

/** The page's side padding: the rail runs edge to edge and its first item lines up with the page. */
const INSET = 20;

/**
 * CU-EW A: a caps label over one side-scrolling row of choices. It opens with the pick in view.
 */
export function PickRail({
  label,
  selected,
  gap,
  children,
}: {
  label: string;
  /** The index of the picked child. */
  selected: number;
  gap: number;
  children: ReactNode;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const shown = useRef(false);
  return (
    <View className="gap-1.5">
      <Text
        variant="caps"
        className="text-muted"
      >
        {label}
      </Text>
      <ScrollView
        ref={scroll}
        horizontal
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ marginHorizontal: -INSET }}
        contentContainerStyle={{
          gap,
          paddingHorizontal: INSET,
          paddingVertical: 4,
        }}
      >
        {Children.map(children, (child, index) => (
          <View
            onLayout={
              index === selected
                ? (event) => {
                    if (shown.current) return;
                    shown.current = true;
                    scroll.current?.scrollTo({
                      x: Math.max(
                        0,
                        event.nativeEvent.layout.x - INSET,
                      ),
                      animated: false,
                    });
                  }
                : undefined
            }
          >
            {child}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
