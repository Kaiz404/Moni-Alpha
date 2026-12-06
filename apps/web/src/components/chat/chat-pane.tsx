'use client';

import { budgetPickChips, dayHeading, suggestTargetName } from '@repo/core';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AskMoniMark, Cat } from '@/components/brand';
import { Icon } from '@/components/icon';
import { Glyph } from '@/components/ledger/glyph';
import { ResizeHandle, useRootWidth, useStoredSize } from '@/components/ledger/resize-handle';
import { ReportDialog, type ReportSubject } from '@/components/report/report-dialog';
import { useShellApi } from '@/components/shell/shell-context';
import { setShell, useShell } from '@/components/shell/shell-store';
import { activityItems } from '@/lib/activity-items';
import { parseActivityQuery } from '@/lib/activity-query';
import { addOffer, recordedSplit } from '@/lib/chat-agent';
import { chatStarters } from '@/lib/chat-starters';
import { lookingAt, questionBefore, reportableAnswer, type ChatMessage } from '@/lib/chat-thread';
import { destinationOf } from '@/lib/nav';
import { PANE_SPANS } from '@/lib/sizes';
import { useLedger } from '@/lib/ledger/use-ledger';
import { AnswerCardView } from './answer-card';
import { ask, notNowForChat, turnOnAndAnswer, type AskFrom } from './ask';
import { answerBudgetStep } from './budget-ask';
import { BillChips } from './bill-chips';
import { BudgetDraftCard } from './budget-draft-card';
import { ConsentDialog } from './consent-dialog';
import { DraftCard } from './draft-card';
import { Face, SplitCard } from './split-card';
import './chat.css';

function Typing() {
  return (
    <span role="img" aria-label="Moni is writing" className="chat-typing">
      {[0, 1, 2].map((dot) => (
        <span key={dot} className="chat-coin" style={{ animationDelay: `${dot * 120}ms` }} />
      ))}
    </span>
  );
}

