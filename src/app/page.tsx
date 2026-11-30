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
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {countByStatus, groups, type BudgetRow, type BudgetStatus} from '@/lib/data';
import {compactUsd, percent, tokens, usd} from '@/lib/format';
import {atRisk, budgetBars, byProvider, daily, decemberForecastUsd, exceeded, kpis, limitOverlay, statChange, topAgents, topGroups, topModels, topUsers} from '@/lib/overview';
import {useBudgets} from '@/lib/store';
import {noFilters, useUi} from '@/lib/ui';
import {barVariant, KindMark} from '@/components/budgets/parts';
import {BlockedChart, BudgetBulletChart, SplitBar, UnusedOverChart, UsageChart} from '@/components/overview/Charts';
import {BarRow, RankList, StatTile} from '@/components/overview/parts';
import {CustomizeIcon, InfoIcon} from '@/components/icons';
import {EntityAvatar} from '@/components/EntityAvatar';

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

  const limit = everyone?.limitUsd ?? 60000;
  const {crossing} = limitOverlay(limit);
  const forecastLine = crossing
    ? `December is forecast to pass the ${compactUsd(limit)} limit on ${crossing.label}`
    : `December is forecast to stay under the ${compactUsd(limit)} limit (${percent(decemberForecastUsd, limit)}%)`;
  // The banner's action jumps to the lists that explain the forecast.
  const showSpenders = () => document.getElementById('top-spenders')?.scrollIntoView({behavior: 'smooth', block: 'start'});

  return (
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <HStack hAlign="between" vAlign="start" gap={4} wrap="wrap">
            <VStack gap={1}>
              <Heading level={1}>Overview</Heading>
              <Text color="secondary">
                {kpis.people_active.toLocaleString('en-US')} people and {groups.size} groups
              </Text>
            </VStack>
            {/* Not part of this prototype yet: shows a hover state and does nothing, like the other menu items. */}
            <Button label="Customize" icon={<Icon icon={CustomizeIcon} />} tooltip="Choose what this page shows" onClick={() => {}} />
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <VStack gap={5}>
            {/* Stats: one shared tile, four equal columns across the page. */}
            <Grid columns={{minWidth: 170, max: 4, repeat: 'fit'}} gap={3}>
              <StatTile label="Consumed this month" value={usd(consumed)} detail={`≈ ${tokens(consumed)} tokens`} change={change}>
                <SplitBar
                  parts={byProvider.map(p => ({name: p.name, share: p.share}))}
                  label={`By provider: ${byProvider.map(p => `${p.name} ${p.share}%`).join(', ')}.`}
                />
              </StatTile>
              <StatTile label="Exceeded" value={usd(over.usd)} detail={`≈ ${tokens(over.usd)} tokens`} change={statChange.exceeded(over.usd)} />
              <StatTile
                label="Blocked requests"
                value={kpis.blocked_requests.toLocaleString('en-US')}
                detail={`${kpis.people_who_hit_a_limit} people blocked`}
                change={statChange.blocked}
              />
              <StatTile label="Unused spend" value={usd(unused)} detail={`≈ ${tokens(unused)} tokens`} change={statChange.unused} />
            </Grid>

            {/* 1 column: one continuous line, solid to now, dashed for the forecast. */}
            <Card>
              <VStack gap={4}>
                <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                  <Heading level={2}>Consumed this month</Heading>
                  <SegmentedControl label="Chart view" size="sm" value={mode} onChange={v => setMode(v as typeof mode)}>
                    <SegmentedControlItem value="cumulative" label="Cumulative" />
                    <SegmentedControlItem value="daily" label="Daily" />
                  </SegmentedControl>
                </HStack>
                {/* A light gray note with the forecast in one line, and a jump to what drives it. */}
                <Card variant="muted" padding={3}>
                  <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                    <HStack gap={2} vAlign="center">
                      <Icon icon={InfoIcon} />
                      <Text weight="medium">{forecastLine}</Text>
                    </HStack>
                    <Button size="sm" label="Top spenders" tooltip="Jump to the top groups, models and agents" onClick={showSpenders} />
                  </HStack>
                </Card>
                <UsageChart mode={mode} limitUsd={limit} />
              </VStack>
            </Card>

            {/* 2 columns when there's room (stacks to 1 while Pace Assistant is open on a laptop screen, so labels stay on one line). */}
            <Grid columns={{minWidth: 460, max: 2, repeat: 'fit'}} gap={3}>
              <Card height="100%">
                <VStack gap={3}>
                  <Heading level={2}>Consumed against budget</Heading>
                  <BudgetBulletChart rows={bars} />
                </VStack>
              </Card>
              <Card height="100%">
                <VStack gap={3}>
                  <Heading level={2}>Unused vs past the limit</Heading>
                  <UnusedOverChart rows={byGap} />
                </VStack>
              </Card>
            </Grid>

            {/* 3 columns: where the money goes. The banner's action scrolls here. */}
            <div id="top-spenders">
              <Grid columns={{minWidth: 220, max: 3, repeat: 'fit'}} gap={3}>
                <RankList title="Top groups" items={topGroups.slice(0, 5)} />
                <RankList title="Top models" items={topModels.slice(0, 5)} />
                <RankList title="Top agents" items={topAgents.slice(0, 5)} />
              </Grid>
            </div>

            {/* 2 columns: budgets and people to act on. Both use the shared bar row. */}
            <Grid columns={{minWidth: 460, max: 2, repeat: 'fit'}} gap={3}>
              <Card height="100%">
                <VStack gap={3}>
                  <Heading level={2}>Budgets at risk</Heading>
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
                    <BarRow
                      key={b.id}
                      avatar={<KindMark budget={b} />}
                      name={b.name}
                      labelWidth={210}
                      percent={b.consumedPercent}
                      variant={barVariant[b.status]}
                      onView={() => openBudget(b)}
                    />
                  ))}
                </VStack>
              </Card>

              <Card height="100%">
                <VStack gap={3}>
                  <Heading level={2}>Top users by consumption</Heading>
                  {users.map(u => {
                    const pct = percent(u.consumedUsd, u.limitUsd);
                    return (
                      <BarRow
                        key={u.id}
                        avatar={<EntityAvatar id={u.id} name={u.name} />}
                        name={u.name}
                        labelWidth={110}
                        percent={pct}
                        variant={pct >= 100 ? 'error' : pct >= 80 ? 'warning' : 'success'}
                        onView={() => openPerson(u.id)}
                      />
                    );
                  })}
                </VStack>
              </Card>
            </Grid>

            {/* 1 column: who was stopped, day by day. Click a day to open the blocked budgets. */}
            <Card>
              <VStack gap={3}>
                <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                  <Heading level={2}>People blocked per day</Heading>
                  <Text type="supporting" color="secondary">
                    {last.blocked} on {last.label}
                  </Text>
                </HStack>
                <BlockedChart onOpen={() => showStatus('Blocked')} />
              </VStack>
            </Card>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
