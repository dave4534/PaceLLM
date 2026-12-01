'use client';

// Parts shared by the budget and person side panels (Dave, 2026-12-01): the consumption chart at the top,
// and Top consumers with the same lists and the same bar rows as the Overview.
import {useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {TabList, Tab} from '@astryxdesign/core/TabList';
import {ConsumptionChart} from '@/components/ConsumptionChart';
import {BarRow, CardTitle, RankRows} from '@/components/overview/parts';
import {EntityAvatar} from '@/components/EntityAvatar';
import {topAgents, topGroups, topModels, topUsers, type ConsumptionSeries} from '@/lib/overview';
import {personName, topConsumers, type BudgetRow} from '@/lib/data';
import {resolve} from '@/lib/engine';
import {useBudgets} from '@/lib/store';
import {percent, usd} from '@/lib/format';

// The panel's first card: November so far and the dashed December forecast, against the limit.
export function PanelConsumption({name, series}: {name: string; series: ConsumptionSeries}) {
  // The limit is the same every month; on Dec 1 it starts again, which is why the line steps up.
  const detail = series.crossing
    ? `The ${usd(series.limitUsd)} limit starts again Dec 1. December is forecast to pass it on ${series.crossing.label}.`
    : series.limitUsd > 0
      ? `The ${usd(series.limitUsd)} limit starts again Dec 1. December is forecast to stay under it.`
      : 'No limit applies.';
  return (
    <Card>
      <VStack gap={3}>
        <CardTitle title="Consumption" detail={detail} />
        <ConsumptionChart name={name} series={series} height={220} />
      </VStack>
    </Card>
  );
}

type User = {id: string; name: string; consumedUsd: number; limitUsd: number};

// Highest share of their own limit first, as on the Overview's Top users.
const byShare = (a: User, z: User) => z.consumedUsd / (z.limitUsd || 1) - a.consumedUsd / (a.limitUsd || 1);

function UserRows({users, onOpenPerson}: {users: User[]; onOpenPerson: (id: string) => void}) {
  return (
    <VStack gap={3}>
      {users.map(u => {
        const pct = percent(u.consumedUsd, u.limitUsd);
        return (
          <BarRow
            key={u.id}
            avatar={<EntityAvatar id={u.id} name={u.name} />}
            name={u.name}
            labelWidth={140}
            percent={pct}
            onView={() => onOpenPerson(u.id)}
          />
        );
      })}
    </VStack>
  );
}

type TopTab = 'users' | 'groups' | 'agents' | 'models';

// Top consumers. A budget for everyone shows the Overview's own lists, in tabs. Any other budget shows
// the people it covers, in the same bar rows.
export function TopConsumers({budget, onOpenPerson}: {budget: BudgetRow; onOpenPerson: (id: string) => void}) {
  const {budgets} = useBudgets();
  const [tab, setTab] = useState<TopTab>('users');
  const everyone = budget.kind === 'Org-wide';
  const users: User[] = everyone
    ? topUsers(budgets, 8)
    : topConsumers(budget, 8).map(t => ({...t, name: personName(t.id), limitUsd: resolve(t.id, budgets).budget?.limitUsd ?? 0}));
  users.sort(byShare);

  return (
    <Card>
      <VStack gap={3}>
        <CardTitle title="Top consumers" detail={everyone ? 'Everyone in the company this month' : 'People this budget applies to, this month'} />
        {everyone ? (
          <>
            <TabList value={tab} onChange={v => setTab(v as TopTab)} hasDivider>
              <Tab value="users" label="Users" />
              <Tab value="groups" label="Groups" />
              <Tab value="agents" label="Agents" />
              <Tab value="models" label="Models" />
            </TabList>
            {tab === 'users' && <UserRows users={users} onOpenPerson={onOpenPerson} />}
            {tab === 'groups' && <RankRows items={topGroups.slice(0, 5)} />}
            {tab === 'agents' && <RankRows items={topAgents.slice(0, 5)} />}
            {tab === 'models' && <RankRows items={topModels.slice(0, 5)} />}
          </>
        ) : (
          <UserRows users={users} onOpenPerson={onOpenPerson} />
        )}
      </VStack>
    </Card>
  );
}
