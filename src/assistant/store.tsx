'use client';

import {sortOptions, type SortList} from '@/lib/sorts';
// Pace Assistant in the browser: one continuous chat, the tool runner, and the notes the app posts itself.
// Behaviour follows the AI Chat Kit's SPEC.md; the parts are rebuilt for this product.
import {recommend} from '@/lib/recommend';
import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {usePathname, useRouter} from 'next/navigation';
import type Anthropic from '@anthropic-ai/sdk';
import {
  escalationReason,
  firstName,
  forecastOf,
  groupNamesOf,
  groups,
  openRequests,
  people,
  personName,
  topConsumers,
  type BudgetRow,
} from '@/lib/data';
import {impactOf, leftToSpend, viewPerson} from '@/lib/engine';
import {budgetDecember, limitAdvice, personDecember} from '@/lib/forecast';
import {explain} from '@/lib/explain';
import {usd} from '@/lib/format';
import {draftFrom, emptyDraft, isOverride, targetName, targetsName, toRow, type Draft, type Target} from '@/lib/draft';
import {useBudgets} from '@/lib/store';
import {noFilters, useUi} from '@/lib/ui';
import {atRisk, byModel, byProvider, daily, decemberForecastUsd, exceeded, growthPercent, kpis, modelName, projectedUsd, switchDecemberUsd, switchWeekdayUsd, toolSwitch, topAgents, weekdayPaceUsd, weekendPaceUsd, topGroups, topUsers} from '@/lib/overview';
import {countByStatus} from '@/lib/data';
import {briefToDraft, closestName, findPersonByName, readBrief} from '@/lib/brief';
import {controlSummary, lookAtScreen, pressControl, typeInField} from './screen-control';
import {stepLabels} from './tools';
import {approvedText, type CallDecisions, type CallExtras, type CallStatus} from '@/lib/phone-call';

export type Step = {id: string; name: string; target?: string; status: 'running' | 'complete' | 'error'; error?: string};
export type ForecastView = 'people' | 'budgets' | 'budget' | 'company' | 'limit';
export type Card = {kind: 'person' | 'budget'; id: string} | {kind: 'forecast'; id: string; view: ForecastView; ids: string[]};
export type Item =
  | {id: string; role: 'user'; text: string}
  | {
      id: string;
      role: 'assistant';
      text: string;
      steps: Step[];
      cards: Card[];
      suggestion?: string;
      // A "take me there" button: runs one navigation tool when pressed, with no model call.
      next?: Next[];
      state: 'working' | 'done' | 'stopped' | 'error';
      startedAt: number;
      offline?: boolean;
    }
  | {id: string; role: 'note'; text: string; undoId?: number; undone?: boolean};

export type Next = {label: string; name: string; input: Record<string, unknown>};

type Assistant = {
  items: Item[];
  isWorking: boolean;
  activity: string;
  send: (text: string) => void;
  stop: () => void;
  retry: () => void;
  undo: (undoId: number) => void;
  runSuggestion: (label: string) => void;
  runNext: (next: Next) => void;
  voiceOpen: boolean;
  setVoiceOpen: (open: boolean) => void;
  /** The voice bar registers to hear each finished part of a reply, so it reads only what is new. */
  setReplyListener: (fn: ((text: string) => void) | null) => void;
  /** The budget agent phones Alex about every waiting request; each answer lands here as a note. */
  callForDecisions: (phone: string) => Promise<{ok: boolean; error?: string}>;
};

const Ctx = createContext<Assistant | null>(null);
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2, 10);
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const MAX_ROUNDS = 8;

type Out = Record<string, unknown> & {ok: boolean};

// Offer, don't take (Dave, 2026-12-02): moving the screen changes Alex's context, so the assistant only does it
// when Alex asked for an action. A plain question gets a "take me there" button instead (suggestNext).
const SCREEN_TOOLS = new Set(['goTo', 'openPerson', 'openBudget', 'closePanel', 'filterBudgets', 'sortList', 'openCheatSheet', 'pressControl', 'typeInField', 'draftBudget', 'draftEdit', 'decideRequest']);
const ACTION_WORDS =
  /\b(open|go|take|navigate|bring|show me the (page|tab|list|form)|filter|search|draft|create|add|make|set( up)?|edit|change|raise|lower|increase|decrease|approve|decline|deny|reject|press|click|tap|type|fill|undo|delete|remove|close|switch|sort|do it|go ahead|yes|yep|sure|please do|save|submit|send|start|call|duplicate|override|use)\b/i;
export const asksForAction = (prompt: string) => ACTION_WORDS.test(prompt);

