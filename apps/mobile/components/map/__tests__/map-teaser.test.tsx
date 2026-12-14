import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { MapTeaser } from '@/components/map/map-teaser';
import type { Place } from '@repo/core';

const mockNative: { hasGoogleMapsKey?: () => boolean } = {};
const mockMapProps = jest.fn();

jest.mock('@/modules/moni-android-apps', () => ({
  __esModule: true,
  get default() {
    return mockNative;
  },
}));
jest.mock('react-native-maps', () => {
  const { Text } = jest.requireActual('react-native');
  function MockMapView({
    children,
    ...props
  }: {
    children?: ReactNode;
  }) {
    mockMapProps(props);
    return (
      <>
        <Text>Google map</Text>
        {children}
      </>
    );
  }
  function MockMarker({ children }: { children?: ReactNode }) {
    return <>{children}</>;
  }
  return {
    __esModule: true,
    PROVIDER_GOOGLE: 'google',
    default: MockMapView,
    Marker: MockMarker,
  };
});
jest.mock('@/components/map/use-places', () => ({
  usePlaceSources: () => ({
    categoryLook: () => ({ name: 'Food', icon: 'food', color: null }),
  }),
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));

const bangsar = {
  id: 'bangsar',
  name: 'Bangsar',
  latitude: 3.13,
  longitude: 101.67,
  totalMinor: 29380,
  categories: [{ categoryId: 'food' }],
} as unknown as Place;

const card = (places: Place[]) => (
  <MapTeaser
    places={places}
    currency="MYR"
    onOpen={jest.fn()}
  />
);

describe('MapTeaser', () => {
  beforeEach(() => {
    mockMapProps.mockClear();
    delete mockNative.hasGoogleMapsKey;
  });

  it('draws a still map with the map page pin for each place', async () => {
    await render(card([bangsar]));
    expect(
      screen.getByText('Google map', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(
      screen.getByText('RM293', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(mockMapProps.mock.calls[0][0].liteMode).toBe(true);
    expect(screen.queryByText(/places?,|had a place/)).toBeNull();
  });

  it('pins only the three biggest places', async () => {
    const near = (id: string, totalMinor: number, offset: number) =>
      ({
        ...bangsar,
        id,
        name: id,
        totalMinor,
        latitude: 3 + offset,
        longitude: 101 + offset,
      }) as unknown as Place;
    await render(
      card([
        near('a', 40000, 0),
        near('b', 30000, 0.5),
        near('c', 20000, 1),
        near('d', 10000, 1.5),
      ]),
    );
    const hidden = { includeHiddenElements: true };
    expect(screen.getByText('RM400', hidden)).toBeTruthy();
    expect(screen.getByText('RM200', hidden)).toBeTruthy();
    expect(screen.queryByText('RM100', hidden)).toBeNull();
  });

  it('leaves the map out of a build with no Maps key, and keeps the card', async () => {
    mockNative.hasGoogleMapsKey = () => false;
    await render(card([bangsar]));
    expect(
      screen.queryByText('Google map', {
        includeHiddenElements: true,
      }),
    ).toBeNull();
    expect(screen.getByText('Where you spend')).toBeTruthy();
  });
});
