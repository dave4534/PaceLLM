'use client';

// What the budget agent may decide alone (Dave, 2026-12-01). The defaults are the policy in
// data/org.json (agent_policy). Alex can change them in the Agent rules dialog on Requests, Decided tab.
// Held in browser memory only, like every other edit in this prototype.
import {createContext, useContext, useMemo, useState, type ReactNode} from 'react';
import orgJson from '../../data/org.json';
import {usd as usdWhole} from './format';

export type RunawayAction = 'alert' | 'pause';
export type AgentRules = {
  personalOn: boolean;
  maxPercent: number; // extra a person may get without Alex, as a % of their limit
  managerOk: boolean; // only when the manager agreed
  transferOn: boolean;
  groupOn: boolean;
  runaway: RunawayAction;
  smallAsksOn: boolean; // approve asks under SMALL_ASK_USD even without a manager's OK (Dave, 2026-12-02)
  cleanupOn: boolean; // when someone leaves, take them out of their groups so their limits free up (Dave, 2026-12-02)
};

// The rules a suggested action can lead to. Opening the dialog from one switches that rule on and marks it.
export type SuggestedRule = 'small-asks' | 'left-company';
export const SMALL_ASK_USD = 50;

const policy = (orgJson as unknown as {
  agent_policy: {
    personal_request: {approve_alone: boolean; requires: string; max_extra_percent: number};
    transfer: {approve_alone: boolean};
    group_request: {approve_alone: boolean};
    incidents: {acts_alone: boolean};
  };
}).agent_policy;

export const defaultRules: AgentRules = {
  personalOn: policy.personal_request.approve_alone,
  maxPercent: policy.personal_request.max_extra_percent,
  managerOk: policy.personal_request.requires === 'manager_ok',
  transferOn: policy.transfer.approve_alone,
  groupOn: policy.group_request.approve_alone,
  runaway: policy.incidents.acts_alone ? 'pause' : 'alert',
  smallAsksOn: false,
  cleanupOn: false,
};

export const runawayLabels: Record<RunawayAction, string> = {
  alert: 'Alert me in Slack',
  pause: 'Pause it and alert me',
};

// The four lines on the "What the agent does alone" card: a bold name and one short line each.
// The card shows four rules at most (Dave, 2026-12-02): the ones that matter most, in this order.
// Personal requests are most of what the agent does, runaway agents cost the most when missed,
// group requests unblock whole teams, and transfers move budget between people. The rest stay in Edit rules.
export const CARD_RULES = ['personal', 'runaway', 'group', 'transfer'] as const;

export function ruleLines(
  r: AgentRules,
): {key: 'personal' | 'transfer' | 'group' | 'runaway' | 'smallAsks' | 'cleanup'; title: string; text: string}[] {
  return [
    {
      key: 'personal',
      title: 'Personal requests',
      text: r.personalOn ? `Approves up to ${r.maxPercent}% extra${r.managerOk ? ', if the manager agreed' : ''}.` : 'Off. Every request comes to you.',
    },
    {key: 'transfer', title: 'Transfers', text: r.transferOn ? 'Approves when the giver starts it.' : 'Off. Every transfer comes to you.'},
    {key: 'group', title: 'Group requests', text: r.groupOn ? "Approves once the group owner agreed." : 'Off. Every group request comes to you.'},
    {key: 'runaway', title: 'Runaway agents', text: r.runaway === 'pause' ? 'Pauses the agent and alerts you.' : 'Alerts you in Slack.'},
    {
      key: 'smallAsks',
      title: 'Asks under ' + usdWhole(SMALL_ASK_USD),
      text: r.smallAsksOn ? "Approves them, even without a manager's OK." : 'Off. They wait for a manager or you.',
    },
    {
      key: 'cleanup',
      title: 'People who leave',
      text: r.cleanupOn ? 'Takes them out of their groups.' : 'Off. They stay in their groups.',
    },
  ];
}

type DialogState = {isOpen: boolean; count: number; focus: SuggestedRule | null};
const Ctx = createContext<{
  rules: AgentRules;
  setRules: (r: AgentRules) => void;
  dialog: DialogState;
  // Opens the Agent rules dialog, from Edit rules or from a suggested action (which names its rule).
  openDialog: (focus?: SuggestedRule) => void;
  closeDialog: () => void;
} | null>(null);

export function AgentRulesStore({children}: {children: ReactNode}) {
  const [rules, setRules] = useState<AgentRules>(defaultRules);
  const [dialog, setDialog] = useState<DialogState>({isOpen: false, count: 0, focus: null});
  const value = useMemo(
    () => ({
      rules,
      setRules,
      dialog,
      openDialog: (focus?: SuggestedRule) => setDialog(d => ({isOpen: true, count: d.count + 1, focus: focus ?? null})),
      closeDialog: () => setDialog(d => ({...d, isOpen: false})),
    }),
    [rules, dialog],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAgentRules() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAgentRules must be used inside AgentRulesStore');
  return v;
}
