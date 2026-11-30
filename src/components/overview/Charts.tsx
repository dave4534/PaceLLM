'use client';

// Charts follow Astryx's own dashboard template: Recharts, coloured with Astryx data tokens.
// (Astryx's chart package is not released yet.) Each chart also has a text summary for screen readers.
import {Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {daily, DAYS, DEC_1, NOW_DAY, dayLabel, decemberForecastUsd, forecastSeries, weekdayPaceUsd, weekendPaceUsd, type BudgetBar} from '@/lib/overview';
import type {BudgetRow} from '@/lib/data';
import {compactUsd, percent, usd} from '@/lib/format';
import {statusColor} from '@/lib/status-colors';

const tick = {fontSize: 'var(--font-size-sm, 12px)', fill: 'var(--color-text-secondary, #445564)'};
const grid = 'var(--color-border, rgba(5, 54, 89, 0.1))';
const ink = 'var(--color-data-neutral, #5b6670)';
const line = 'var(--color-data-categorical-blue, #0171E3)';
// Usage colours shared with every ProgressBar: green within, mustard near, red over.
const alarm = statusColor.over;
const warn = statusColor.near;
const within = statusColor.within;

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

// Charts get a starting size (initialDimension), so they draw on the first paint instead of waiting to be measured.
const ticks = [1, 5, 10, 15, 20, 25, 29];

// November (solid, shaded), then December's forecast (dashed), with "Now" on Nov 30 and the Dec 1 reset marked.
const wideTicks = [1, 8, 15, 22, 31, 38, 45, 52, 61];
export function UsageChart({mode, limitUsd}: {mode: 'cumulative' | 'daily'; limitUsd: number}) {
  const last = daily[daily.length - 1];
  const peak = daily.reduce((a, b) => (b.daily > a.daily ? b : a));
  const forecastKey = mode === 'cumulative' ? 'forecastCumulative' : 'forecastDaily';
  const top = mode === 'cumulative' ? Math.ceil(Math.max(limitUsd, decemberForecastUsd, last.cumulative) / 10000) * 10000 : ('auto' as const);
  const share = percent(decemberForecastUsd, limitUsd);
  return (
    <VStack gap={2}>
      <VisuallyHidden as="p">
        {mode === 'cumulative'
          ? `Line chart. November's consumption grew to ${usd(last.cumulative)} by ${last.label}. Budgets reset on Dec 1. At a normal November week's pace, December ends near ${usd(decemberForecastUsd)}, ${share}% of the ${usd(limitUsd)} shared limit for everyone.`
          : `Line chart of consumption per day. The highest November day was ${peak.label} at ${usd(peak.daily)}. December's forecast is ${usd(weekdayPaceUsd)} a weekday and ${usd(weekendPaceUsd)} a weekend day.`}
      </VisuallyHidden>
      <ResponsiveContainer width="100%" height={280} initialDimension={{width: 720, height: 280}}>
        <ComposedChart data={forecastSeries} margin={{top: 24, right: 12, left: 0, bottom: 4}} accessibilityLayer={false}>
          <defs>
            <linearGradient id="consumed-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={line} stopOpacity={0.18} />
              <stop offset="100%" stopColor={line} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid horizontal vertical={false} stroke={grid} />
          <XAxis dataKey="day" type="number" domain={[1, DAYS]} ticks={wideTicks} tickFormatter={(v: number) => dayLabel(v)} tick={tick} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v: number) => compactUsd(v)} tick={tick} axisLine={false} tickLine={false} width={52} domain={[0, top]} />
          <Tooltip content={<ForecastTip mode={mode} />} cursor={{stroke: grid}} />
          {mode === 'cumulative' && (
            <ReferenceLine y={limitUsd} stroke={ink} strokeDasharray="2 4" label={{value: `Limit ${compactUsd(limitUsd)} a month`, position: 'insideTopLeft', ...labelStyle}} />
          )}
          <ReferenceLine x={NOW_DAY} stroke={ink} strokeDasharray="2 3" label={{value: 'Now', position: 'top', ...labelStyle}} />
          <ReferenceLine x={DEC_1} stroke={ink} strokeOpacity={0} label={{value: 'Reset Dec 1', position: 'insideBottomLeft', ...labelStyle}} />
          <Area type="linear" dataKey={mode} stroke={line} strokeWidth={2} fill="url(#consumed-fill)" dot={false} isAnimationActive={false} connectNulls={false} />
          <Line type="linear" dataKey={forecastKey} stroke={line} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} connectNulls={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <Text type="supporting" color="secondary">
        {mode === 'cumulative'
          ? `Solid: November, consumed to ${last.label} (${usd(last.cumulative)}). Dashed: December forecast, about ${usd(decemberForecastUsd)} (${share}% of the ${usd(limitUsd)} limit), at a normal November week's pace. Budgets reset Dec 1.`
          : `Solid: consumed per day in November. Dashed: December forecast, ${usd(weekdayPaceUsd)} a weekday and ${usd(weekendPaceUsd)} a weekend day, from a normal November week.`}
      </Text>
    </VStack>
  );
}

