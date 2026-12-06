'use client';

import { formatMoney } from '@repo/core';
import { ME } from '@repo/types';
import { Icon } from '@/components/icon';
import { Bubble } from '@/components/ledger/glyph';
import { recordedLine, recordedSplit, splitCardView } from '@/lib/chat-agent';
import type { ChatMessage } from '@/lib/chat-thread';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { billRefs, editSplitCard, recordSplitCard, undoSplitCard } from './ask';

type SplitMessage = Extract<ChatMessage, { kind: 'split' }>;

/** A person's round initial in the split's colours: the user first, then the people in order. */
export function Face({ name, tone, size = 32 }: { name: string; tone: number | 'me'; size?: number }) {
  return (
    <span aria-hidden="true" className="chat-split-face" data-tone={tone} style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}>
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

const toneOf = (key: string, index: number) => (key === ME ? 'me' : index % 5);

/**
 * Moni's split card (B2, B3, B5, C3): the bill and what it came to, one row per person with what they
 * had and their amount, then Record and Edit. Many bills add a grid of each person's part of each.
 * A follow-up folds this card into a line and shows the new one below it. Once its bills are split in
 * the ledger, from here or the split page, it shows that split as Recorded with Undo.
 */
export function SplitCard({ message, ledger }: { message: SplitMessage; ledger: Ledger }) {
  const { previous, state } = message;
  if (state.phase === 'replaced')
    return (
      <div className="chat-split-replaced motion-rise" data-testid="split-replaced">
        Earlier split, changed below
      </div>
    );
  const recorded = recordedSplit(message.definition, ledger.projection);
  const definition = recorded?.definition ?? message.definition;
  const bills = billRefs(ledger, definition.sources.map((source) => source.transactionId));
  const view = splitCardView(definition, bills, previous);
  if (!view)
    return (
      <p className="chat-bubble chat-bubble-moni" data-tone="error">
        These bills changed since Moni drafted this. Ask again.
      </p>
    );
  const money = (minor: number) => formatMoney(minor, view.currency);
  const category = view.categoryId ? ledger.projection.categoriesById[view.categoryId] : undefined;
  const others = view.people.filter((person) => person.key !== ME).map((person) => person.name);
  const categoryIds = new Set(bills.map((bill) => bill.categoryId));
  const [onlyCategory] = categoryIds;
  const categoryName = categoryIds.size === 1 && onlyCategory ? (ledger.projection.categoriesById[onlyCategory]?.name ?? null) : null;

  return (
    <>
      <div className="chat-card chat-split" role="group" aria-label={`Split of ${view.title} with ${others.join(', ')}`} data-testid="split-card">
        <div className="chat-split-head">
          {view.grid ? <Bubble icon="receipt-text" color={null} mdi size={32} /> : <Bubble icon={category?.icon} color={category?.color} size={32} />}
          <span className="chat-split-title">{view.title}</span>
          <span className="chat-split-total num">{money(view.totalMinor)}</span>
        </div>
        <ul className="chat-split-people">
          {view.people.map((person, index) => (
            <li key={person.key} className="chat-split-person">
              <Face name={person.name} tone={toneOf(person.key, index)} />
              <span className="chat-split-who">
                <span className="chat-split-name">{person.name}</span>
                {person.had && <span className="chat-split-had meta">{person.had}</span>}
              </span>
              <span className="chat-split-amount">
                <span className="num chat-split-amount-value">
                  {person.wasMinor !== null && <s className="chat-split-was">{money(person.wasMinor)}</s>}
                  <span data-changed={person.wasMinor === null ? undefined : person.amountMinor < person.wasMinor ? 'down' : 'up'}>{money(person.amountMinor)}</span>
                </span>
                <span className="meta">{person.key === ME ? 'your share' : 'owes you'}</span>
              </span>
            </li>
          ))}
        </ul>
        {view.grid && (
          <table className="chat-split-grid num">
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Bill</span>
                </th>
                {view.people.map((person, index) => (
                  <th key={person.key} scope="col" aria-label={person.name}>
                    <Face name={person.name} tone={toneOf(person.key, index)} size={20} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.grid.map((bill) => (
                <tr key={bill.id}>
                  <th scope="row">{bill.name}</th>
                  {bill.parts.map((part, index) => (
                    <td key={view.people[index]!.key} data-none={part === 0 || undefined}>
                      {part === 0 ? 'none' : money(part)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {view.spreadExtras && <span className="meta chat-split-note">Tax and service shared by what each had</span>}
        {recorded ? (
          <div className="chat-split-actions motion-rise" key="done">
            <span className="chat-split-recorded">
              <Icon name="check" size={18} />
              Recorded
            </span>
            <button type="button" className="btn btn-sand press chat-split-btn" onClick={() => undoSplitCard(message.id, ledger)}>
              Undo
            </button>
          </div>
        ) : (
          <div className="chat-split-actions" key="open">
            <button type="button" className="btn btn-ink press chat-split-btn" onClick={() => recordSplitCard(message.id, ledger)}>
              Record
            </button>
            <button type="button" className="btn btn-sand press chat-split-btn" onClick={() => editSplitCard(message.id)}>
              Edit
            </button>
          </div>
        )}
      </div>
      {recorded && <p className="chat-bubble chat-bubble-moni motion-rise">{recordedLine(view, categoryName)}</p>}
    </>
  );
}
