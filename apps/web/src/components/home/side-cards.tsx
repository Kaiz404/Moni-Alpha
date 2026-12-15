'use client';

import { axisMoney, firstDayOf, formatMoney, groupPlaces, nextDays, summarizeDebts, type FinanceDebtActivity } from '@repo/core';
import { miniMapStyles } from '@repo/design';
import Link from 'next/link';
import { useMemo } from 'react';
import { Icon } from '@/components/icon';
import { useSize } from '@/components/ledger/chart-parts';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { useMapsUsable } from '@/components/places/map-ground';
import { Block } from '@/components/states/skeleton';
import { useTheme } from '@/components/use-theme';
import { MAPS_KEY, staticCover, staticFrame, staticMapUrl } from '@/lib/google-maps';
import { miniMapPins } from '@/lib/places-view';
import type { Ledger } from '@/lib/ledger/use-ledger';

/** "Next 14 days": a timeline strip of what's due, then each bill and debt (W2-Home). */
export function NextDaysCard({ ledger }: { ledger: Ledger }) {
  const { money, projection, now, calendar, currency } = ledger;
  const next = useMemo(() => {
    const activities = Object.values(projection.debtActivitiesById) as FinanceDebtActivity[];
    const debts = summarizeDebts(Object.values(projection.debtsById).filter((debt) => debt.userId === ledger.userId), activities, now, currency, calendar);
    return nextDays({ bills: money.bills, comingUp: debts.comingUp, today: calendar.dayKey(now), currency });
  }, [money.bills, projection, now, currency, calendar, ledger.userId]);
  const today = calendar.dayKey(now);
  const label = (offset: number) => {
    const day = new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86_400_000);
    return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day.getUTCDay()]} ${day.getUTCDate()}`;
  };
  return (
    <section aria-label="Next 14 days" className="card next-card" data-card="next">
      <div className="next-head" data-block="next-head">
        <h2 className="card-title">Next 14 days</h2>
        {next.items.length > 0 && <span className="meta num">{formatMoney(next.setAsideMinor, currency)}, set aside</span>}
      </div>
      {next.items.length === 0 ? (
        <div className="tile-empty tile-empty-row">
          <span className="tile-empty-icon">
            <Glyph name="calendar-clock" size={20} />
          </span>
          <span className="row-text">
            <strong>No bills yet</strong>
            <span>Each bill shows here a few days before it&apos;s due.</span>
          </span>
        </div>
      ) : (
        <>
          <div className="timeline" aria-hidden="true" data-block="timeline">
            <span className="timeline-line" />
            {Array.from({ length: 15 }, (_, index) => (
              <span key={index} className="timeline-tick" data-week={index % 7 === 0 || undefined} style={{ left: `calc(8px + (100% - 16px) * ${index / 14})` }} />
            ))}
            <span className="timeline-dot timeline-today" style={{ left: 2 }} />
            {next.items.map((item) => {
              const category = item.categoryId ? projection.categoriesById[item.categoryId] : undefined;
              return (
                <span
                  key={item.key}
                  className="timeline-dot"
                  data-kind={item.kind}
                  style={{ left: `calc(8px + (100% - 16px) * ${item.offset / 14} - 6px)`, background: item.kind === 'bill' ? (category?.color ?? undefined) : undefined }}
                />
              );
            })}
            <span className="timeline-label" data-today="true" style={{ left: 0 }}>
              Today
            </span>
            <span className="timeline-label" style={{ left: 'calc(50% - 30px)', width: 60, textAlign: 'center' }}>
              {label(7)}
            </span>
            <span className="timeline-label" style={{ right: 0 }}>
              {label(14)}
            </span>
          </div>
          <ul className="next-rows">
            {next.items.slice(0, 4).map((item) => {
              const category = item.categoryId ? projection.categoriesById[item.categoryId] : undefined;
              return (
                <li key={item.key} className="next-row" data-block="next-row" data-tomorrow={item.when === 'Tomorrow' || undefined}>
                  <span className="next-when">{item.when}</span>
                  {item.kind === 'bill' ? (
                    <Bubble icon={category?.icon ?? 'calendar-clock'} color={category?.color ?? null} size={26} glyph={14} />
                  ) : (
                    <span className="initial-bubble">{item.name.split(' ')[1]?.charAt(0) ?? '?'}</span>
                  )}
                  <span className="next-name">{item.name}</span>
                  <span className="num next-amount">{formatMoney(item.amountMinor, currency)}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {next.items[0] && (
        <p className="bills-strip" data-only="phone" data-block="bills-strip">
          {next.items[0].name} {formatMoney(next.items[0].amountMinor, currency)} is due {next.items[0].when === 'Tomorrow' ? 'tomorrow' : next.items[0].when === 'Today' ? 'today' : `on ${next.items[0].when}`}
        </p>
      )}
    </section>
  );
}

/** The Map unavailable label's band at the tile's foot, which the pins keep clear of. */
const LABEL_ROOM = 44;

/**
 * Where you spend: a Maps Static API image of this month's three biggest places with their pins drawn on
 * top, styled like the phone's mini map. It is one image, not a live map, because Home loads far more
 * often than the map page. The whole tile opens the map.
 */
export function PlacesCard({ ledger }: { ledger: Ledger }) {
  const { transactions, currency, calendar, now, projection } = ledger;
  const places = useMemo(
    () =>
      groupPlaces(transactions, { currency, range: { from: firstDayOf(calendar.monthKey(now)), to: calendar.dayKey(now) } }, calendar).slice(0, 3),
    [transactions, currency, calendar, now],
  );
  const [ref, size] = useSize<HTMLAnchorElement>();
  const usable = useMapsUsable();
  const dark = useTheme().resolved === 'dark';
  const { width, height, zoom } = staticCover(size.width, size.height);
  const image = usable && Boolean(MAPS_KEY);
  // With no image, the pins keep above the Map unavailable label; there is no picture for them to line up with.
  const framed = height - (image ? 0 : LABEL_ROOM / zoom);
  const frame = width > 0 && height > 0 && places.length ? staticFrame(places.map((place) => ({ lat: place.latitude, lng: place.longitude })), width, framed, 36 / zoom) : null;
  const offset = { x: (size.width - width * zoom) / 2, y: (size.height - height * zoom) / 2 };
  const whole = (minor: number) => axisMoney(minor, currency);
  const pins = frame
    ? miniMapPins(places, ({ latitude, longitude }) => {
        const at = frame.at({ lat: latitude, lng: longitude });
        return { x: at.x * zoom + offset.x, y: at.y * zoom + offset.y };
      }, whole)
    : [];
  return (
    <section aria-label="Where you spend" className="card places-card" data-card="map">
      <div className="section-head">
        <h2 className="card-title">Where you spend</h2>
        {places.length > 0 && (
          <Link href="/home/places" className="see-all">
            Open map
            <Icon name="chevron-right" size={18} />
          </Link>
        )}
      </div>
      {places.length === 0 ? (
        <div className="tile-empty tile-empty-row">
          <span className="tile-empty-icon">
            <Glyph name="map-marker-outline" size={20} />
          </span>
          <span className="row-text">
            <strong>No places yet</strong>
            <span>Pay somewhere with location on and it lands here.</span>
          </span>
        </div>
      ) : (
        <Link
          ref={ref}
          href="/home/places"
          className="mini-map press"
          data-block="mini-map"
          aria-label={`Open map: ${places.map((place) => `${place.name}, ${whole(place.totalMinor)}`).join('; ')}`}
        >
          {image && frame && MAPS_KEY ? (
            // eslint-disable-next-line @next/next/no-img-element -- a Google image, sized by the request itself
            <img
              className="mini-map-image"
              alt=""
              width={width * zoom}
              height={height * zoom}
              style={{ left: offset.x, top: offset.y }}
              src={staticMapUrl({ key: MAPS_KEY, center: frame.center, zoom: frame.zoom, width, height, styles: dark ? miniMapStyles.dark : miniMapStyles.light })}
            />
          ) : (
            <span className="map-unavailable">Map unavailable</span>
          )}
          {pins.map((pin) => {
            const category = pin.categories[0]?.categoryId ? projection.categoriesById[pin.categories[0].categoryId] : undefined;
            return (
              <span key={pin.lead.id} className="map-pin" style={{ left: pin.x, top: pin.y }} title={pin.members.map((member) => member.name).join(' and ')}>
                <Bubble icon={category?.icon} color={category?.color ?? null} size={26} glyph={15} />
                <span className="num">{whole(pin.totalMinor)}</span>
                {pin.members.length > 1 && <span className="num pin-count">{pin.members.length}</span>}
              </span>
            );
          })}
        </Link>
      )}
    </section>
  );
}

/** Next 14 days before the first pull: the title at once, blocks for the timeline and four rows (the phone layout's one line). */
export function NextDaysCardBlocks() {
  return (
    <section aria-label="Next 14 days" aria-busy="true" className="card next-card" data-card="next">
      <div className="next-head" data-block="next-head">
        <h2 className="card-title">Next 14 days</h2>
      </div>
      <div className="timeline timeline-sk" data-block="timeline">
        <Block h={2} />
      </div>
      <ul className="next-rows" aria-hidden="true">
        {[70, 60, 76, 88].map((width) => (
          <li key={width} className="next-row" data-block="next-row">
            <span className="next-when">
              <Block w={56} h={11} />
            </span>
            <Block h={26} shape="circle" />
            <Block w={width} h={12} />
            <Block w={60} h={11} style={{ marginLeft: 'auto' }} />
          </li>
        ))}
      </ul>
      <span className="bills-strip bills-strip-sk" data-only="phone" data-block="bills-strip">
        <Block w="70%" h={14} />
      </span>
    </section>
  );
}

/** Where you spend before the first pull: the title and Open map at once, a block where the map lands. */
export function PlacesCardBlocks() {
  return (
    <section aria-label="Where you spend" aria-busy="true" className="card places-card" data-card="map">
      <div className="section-head">
        <h2 className="card-title">Where you spend</h2>
        <Link href="/home/places" className="see-all">
          Open map
          <Icon name="chevron-right" size={18} />
        </Link>
      </div>
      <span className="mini-map mini-map-sk" data-block="mini-map">
        <Block h={90} shape="card" style={{ height: '100%', borderRadius: 18 }} />
      </span>
    </section>
  );
}
