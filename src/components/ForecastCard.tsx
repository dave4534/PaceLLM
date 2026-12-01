'use client';

// Pace Assistant's December forecast cards (Dave, 2026-12-01: charts, not walls of text).
// The assistant only picks the view and the names; every number here comes from the app's own data,
// and the charts are the Overview's own, so a card never drifts from the screens.
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Divider} from '@astryxdesign/core/Divider';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {usd} from '@/lib/format';
import {budgetDecember, limitAdvice, personDecember} from '@/lib/forecast';
import {BudgetBulletChart, DecemberLineChart} from '@/components/overview/Charts';
import {useAssistant, type ForecastView} from '@/assistant/store';

const variantFor = (p: number) => (p > 100 ? 'error' : p >= 80 ? 'warning' : 'success');

function Title({title, detail}: {title: string; detail: string}) {
  return (
    <VStack gap={0}>
      <Text weight="semibold">{title}</Text>
      <Text type="supporting" color="secondary">
        {detail}
      </Text>
    </VStack>
  );
}

function Row({label, value, strong}: {label: string; value: string; strong?: boolean}) {
  return (
    <HStack hAlign="between" vAlign="center" gap={2}>
      <Text color="secondary">{label}</Text>
      <Text weight={strong ? 'semibold' : undefined} hasTabularNumbers>
        {value}
      </Text>
    </HStack>
  );
}

export function ForecastCard({view, ids}: {view: ForecastView; ids: string[]}) {
  const {budgets, byId} = useBudgets();
  const ui = useUi();
  const {send} = useAssistant();

  if (view === 'people') {
    const rows = ids.map(id => personDecember(id, budgets)).map(r => ({...r, consumedUsd: r.forecastUsd}));
    const over = rows.filter(r => r.percent > 100).length;
    return (
      <Card padding={3}>
        <VStack gap={3}>
          <Title title={`December forecast · ${rows.length === 1 ? rows[0].name : `${rows.length} people`}`} detail={`${over} of ${rows.length} pass their own limit`} />
          <BudgetBulletChart rows={rows} nameWidth={92} valueWidth={112} />
        </VStack>
      </Card>
    );
  }

  if (view === 'budgets') {
    // Every row is a shared budget, so the card drops the " · Shared" ending to keep names on one line.
    const rows = ids
      .flatMap(id => (byId.get(id) ? [budgetDecember(byId.get(id)!)] : []))
      .map(r => ({...r, name: r.name.replace(/ · Shared$/, ''), consumedUsd: r.forecastUsd}));
    const over = rows.filter(r => r.percent > 100).length;
    return (
      <Card padding={3}>
        <VStack gap={3}>
          <Title title="December forecast · Shared budgets" detail={`${over} of ${rows.length} pass their limit`} />
          <BudgetBulletChart rows={rows} nameWidth={100} valueWidth={128} />
        </VStack>
      </Card>
    );
  }

  const b = byId.get(ids[0]);
  if (!b) return null;

  if (view === 'budget') {
    const f = budgetDecember(b);
    return (
      <Card padding={3}>
        <VStack gap={3}>
          <Title title={b.name} detail={f.runsOutDay ? `December forecast · runs out Dec ${f.runsOutDay}` : 'December forecast · stays under the limit'} />
          <DecemberLineChart name={b.name} series={f.series} limitUsd={f.limitUsd} runsOutDay={f.runsOutDay} blocks={b.action === 'Block'} />
          <HStack>
            <Button size="sm" label="Open the budget's details" onClick={() => ui.openBudget(b.id)} />
          </HStack>
        </VStack>
      </Card>
    );
  }

  if (view === 'company') {
    const f = budgetDecember(b);
    const gap = f.forecastUsd - f.limitUsd;
    return (
      <Card padding={3}>
        <VStack gap={2}>
          <Text type="label" color="secondary">
            December forecast
          </Text>
          <VStack gap={0}>
            <Text type="stat" hasTabularNumbers>
              {usd(f.forecastUsd)}
            </Text>
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {gap > 0 ? `${usd(gap)} over the ${usd(f.limitUsd)} limit` : `${usd(-gap)} under the ${usd(f.limitUsd)} limit`}
            </Text>
          </VStack>
          <ProgressBar label={`December forecast: ${f.percent}% of the limit`} isLabelHidden value={Math.min(f.percent, 100)} variant={variantFor(f.percent)} />
          <Text type="supporting" hasTabularNumbers>
            {f.runsOutDay ? `Passes ${b.name} on Dec ${f.runsOutDay} · ${f.percent}%` : `Stays under ${b.name} · ${f.percent}%`}
          </Text>
        </VStack>
      </Card>
    );
  }

  // view === 'limit'
  const a = limitAdvice(b, budgets);
  const each = a.type === 'Per user' ? ' each' : '';
  return (
    <Card padding={3}>
      <VStack gap={3}>
        <Title title={`${b.name} · December`} detail={a.type === 'Per user' ? `Covers nine in ten of ${a.people.toLocaleString('en-US')} people` : 'The limit that covers the month'} />
        <VStack gap={2}>
          <Row label="Limit now" value={`${usd(a.limitUsd)}${each}`} />
          <Row label={a.type === 'Per user' ? 'Forecast, nine in ten people' : 'Forecast'} value={`${usd(a.forecastUsd)}${each}`} />
          {a.type === 'Per user' && <Row label="Past the limit now" value={`${a.overNow.toLocaleString('en-US')} people`} />}
          <Divider />
          <Row label="Suggested limit" value={`${usd(a.suggestedUsd)}${each}`} strong />
        </VStack>
        {a.suggestedUsd !== a.limitUsd && (
          <HStack>
            <Button size="sm" label={`Draft ${usd(a.suggestedUsd)}${each}`} onClick={() => send(`Draft ${b.name} at ${usd(a.suggestedUsd)}${each}`)} />
          </HStack>
        )}
      </VStack>
    </Card>
  );
}
