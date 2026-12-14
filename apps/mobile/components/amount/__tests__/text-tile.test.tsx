import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { TextTile } from '@/components/amount/text-tile';
import { PickerField } from '@/components/ui/picker-field';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
}));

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
    const input = screen.getByTestId('budget.bill-new.name');

    expect(input.props.className).toBe(
      'p-0 text-[15px] leading-[20px] font-display-semibold text-foreground',
    );
    expect(screen.getByText('Choose').props.className).toContain(
      'text-[15px] leading-[20px] font-display-semibold',
    );
    expect(StyleSheet.flatten(input.props.style)).toEqual({
      includeFontPadding: false,
      textAlignVertical: 'center',
    });
  });
});
