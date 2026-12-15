import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { I18nManager, Keyboard, StyleSheet, TextInput } from 'react-native';

import { TextTile } from '@/components/amount/text-tile';
import { PickerField } from '@/components/ui/picker-field';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  withUniwind: <T,>(component: T) => component,
}));

const NAME = 'Kuala Lumpur Wholesale Flowers and Gifts Supplier Sdn Bhd';

function Named({ start = '' }: { start?: string }) {
  const [name, setName] = useState(start);
  return (
    <TextTile
      testID="budget.bill-new.name"
      label="Bill name"
      icon="repeat"
      value={name}
      onChangeText={setName}
    />
  );
}

const input = () => screen.getByTestId('budget.bill-new.name');
const inputOpacity = () => StyleSheet.flatten(input().props.style).opacity;
const restingCopies = () => screen.queryAllByText(NAME);

afterEach(() => jest.restoreAllMocks());

describe('TextTile', () => {
  it('sets its input on the same 15/20 line as the picker value beside it, unpadded on Android', async () => {
    await render(
      <>
        <TextTile
          testID="budget.bill-new.name"
          label="Bill name"
          icon="repeat"
          placeholder="e.g. Unifi fibre"
          value=""
          onChangeText={() => {}}
        />
        <PickerField
          testID="budget.bill-new.due"
          label="Due"
          value="Choose"
          icon="calendar"
          onPress={() => {}}
        />
      </>,
    );

    expect(input().props.className).toBe(
      'p-0 text-[15px] leading-[20px] font-display-semibold text-foreground',
    );
    expect(screen.getByText('Choose').props.className).toContain(
      'text-[15px] leading-[20px] font-display-semibold',
    );
    expect(StyleSheet.flatten(input().props.style)).toEqual({
      includeFontPadding: false,
      textAlignVertical: 'center',
      paddingHorizontal: 2,
      textAlign: 'left',
      opacity: 1,
    });
  });
});

describe('a text tile shows its value once', () => {
  it('while typed in, only the input shows the name', async () => {
    await render(<Named />);
    await fireEvent(input(), 'focus');
    await fireEvent.changeText(input(), NAME);
    expect(inputOpacity()).toBe(1);
    expect(restingCopies()).toHaveLength(0);
  });

  it('at rest, one line from its start cut at the end, with the input hidden beneath', async () => {
    await render(<Named start={NAME} />);
    expect(inputOpacity()).toBe(0);
    expect(restingCopies()).toHaveLength(1);
    expect(restingCopies()[0].props.numberOfLines).toBe(1);
  });

  it('comes to rest when Back closes the keyboard, though Android keeps the input focused', async () => {
    let hidden: () => void = () => {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: () => void) => {
      if (event === 'keyboardDidHide') hidden = listener;
      return { remove: () => {} };
    }) as unknown as typeof Keyboard.addListener);
    jest.spyOn(TextInput.prototype, 'blur').mockImplementation(function (this: TextInput) {
      this.props.onBlur?.({} as never);
    });
    await render(<Named />);
    await fireEvent(input(), 'focus');
    await fireEvent.changeText(input(), NAME);
    await act(() => hidden());
    expect(inputOpacity()).toBe(0);
    expect(restingCopies()).toHaveLength(1);
  });
});

describe('the resting name beside the input', () => {
  const resting = () => StyleSheet.flatten(restingCopies()[0].props.style);

  it('has 2 dp of room each side for the first glyph, as the input has, and the wrapper pulls out by 2', async () => {
    await render(<Named start={NAME} />);
    expect(resting()).toMatchObject({ paddingHorizontal: 2, textAlign: 'left' });
    expect(StyleSheet.flatten(input().props.style).paddingHorizontal).toBe(2);
    expect(StyleSheet.flatten(input().parent?.props.style).marginHorizontal).toBe(-2);
  });

  it('aligns to the right on a right-to-left phone, like the typed name', async () => {
    jest.replaceProperty(I18nManager, 'isRTL', true);
    await render(<Named start={NAME} />);
    expect(resting().textAlign).toBe('right');
  });

  it('keeps all 57 characters typed, with no limit short of the bill name rule', async () => {
    await render(<Named />);
    await fireEvent(input(), 'focus');
    await fireEvent.changeText(input(), NAME);
    expect(input().props.value).toHaveLength(57);
    expect(input().props.maxLength).toBeUndefined();
  });
});

describe('on a right-to-left phone', () => {
  it('starts the typed name on the right, where its label and the resting name start', async () => {
    jest.replaceProperty(I18nManager, 'isRTL', true);
    await render(<Named />);
    expect(StyleSheet.flatten(input().props.style).textAlign).toBe('right');
  });
});
