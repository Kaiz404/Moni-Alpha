import { act } from '@testing-library/react-native';
import { DeviceEventEmitter } from 'react-native';
import { State } from 'react-native-gesture-handler';
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

/**
 * A finger on a chart, one event at a time as the phone sends them, so a test can read the
 * tooltip while the finger is still down. `chart` is the plot's prefix, as `home.chart`. Points sit at
 * y 80 unless a test gives one.
 */
export function finger(chart: string) {
  const emit = (gesture: 'drag' | 'hold', event: object) =>
    DeviceEventEmitter.emit('onGestureHandlerEvent', {
      handlerTag: getByGestureTestId(`${chart}.${gesture}`).handlerTag,
      numberOfPointers: 1,
      y: 80,
      translationY: 0,
      ...event,
    });
  // A gesture rebuilt by the last render reaches the handler registry a tick later, as on a phone.
  const send = (run: () => void) =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      run();
    });
  let active: 'drag' | 'hold' | null = null;
  return {
    /** The finger lands; neither gesture has started yet. */
    down: (x: number, y = 80) =>
      send(() => {
        emit('drag', { oldState: State.UNDETERMINED, state: State.BEGAN, x, y });
        emit('hold', { oldState: State.UNDETERMINED, state: State.BEGAN, x, y });
      }),
    /** A sideways move past the slop: the drag starts and the hold fails. */
    drag: (x: number, y = 80) =>
      send(() => {
        active = 'drag';
        emit('drag', { oldState: State.BEGAN, state: State.ACTIVE, x, y });
        emit('hold', { oldState: State.BEGAN, state: State.FAILED, x, y });
      }),
    /** Still for 200 ms: the hold starts and cancels the drag. */
    hold: (x: number, y = 80) =>
      send(() => {
        active = 'hold';
        emit('hold', { oldState: State.BEGAN, state: State.ACTIVE, x, y });
        emit('drag', { oldState: State.BEGAN, state: State.CANCELLED, x, y });
      }),
    move: (x: number, y = 80) => send(() => emit(active!, { state: State.ACTIVE, x, y })),
    up: (x: number, y = 80) =>
      send(() => {
        if (active) emit(active, { oldState: State.ACTIVE, state: State.END, x, y });
        else {
          emit('drag', { oldState: State.BEGAN, state: State.FAILED, x, y });
          emit('hold', { oldState: State.BEGAN, state: State.FAILED, x, y });
        }
        active = null;
      }),
    /** The finger heads up the page before either gesture starts. */
    scroll: (x: number, y = 80) =>
      send(() => {
        emit('drag', { oldState: State.BEGAN, state: State.FAILED, x, y, translationY: -20 });
        emit('hold', { oldState: State.BEGAN, state: State.FAILED, x, y, translationY: -20 });
      }),
  };
}
