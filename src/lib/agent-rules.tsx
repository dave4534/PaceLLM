'use client';

// What the budget agent may decide alone (Dave, 2026-12-01). The defaults are the policy in
// data/org.json (agent_policy). Alex can change them in the Agent rules dialog on Resolved by agent.
// Held in browser memory only, like every other edit in this prototype.
import {createContext, useContext, useMemo, useState, type ReactNode} from 'react';
import orgJson from '../../data/org.json';

export type RunawayAction = 'alert' | 'pause';
export type AgentRules = {
  personalOn: boolean;
  maxPercent: number; // extra a person may get without Alex, as a % of their limit
  managerOk: boolean; // only when the manager agreed
  transferOn: boolean;
  groupOn: boolean;
  runaway: RunawayAction;
};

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
};

export const runawayLabels: Record<RunawayAction, string> = {
  alert: 'Alert me in Slack',
  pause: 'Pause it and alert me',
};

// The four lines on the "What the agent does alone" card: a bold name and one short line each.
export function ruleLines(r: AgentRules): {key: 'personal' | 'transfer' | 'group' | 'runaway'; title: string; text: string}[] {
  return [
    {
      key: 'personal',
      title: 'Personal requests',
      text: r.personalOn ? `Approves up to ${r.maxPercent}% extra${r.managerOk ? ', if the manager agreed' : ''}.` : 'Off. Every request comes to you.',
    },
    {key: 'transfer', title: 'Transfers', text: r.transferOn ? 'Approves when the giver starts it.' : 'Off. Every transfer comes to you.'},
    {key: 'group', title: 'Group requests', text: r.groupOn ? "Approves once the group owner agreed." : 'Off. Every group request comes to you.'},
    {key: 'runaway', title: 'Runaway agents', text: r.runaway === 'pause' ? 'Pauses the agent and alerts you.' : 'Alerts you in Slack.'},
  ];
}

const Ctx = createContext<{rules: AgentRules; setRules: (r: AgentRules) => void} | null>(null);

export function AgentRulesStore({children}: {children: ReactNode}) {
  const [rules, setRules] = useState<AgentRules>(defaultRules);
  const value = useMemo(() => ({rules, setRules}), [rules]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAgentRules() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAgentRules must be used inside AgentRulesStore');
  return v;
}
