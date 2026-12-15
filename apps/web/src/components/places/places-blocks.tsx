'use client';

import { placeDays, placeRange, placeRanges, placesSpan } from '@repo/core';
import { Icon } from '@/components/icon';
import { Bubble } from '@/components/ledger/glyph';
import { useQueryParams } from '@/components/ledger/use-query-param';
import { Block } from '@/components/states/skeleton';
import { readPlacesQuery } from '@/lib/places-view';
import { useViewPref } from '@/lib/view-prefs';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { DayGrid } from './day-grid';

const ignore = () => {};

/** A filter chip before the rows: "All" is known from the address, a picked category or wallet's name is not. */
function ChipBlocks({ label, icon, picked }: { label: string; icon: string; picked: boolean }) {
  return (
    <button type="button" className="map-chip press" disabled>
      {picked ? <Block shape="circle" h={26} /> : <Bubble icon={icon} color={null} size={26} glyph={15} />}
      <span className="map-chip-label">{label}</span>
      {picked ? <Block w={84} h={14} /> : 'All'}
      <Icon name="chevron-down" size={18} />
    </button>
  );
}

/**
 * Where you spend's first load (W2-States): the range, the pickers, Places' sort and the cards' titles at once; the map,
 * the totals, the places and the days' rows wait in blocks.
 */
export function PlacesBlocks({ ledger }: { ledger: Ledger }) {
  const [params, setParams] = useQueryParams();
  const [savedRange, saveRange] = useViewPref('places_range');
  const [savedSort, saveSort] = useViewPref('places_sort');
  const query = readPlacesQuery(params, { range: savedRange, sort: savedSort });
  const ranges = placeRanges(ledger.now, ledger.calendar);
  const range = placeRange(query.range, ledger.now, ledger.calendar);
  const days = ledger.mounted && range.span ? placeDays(placesSpan(range, [], ledger.calendar.dayKey(ledger.now), ledger.calendar)) : [];
  return (
    <div className="places" data-screen="places" aria-busy="true">
      <div className="map-filters">
        <span className="map-float pseg-wrap">
          <span className="pseg" role="radiogroup" aria-label="Range">
            <span className="pseg-pill" aria-hidden="true" style={{ width: 'calc((100% - 6px) / 3)', transform: `translateX(${ranges.findIndex((each) => each.key === range.key) * 100}%)` }} />
            {ranges.map((each) => (
              <button key={each.key} type="button" role="radio" aria-checked={each.key === range.key} onClick={() => {
                  saveRange(each.key);
                  setParams({ range: null });
                }}>
                {each.label}
              </button>
            ))}
          </span>
        </span>
        <span className="map-chips">
          <ChipBlocks label="Category" icon="shape-outline" picked={query.categoryId !== null} />
          <ChipBlocks label="Wallets" icon="wallet-outline" picked={query.walletId !== null} />
        </span>
      </div>
      <div className="places-stage">
        <div className="places-map" data-wait data-block="places-map">
          <Block shape="card" h={0} style={{ height: '100%' }} />
        </div>
      </div>
      <aside aria-label="Places" className="card places-side">
        <div className="side-panel side-places">
          <div className="side-list">
            <div className="side-summary" data-block="side-summary">
              <span className="caps">Spent at places</span>
              <div className="side-hero-line">
                <span className="side-hero num">
                  <Block w={150} h={28} />
                </span>
                <span className="side-hero-of">
                  <Block w={80} h={13} />
                </span>
              </div>
              <p className="side-sentence">
                <Block w={240} h={13} />
              </p>
            </div>
            <div className="side-list-head" data-block="side-list-head">
              <span className="caps">Places</span>
              <span className="pseg pseg-sm" role="radiogroup" aria-label="Sort places">
                <span className="pseg-pill" aria-hidden="true" style={{ transform: `translateX(${query.sort === 'visits' ? 100 : 0}%)` }} />
                <button type="button" role="radio" aria-checked={query.sort === 'spent'} onClick={() => {
                    saveSort('spent');
                    setParams({ sort: null });
                  }}>
                  Spent
                </button>
                <button type="button" role="radio" aria-checked={query.sort === 'visits'} onClick={() => {
                    saveSort('visits');
                    setParams({ sort: null });
                  }}>
                  Visits
                </button>
              </span>
            </div>
            <ul className="place-rows">
              {[136, 104, 120, 92, 128].map((width, index) => (
                <li key={index}>
                  <span className="place-row" data-block="place-row">
                    <Block shape="circle" h={38} />
                    <span className="row-text">
                      <span className="row-title">
                        <Block w={width} h={14} />
                      </span>
                      <span className="row-meta">
                        <Block w={width + 20} h={12} />
                      </span>
                    </span>
                    <span className="place-amount">
                      <Block w={72} h={14} />
                      <Block w={64} h={4} />
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
      <DayGrid ledger={ledger} places={[]} days={days} rangeLabel={range.label} emptyLine="" litId={null} onPick={ignore} onHover={ignore} waiting />
      <section aria-label="Without a place" className="card without-card" data-only="sidebar rail rail-one-column">
        <div className="card-head" data-block="without-title">
          <h2 className="card-title">Without a place</h2>
          <span className="num without-total">
            <Block w={72} h={14} />
          </span>
        </div>
        <p className="without-line">Bills and online buys never need one.</p>
        <div className="without-head" data-block="without-head">
          <span className="tick" aria-hidden="true" />
          <Block w={80} h={11} />
        </div>
        <ul className="without-rows">
          {[120, 96, 132, 108].map((width, index) => (
            <li key={index} className="without-row" data-block="without-row">
              <span className="tick" aria-hidden="true" />
              <Block shape="circle" h={32} />
              <span className="row-text">
                <span className="row-title">
                  <Block w={width} h={14} />
                </span>
                <span className="row-meta">
                  <Block w={width + 16} h={12} />
                </span>
              </span>
              <span className="num without-amount">
                <Block w={64} h={14} />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