export function AssistantProvider({children}: {children: ReactNode}) {
  const router = useRouter();
  const pathname = usePathname();
  const store = useBudgets();
  const ui = useUi();
  const [items, setItems] = useState<Item[]>([]);
  const [isWorking, setWorking] = useState(false);
  const [activity, setActivity] = useState('Thinking');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const voice = useRef(false);
  const replyListener = useRef<((text: string) => void) | null>(null);
  const setReplyListener = useCallback((fn: ((text: string) => void) | null) => {
    replyListener.current = fn;
  }, []);
  useEffect(() => {
    voice.current = voiceOpen;
  }, [voiceOpen]);

  // Tools run after awaits, so they read the newest state through refs.
  const live = useRef({store, ui, pathname});
  useEffect(() => {
    live.current = {store, ui, pathname};
  });
  const history = useRef<Anthropic.MessageParam[]>([]);
  const abort = useRef<AbortController | null>(null);
  const undos = useRef<{id: number; undo: () => void}[]>([]);
  const lastPrompt = useRef('');

  const patch = useCallback((id: string, fn: (it: Extract<Item, {role: 'assistant'}>) => Partial<Extract<Item, {role: 'assistant'}>>) => {
    setItems(list => list.map(it => (it.id === id && it.role === 'assistant' ? {...it, ...fn(it)} : it)));
  }, []);

  const note = useCallback((text: string, undo?: () => void) => {
    let undoId: number | undefined;
    if (undo) {
      undoId = Date.now() + Math.random();
      undos.current.push({id: undoId, undo});
    }
    setItems(list => [...list, {id: uid(), role: 'note', text, undoId}]);
  }, []);

  // ---- The budget agent's phone call ----
  // One call that goes through every waiting request (Dave, 2026-12-01). Calls start only from a
  // browser opened once with the password link (?call=...), kept in this browser.
  useEffect(() => {
    try {
      const key = new URLSearchParams(window.location.search).get('call');
      if (key) localStorage.setItem('pace-call-key', key);
    } catch {}
  }, []);
  const calling = useRef(false);
  const callBack = useRef<((phone: string) => Promise<unknown>) | null>(null);
  const callForDecisions = useCallback(
    async (phone: string): Promise<{ok: boolean; error?: string}> => {
      const waiting = openRequests.filter(r => !live.current.ui.decided.includes(r.id));
      if (!waiting.length) return {ok: false, error: 'Nothing needs your decision.'};
      if (calling.current) return {ok: false, error: 'A call is already on.'};
      let key = '';
      try {
        key = localStorage.getItem('pace-call-key') ?? '';
      } catch {}
      const ids = waiting.map(r => r.id);
      const res = await fetch('/api/call', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({requestIds: ids, key, phone})}).catch(() => null);
      const body = ((await res?.json().catch(() => null)) ?? {}) as {conversationId?: string; error?: string};
      if (!res?.ok || !body.conversationId) return {ok: false, error: body.error ?? "The call didn't start."};

      calling.current = true;
      note(`The budget agent is calling Alex about ${waiting.length === 1 ? '1 decision' : `${waiting.length} decisions`}.`);
      void (async () => {
        let heard = false;
        // A call is short; stop following it after 10 minutes.
        for (let i = 0; i < 200; i++) {
          await wait(3000);
          const s = (await fetch(`/api/call?id=${body.conversationId}&requests=${ids.join(',')}`).then(x => x.json()).catch(() => null)) as
            | {status: CallStatus; answered?: boolean; decisions?: CallDecisions; extras?: CallExtras}
            | null;
          if (!s) continue;
          if (s.status === 'talking' && !heard) {
            heard = true;
            note('Alex answered the call.');
          }
          if (s.status === 'failed') {
            note("The call didn't go through. Everything stays in Needs review.");
            break;
          }
          if (s.status !== 'done') continue;
          let decidedCount = 0;
          const x = s.extras;
          for (const r of waiting) {
            const d = s.decisions?.[r.id];
            if (d !== 'approve' && d !== 'decline' && d !== 'snooze') continue;
            decidedCount++;
            live.current.ui.decide(r.id, d === 'approve' ? 'Approved' : d === 'snooze' ? 'Snoozed' : 'Declined');
            const amount = x?.amounts?.[r.id];
            const days = x?.snoozeDays?.[r.id] ?? 1;
            note(
              d === 'approve'
                ? `Approved by phone. ${approvedText(amount ? {...r, amount_usd: amount} : r)}${amount ? ` ${firstName(r.requester)} asked for ${usd(r.amount_usd)}.` : ''}`
                : d === 'snooze'
                  ? `Snoozed by phone ${days === 1 ? 'until tomorrow' : `for ${days} days`}: ${firstName(r.requester)}'s request.`
                  : `Declined by phone. ${firstName(r.requester)} was told in Slack.`,
              () => live.current.ui.undecide(r.id),
            );
          }
          for (const m of x?.slack ?? []) note(`Sent in Slack to ${m.to}, from you: "${m.text}"`);
          for (const f of x?.followUps ?? []) note(`To do, from the call: ${f}. The agent left it for you here.`);
          const left = waiting.length - decidedCount;
          if (!s.answered) note("Alex didn't answer. Everything stays in Needs review.");
          else if (left && !x?.callbackMinutes) note(`${left === 1 ? '1 request stays' : `${left} requests stay`} in Needs review.`);
          // "Call me back in 10 minutes" (Dave, 2026-12-01): ring again from this tab, with Undo to cancel.
          if (s.answered && x?.callbackMinutes && left) {
            const at = new Date(Date.now() + x.callbackMinutes * 60_000);
            const timer = setTimeout(() => void callBack.current?.(phone), x.callbackMinutes * 60_000);
            note(
              `The budget agent will call back at ${at.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})} about ${left === 1 ? '1 request' : `${left} requests`}. Keep this tab open.`,
              () => clearTimeout(timer),
            );
          }
          break;
        }
        calling.current = false;
      })();
      return {ok: true};
    },
    [note],
  );
  useEffect(() => {
    callBack.current = callForDecisions;
  }, [callForDecisions]);

  // ---- Finding things by the name a person would say ----
  const findPerson = (name: string): {id?: string; close: string[]} => {
    const want = norm(name);
    const all = [...people.values()];
    const exact = all.filter(p => norm(p.name) === want);
    const loose = exact.length ? exact : all.filter(p => norm(p.name).includes(want) || norm(p.name).split(' ')[0] === want);
    return {id: loose.length === 1 ? loose[0].id : exact[0]?.id, close: loose.slice(0, 6).map(p => p.name)};
  };
  const findBudget = (name: string): {budget?: BudgetRow; close: string[]} => {
    const want = norm(name).replace(/·/g, ' ').replace(/\s+/g, ' ');
    const list = live.current.store.budgets;
    const key = (b: BudgetRow) => norm(b.name).replace(/·/g, ' ').replace(/\s+/g, ' ');
    const exact = list.filter(b => key(b) === want);
    const loose = exact.length ? exact : list.filter(b => key(b).includes(want) || want.includes(key(b)));
    return {budget: loose.length === 1 ? loose[0] : exact[0], close: loose.slice(0, 6).map(b => b.name)};
  };
  const noPerson = (name: string, close: string[]): Out => ({
    ok: false,
    error: close.length > 1 ? `More than one person matches "${name}": ${close.join(', ')}. Ask which one.` : `No person called "${name}".`,
  });
  const noBudget = (name: string, close: string[]): Out => ({
    ok: false,
    error: close.length > 1 ? `More than one budget matches "${name}": ${close.join('; ')}. Use the full name.` : `No budget called "${name}".`,
    budgets: close.length ? undefined : live.current.store.budgets.slice(0, 14).map(b => b.name),
  });

  const brief = (b: BudgetRow) => ({
    name: b.name,
    type: b.type,
    appliesTo: b.appliesTo,
    people: b.people,
    limit: `${usd(b.limitUsd)}${b.type === 'Per user' && b.people > 1 ? ' each' : ''}`,
    consumed: b.type === 'Shared pool' ? `${usd(b.consumedUsd)} (${b.consumedPercent}%)` : `highest person at ${b.consumedPercent}%`,
    status: b.status,
    action: b.action,
    hardCap: b.hardCap || undefined,
  });

  // Details open as a side panel on Overview, Budgets, Requests and Users & groups. Elsewhere, go to Budgets first.
  const onBudgetsPage = async () => {
    if (!['/', '/budgets', '/requests', '/people'].includes(live.current.pathname)) {
      router.push('/budgets');
      await wait(700);
    }
  };

  // ---- The tool runner ----
  const exec = async (name: string, input: Record<string, unknown>): Promise<Out> => {
    const {store: s, ui: u} = live.current;
    const text = (k: string) => String(input[k] ?? '');

    switch (name) {
      case 'findBudgets': {
        const q = norm(text('search'));
        const rows = s.budgets.filter(
          b =>
            (!input.status || b.status === input.status) &&
            (!input.type || b.type === input.type) &&
            (!q || norm(`${b.name} ${b.appliesTo}`).includes(q)),
        );
        const sorted = [...rows].sort((a, z) => z.consumedUsd - a.consumedUsd);
        return {ok: true, count: rows.length, budgets: sorted.slice(0, 25).map(brief)};
      }
      case 'getBudget': {
        const {budget: b, close} = findBudget(text('budget'));
        if (!b) return noBudget(text('budget'), close);
        const f = forecastOf(b);
        return {
          ok: true,
          ...brief(b),
          owner: b.groupIds[0] ? personName(groups.get(b.groupIds[0])?.owner ?? '') : undefined,
          alerts: b.alerts.map(a => `at ${a.at_percent}% to ${a.to}`),
          forecast: b.type === 'Shared pool' ? {ranOutOn: f.ranOut, endsMonthAt: usd(f.projectedUsd), limitThatCoversTheMonth: usd(f.neededUsd)} : undefined,
          topConsumers: topConsumers(b).map(t => `${t.name} ${usd(t.consumedUsd)}`),
        };
      }
      case 'getPerson': {
        const {id, close} = findPerson(text('person'));
        if (!id) return noPerson(text('person'), close);
        if (people.get(id)?.status === 'deactivated') return {ok: true, name: personName(id), note: 'Left the company. No budget applies.'};
        const v = viewPerson(id, s.budgets);
        if (!v.budget) return {ok: true, name: personName(id), note: 'No budget applies.'};
        return {
          ok: true,
          name: personName(id),
          groups: groupNamesOf(id),
          effectiveBudget: `${usd(v.budget.limitUsd)} from ${v.budget.name}`,
          atLimit: v.budget.action,
          why: explain(id, v, v.budget),
          replaced: v.replaced.map(b => `${b.name} ${usd(b.limitUsd)}`),
          consumed: `${usd(v.consumedUsd)} of ${usd(v.budget.limitUsd)} (${v.consumedPercent}%)`,
          // Same number the person's panel and the Users table lead with (Dave, 2026-12-08).
          leftToSpend: (() => {
            const sp = leftToSpend(v);
            return `${usd(sp.usd)}${sp.by && sp.by.id !== v.budget.id ? `, set by ${sp.by.name}` : ''}`;
          })(),
          status: v.status,
          sharedBudgets: v.shared.map(b => `${b.name}: ${usd(b.consumedUsd)} of ${usd(b.limitUsd)}, ${b.status}, ${b.action}`),
          blockedBy: v.blocking.map(b => b.name),
          blocksFirst: v.blocksFirst?.name,
          accessResumes: v.blocking.length ? 'Dec 1' : undefined,
        };
      }
      case 'listRequests': {
        const open = openRequests.filter(r => !u.decided.includes(r.id));
        return {
          ok: true,
          count: open.length,
          requests: open.map(r => ({
            from: personName(r.requester),
            kind: r.type === 'transfer' ? `move to ${personName(r.to ?? '')}` : r.type === 'more_for_group' ? `more for ${groups.get(r.group ?? '')?.name}` : r.type === 'raise_budget' ? `lasting raise for ${groups.get(r.group ?? '')?.name} · Shared pool` : r.type === 'new_budget' ? `new monthly budget for ${groups.get(r.group ?? '')?.name}` : 'more for themselves',
            amount: usd(r.amount_usd),
            reason: r.reason,
            whyItNeedsAlex: escalationReason(r),
            agentSuggests: recommend(r, s.budgets).text,
          })),
        };
      }
      case 'previewChange': {
        const {budget: b, close} = findBudget(text('budget'));
        if (!b) return noBudget(text('budget'), close);
        const d: Draft = {...draftFrom(b), limit: Number(input.limitUsd ?? b.limitUsd), action: (input.action as Draft['action']) ?? b.action};
        const row = toRow(d, s.budgets, b);
        const next = [...s.budgets.filter(x => x.id !== b.id), row];
        const i = impactOf(s.budgets, next, row);
        return {
          ok: true,
          budget: b.name,
          from: `${usd(b.limitUsd)}, ${b.action}`,
          to: `${usd(row.limitUsd)}, ${row.action}`,
          peopleCovered: i.covered.length,
          effectiveBudgets: row.type === 'Shared pool' ? 'unchanged (shared pools do not change effective budgets)' : `up for ${i.up.length}, down for ${i.down.length}, same for ${i.same.length}`,
          blockedRightAway: i.alreadyOver.length,
          extraSpendPerMonth: usd(i.monthlyIncreaseUsd),
          needsFinanceSignOff: i.monthlyIncreaseUsd > 1000,
          saved: false,
        };
      }
      case 'getOverview': {
        const last = daily[daily.length - 1];
        return {
          ok: true,
          month: 'November 2026',
          dataThrough: last.label,
          consumed: usd(kpis.consumed_this_month_usd),
          vsOctober: `${kpis.consumed_vs_last_month_percent >= 0 ? '+' : ''}${kpis.consumed_vs_last_month_percent}%`,
          projectedByDec1: usd(projectedUsd),
          blockedRequests: kpis.blocked_requests,
          peopleWhoHitALimit: `${kpis.people_who_hit_a_limit} (${kpis.hit_a_limit_percent}%)`,
          peopleBlockedOnLatestDay: last.blocked,
          budgets: {blocked: countByStatus(s.budgets, 'Blocked'), exceeded: countByStatus(s.budgets, 'Exceeded'), nearLimit: countByStatus(s.budgets, 'Near limit')},
          budgetsAtRisk: atRisk(s.budgets).map(brief),
          byProvider: byProvider.map(p => `${p.name} ${usd(p.usd)} (${p.share}%)`),
          byModel: byModel.map(m => `${m.name} ${usd(m.usd)} (${m.share}%)`),
          topUsers: topUsers(s.budgets).map(t => `${t.name} ${usd(t.consumedUsd)} of ${usd(t.limitUsd)}`),
          unusedSpend: `${usd(kpis.idle_unused_usd)}: what's left of the budgets of the ${kpis.idle_people} people who consumed under 10% of theirs`,
          unusedPerUserAllowance: usd(kpis.unused_individual_allowance_usd),
          exceeded: usd(exceeded(s.budgets).usd),
          decemberForecast: `${usd(decemberForecastUsd)} for December, from a normal November week plus the ${growthPercent}% growth since October (${usd(weekdayPaceUsd)} a weekday, ${usd(weekendPaceUsd)} a weekend day), against the ${usd(s.budgets.find(b => b.id === 'b_everyone_shared')?.limitUsd ?? 40000)} Everyone · Shared pool limit`,
          claudeCodeSwitch: `Nobody set a company default model for Claude Code, so each person gets the tool's own default. Its ${toolSwitch.since} update made that ${modelName(toolSwitch.to_model)} instead of ${modelName(toolSwitch.from_model)} for ${toolSwitch.people} engineers. Same work, ${toolSwitch.cost_per_request_change_percent}% more per request: ${usd(toolSwitch.extra_usd_since)} extra since then, about ${usd(switchWeekdayUsd)} a working day and ${usd(switchDecemberUsd)} more in December, already in the December forecast. No budget or model rule caught it, because the model is allowed and each person is still within their limit. The fix is the Overview banner's "Switch to Sonnet" (press it with pressControl), which sends Claude Code's requests to ${modelName(toolSwitch.from_model)} again.`,
          topGroups: topGroups.slice(0, 5).map(r => `${r.name} ${usd(r.usd)} (${r.change === null ? 'new' : `${r.change > 0 ? '+' : ''}${r.change}% vs Oct`})`),
          topAgents: topAgents.map(r => `${r.name} agent, owned by ${r.detail}: ${usd(r.usd)} (${r.change === null ? 'new' : `${r.change > 0 ? '+' : ''}${r.change}% vs Oct`})`),
        };
      }

      case 'goTo': {
        const place = text('place');
        if (place === 'overview') router.push('/');
        else if (place === 'new budget') router.push('/budgets/new');
        else if (place === 'needs review' || place === 'decided') {
          u.closePanels();
          u.setTab(place === 'decided' ? 'decided' : 'review');
          if (live.current.pathname !== '/requests') router.push('/requests');
        } else if (place === 'users' || place === 'groups') {
          u.closePanels();
          u.setPeopleTab(place);
          if (live.current.pathname !== '/people') router.push('/people');
        } else {
          u.closePanels();
          if (live.current.pathname !== '/budgets') router.push('/budgets');
        }
        await wait(600);
        return {ok: true, opened: place};
      }
      case 'openPerson': {
        const {id, close} = findPerson(text('person'));
        if (!id) return noPerson(text('person'), close);
        await onBudgetsPage();
        u.openPerson(id);
        await wait(450);
        return {ok: true, opened: `${personName(id)}'s details`};
      }
      case 'openBudget': {
        const {budget: b, close} = findBudget(text('budget'));
        if (!b) return noBudget(text('budget'), close);
        await onBudgetsPage();
        if (b.kind === 'Person' && b.personIds[0]) u.openPerson(b.personIds[0]);
        else u.openBudget(b.id);
        await wait(450);
        return {ok: true, opened: `${b.name} details`};
      }
      case 'closePanel': {
        if (!u.budgetOpen && !u.personOpen) return {ok: false, error: 'No details are open.'};
        u.dismissPanels();
        await wait(300);
        return {ok: true};
      }
      case 'openCheatSheet': {
        const t = text('tab');
        if (t === 'closed') {
          u.setCheatSheet(null);
          await wait(300);
          return {ok: true, closed: 'Cheat sheet'};
        }
        await onBudgetsPage();
        u.closePanels();
        u.setCheatSheet(t === 'limit breakdown' ? 'breakdown' : 'glossary');
        await wait(450);
        return {ok: true, opened: `Cheat sheet, ${t === 'limit breakdown' ? 'Limit breakdown' : 'Glossary'} tab`};
      }
      case 'sortList': {
        const list = text('list') as SortList;
        const by = text('by');
        if (!sortOptions[list]?.some(o => o.value === by)) return {ok: false, error: `"${by}" is not a sort for ${list}.`, options: sortOptions[list]?.map(o => o.value)};
        const path = list === 'budgets' ? '/budgets' : list === 'requests' || list === 'decided' ? '/requests' : '/people';
        if (live.current.pathname !== path) {
          router.push(path);
          await wait(700);
        }
        if (list === 'users' || list === 'groups') u.setPeopleTab(list);
        if (list === 'requests') u.setTab('review');
        if (list === 'decided') u.setTab('decided');
        u.setSort(list, by);
        await wait(350);
        return {ok: true, list, sortedBy: sortOptions[list].find(o => o.value === by)!.label};
      }
      case 'filterBudgets': {
        if (live.current.pathname !== '/budgets') {
          router.push('/budgets');
          await wait(700);
        }
        u.closePanels();
        const all = (k: string) => (input[k] === undefined ? undefined : String(input[k]));
        u.setFilters({
          ...(all('status') !== undefined ? {status: all('status') === 'All' ? null : (all('status') as BudgetRow['status'])} : {}),
          ...(all('kind') !== undefined ? {kind: all('kind')!} : {}),
          ...(all('type') !== undefined ? {type: all('type')!} : {}),
          ...(all('action') !== undefined ? {action: all('action')!} : {}),
          ...(input.search !== undefined ? {query: text('search')} : {}),
        });
        await wait(350);
        return {ok: true, filters: input};
      }
      case 'draftBudget': {
        // Same path as the brief box on New budget: the request is read by /api/draft and mapped by briefToDraft.
        const request = text('request');
        const result = await readBrief(request);
        const d = briefToDraft(result.draft);
        // Applies to can hold several people and groups, and each alert its own recipients, like the form.
        const byName = (n: string): Target | null => {
          const g = [...groups.values()].find(x => x.name.toLowerCase() === n.trim().toLowerCase());
          if (g) return {kind: 'group', id: g.id};
          const p = findPersonByName(n);
          return p ? {kind: 'person', id: p} : null;
        };
        const extraNames = (input.alsoAppliesTo as string[] | undefined) ?? [];
        const extra = extraNames.map(byName);
        if (extra.some(x => !x)) return {ok: false, error: `No group or person called "${extraNames[extra.indexOf(null)]}".`, didYouMean: closestName(extraNames[extra.indexOf(null)])};
        if (extra.length && d.target?.kind !== 'agent') {
          d.more = (extra as Target[]).filter(x => x.id !== d.target?.id);
          if (d.more.length && d.target?.kind === 'person') d.hardCap = false;
        }
        const toNames = (input.alertRecipients as string[] | undefined) ?? [];
        const to = toNames.map(byName);
        if (to.some(x => !x)) return {ok: false, error: `No group or person called "${toNames[to.indexOf(null)]}" to send alerts to.`};
        if (to.length && d.alerts) d.alerts = d.alerts.map(a => ({...a, recipients: (to as Target[]).map(x => x.id)}));
        const target = d.target;
        if (!target) {
          const near = result.draft.targetName ? closestName(result.draft.targetName) : null;
          return {ok: false, error: result.draft.targetName ? `No group, person or agent called "${result.draft.targetName}".` : 'The request names no group, person or agent.', didYouMean: near, groups: [...groups.values()].map(x => x.name)};
        }
        if (!d.limit) return {ok: false, error: 'The request has no monthly amount. Ask Alex how much.'};
        const g = target.kind === 'group' ? groups.get(target.id) : undefined;
        const existing = target.kind === 'agent' ? s.budgets.find(b => b.agentIds?.includes(target.id)) : g && !d.more?.length ? s.budgets.find(b => b.source !== 'override' && b.type === d.type && b.groupIds.includes(target.id)) : undefined;
        const other = g ? s.budgets.find(b => b.source !== 'override' && b.type !== d.type && b.groupIds.includes(g.id)) : undefined;
        if (existing) return {ok: false, error: `${targetName(target)} already has a ${target.kind === 'agent' ? '' : `${d.type} `}budget: ${existing.name} (${usd(existing.limitUsd)}). Nothing was drafted. Do not switch to another action on your own. Tell Alex in one sentence that this budget already exists, then offer the ways forward as suggestNext buttons: ${other ? `the other type is taken too (${other.name})` : `a new ${d.type === 'Per user' ? 'shared pool' : 'per-user budget'} is still possible ("draft new budget")`}, or change ${existing.name} to the new amount ("edit budget").`, existing: existing.name};
        u.closePanels();
        u.handDraft({draft: d, brief: {text: request, source: result.source, via: 'chat', reasons: result.draft.reasons}});
        router.push(`/budgets/new?mode=manual&k=${uid()}`);
        await wait(900);
        const row = toRow({...emptyDraft(), ...d, name: ''} as Draft, s.budgets);
        const i = impactOf(s.budgets, [...s.budgets, row], row);
        return {
          ok: true,
          formOpen: 'New budget, filled in. Nothing is saved.',
          budgetImpact: {
            peopleCovered: i.covered.length,
            effectiveBudgets: row.type === 'Shared pool' ? 'unchanged' : `up for ${i.up.length}, down for ${i.down.length}, same for ${i.same.length}`,
            blockedRightAway: i.alreadyOver.length,
            liftsHardCap: i.liftsHardCap.map(l => `${firstName(l.person)} above ${l.cap.appliesTo}'s ${usd(l.cap.limitUsd)} hard cap`),
          },
          filledIn: {appliesTo: targetsName({target, more: d.more}), type: d.type, limitUsd: d.limit, action: d.action, alerts: d.alerts?.map(x => x.percent), hardCap: d.hardCap},
          saveButton: isOverride({target, more: d.more}) ? 'Set override' : 'Create budget',
        };
      }
      case 'draftEdit': {
        const {budget: b, close} = findBudget(text('budget'));
        if (!b) return noBudget(text('budget'), close);
        const patchDraft: Partial<Draft> = {
          ...(input.limitUsd !== undefined ? {limit: Math.round(Number(input.limitUsd))} : {}),
          ...(input.action ? {action: input.action as Draft['action']} : {}),
          ...(input.alertPercents ? {alerts: (input.alertPercents as number[]).filter(n => n > 0 && n <= 999).map(percent => ({percent: Math.round(percent), via: 'Slack DM' as const}))} : {}),
        };
        u.closePanels();
        u.handEdit({id: b.id, patch: patchDraft});
        router.push(`/budgets/${b.id}/edit?k=${uid()}`);
        await wait(900);
        const row = toRow({...draftFrom(b), ...patchDraft}, s.budgets, b);
        const i = impactOf(s.budgets, [...s.budgets.filter(x => x.id !== b.id), row], row);
        const signOff = i.monthlyIncreaseUsd > 1000;
        return {
          ok: true,
          formOpen: `Edit budget for ${b.name}, with the changes filled in. Nothing is saved.`,
          budgetImpact: {
            peopleCovered: i.covered.length,
            effectiveBudgets: row.type === 'Shared pool' ? 'unchanged' : `up for ${i.up.length}, down for ${i.down.length}, same for ${i.same.length}`,
            blockedRightAway: i.alreadyOver.length,
            extraSpendPerMonth: usd(i.monthlyIncreaseUsd),
            needsFinanceSignOff: signOff,
          },
          saveButton: signOff ? 'Submit request' : 'Save changes',
        };
      }
      case 'decideRequest': {
        const {id, close} = findPerson(text('person'));
        const open = openRequests.filter(r => !u.decided.includes(r.id));
        const r = open.find(x => x.requester === id);
        if (!r) return {ok: false, error: id ? `${personName(id)} has no waiting request.` : noPerson(text('person'), close).error, waiting: open.map(x => personName(x.requester))};
        u.decide(r.id, input.decision === 'approve' ? 'Approved' : 'Declined');
        const who = firstName(r.requester);
        note(
          input.decision === 'approve'
            ? r.type === 'raise_budget' || r.type === 'new_budget'
              ? `Approved ${who}'s request: ${usd(r.amount_usd)} a month for ${groups.get(r.group ?? '')?.name} from Dec 1.`
              : `Approved ${usd(r.amount_usd)} more for ${who} until Dec 1.`
            : `Declined ${who}'s request for ${usd(r.amount_usd)}.`,
          () => live.current.ui.undecide(r.id),
        );
        return {ok: true, decision: input.decision, confirmedInChat: true};
      }
      case 'callForDecisions': {
        const started = await callForDecisions(text('phone'));
        return started.ok ? {ok: true, calling: 'Alex', outcome: 'The app posts a note for each decision when the call ends.'} : {ok: false, error: started.error};
      }
      case 'undoLast': {
        const last = undos.current.pop();
        if (!last) return {ok: false, error: 'Nothing to undo. Only changes made through this chat can be undone here.'};
        last.undo();
        setItems(list => list.map(it => (it.role === 'note' && it.undoId === last.id ? {...it, undone: true} : it)));
        return {ok: true};
      }

      case 'lookAtScreen':
        return lookAtScreen() as Out;
      case 'pressControl':
        return (await pressControl(text('label'))) as Out;
      case 'typeInField':
        return (await typeInField(text('label'), text('text'))) as Out;

      case 'suggestNext': {
        const label = text('label').trim();
        if (!label) return {ok: false, error: 'Give the button a label.'};
        const go = text('go');
        let next: Next | null = null;
        if (go === 'person') {
          const {id, close} = findPerson(text('person'));
          if (!id) return noPerson(text('person'), close);
          next = {label, name: 'openPerson', input: {person: personName(id)}};
        } else if (go === 'budget') {
          const {budget: b, close} = findBudget(text('budget'));
          if (!b) return noBudget(text('budget'), close);
          next = {label, name: 'openBudget', input: {budget: b.name}};
        } else if (go === 'edit budget') {
          const {budget: b, close} = findBudget(text('budget'));
          if (!b) return noBudget(text('budget'), close);
          next = {label, name: 'draftEdit', input: {budget: b.name}};
        } else if (go === 'draft new budget') {
          const request = text('request').trim();
          if (!request) return {ok: false, error: 'Give the request for the new budget, in Alex\'s words with the change that makes it possible (for example "a shared pool of $100 for Design").'};
          next = {label, name: 'draftBudget', input: {request}};
        } else if (go === 'filtered budgets') {
          next = {label, name: 'filterBudgets', input: {status: text('status') || 'All'}};
        } else if (['overview', 'budgets', 'needs review', 'decided', 'users', 'groups', 'new budget'].includes(go)) {
          next = {label, name: 'goTo', input: {place: go}};
        }
        return next ? {ok: true, next} : {ok: false, error: `Unknown place "${go}".`};
      }
      case 'suggestAction': {
        const label = text('label');
        const visible = controlSummary(80).some(c => norm(c).startsWith(norm(label)));
        return visible ? {ok: true, button: label} : {ok: false, error: `No visible control called "${label}".`, visible: controlSummary(40)};
      }
      case 'showForecast': {
        const view = text('view') as ForecastView;
        const list = s.budgets;
        const names = Array.isArray(input.names) ? (input.names as unknown[]).map(String).filter(Boolean) : [];
        const card = (ids: string[]): Card => ({kind: 'forecast', id: uid(), view, ids});
        const dec = (n: number | null) => (n ? `Dec ${n}` : null);
        if (view === 'people') {
          let ids: string[];
          if (names.length) {
            ids = [];
            for (const n of names) {
              const {id, close} = findPerson(n);
              if (!id) return noPerson(n, close);
              ids.push(id);
            }
          } else ids = topUsers(list, Math.min(Math.max(Number(input.top) || 6, 1), 10)).map(t => t.id);
          const rows = ids.slice(0, 10).map(id => personDecember(id, list));
          return {
            ok: true,
            card: card(rows.map(r => r.id)),
            december: rows.map(r => `${r.name}: ${usd(r.forecastUsd)} forecast against a ${usd(r.limitUsd)} limit (${r.percent}%)`),
            passTheirLimit: rows.filter(r => r.percent > 100).length,
          };
        }
        if (view === 'budgets') {
          let rows;
          if (names.length) {
            rows = [];
            for (const n of names) {
              const {budget: b, close} = findBudget(n);
              if (!b) return noBudget(n, close);
              rows.push(budgetDecember(b));
            }
          } else {
            rows = list
              .filter(b => b.type === 'Shared pool' && b.people > 0)
              .map(budgetDecember)
              .filter(f => f.percent >= 80)
              .sort((a, z) => z.percent - a.percent)
              .slice(0, 10);
          }
          return {
            ok: true,
            card: card(rows.map(r => r.id)),
            december: rows.map(r => `${r.name}: ${usd(r.forecastUsd)} forecast against ${usd(r.limitUsd)} (${r.percent}%)${r.runsOutDay ? `, passes it on Dec ${r.runsOutDay}` : ''}`),
          };
        }
        if (view === 'company') {
          const everyone = list.find(b => b.id === 'b_everyone_shared');
          if (!everyone) return {ok: false, error: 'Everyone · Shared pool is not in the list.'};
          const f = budgetDecember(everyone);
          return {ok: true, card: card([everyone.id]), december: `${usd(f.forecastUsd)} forecast against the ${usd(f.limitUsd)} Everyone · Shared pool limit`, passesItOn: dec(f.runsOutDay)};
        }
        const {budget: b, close} = findBudget(names[0] ?? '');
        if (!b) return noBudget(names[0] ?? '', close);
        if (view === 'budget') {
          if (b.type !== 'Shared pool') return {ok: false, error: `${b.name} is per user, so it has no single line to run out. Use view "people" or "limit".`};
          const f = budgetDecember(b);
          return {ok: true, card: card([b.id]), december: `${usd(f.forecastUsd)} forecast against ${usd(f.limitUsd)}`, runsOutOn: dec(f.runsOutDay), atLimit: b.action};
        }
        if (view === 'limit') {
          const a = limitAdvice(b, list);
          return {
            ok: true,
            card: card([b.id]),
            limitNow: `${usd(a.limitUsd)}${a.type === 'Per user' ? ' each' : ''}`,
            forecast: a.type === 'Per user' ? `${usd(a.forecastUsd)} covers nine in ten of the ${a.people} people it applies to` : usd(a.forecastUsd),
            suggested: `${usd(a.suggestedUsd)}${a.type === 'Per user' ? ' each' : ''}`,
            peoplePastTheLimitNow: a.type === 'Per user' ? a.overNow : undefined,
            peoplePastTheSuggestedLimit: a.type === 'Per user' ? a.overSuggested : undefined,
          };
        }
        return {ok: false, error: `Unknown view "${view}".`};
      }
      case 'showPersonCard': {
        const {id, close} = findPerson(text('person'));
        return id ? {ok: true, card: {kind: 'person', id}} : noPerson(text('person'), close);
      }
      case 'showBudgetCard': {
        const {budget: b, close} = findBudget(text('budget'));
        return b ? {ok: true, card: {kind: 'budget', id: b.id}} : noBudget(text('budget'), close);
      }
      default:
        return {ok: false, error: `Unknown tool ${name}.`};
    }
  };

  const whereNow = (): string => {
    const {ui: u, pathname: path, store: s} = live.current;
    if (path === '/') return 'Overview page';
    if (path === '/budgets/new') return 'New budget form (nothing saved yet)';
    if (path.endsWith('/edit')) return `Edit budget form for ${s.byId.get(path.split('/')[2])?.name ?? 'a budget'} (nothing saved yet)`;
    if (path === '/budgets/empty') return 'Budgets page, empty state';
    const panel = u.personOpen && u.personId ? `, showing details for ${personName(u.personId)}` : u.budgetOpen && u.budgetId ? `, showing details for ${s.byId.get(u.budgetId)?.name}` : '';
    if (path === '/requests') return `Requests page, ${u.tab === 'decided' ? 'Decided' : 'Needs review'} tab${panel}`;
    if (path === '/people') return `Users & groups page, ${u.peopleTab === 'groups' ? 'Groups' : 'Users'} tab${panel}`;
    const f = u.filters;
    const filters = [f.status, f.kind !== 'All' && `kind ${f.kind}`, f.type !== 'All' && `type ${f.type}`, f.action !== 'All' && `action ${f.action}`, f.query && `search "${f.query}"`].filter(Boolean);
    return `Budgets page${filters.length ? `, filtered by ${filters.join(', ')}` : ''}${panel}`;
  };

  // A scripted answer from the data when the live model can't be reached (SPEC, section 9).
  const offlineReply = (prompt: string): string => {
    const hit = [...people.values()].find(p => norm(prompt).includes(norm(p.name)) || norm(prompt).split(/\W+/).includes(norm(p.name.split(' ')[0])));
    if (hit) {
      const v = viewPerson(hit.id, live.current.store.budgets);
      if (v.budget) return `${explain(hit.id, v, v.budget)}${v.blocking.length ? ` Blocked by ${v.blocking.map(b => b.name).join(' and ')} until Dec 1.` : ''}`;
    }
    return "I can't reach Claude from this link, so I can only answer simple questions about a person by name. Try \"Why is Maya blocked?\"";
  };

  const run = async (itemId: string, prompt: string) => {
    const controller = new AbortController();
    abort.current = controller;
    setWorking(true);
    setActivity('Thinking');
    let state: 'done' | 'stopped' | 'error' = 'done';
    let wrote = false;
    let nudged = false;
    try {
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: {'content-type': 'application/json'},
          body: JSON.stringify({messages: history.current, where: whereNow(), controls: controlSummary(70), voice: voice.current}),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          history.current.pop();
          const reply = offlineReply(prompt);
          patch(itemId, () => ({text: reply, offline: true}));
          replyListener.current?.(reply);
          break;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let content: Anthropic.ContentBlock[] | null = null;
        let failed = '';
        let started = false;
        let roundText = '';
        for (;;) {
          const {done, value} = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, {stream: true});
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const l of lines) {
            if (!l.trim()) continue;
            const ev = JSON.parse(l) as {type: string; delta?: string; content?: Anthropic.ContentBlock[]; message?: string};
            if (ev.type === 'text' && ev.delta) {
              setActivity('Writing');
              const delta = ev.delta;
              roundText += delta;
              if (delta.trim()) wrote = true;
              const lead = !started;
              started = true;
              // A reply that continues after tools starts a new paragraph.
              patch(itemId, it => ({text: it.text + (lead && it.text ? '\n\n' : '') + delta}));
            } else if (ev.type === 'done' && ev.content) content = ev.content;
            else if (ev.type === 'error') failed = ev.message ?? 'Something went wrong.';
          }
        }
        if (failed || !content) {
          patch(itemId, it => ({text: it.text || failed || 'Pace Assistant could not answer just now.'}));
          replyListener.current?.(failed || 'I could not answer just now.');
          state = 'error';
          break;
        }
        // Voice mode reads each part once: after a screen action the same answer continues with a new part.
        replyListener.current?.(roundText);
        history.current.push({role: 'assistant', content: content as Anthropic.ContentBlockParam[]});
        const calls = content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
        if (calls.length === 0) {
          // Never a button or card with no words (Dave, 2026-12-02): if the turn ended silent, ask once for the sentence.
          if (!wrote && !nudged && round < MAX_ROUNDS - 1) {
            nudged = true;
            history.current.push({role: 'user', content: '(App: your answer shows no text. Write it now: one short sentence that answers Alex and, if you offered a button, says why. Call no tools.)'});
            continue;
          }
          break;
        }

        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const call of calls) {
          const input = (call.input ?? {}) as Record<string, unknown>;
          const target = String(input.person ?? input.budget ?? input.label ?? input.place ?? input.appliesTo ?? input.search ?? '') || undefined;
          // A screen move Alex didn't ask for is refused quietly, so no failed step shows.
          const refused = SCREEN_TOOLS.has(call.name) && !asksForAction(lastPrompt.current);
          const quiet = refused || call.name === 'suggestAction' || call.name === 'suggestNext' || call.name.startsWith('show');
          setActivity(`${stepLabels[call.name]?.[0] ?? 'Working'}${target ? ` ${target}` : ''}`);
          if (!quiet) patch(itemId, it => ({steps: [...it.steps, {id: call.id, name: call.name, target, status: 'running'}]}));
          let out: Out;
          try {
            out = refused
                ? {ok: false, error: 'Alex asked a question, not for the screen to change. Do not move the screen: answer, and offer the place with suggestNext (or suggestAction for a visible control).'}
                : await exec(call.name, input);
          } catch (e) {
            out = {ok: false, error: e instanceof Error ? e.message : 'The action failed.'};
          }
          if (!quiet) patch(itemId, it => ({steps: it.steps.map(s => (s.id === call.id ? {...s, status: out.ok ? 'complete' : 'error', error: out.ok ? undefined : String(out.error ?? '')} : s))}));
          if (out.ok && call.name === 'suggestAction') patch(itemId, () => ({suggestion: String(input.label)}));
          // Up to two "take me there" buttons, for when Alex has a real choice to make.
          if (out.ok && out.next) patch(itemId, it => ({next: [...(it.next ?? []), out.next as Next].slice(-2)}));
          if (out.ok && out.card) patch(itemId, it => ({cards: [...it.cards, out.card as Card]}));
          results.push({type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(out), is_error: !out.ok});
        }
        // All results go back in one message, so the model keeps making parallel calls.
        history.current.push({role: 'user', content: results});
        setActivity('Thinking');
      }
    } catch (e) {
      if (controller.signal.aborted) state = 'stopped';
      else {
        state = 'error';
        patch(itemId, it => ({text: it.text || 'Pace Assistant could not answer just now.'}));
      }
      void e;
    }
    // Keep the history valid for the next request: a tool call always has its result.
    const lastMsg = history.current[history.current.length - 1];
    if (lastMsg?.role === 'assistant' && Array.isArray(lastMsg.content) && lastMsg.content.some(b => b.type === 'tool_use')) history.current.pop();
    patch(itemId, () => ({state}));
    setWorking(false);
    abort.current = null;
  };

  const send = (text: string) => {
    const prompt = text.trim();
    if (!prompt || isWorking) return;
    lastPrompt.current = prompt;
    const id = uid();
    setItems(list => [
      ...list,
      {id: uid(), role: 'user', text: prompt},
      {id, role: 'assistant', text: '', steps: [], cards: [], state: 'working', startedAt: Date.now()},
    ]);
    history.current.push({role: 'user', content: prompt.slice(0, 2000)});
    void run(id, prompt);
  };

  const stop = () => abort.current?.abort();

  const retry = () => {
    if (isWorking || !lastPrompt.current) return;
    // Drop the last exchange, then ask again.
    while (history.current.length && !(history.current[history.current.length - 1].role === 'user' && typeof history.current[history.current.length - 1].content === 'string')) history.current.pop();
    history.current.pop();
    setItems(list => {
      const at = list.map(i => i.role).lastIndexOf('user');
      return at >= 0 ? list.slice(0, at) : list;
    });
    const prompt = lastPrompt.current;
    setTimeout(() => send(prompt), 0);
  };

  const undo = (undoId: number) => {
    const at = undos.current.findIndex(u => u.id === undoId);
    if (at < 0) return;
    undos.current[at].undo();
    undos.current.splice(at, 1);
    setItems(list => list.map(it => (it.role === 'note' && it.undoId === undoId ? {...it, undone: true} : it)));
  };

  const runSuggestion = (label: string) => {
    void pressControl(label);
  };
  const runNext = (next: Next) => {
    void exec(next.name, next.input);
  };

  // New budgets page and filters start clean when the admin leaves the Budgets page for good.
  useEffect(() => {
    if (!pathname.startsWith('/budgets')) live.current.ui.setFilters(noFilters);
  }, [pathname]);

  const value = useMemo(
    () => ({items, isWorking, activity, send, stop, retry, undo, runSuggestion, runNext, voiceOpen, setVoiceOpen, setReplyListener, callForDecisions}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, isWorking, activity, voiceOpen],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAssistant(): Assistant {
  const a = useContext(Ctx);
  if (!a) throw new Error('useAssistant must be used inside AssistantProvider');
  return a;
}
