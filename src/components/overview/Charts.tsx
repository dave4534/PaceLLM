'use client';

// Charts follow Astryx's own dashboard template: Recharts, coloured with Astryx data tokens.
// (Astryx's chart package is not released yet.) Each chart also has a text summary for screen readers.
import {Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {daily} from '@/lib/overview';
import {compactUsd, usd} from '@/lib/format';

const tick = {fontSize: 'var(--font-size-sm, 12px)', fill: 'var(--color-text-secondary, #445564)'};
const grid = 'var(--color-border, rgba(5, 54, 89, 0.1))';
const ink = 'var(--color-data-neutral, #5b6670)';
const line = 'var(--color-data-categorical-blue, #0171E3)';
const alarm = 'var(--color-data-categorical-red, #c62828)';

function Tip({active, payload, label, unit}: {active?: boolean; payload?: {value: number}[]; label?: number; unit: 'usd' | 'people'}) {
  if (!active || !payload?.length) return null;
  const d = daily.find(x => x.day === label);
  return (
    <Card padding={2}>
      <VStack gap={0}>
        <Text type="supporting" color="secondary">
          {d?.label}
        </Text>
        <Text weight="semibold" hasTabularNumbers>
          {unit === 'usd' ? usd(payload[0].value) : `${payload[0].value} people blocked`}
        </Text>
      </VStack>
    </Card>
  );
}

const ticks = [1, 5, 10, 15, 20, 25, 29];

export function UsageChart({mode, limitUsd}: {mode: 'cumulative' | 'daily'; limitUsd: number}) {
  const last = daily[daily.length - 1];
  const peak = daily.reduce((a, b) => (b.daily > a.daily ? b : a));
  return (
    <VStack gap={2}>
      <VisuallyHidden as="p">
        {mode === 'cumulative'
          ? `Line chart. Consumption grew from ${usd(daily[0].cumulative)} on Nov 1 to ${usd(last.cumulative)} on ${last.label}, against a shared limit of ${usd(limitUsd)} for everyone.`
          : `Line chart of consumption per day. The highest day was ${peak.label} at ${usd(peak.daily)}. The latest day, ${last.label}, was ${usd(last.daily)}.`}
      </VisuallyHidden>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={daily} margin={{top: 12, right: 12, left: 0, bottom: 4}} accessibilityLayer={false}>
          <CartesianGrid horizontal vertical={false} stroke={grid} />
          <XAxis dataKey="day" type="number" domain={[1, 30]} ticks={ticks} tickFormatter={(v: number) => `Nov ${v}`} tick={tick} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v: number) => compactUsd(v)} tick={tick} axisLine={false} tickLine={false} width={52} domain={mode === 'cumulative' ? [0, Math.ceil(limitUsd / 10000) * 10000] : [0, 'auto']} />
          <Tooltip content={<Tip unit="usd" />} cursor={{stroke: grid}} />
          {mode === 'cumulative' && <ReferenceLine y={limitUsd} stroke={ink} strokeDasharray="6 4" />}
          <Line type="linear" dataKey={mode} stroke={line} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      <Text type="supporting" color="secondary">
        {mode === 'cumulative'
          ? `Solid: consumed to ${last.label} (${usd(last.cumulative)}). Dashed: Everyone · Shared limit (${usd(limitUsd)}).`
          : `Consumed per day. It falls after ${peak.label} as more people reach a Block limit.`}
      </Text>
    </VStack>
  );
}

export function BlockedChart() {
  const last = daily[daily.length - 1];
  const first = daily.find(d => d.blocked > 0);
  return (
    <VStack gap={2}>
      <VisuallyHidden as="p">
        Bar chart. Nobody was blocked until {first?.label ?? 'late in the month'}. {last.blocked} people were blocked on {last.label}.
      </VisuallyHidden>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={daily} margin={{top: 8, right: 12, left: 0, bottom: 4}} accessibilityLayer={false}>
          <CartesianGrid horizontal vertical={false} stroke={grid} />
          <XAxis dataKey="day" type="number" domain={[0.5, 29.5]} ticks={ticks} tickFormatter={(v: number) => `Nov ${v}`} tick={tick} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} width={52} />
          <Tooltip content={<Tip unit="people" />} cursor={{fill: grid}} />
          <Bar dataKey="blocked" fill={alarm} isAnimationActive={false} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </VStack>
  );
}
