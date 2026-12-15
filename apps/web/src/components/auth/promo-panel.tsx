import { Icon } from '@/components/icon';
import { SpentSample } from '@/components/marketing/spent-sample';
import { PanelCat } from './auth-frame';

/** The panel beside Create account and Check your email: what Moni does, drawn with sample figures. */
export function PromoPanel() {
  return (
    <aside className="auth-panel" aria-label="About MoniCat">
      <span className="auth-panel-kicker">MoniCat, on the web and your phone</span>
      <h2>See where you spend.</h2>
      <p>Type it, snap a receipt, or let bank alerts do it. Moni sorts every payment into its category.</p>
      <div className="promo-card" aria-hidden="true">
        <SpentSample label="Spent in October" />
        <div className="promo-capture">
          <span className="promo-bubble">
            <Icon name="silverware-fork-knife" size={20} />
          </span>
          <span style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column' }}>
            <strong style={{ fontSize: 15 }}>GRAB*FOOD</strong>
            <span style={{ fontSize: 13, color: 'var(--color-on-lilac)' }}>Usual for you</span>
          </span>
          <strong className="num" style={{ fontSize: 15 }}>
            RM23.40
          </strong>
          <span className="promo-approve">
            <Icon name="check" size={18} />
            Approve
          </span>
        </div>
      </div>
      <PanelCat />
    </aside>
  );
}