/** `onReport`: an AI answer, with Report this answer under it. */
function MoniTurn({
  id,
  mood = 'neutral',
  onReport,
  children,
}: {
  id: string;
  mood?: 'neutral' | 'thinking';
  onReport?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="chat-moni">
      <Cat size={30} ground="ink" tile mood={mood} id={`turn-${id}`} />
      <div className="chat-moni-body">
        {children}
        {onReport && (
          <button type="button" className="chat-report press" aria-label="Report this answer" title="Report this answer" aria-haspopup="dialog" onClick={onReport}>
            <Icon name="flag-outline" size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

/** `open`: the thread's last message, so a budget question still takes its choices. */
function Message({ message, from, open, onReport }: { message: ChatMessage; from: AskFrom; open: boolean; onReport: (message: ChatMessage) => void }) {
  const { run } = useShellApi();
  const report = reportableAnswer(message) ? () => onReport(message) : undefined;
  if (message.role === 'user')
    return (
      <div className="chat-me">
        <p className="chat-bubble chat-bubble-me">{message.text}</p>
      </div>
    );
  switch (message.kind) {
    case 'thinking':
      return (
        <MoniTurn id={message.id} mood="thinking">
          <div className="chat-bubble chat-bubble-moni">
            <Typing />
          </div>
          {message.steps?.length ? (
            <ol className="chat-steps" aria-label="What Moni is doing">
              {message.steps.map((step, index) => (
                <li key={`${index}-${step}`} className="chat-step meta" data-now={index === message.steps!.length - 1 || undefined}>
                  <Icon name={index === message.steps!.length - 1 ? 'eye-outline' : 'check'} size={14} />
                  {step}
                </li>
              ))}
            </ol>
          ) : (
            <span className="meta">Looking at your month</span>
          )}
        </MoniTurn>
      );
    case 'text':
      return (
        <MoniTurn id={message.id} onReport={report}>
          <p className="chat-bubble chat-bubble-moni" data-tone={message.tone}>
            {message.text}
          </p>
          {open && message.choices && (
            <div className="chat-choices" role="group" aria-label="Answers">
              {message.choices.map((choice, index) => (
                <button key={choice} type="button" className="chat-choice chat-choice-face press" onClick={() => void ask(choice, from)}>
                  {index < message.choices!.length - 1 && <Face name={choice} tone={index === 0 ? 'me' : index % 5} size={26} />}
                  {choice}
                </button>
              ))}
            </div>
          )}
        </MoniTurn>
      );
    case 'split':
      return (
        <MoniTurn id={message.id} onReport={message.state.phase === 'replaced' ? undefined : report}>
          {message.reply && message.state.phase !== 'replaced' && <p className="chat-bubble chat-bubble-moni">{message.reply}</p>}
          <SplitCard message={message} ledger={from.ledger} />
        </MoniTurn>
      );
    case 'card':
      return (
        <MoniTurn id={message.id} onReport={report}>
          <AnswerCardView message={message} ledger={from.ledger} />
        </MoniTurn>
      );
    case 'draft':
      return (
        <MoniTurn id={message.id}>
          <p className="chat-bubble chat-bubble-moni">{message.intro}</p>
          <DraftCard message={message} ledger={from.ledger} />
        </MoniTurn>
      );
    case 'add':
      return (
        <MoniTurn id={message.id}>
          <div className="chat-bubble chat-bubble-moni">
            <p style={{ margin: 0 }}>
              {message.by === 'moni' ? addOffer(message.text, from.ledger.currency) : 'Moni chat on the web answers questions and changes rows. To add a spend, use Add.'}
            </p>
            <button
              type="button"
              className="btn btn-sand press chat-add"
              onClick={() => {
                setShell({ addDraft: message.text });
                run({ kind: 'add', mode: 'ask' });
              }}
            >
              {message.by === 'moni' ? 'Add' : 'Open Add with this'}
              <span className="kbd">N</span>
            </button>
          </div>
        </MoniTurn>
      );
    case 'budget_pick':
    case 'budget_question': {
      const choices = message.kind === 'budget_pick' ? budgetPickChips(message.targets).map(suggestTargetName) : message.choices;
      return (
        <MoniTurn id={message.id}>
          <p className="chat-bubble chat-bubble-moni">{message.text}</p>
          {open && choices.length > 0 && (
            <div className="chat-choices" role="group" aria-label="Answers">
              {choices.map((choice) => (
                <button key={choice} type="button" className="chat-choice press" onClick={() => void answerBudgetStep(message, choice, from.ledger)}>
                  {choice}
                </button>
              ))}
            </div>
          )}
        </MoniTurn>
      );
    }
    case 'budget_draft':
      return (
        <MoniTurn id={message.id}>
          <BudgetDraftCard message={message} ledger={from.ledger} />
        </MoniTurn>
      );
  }
}

/**
 * W2-Chat: Moni chat docked beside the current view, knowing what it shows. The thread and the
 * half-typed message live in the shell store, so crossing 700 wide (the pushed chat page) keeps both.
 */
export function ChatPane() {
  const { user, run } = useShellApi();
  const { chat, chatDraft, chatAsk, chatBills, chatFocus, ticked } = useShell();
  const ledger = useLedger();
  const pathname = usePathname();
  const params = useSearchParams();
  const thread = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const [reporting, setReporting] = useState<ReportSubject | null>(null);
  const report = (message: ChatMessage) => {
    const answer = reportableAnswer(message);
    if (answer) setReporting({ kind: 'ai_answer', answer, question: questionBefore(chat, message.id), chatMessageId: message.id });
  };

  const onActivity = destinationOf(pathname) === 'activity';
  const query = useMemo(() => (onActivity ? parseActivityQuery(new URLSearchParams(params.toString())) : null), [onActivity, params]);
  const items = useMemo(() => activityItems(ledger), [ledger]);
  const context = lookingAt(pathname, new URLSearchParams(params.toString()), onActivity ? ticked.length : 0, {
    category: (id) => ledger.projection.categoriesById[id]?.name,
    row: (id) => items.find((item) => item.id === id)?.title,
  });
  const openRow = onActivity ? /^\/activity\/([^/]+)$/.exec(pathname)?.[1] : undefined;
  const from: AskFrom = {
    ledger,
    query,
    ticked: onActivity ? ticked : [],
    viewCategoryId: query?.categories.length === 1 ? query.categories[0]! : null,
    openRowId: openRow ? decodeURIComponent(openRow) : null,
  };

  useEffect(() => {
    if (!chatFocus) return;
    box.current?.focus();
    setShell({ chatFocus: false });
  }, [chatFocus]);

  useEffect(() => {
    const body = thread.current;
    if (body) body.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });
  }, [chat.length]);

  const send = () => {
    if (!chatDraft.trim() || !ledger.loaded) return;
    setShell({ chatDraft: '' });
    void ask(chatDraft, from);
  };
  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  };
  const fill = (words: string) => {
    setShell({ chatDraft: words });
    box.current?.focus();
  };
  const first = chat.length === 0;
  const last = chat.at(-1);
  const placeholder =
    last?.kind === 'split' && last.state.phase === 'open' && !recordedSplit(last.definition, ledger.projection)
      ? 'Change anything'
      : last?.role === 'moni' && last.kind === 'text' && last.choices
        ? 'Or say it'
        : onActivity
          ? 'Ask about these rows'
          : 'Ask or add a transaction';
  const starters = chatStarters({
    destination: destinationOf(pathname),
    ticked: from.ticked.length,
    category: from.viewCategoryId ? (ledger.projection.categoriesById[from.viewCategoryId]?.name ?? null) : null,
  });
  const waitingOnBudget = chat.some((message) => message.id === chatAsk && message.role === 'user' && message.budget);
  const [width, setWidth] = useStoredSize('pane-chat', PANE_SPANS.chat);
  useRootWidth('--chat-pane-width', width, true);
  const today = ledger.mounted ? ledger.calendar.dayKey(ledger.now) : null;

  return (
    <>
    <aside className="pane pane-chat motion-slide" aria-label="Moni chat" data-pane="chat">
      <header className="pane-head chat-head">
        <button type="button" className="back-button press" data-only="phone" onClick={() => run({ kind: 'closePane' })} aria-label="Back">
          <Icon name="chevron-left" size={22} />
        </button>
        <Cat size={40} ground="ink" tile id="chat-head" />
        <div className="chat-title">
          <h2 className="pane-title">
            Moni chat <span className="ai-tag">AI</span>
          </h2>
          <span className="chat-context" data-testid="chat-context">
            <Icon name="eye-outline" size={14} />
            <span>Looking at {context}</span>
          </span>
        </div>
        <button
          type="button"
          className="pane-close press"
          data-only="sidebar rail rail-one-column"
          onClick={() => run({ kind: 'closePane' })}
          aria-label="Close Moni chat"
        >
          <Icon name="close" size={20} />
          <span className="kbd">Esc</span>
        </button>
      </header>
      <div className="pane-body chat-thread" ref={thread} aria-live="polite">
        {first && chatBills.length > 0 ? (
          <div className="chat-hello">
            <span className="chat-hello-ask">Who had what? Say it the way you would tell a friend.</span>
          </div>
        ) : first ? (
          <div className="chat-hello">
            <span>Hi {user.name}.</span>
            <span className="chat-hello-ask">Ask about what you&apos;re looking at.</span>
          </div>
        ) : (
          <>
            {today && <span className="caps chat-day">{dayHeading(today, today)}</span>}
            {chat.map((message, index) => (
              <Message key={message.id} message={message} from={from} open={index === chat.length - 1} onReport={report} />
            ))}
          </>
        )}
      </div>
      <form
        className="pane-foot chat-foot"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        {first && chatBills.length === 0 && (
          <div className="chat-starters">
            {starters.map((starter) => (
              <button type="button" key={starter.title} className="chat-starter press" onClick={() => fill(starter.words)}>
                <span className="chat-starter-icon">
                  <Glyph name={starter.icon} size={17} />
                </span>
                <span className="chat-starter-title">{starter.title}</span>
                <span className="chat-starter-words">{starter.words}</span>
              </button>
            ))}
          </div>
        )}
        <div className="composer chat-composer" data-bills={chatBills.length > 0 || undefined}>
          <BillChips ids={chatBills} ledger={ledger} />
          <AskMoniMark size={22} id="chat-box" />
          <textarea
            ref={box}
            aria-label="Ask or add a transaction"
            placeholder={placeholder}
            rows={1}
            value={chatDraft}
            onChange={(event) => setShell({ chatDraft: event.target.value })}
            onKeyDown={onKey}
          />
          <button type="submit" className="composer-send press" aria-label="Send" disabled={!chatDraft.trim()}>
            <Icon name="arrow-up" size={20} />
          </button>
        </div>
        {first && <span className="meta chat-note">Moni chat uses AI and can get things wrong. Nothing is saved until you approve it.</span>}
      </form>
      {reporting && <ReportDialog subject={reporting} onClose={() => setReporting(null)} />}
      {chatAsk && <ConsentDialog use={waitingOnBudget ? 'budget' : 'chat'} onTurnOn={() => void turnOnAndAnswer(from)} onNotNow={() => void notNowForChat()} />}
    </aside>
    <ResizeHandle label="Resize Moni chat" span={PANE_SPANS.chat} value={width} grows="left" sizes="previous" onChange={setWidth} className="pane-resize" />
    </>
  );
}
