import './fact.css';
import { SITE_FACTS, factText, type SiteFactName } from '@/lib/site-facts';

/** A fact from site-facts: its words once confirmed, a marked "[CONFIRM: …]" placeholder until then. */
export function Fact({ name }: { name: SiteFactName }) {
  if (SITE_FACTS[name].confirmed) return <>{factText(name)}</>;
  return (
    <mark className="confirm" data-confirm={name}>
      {factText(name)}
    </mark>
  );
}

/** The support address, a mailto link once confirmed. */
export function SupportEmail({ className }: { className?: string }) {
  if (!SITE_FACTS.supportEmail.confirmed) return <Fact name="supportEmail" />;
  const email = factText('supportEmail');
  return (
    <a className={className} href={`mailto:${email}`}>
      {email}
    </a>
  );
}
