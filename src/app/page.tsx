'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Avatar} from '@astryxdesign/core/Avatar';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {groups, countByStatus, type BudgetRow, type BudgetStatus} from '@/lib/data';
import {compactUsd, percent, tokens, usd} from '@/lib/format';
import {atRisk, byModel, byProvider, daily, dayOfMonth, kpis, projectedUsd, topUsers} from '@/lib/overview';
import {useBudgets} from '@/lib/store';
import {noFilters, useUi} from '@/lib/ui';
import {Consumed, KindMark} from '@/components/budgets/parts';
import {BlockedChart, UsageChart} from '@/components/overview/Charts';

function Tile({label, value, children}: {label: string; value: string; children: React.ReactNode}) {
  return (
    <Card>
      <VStack gap={2}>
        <Text type="label" color="secondary">
          {label}
        </Text>
        <Text type="display-3" hasTabularNumbers>
          {value}
        </Text>
        {children}
      </VStack>
    </Card>
  );
}

export default function OverviewPage() {
  const router = useRouter();
  const {budgets, byId} = useBudgets();
  const ui = useUi();
  const [mode, setMode] = useState<'cumulative' | 'daily'>('cumulative');

  const everyone = byId.get('b_everyone_shared');
  const consumed = kpis.consumed_this_month_usd;
  const change = kpis.consumed_vs_last_month_percent;
  const risky = atRisk(budgets);
  const users = topUsers(budgets);
  const last = daily[daily.length - 1];
  const worstPool = budgets
    .filter(b => b.type === 'Shared' && b.status === 'Blocked')
    .sort((a, z) => z.people - a.people)[0];

  const showStatus = (status: BudgetStatus) => {
    ui.closePanels();
    ui.setTab('active');
    ui.setFilters({...noFilters, status});
    router.push('/budgets');
  };
  const openBudget = (b: BudgetRow) => {
    ui.setTab('active');
    ui.openBudget(b.id);
    router.push('/budgets');
  };
  const openPerson = (id: string) => {
    ui.setTab('active');
    ui.openPerson(id);
    router.push('/budgets');
  };

  // A real file: the same rows as the Budgets list.
  const exportCsv = () => {
    const head = ['Name', 'Applies to', 'Type', 'Limit (USD)', 'Consumed (USD)', 'Consumed %', 'Action', 'Status'];
    const rows = budgets.map(b => [b.name, b.appliesTo, b.type, b.limitUsd, Math.round(b.consumedUsd), b.consumedPercent, b.action, b.status]);
    const csv = [head, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    a.download = 'pacellm-budgets-november.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <HStack hAlign="between" vAlign="start" gap={4} wrap="wrap">
            <VStack gap={1}>
              <Heading level={1}>Overview</Heading>
              <Text color="secondary">
                November · day {dayOfMonth} of 30 · {kpis.people_active.toLocaleString('en-US')} people · {groups.size} groups · Resets Dec 1
              </Text>
            </VStack>
            <Button label="Export" tooltip="Download the budgets list as a CSV file" onClick={exportCsv} />
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <VStack gap={5}>
            <Grid columns={{minWidth: 170}} gap={3}>
              <Tile label="Consumed this month" value={usd(consumed)}>
                <Text color="secondary">
                  ≈ {tokens(consumed)} tokens · {change >= 0 ? '+' : ''}
                  {change}% vs Oct
                </Text>
                <Text type="supporting" color="secondary">
                  {byProvider.map(p => `${p.name} ${p.share}%`).join(' · ')}
                </Text>
              </Tile>
              <Tile label="Projected by Dec 1" value={usd(projectedUsd)}>
                <Text color="secondary">At the last 7 days&apos; pace</Text>
                {everyone && (
                  <Text type="supporting" color="secondary">
                    {percent(projectedUsd, everyone.limitUsd)}% of the {compactUsd(everyone.limitUsd)} shared limit for everyone
                  </Text>
                )}
              </Tile>
              <Tile label="Blocked requests" value={kpis.blocked_requests.toLocaleString('en-US')}>
                <Text color="secondary">
                  {kpis.people_who_hit_a_limit} people hit a limit ({kpis.hit_a_limit_percent}% of everyone)
                </Text>
                {worstPool && (
                  <Text type="supporting" color="secondary">
                    Most from {worstPool.name}
                  </Text>
                )}
              </Tile>
              <Card>
                <VStack gap={2}>
                  <Text type="label" color="secondary">
                    Budgets
                  </Text>
                  {(['Blocked', 'Exceeded', 'Near limit'] as BudgetStatus[]).map(s => (
                    <HStack key={s} hAlign="between" vAlign="center" gap={2}>
                      <Text hasTabularNumbers>
                        <Text weight="semibold" size="lg">
                          {countByStatus(budgets, s)}
                        </Text>{' '}
                        {s}
                      </Text>
                      <Button variant="ghost" size="sm" label="View" tooltip={`View ${s} budgets`} onClick={() => showStatus(s)} />
                    </HStack>
                  ))}
                </VStack>
              </Card>
            </Grid>

            <Card>
              <VStack gap={4}>
                <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                  <Heading level={2}>Consumed this month</Heading>
                  <SegmentedControl label="Chart view" size="sm" value={mode} onChange={v => setMode(v as typeof mode)}>
                    <SegmentedControlItem value="cumulative" label="Cumulative" />
                    <SegmentedControlItem value="daily" label="Daily" />
                  </SegmentedControl>
                </HStack>
                <UsageChart mode={mode} limitUsd={everyone?.limitUsd ?? 60000} />
              </VStack>
            </Card>

            <Grid columns={{minWidth: 320}} gap={3}>
              <Card>
                <VStack gap={3}>
                  <VStack gap={1}>
                    <Heading level={2}>Budgets at risk</Heading>
                    <Text type="supporting" color="secondary">
                      Group and org budgets that are Blocked, Exceeded or Near limit
                    </Text>
                  </VStack>
                  {risky.length === 0 && <Text color="secondary">No budget is near its limit.</Text>}
                  {risky.map(b => (
                    <HStack key={b.id} gap={3} vAlign="center">
                      <KindMark budget={b} />
                      <VStack gap={1} width="100%">
                        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                          <Button variant="ghost" size="sm" label={b.name} tooltip="Open this budget" onClick={() => openBudget(b)} />
                          <Text hasTabularNumbers textWrap="nowrap">
                            {b.type === 'Shared' ? `${usd(b.consumedUsd)} of ${usd(b.limitUsd)}` : `${usd(b.limitUsd)} each`}
                          </Text>
                        </HStack>
                        <Consumed
                          name={b.name}
                          percent={b.consumedPercent}
                          status={b.status}
                          caption={`${b.status} · ${b.type === 'Per user' ? 'highest ' : ''}${b.consumedPercent}% consumed · ${b.action}`}
                        />
                      </VStack>
                    </HStack>
                  ))}
                </VStack>
              </Card>

              <Card>
                <VStack gap={3}>
                  <VStack gap={1}>
                    <Heading level={2}>Top users by consumption</Heading>
                    <Text type="supporting" color="secondary">
                      Against each person&apos;s effective budget
                    </Text>
                  </VStack>
                  {users.map(u => (
                    <HStack key={u.id} gap={3} vAlign="center">
                      <Avatar name={u.name} size="sm" tooltip={false} />
                      <VStack gap={1} width="100%">
                        <HStack hAlign="between" vAlign="center" gap={2}>
                          <Button variant="ghost" size="sm" label={u.name} tooltip="Open this person" onClick={() => openPerson(u.id)} />
                          <Text hasTabularNumbers textWrap="nowrap">
                            {usd(u.consumedUsd)} of {usd(u.limitUsd)}
                          </Text>
                        </HStack>
                        <ProgressBar
                          label={`${u.name}: ${percent(u.consumedUsd, u.limitUsd)}% consumed`}
                          isLabelHidden
                          value={Math.min(percent(u.consumedUsd, u.limitUsd), 100)}
                          variant={percent(u.consumedUsd, u.limitUsd) >= 100 ? 'error' : percent(u.consumedUsd, u.limitUsd) >= 80 ? 'warning' : 'neutral'}
                        />
                      </VStack>
                    </HStack>
                  ))}
                </VStack>
              </Card>
            </Grid>

            <Grid columns={{minWidth: 320}} gap={3}>
              <Card>
                <VStack gap={3}>
                  <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                    <Heading level={2}>People blocked per day</Heading>
                    <Text type="supporting" color="secondary">
                      {last.blocked} on {last.label}
                      {worstPool ? ` · ${worstPool.people} of them by ${worstPool.name}` : ''}
                    </Text>
                  </HStack>
                  <BlockedChart />
                </VStack>
              </Card>

              <Card>
                <VStack gap={3}>
                  <VStack gap={1}>
                    <Heading level={2}>Consumed by model</Heading>
                    <Text type="supporting" color="secondary">
                      Share of {usd(consumed)} this month
                    </Text>
                  </VStack>
                  {byModel.map(m => (
                    <VStack key={m.name} gap={1}>
                      <HStack hAlign="between" gap={2}>
                        <Text>{m.name}</Text>
                        <Text hasTabularNumbers>
                          {usd(m.usd)} · {m.share}%
                        </Text>
                      </HStack>
                      <ProgressBar label={`${m.name}: ${m.share}% of consumption`} isLabelHidden value={m.share} variant="neutral" />
                    </VStack>
                  ))}
                  <Text type="supporting" color="secondary">
                    {usd(kpis.unused_individual_allowance_usd)} of per-user allowance went unused this month.
                  </Text>
                </VStack>
              </Card>
            </Grid>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
