'use client';

import { byCategoryRank, moveCategory, planCategoryArrangement, reorderSlot, type FinanceCategory } from '@repo/core';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { NewCategoryDialog } from '@/components/categories/new-category';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { Block } from '@/components/states/skeleton';
import { categoriesSeen } from '@/lib/category-pick';
import { commit, planContext } from '@/lib/ledger/commit';
import { useLedger } from '@/lib/ledger/use-ledger';

const ROW = 56;
/** Name widths for the first load's block rows (W2-States). */
const BLOCK_NAMES = [96, 128, 84, 112, 72, 140, 104, 90];
const KINDS = [
  { key: 'expense', label: 'Expenses' },
  { key: 'income', label: 'Income' },
] as const;

type Kind = (typeof KINDS)[number]['key'];
type Drag = { id: string; from: number; y: number; offset: number; order: string[] };

/**
 * Settings › Categories (#170, the phone's V2A-Categories): one flat list a type, in the user's order.
 * Reorder gives each row a drag handle and an eye; a hidden category leaves every pick and filter, and
 * rows filed under it keep it. Alt and an arrow moves the focused handle. Every change saves at once.
 */
export function CategoriesSection() {
  const ledger = useLedger();
  const [kind, setKind] = useState<Kind>('expense');
  const [reordering, setReordering] = useState(false);
  const [making, setMaking] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const handles = useRef(new Map<string, HTMLButtonElement>());

  const listed = categoriesSeen(ledger)
    .filter((category) => category.isActive && category.type === kind)
    .sort(byCategoryRank);
  const shown = reordering ? listed : listed.filter((category) => !category.hidden);
  const ids = listed.map((category) => category.id);
  const key = ids.join('|');
  useEffect(() => setDrag(null), [key]);

  const save = (order: readonly string[], flip?: string) => {
    const hiddenOf = new Map(listed.map((category) => [category.id, category.hidden]));
    const list = order.map((id) => ({ id, hidden: id === flip ? !hiddenOf.get(id) : (hiddenOf.get(id) ?? false) }));
    const name = flip ? listed.find((category) => category.id === flip)?.name : null;
    const done = !flip ? 'Category moved' : hiddenOf.get(flip) ? `${name} is back in your picks` : `${name} is hidden from your picks`;
    commit(planCategoryArrangement(list, ledger.categoryPrefs, planContext(ledger.userId)), done);
  };

  const follow = (state: Drag, clientY: number): Drag => {
    const offset = Math.min(Math.max(clientY - state.y, -state.from * ROW), (ids.length - 1 - state.from) * ROW);
    const order = ids.filter((id) => id !== state.id);
    order.splice(reorderSlot(state.from, offset, ROW, ids.length), 0, state.id);
    return { ...state, offset, order };
  };

  const handle = (category: FinanceCategory, index: number) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrag({ id: category.id, from: index, y: event.clientY, offset: 0, order: ids });
    },
    onPointerMove: (event: PointerEvent<HTMLButtonElement>) => setDrag((state) => (state?.id === category.id ? follow(state, event.clientY) : state)),
    onPointerUp: () => {
      if (drag?.id !== category.id) return;
      setDrag(null);
      if (drag.order.join('|') !== key) save(drag.order);
    },
    onPointerCancel: () => setDrag(null),
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      const step = event.altKey ? (event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0) : 0;
      if (!step || !ids[index + step]) return;
      event.preventDefault();
      save(moveCategory(ids, category.id, index + step));
      requestAnimationFrame(() => handles.current.get(category.id)?.focus());
    },
  });

  return (
    <section className="set-card" aria-labelledby="categories-title" data-loaded={ledger.loaded || undefined}>
      <div className="set-head">
        <h2 id="categories-title" className="set-title">
          Categories
        </h2>
        <button type="button" className="btn btn-sand press" onClick={() => setMaking(true)}>
          <Glyph name="plus" size={18} />
          New category
        </button>
      </div>

      <div className="cat-tools">
        <div className="mn-seg" role="group" aria-label="Category type">
          {KINDS.map((each) => (
            <button key={each.key} type="button" aria-pressed={kind === each.key} onClick={() => setKind(each.key)}>
              {each.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`btn press ${reordering ? 'btn-ink' : 'btn-sand'}`}
          aria-pressed={reordering}
          onClick={() => setReordering((on) => !on)}
        >
          {reordering ? (
            'Done'
          ) : (
            <>
              <Glyph name="swap-vertical" size={18} />
              Reorder
            </>
          )}
        </button>
      </div>

      {!ledger.loaded ? (
        <ol className="set-group cat-list" aria-busy="true" aria-label={`${kind === 'expense' ? 'Expense' : 'Income'} categories`} style={{ height: BLOCK_NAMES.length * ROW }}>
          {BLOCK_NAMES.map((width, index) => (
            <li key={index} className="cat-row" data-block="cat-row" aria-hidden="true" data-first={index === 0 || undefined} style={{ transform: `translateY(${index * ROW}px)` }}>
              <span className="cat-look">
                <Block shape="circle" h={34} />
                <Block w={width} h={13} />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <ol className="set-group cat-list" aria-label={`${kind === 'expense' ? 'Expense' : 'Income'} categories`} data-reordering={reordering || undefined} style={{ height: shown.length * ROW }}>
          {shown.map((category, index) => {
            const lifted = drag?.id === category.id;
            const slot = drag ? drag.order.indexOf(category.id) : index;
            const y = lifted ? drag.from * ROW + drag.offset : slot * ROW;
            return (
              <li
                key={category.id}
                className="cat-row"
                data-block="cat-row"
                data-lifted={lifted || undefined}
                data-hidden={category.hidden || undefined}
                data-first={slot === 0 || undefined}
                style={{ transform: `translateY(${y}px)` }}
              >
                {reordering && (
                  <button
                    ref={(element) => {
                      if (element) handles.current.set(category.id, element);
                      else handles.current.delete(category.id);
                    }}
                    type="button"
                    className="cat-handle"
                    aria-label={`Move ${category.name}`}
                    aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                    title="Drag, or Alt and an arrow, to move"
                    {...handle(category, index)}
                  >
                    <Glyph name="drag" size={22} />
                  </button>
                )}
                <span className="cat-look">
                  <Bubble icon={category.icon} color={category.color} size={34} glyph={17} />
                  <span className="cat-name">{category.name}</span>
                </span>
                {reordering && (
                  <button
                    type="button"
                    role="switch"
                    className="icon-btn cat-eye press"
                    aria-checked={!category.hidden}
                    aria-label={`Show ${category.name} in picks`}
                    onClick={() => save(ids, category.id)}
                  >
                    <Glyph name={category.hidden ? 'eye-off-outline' : 'eye-outline'} size={20} />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {making && <NewCategoryDialog ledger={ledger} type={kind} onClose={() => setMaking(false)} />}
    </section>
  );
}
