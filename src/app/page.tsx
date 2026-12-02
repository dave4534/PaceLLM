'use client';

import {useEffect, useRef, useState} from 'react';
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
import {Selector} from '@astryxdesign/core/Selector';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {countByStatus, groups, type BudgetRow, type BudgetStatus} from '@/lib/data';
import {percent, tokens, usd} from '@/lib/format';
import {atRisk, budgetBars, byProvider, daily, decemberForecastUsd, exceeded, kpis, limitOverlay, statChange, topAgents, topGroups, topModels, topUsers} from '@/lib/overview';
import {useBudgets} from '@/lib/store';
import {noFilters, useUi} from '@/lib/ui';
import {KindMark} from '@/components/budgets/parts';
import {BlockedChart, BudgetBulletChart, SplitBar, UnusedOverChart, UsageChart} from '@/components/overview/Charts';
import {BarRow, CardTitle, RankList, StatTile, ViewAll} from '@/components/overview/parts';
import {ArrowRightIcon, CalendarIcon, CustomizeIcon, InfoIcon, WarningIcon} from '@/components/icons';
import {DetailPanels} from '@/components/budgets/DetailPanels';
import {ToolSwitchBanner} from '@/components/overview/ToolSwitchBanner';
import {EntityAvatar} from '@/components/EntityAvatar';

// The date ranges on offer. Only "This month" has real mock data behind it.
const ranges = {
  month: {label: 'This month', dates: 'Nov 1 – 30, 2026'},
  last: {label: 'Last month', dates: 'Oct 1 – 31, 2026'},
  quarter: {label: 'Last 3 months', dates: 'Sep 1 – Nov 30, 2026'},
  year: {label: 'This year', dates: 'Jan 1 – Nov 30, 2026'},
} as const;
type RangeId = keyof typeof ranges;

