import { mdiBattery, mdiChevronDown, mdiChevronRight, mdiSignal, mdiWifi } from '@mdi/js';
import { HeroBubble } from './hero-parts';
import { MdiIcon } from './parts';
import { SpentSample } from './spent-sample';

const ROWS = [
  { icon: 'silverware-fork-knife', tone: 'coral', name: 'Mamak Ali', meta: 'Today, Cash', amount: '−RM13.20' },
  { icon: 'heart-pulse', tone: 'pink', name: 'Guardian', meta: 'Yesterday', amount: '−RM15.90' },
  { icon: 'silverware-fork-knife', tone: 'coral', name: 'GRAB*FOOD', meta: 'Yesterday', amount: '−RM45.90' },
];

/** The phone's Home: the month by category on the Mint field, the review pill and Recent. The rings sweep as the hero opens. */
export function HeroPhone() {
  return (
    <div className="hero-ph">
      <div className="hp-status">
        <span>2:06</span>
        <span className="hp-status-icons">
          <MdiIcon path={mdiSignal} size={13} />
          <MdiIcon path={mdiWifi} size={13} />
          <MdiIcon path={mdiBattery} size={13} />
        </span>
      </div>
      <div className="hp-screen">
        <div className="hp-field">
          <div className="hp-head">
            <span className="hp-me">K</span>
            <span className="hp-hello">
              <span className="hp-date">Wed 14 Oct</span>
              <span className="hp-name">Afternoon, Kai</span>
            </span>
            <span className="hw-period">
              This month
              <MdiIcon path={mdiChevronDown} size={14} />
            </span>
          </div>
          <SpentSample small label="Spent" />
        </div>
        <div className="hp-review">
          <span className="hp-review-text">
            <span className="hp-review-title">3 to review</span>
            <span className="num hp-review-sub">RM115.80 waiting</span>
          </span>
          <span className="hx-btn hw-btn-ink hp-review-btn">
            Review
            <MdiIcon path={mdiChevronRight} size={16} />
          </span>
        </div>
        <div className="hp-rows">
          {ROWS.map((row) => (
            <div key={row.name} className="hp-row">
              <HeroBubble size={34} glyph={17} category={row.icon} tone={row.tone} />
              <span className="hx-rt">
                <span className="hx-rn hp-rn">{row.name}</span>
                <span className="hx-rm hp-rm">{row.meta}</span>
              </span>
              <span className="num hp-amt">{row.amount}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