const labelStyle = {fill: 'var(--color-text-secondary, #445564)', fontSize: 12};

function ForecastTip({active, payload, label, mode}: {active?: boolean; payload?: {dataKey: string; value: number}[]; label?: number; mode: 'cumulative' | 'daily'}) {
  if (!active || !payload?.length) return null;
  const row = forecastSeries.find(x => x.day === label);
  const actual = mode === 'cumulative' ? row?.cumulative : row?.daily;
  const forecast = mode === 'cumulative' ? row?.forecastCumulative : row?.forecastDaily;
  return (
    <Card padding={2}>
      <VStack gap={0}>
        <Text type="supporting" color="secondary">
          {row?.label}
        </Text>
        <Text weight="semibold" hasTabularNumbers>
          {actual !== undefined ? `${usd(actual)} consumed` : `${usd(forecast ?? 0)} forecast`}
        </Text>
      </VStack>
    </Card>
  );
}

// One bar split into parts, for the Consumed this month stat: providers in a fixed colour order.
export const splitColors = [line, 'var(--color-data-categorical-orange, #EB6E00)', 'var(--color-data-categorical-purple, #6B1EFD)'];
export function SplitBar({parts, label}: {parts: {name: string; share: number}[]; label: string}) {
  const row = Object.fromEntries(parts.map(p => [p.name, p.share]));
  return (
    <VStack gap={1}>
      <VisuallyHidden as="p">{label}</VisuallyHidden>
      <ResponsiveContainer width="100%" height={10} initialDimension={{width: 240, height: 10}}>
        <BarChart data={[row]} layout="vertical" margin={{top: 0, right: 0, left: 0, bottom: 0}} barCategoryGap={0} accessibilityLayer={false}>
          <XAxis type="number" hide domain={[0, parts.reduce((s, p) => s + p.share, 0)]} />
          <YAxis type="category" hide />
          {parts.map((p, i) => (
            <Bar key={p.name} dataKey={p.name} stackId="split" fill={splitColors[i % splitColors.length]} stroke="var(--color-background-card, #fff)" strokeWidth={2} isAnimationActive={false} radius={i === 0 ? [4, 0, 0, 4] : i === parts.length - 1 ? [0, 4, 4, 0] : 0} />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <HStack gap={3} wrap="wrap">
        {parts.map((p, i) => (
          <HStack key={p.name} gap={1} vAlign="center">
            <svg width="8" height="8" aria-hidden="true">
              <circle cx="4" cy="4" r="4" fill={splitColors[i % splitColors.length]} />
            </svg>
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {p.name} {p.share}%
            </Text>
          </HStack>
        ))}
      </HStack>
    </VStack>
  );
}

// Each budget's consumption against its limit: the bar is consumed, the dotted line at 100% is the limit (wireframe A).
export function BudgetBulletChart({rows, onOpen}: {rows: BudgetBar[]; onOpen?: (b: BudgetBar) => void}) {
  const data = rows.map(r => ({...r, shown: Math.min(r.percent, 150)}));
  return (
    <VStack gap={2}>
      <VisuallyHidden as="p">
        Bar chart of budgets against their limits. {rows.map(r => `${r.name}: ${usd(r.consumedUsd)} of ${usd(r.limitUsd)}, ${r.percent}% consumed.`).join(' ')}
      </VisuallyHidden>
      <ResponsiveContainer width="100%" height={rows.length * 34 + 16} initialDimension={{width: 360, height: rows.length * 34 + 16}}>
        <BarChart data={data} layout="vertical" margin={{top: 4, right: 4, left: 0, bottom: 4}} barSize={12} accessibilityLayer={false}>
          <XAxis type="number" hide domain={[0, 150]} />
          <YAxis type="category" dataKey="name" yAxisId="left" tick={tick} axisLine={false} tickLine={false} width={210} />
          <YAxis type="category" dataKey="id" yAxisId="right" orientation="right" tick={tick} axisLine={false} tickLine={false} width={150}
            tickFormatter={(id: string) => {
              const r = rows.find(x => x.id === id);
              return r ? `${usd(r.consumedUsd)} of ${usd(r.limitUsd)}` : "";
            }} />
          <Tooltip content={<BudgetTip rows={rows} />} cursor={{fill: grid}} />
          <ReferenceLine yAxisId="left" x={100} stroke={ink} strokeDasharray="2 3" />
          <Bar yAxisId="left" dataKey="shown" isAnimationActive={false} radius={[0, 4, 4, 0]} background={{fill: grid, radius: 4}}
            onClick={(d: {payload?: BudgetBar}) => d.payload && onOpen?.(d.payload)} cursor={onOpen ? 'pointer' : undefined}>
            {data.map(r => (
              <Cell key={r.id} fill={r.percent >= 100 ? alarm : r.percent >= 80 ? warn : within} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <Text type="supporting" color="secondary">
        Bar: consumed this month. Dotted line: the limit. Green: within budget. Mustard: 80% or more. Red: at or past it.
      </Text>
    </VStack>
  );
}

function BudgetTip({active, payload, rows}: {active?: boolean; payload?: {payload: BudgetBar}[]; rows: BudgetBar[]}) {
  if (!active || !payload?.length) return null;
  const r = rows.find(x => x.id === payload[0].payload.id);
  if (!r) return null;
  return (
    <Card padding={2}>
      <VStack gap={0}>
        <Text type="supporting" color="secondary">
          {r.name}
        </Text>
        <Text weight="semibold" hasTabularNumbers>
          {usd(r.consumedUsd)} of {usd(r.limitUsd)} · {r.percent}% consumed
        </Text>
        <Text type="supporting" color="secondary">
          {r.status}
        </Text>
      </VStack>
    </Card>
  );
}

// Unused allowance to the left of the limit, consumption past it to the right (wireframe A).
export function UnusedOverChart({rows}: {rows: BudgetBar[]}) {
  const data = rows.map(r => ({id: r.id, name: r.name, unused: -r.unusedUsd, over: r.overUsd}));
  const reach = Math.max(...rows.map(r => Math.max(r.unusedUsd, r.overUsd)), 1);
  const unused = rows.reduce((s, r) => s + r.unusedUsd, 0);
  const over = rows.reduce((s, r) => s + r.overUsd, 0);
  return (
    <VStack gap={2}>
      <VisuallyHidden as="p">
        Bar chart. {rows.map(r => `${r.name}: ${usd(r.unusedUsd)} unused, ${usd(r.overUsd)} past the limit.`).join(' ')}
      </VisuallyHidden>
      <ResponsiveContainer width="100%" height={rows.length * 34 + 16} initialDimension={{width: 360, height: rows.length * 34 + 16}}>
        <BarChart data={data} layout="vertical" stackOffset="sign" margin={{top: 4, right: 4, left: 0, bottom: 4}} barSize={12} accessibilityLayer={false}>
          <XAxis type="number" hide domain={[-reach, reach]} />
          <YAxis type="category" dataKey="name" tick={tick} axisLine={false} tickLine={false} width={210} />
          <YAxis type="category" dataKey="id" yAxisId="right" orientation="right" tick={tick} axisLine={false} tickLine={false} width={190}
            tickFormatter={(id: string) => {
              const r = rows.find(x => x.id === id);
              if (!r) return '';
              return [r.unusedUsd > 0 ? `${usd(r.unusedUsd)} unused` : '', r.overUsd > 0 ? `+${usd(r.overUsd)} over` : ''].filter(Boolean).join(' · ');
            }} />
          <Tooltip content={<BudgetTip rows={rows} />} cursor={{fill: grid}} />
          <ReferenceLine x={0} stroke={ink} />
          <Bar dataKey="unused" stackId="d" fill={ink} fillOpacity={0.55} isAnimationActive={false} radius={[4, 0, 0, 4]} />
          <Bar dataKey="over" stackId="d" fill={alarm} isAnimationActive={false} radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
      <HStack hAlign="between" gap={2}>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          Left: unused {usd(unused)}
        </Text>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          Right: past the limit {usd(over)}
        </Text>
      </HStack>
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
      <ResponsiveContainer width="100%" height={200} initialDimension={{width: 360, height: 200}}>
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

// A shared budget's month so far against its limit, with the stretch where it blocked people shaded (wireframe E).
export function BudgetForecastChart({budget}: {budget: BudgetRow}) {
  const points = budget.daily.map((v, i) => ({day: i + 1, consumed: Math.round(v)}));
  if (points.length < 2) return null;
  const last = points[points.length - 1];
  const hit = points.find(p => p.consumed >= budget.limitUsd);
  // A round number just above the highest value, so the axis labels read cleanly.
  const peak = Math.max(budget.limitUsd, last.consumed) * 1.05;
  const step = Math.pow(10, Math.floor(Math.log10(peak))) / 2;
  const top = Math.ceil(peak / step) * step;
  return (
    <VStack gap={2}>
      <VisuallyHidden as="p">
        Line chart. {budget.name} grew from {usd(points[0].consumed)} on Nov 1 to {usd(last.consumed)} on Nov {last.day}, against a limit of{' '}
        {usd(budget.limitUsd)}.{hit ? ` It reached the limit on Nov ${hit.day}.` : ' It has not reached the limit.'}
      </VisuallyHidden>
      <ResponsiveContainer width="100%" height={200} initialDimension={{width: 360, height: 200}}>
        <LineChart data={points} margin={{top: 8, right: 12, left: 0, bottom: 4}} accessibilityLayer={false}>
          <CartesianGrid horizontal vertical={false} stroke={grid} />
          <XAxis dataKey="day" type="number" domain={[1, 30]} ticks={ticks} tickFormatter={(v: number) => `Nov ${v}`} tick={tick} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v: number) => compactUsd(v)} tick={tick} axisLine={false} tickLine={false} width={52} domain={[0, top]} />
          {hit && budget.action === 'Block' && <ReferenceArea x1={hit.day} x2={30} fill={alarm} fillOpacity={0.12} />}
          <ReferenceLine y={budget.limitUsd} stroke={ink} strokeDasharray="6 4" />
          <Line type="linear" dataKey="consumed" stroke={line} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      <Text type="supporting" color="secondary">
        Solid: consumed to Nov {last.day}. Dashed: the {usd(budget.limitUsd)} limit.
        {hit && budget.action === 'Block' ? ` Shaded: blocked from Nov ${hit.day} to Dec 1.` : ''}
      </Text>
    </VStack>
  );
}
