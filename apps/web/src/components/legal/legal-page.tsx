import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFrame } from '@/components/account/site-frame';
import { Fact, SupportEmail } from '@/components/marketing/fact';
import type { Block, Inline, LegalKind } from './doc';
import { legalDoc } from './docs';
import './legal.css';

export function legalMetadata(kind: LegalKind): Metadata {
  return { title: `${legalDoc(kind).title} | Moni`, alternates: { canonical: `/${kind}` } };
}

/** `2026-11-28` as "28 November 2026". */
export function formatUpdated(day: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

function Runs({ runs }: { runs: readonly Inline[] }) {
  return runs.map((run, index) => {
    if (run.kind === 'text') return run.text;
    if (run.kind === 'fact') {
      return run.name === 'supportEmail' ? <SupportEmail key={index} /> : <Fact key={index} name={run.name} />;
    }
    if (!run.href.startsWith('/')) {
      return (
        <a key={index} href={run.href}>
          {run.text}
        </a>
      );
    }
    return (
      <Link key={index} href={run.href}>
        {run.text}
      </Link>
    );
  });
}

function LegalBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case 'p':
      return (
        <p>
          <Runs runs={block.content} />
        </p>
      );
    case 'h3':
      return (
        <h3>
          <Runs runs={block.content} />
        </h3>
      );
    case 'ul':
      return (
        <ul>
          {block.items.map((item, index) => (
            <li key={index}>
              <Runs runs={item} />
            </li>
          ))}
        </ul>
      );
    case 'table':
      return (
        <table>
          <thead>
            <tr>
              {block.head.map((cell, index) => (
                <th key={index}>
                  <Runs runs={cell} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, index) => (
                  <td key={index}>
                    <Runs runs={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
  }
}

/** The privacy policy or the terms, from `docs/legal`. */
export function LegalPage({ kind }: { kind: LegalKind }) {
  const doc = legalDoc(kind);
  return (
    <SiteFrame>
      <article className="legal">
        <header className="legal-head">
          <h1 className="site-title">{doc.title}</h1>
          <p className="site-lede">
            <Runs runs={doc.summary} />
          </p>
          <p className="site-small">
            Last updated: <time dateTime={doc.updated}>{formatUpdated(doc.updated)}</time>
          </p>
        </header>
        <div className="legal-columns">
          <nav className="legal-toc" aria-label="Contents">
            <span className="caps">Contents</span>
            <ol>
              {doc.sections.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`}>{section.heading}</a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="legal-body">
            {doc.sections.map((section, index) => (
              <section key={section.id} id={section.id} aria-labelledby={`${section.id}-h`}>
                <h2 id={`${section.id}-h`}>
                  <span className="legal-num">{index + 1}.</span> {section.heading}
                </h2>
                {section.blocks.map((block, blockIndex) => (
                  <LegalBlock key={blockIndex} block={block} />
                ))}
              </section>
            ))}
          </div>
        </div>
      </article>
    </SiteFrame>
  );
}