export default function OverviewPage() {
  const router = useRouter();
  const {budgets, byId} = useBudgets();
  const ui = useUi();
  const [mode, setMode] = useState<'cumulative' | 'daily'>('cumulative');
  // Whether Alex pressed "Switch to Sonnet" on the banner this session.
  const [isSwitched, setSwitched] = useState(false);

  const everyone = byId.get('b_everyone_shared');
  const consumed = kpis.consumed_this_month_usd;
  const change = kpis.consumed_vs_last_month_percent;
  const risky = atRisk(budgets);
  // Highest share of their budget first (Dave, 2026-12-01).
  const users = topUsers(budgets, 8).sort((a, z) => z.consumedUsd / (z.limitUsd || 1) - a.consumedUsd / (a.limitUsd || 1));
  const last = daily[daily.length - 1];
  const over = exceeded(budgets);
  // Unused spend counts idle budgets only: people who consumed under 10% of theirs (Dave, 2026-12-01).
  const unused = kpis.idle_unused_usd;
  // The budgets furthest along, for both budget charts.
  const bars = budgetBars(budgets).sort((a, z) => z.percent - a.percent).slice(0, 7);
  const byGap = [...bars].sort((a, z) => z.overUsd - a.overUsd || z.unusedUsd - a.unusedUsd);

  const showStatus = (status: BudgetStatus) => {
    ui.closePanels();
    ui.setTab('active');
    ui.setFilters({...noFilters, status});
    router.push('/budgets');
  };
  // A budget's or a person's details open as the same side panel as on the Budgets page, right here over the Overview.
  const openBudget = (b: BudgetRow) => ui.openBudget(b.id);
  const openPerson = ui.openPerson;

  const limit = everyone?.limitUsd ?? 40000;
  const {crossing, novPassed} = limitOverlay(limit);
  // Budgets reset on Dec 1, so November going over and December's forecast are two separate facts (Dave, 2026-12-01).
  const forecastLine = crossing
    ? `${novPassed ? `November passed the ${usd(limit)} limit on ${novPassed.label}. ` : ''}December is forecast to pass it on ${crossing.label}.`
    : `December is forecast to stay under the ${usd(limit)} limit (${percent(decemberForecastUsd, limit)}%).`;
  // The banner's action jumps to the lists that explain the forecast.
  const showSpenders = () => document.getElementById('top-spenders')?.scrollIntoView({behavior: 'smooth', block: 'start'});

  // Date range. The mock data only holds November in full, so picking another range reloads the view
  // (the top bar, the menu and Pace Assistant stay) and then shows the same numbers.
  const [range, setRange] = useState<RangeId>('month');
  const [loading, setLoading] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const pickRange = (v: string) => {
    setRange(v as RangeId);
    setLoading(true);
    scroller.current?.scrollTo({top: 0});
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLoading(false), 1600);
  };
  const people = kpis.people_active.toLocaleString('en-US');

  return (
    <VStack height="100%" style={{position: 'relative'}}>
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <HStack hAlign="between" vAlign="start" gap={4} wrap="wrap">
            <VStack gap={1}>
              <Heading level={1}>Overview</Heading>
              <Text color="secondary">
                {people} people • {groups.size} groups • {ranges[range].dates}
              </Text>
            </VStack>
            <HStack gap={2} vAlign="center">
              <Selector
                label="Date range"
                isLabelHidden
                startIcon={<Icon icon={CalendarIcon} />}
                variant="secondary"
                value={range}
                onChange={v => v && pickRange(v)}
                options={Object.entries(ranges).map(([value, r]) => ({value, label: r.label}))}
              />
              {/* Not part of this prototype yet: shows a hover state and does nothing, like the other menu items. */}
              <Button label="Customize" icon={<Icon icon={CustomizeIcon} />} tooltip="Choose what this page shows" onClick={() => {}} />
            </HStack>
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6} ref={scroller}>
          {loading ? (
            // One shimmering block per section, in the page's own rows, so the layout doesn't jump when it loads.
            <VStack gap={5} aria-busy="true" aria-label="Loading the new date range">
              <Grid columns={{minWidth: 170, max: 4, repeat: 'fit'}} gap={3}>
                {[0, 1, 2, 3].map(i => (
                  <Skeleton key={i} height={180} radius={4} index={i} />
                ))}
              </Grid>
              <Skeleton height={490} radius={4} index={4} />
              <Grid columns={{minWidth: 460, max: 2, repeat: 'fit'}} gap={3}>
                <Skeleton height={380} radius={4} index={5} />
                <Skeleton height={380} radius={4} index={6} />
              </Grid>
              <Grid columns={{minWidth: 220, max: 3, repeat: 'fit'}} gap={3}>
                {[7, 8, 9].map(i => (
                  <Skeleton key={i} height={360} radius={4} index={i} />
                ))}
              </Grid>
            </VStack>
          ) : (
          <VStack gap={5}>
            {/* 1 column: the one thing the system caught that no budget rule could (Dave, 2026-12-02). */}
            <ToolSwitchBanner crossingLabel={crossing?.label ?? null} limitUsd={limit} isSwitched={isSwitched} onSwitch={setSwitched} />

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
              <StatTile label="Unused spend" value={usd(unused)} detail={`${kpis.idle_people} people under 10%`} change={statChange.unused} />
            </Grid>

            {/* 1 column: one continuous line, solid to now, dashed for the forecast. */}
            <Card>
              <VStack gap={3}>
                <CardTitle
                  title="Overall consumption"
                  detail={`Everyone • ${people} people`}
                  action={
                    <SegmentedControl label="Chart view" size="sm" value={mode} onChange={v => setMode(v as typeof mode)}>
                      <SegmentedControlItem value="cumulative" label="Cumulative" />
                      <SegmentedControlItem value="daily" label="Daily" />
                    </SegmentedControl>
                  }
                />
                {/* The forecast in one line, in the same warning colours as a Warning chip, with a jump to what drives it. */}
                <Card variant={crossing ? 'orange' : 'muted'} padding={3}>
                  <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                    <HStack gap={2} vAlign="center">
                      <Icon icon={crossing ? WarningIcon : InfoIcon} />
                      <Text weight="medium">{forecastLine}</Text>
                    </HStack>
                    <Button size="sm" variant="tertiary" label="Top spenders" tooltip="Jump to the top groups, models and agents" onClick={showSpenders} />
                  </HStack>
                </Card>
                <UsageChart mode={mode} limitUsd={limit} />
              </VStack>
            </Card>

            {/* 2 columns when there's room (stacks to 1 while Pace Assistant is open on a laptop screen, so labels stay on one line). */}
            <Grid columns={{minWidth: 460, max: 2, repeat: 'fit'}} gap={3}>
              <Card height="100%">
                <VStack gap={3}>
                  <CardTitle title="Consumed against budget" />
                  <BudgetBulletChart rows={bars} />
                </VStack>
              </Card>
              <Card height="100%">
                <VStack gap={3}>
                  <CardTitle title="Unused vs past the limit" />
                  <UnusedOverChart rows={byGap} />
                </VStack>
              </Card>
            </Grid>

            {/* 3 columns: where the money goes. The banner's action scrolls here. */}
            <div id="top-spenders">
              <Grid columns={{minWidth: 220, max: 3, repeat: 'fit'}} gap={3}>
                <RankList title="Top groups by consumption" of="groups" items={topGroups.slice(0, 5)} />
                <RankList title="Top models by consumption" of="models" items={topModels.slice(0, 5)} />
                <RankList title="Top agents by consumption" of="agents" items={topAgents.slice(0, 5)} />
              </Grid>
            </div>

            {/* 2 columns: budgets and people to act on. Both use the shared bar row. */}
            <Grid columns={{minWidth: 460, max: 2, repeat: 'fit'}} gap={3}>
              <Card height="100%">
                <VStack gap={3}>
                  <CardTitle title="Budgets at risk" action={<ViewAll of="budgets at risk" />} />
                  {/* The same counts as the Budgets list (decision 14). Each opens the list filtered. */}
                  <HStack gap={2} wrap="wrap">
                    {(['Blocked', 'Exceeded', 'Near limit'] as BudgetStatus[]).map(st => (
                      <Button
                        key={st}
                        size="sm"
                        label={`${countByStatus(budgets, st)} ${st}`}
                        tooltip={`View ${st} budgets`}
                        endContent={<Icon icon={ArrowRightIcon} />}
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
                      onView={() => openBudget(b)}
                    />
                  ))}
                </VStack>
              </Card>

              <Card height="100%">
                <VStack gap={3}>
                  <CardTitle title="Top users by consumption" action={<ViewAll of="users" />} />
                  {users.map(u => {
                    const pct = percent(u.consumedUsd, u.limitUsd);
                    return (
                      <BarRow
                        key={u.id}
                        avatar={<EntityAvatar id={u.id} name={u.name} />}
                        name={u.name}
                        labelWidth={88}
                        percent={pct}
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
                <CardTitle title="People blocked per day" detail={`${last.blocked} on ${last.label}`} />
                <BlockedChart onOpen={() => showStatus('Blocked')} />
              </VStack>
            </Card>
          </VStack>
          )}
        </LayoutContent>
      }
    />
      <DetailPanels />
    </VStack>
  );
}
