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
import {countByStatus, groups, type BudgetRow, type BudgetStatus} from '@/lib/data';
import {percent, tokens, usd} from '@/lib/format';
import {allowanceUsd, atRisk, budgetBars, byProvider, daily, dayOfMonth, exceeded, kpis, topAgents, topGroups, topModels, topUsers} from '@/lib/overview';
import {useBudgets} from '@/lib/store';
import {noFilters, useUi} from '@/lib/ui';
import {Consumed, KindMark} from '@/components/budgets/parts';
import {BlockedChart, BudgetBulletChart, SplitBar, UnusedOverChart, UsageChart} from '@/components/overview/Charts';
import {Change, RankList, StatTile} from '@/components/overview/parts';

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
  const over = exceeded(budgets);
  const unused = kpis.unused_individual_allowance_usd;
  // The budgets furthest along, for both budget charts.
  const bars = budgetBars(budgets).sort((a, z) => z.percent - a.percent).slice(0, 7);
  const byGap = [...bars].sort((a, z) => z.overUsd - a.overUsd || z.unusedUsd - a.unusedUsd);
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
            {/* Stats: one shared tile, four equal columns across the page. */}
            <Grid columns={{minWidth: 170, max: 4, repeat: 'fit'}} gap={3}>
              <StatTile label="Consumed this month" value={usd(consumed)} change={<Change value={change} />}>
                <Text type="supporting" color="secondary">
                  ≈ {tokens(consumed)} tokens
                </Text>
                <SplitBar
                  parts={byProvider.map(p => ({name: p.name, share: p.share}))}
                  label={`By provider: ${byProvider.map(p => `${p.name} ${p.share}%`).join(', ')}.`}
                />
              </StatTile>
              <StatTile label="Exceeded" value={usd(over.usd)}>
                <Text type="supporting" color="secondary">
                  Consumed past a limit, on {over.pools.length} shared {over.pools.length === 1 ? 'budget' : 'budgets'} and by people past their own
                  {over.pools[0] ? `. Most from ${over.pools[0].name}` : ''}
                </Text>
              </StatTile>
              <StatTile label="Blocked requests" value={kpis.blocked_requests.toLocaleString('en-US')}>
                <Text type="supporting" color="secondary">
                  {kpis.people_who_hit_a_limit} people hit a limit ({kpis.hit_a_limit_percent}% of everyone)
                  {worstPool ? `. Most from ${worstPool.name}` : ''}
                </Text>
              </StatTile>
              <StatTile label="Unused spend" value={usd(unused)}>
                <Text type="supporting" color="secondary">
                  {percent(unused, allowanceUsd)}% of {usd(allowanceUsd)} in per-user budgets went unconsumed
                </Text>
              </StatTile>
            </Grid>

            {/* 1 column: the month so far and the forecast. */}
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

            {/* 2 columns when there's room (stacks to 1 while Pace Assistant is open on a laptop screen, so labels stay on one line). */}
            <Grid columns={{minWidth: 460, max: 2, repeat: 'fit'}} gap={3}>
              <Card height="100%">
                <VStack gap={3}>
                  <VStack gap={1}>
                    <Heading level={2}>Consumed against budget</Heading>
                    <Text type="supporting" color="secondary">
                      Group and org budgets furthest along. Press a bar to open the budget.
                    </Text>
                  </VStack>
                  <BudgetBulletChart rows={bars} onOpen={b => openBudget(b.budget)} />
                </VStack>
              </Card>
              <Card height="100%">
                <VStack gap={3}>
                  <VStack gap={1}>
                    <Heading level={2}>Unused vs past the limit</Heading>
                    <Text type="supporting" color="secondary">
                      The same budgets: allowance left unconsumed, and consumption past the limit
                    </Text>
                  </VStack>
                  <UnusedOverChart rows={byGap} />
                </VStack>
              </Card>
            </Grid>

            {/* 3 columns: where the money goes. */}
            <Grid columns={{minWidth: 220, max: 3, repeat: 'fit'}} gap={3}>
              <RankList title="Top groups" subtitle="Share of all consumption · change vs Oct. A request counts for every group its person is in." items={topGroups.slice(0, 5)} />
              <RankList title="Top models" subtitle="Share of all consumption · change vs Oct" items={topModels.slice(0, 5)} />
              <RankList title="Top agents" subtitle="By owner · share of all consumption · change vs Oct" items={topAgents.slice(0, 5)} />
            </Grid>

            {/* 2 columns: budgets and people to act on. */}
            <Grid columns={{minWidth: 360, max: 2, repeat: 'fit'}} gap={3}>
              <Card height="100%">
                <VStack gap={3}>
                  <VStack gap={1}>
                    <Heading level={2}>Budgets at risk</Heading>
                    <Text type="supporting" color="secondary">
                      Group and org budgets that are Blocked, Exceeded or Near limit
                    </Text>
                  </VStack>
                  {/* The same counts as the Budgets list (decision 14). Each opens the list filtered. */}
                  <HStack gap={2} wrap="wrap">
                    {(['Blocked', 'Exceeded', 'Near limit'] as BudgetStatus[]).map(st => (
                      <Button
                        key={st}
                        size="sm"
                        label={`${countByStatus(budgets, st)} ${st}`}
                        tooltip={`View ${st} budgets`}
                        onClick={() => showStatus(st)}
                      />
                    ))}
                  </HStack>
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

              <Card height="100%">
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

            {/* 1 column: who was stopped, day by day. */}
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
          </VStack>
        </LayoutContent>
      }
    />
  );
}
