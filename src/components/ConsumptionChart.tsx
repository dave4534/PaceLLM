'use client';

// The one consumption chart (Dave, 2026-12-01): the Overview's Overall consumption and the chart at the top
// of every side panel are this component, so they look and behave the same everywhere. A view can turn
// parts off (the Now line, the reset label, the limit, the legend) but never draws its own chart.
//
// One continuous line from Nov 1: solid to now, then dashed for the forecast. The dotted limit steps up when
// budgets reset on Dec 1. Each step is labelled with its own month's limit ("$2,000 for Nov", "+$2,000 for Dec"),
// so the step never reads as a bigger limit (Dave, 2026-12-01: "$5,000 on Dec 1?"). The forecast is blue until it passes December's limit and red from there on.
// Recharts with Astryx data tokens, as in Astryx's dashboard template (its chart package is not released yet).
import {Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {DAYS, DEC_1, NOW_DAY, dayLabel, type ConsumptionRow, type ConsumptionSeries} from '@/lib/overview';
import {compactUsd, usd} from '@/lib/format';
import {statusColor} from '@/lib/status-colors';
import {Legend} from '@/components/overview/Charts';

const tick = {fontSize: 'var(--font-size-base, 14px)', fill: 'var(--color-text-secondary, #445564)'};
const grid = 'var(--color-border, rgba(5, 54, 89, 0.1))';
const ink = 'var(--color-data-neutral, #5b6670)';
const line = 'var(--color-data-categorical-blue, #0171E3)';
const alarm = statusColor.over;
const labelStyle = {fill: 'var(--color-text-secondary, #445564)', fontSize: 14};
const wideTicks = [1, 8, 15, 22, 31, 38, 45, 52, 61];

// A round top for the y axis: $92K becomes $100K, $260 becomes $300.
function niceTop(peak: number): number {
  if (peak <= 0) return 10;
  const mag = Math.pow(10, Math.floor(Math.log10(peak)));
  const ratio = peak / mag;
  const step = ratio >= 5 ? mag * 2 : ratio >= 2 ? mag : mag / 5;
  return Math.ceil(peak / step) * step;
}

export type ConsumptionChartParts = {now?: boolean; reset?: boolean; limit?: boolean; legend?: boolean};

export function ConsumptionChart({
  name,
  series,
  mode = 'cumulative',
  height = 280,
  show,
}: {
  // Who or what the chart is about, for the screen reader summary: "The company", "Erik Holm".
  name: string;
  series: ConsumptionSeries;
  mode?: 'cumulative' | 'daily';
  height?: number;
  show?: ConsumptionChartParts;
}) {
  const parts = {now: true, reset: true, limit: true, legend: true, ...show};
  const {rows, crossing, novPassed, decLimit, limitUsd, decemberUsd} = series;
  const cumulative = mode === 'cumulative';
  const withLimit = cumulative && parts.limit && limitUsd > 0;
  const actual = rows.filter(r => r.cumulative !== undefined);
  const last = actual[actual.length - 1];
  const peak = Math.max(withLimit ? decLimit : 0, ...rows.map(r => (cumulative ? (r.forecastCumulative ?? r.cumulative ?? 0) : (r.forecastDaily ?? r.daily ?? 0))));
  const top = niceTop(peak * 1.05);
  const over = withLimit && crossing;

  return (
    <VStack gap={2}>
      <VisuallyHidden as="p">
        {cumulative
          ? `Line chart of ${name}'s consumption${withLimit ? ` against the ${usd(limitUsd)} monthly limit` : ''}. November reached ${usd(last?.cumulative ?? 0)} by ${last?.label ?? 'now'}${withLimit && novPassed ? `, passing the limit on ${novPassed.label}` : ''}. The forecast adds ${usd(decemberUsd)} in December. ${withLimit ? (crossing ? `It passes December's limit on ${crossing.label}.` : 'It stays under the limit.') : ''}`
          : `Line chart of ${name}'s consumption per day. The latest day, ${last?.label ?? 'now'}, was ${usd(last?.daily ?? 0)}.`}
      </VisuallyHidden>
      <ResponsiveContainer width="100%" height={height} initialDimension={{width: 720, height}}>
        <ComposedChart data={rows} margin={{top: 24, right: 12, left: 0, bottom: 4}} accessibilityLayer={false}>
          <defs>
            <linearGradient id="consumed-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={line} stopOpacity={0.18} />
              <stop offset="100%" stopColor={line} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid horizontal vertical={false} stroke={grid} />
          <XAxis dataKey="day" type="number" domain={[1, DAYS]} ticks={wideTicks} tickFormatter={(v: number) => dayLabel(v)} tick={tick} axisLine={false} tickLine={false} padding={{left: 16}} />
          <YAxis tickFormatter={(v: number) => compactUsd(v)} tick={tick} axisLine={false} tickLine={false} width={52} domain={[0, top]} />
          <Tooltip content={<ConsumptionTip rows={rows} mode={mode} series={series} />} cursor={{stroke: grid}} />
          {parts.now && <ReferenceLine x={NOW_DAY} stroke={ink} strokeDasharray="2 3" label={{value: 'Now', position: 'top', ...labelStyle}} />}
          <Area type="linear" dataKey={mode} stroke={line} strokeWidth={2} fill="url(#consumed-fill)" dot={false} isAnimationActive={false} connectNulls={false} />
          {cumulative && parts.reset && <ReferenceLine x={DEC_1} stroke="none" label={{value: 'Budgets reset', position: 'insideBottomLeft', ...labelStyle}} />}
          {/* The monthly limit, stepping up when budgets reset on Dec 1. */}
          {withLimit && <Line type="stepAfter" dataKey="limit" stroke={ink} strokeWidth={1.5} strokeDasharray="2 3" dot={false} activeDot={false} isAnimationActive={false} />}
          {withLimit && (
            <ReferenceDot x={12} y={limitUsd} r={0} fill="none" stroke="none" label={{value: limitLabels(limitUsd).nov, position: 'top', ...labelStyle}} />
          )}
          {withLimit && (
            <ReferenceDot x={DEC_1 + 10} y={decLimit} r={0} fill="none" stroke="none" label={{value: limitLabels(limitUsd).dec, position: 'top', ...labelStyle}} />
          )}
          {/* One dashed line: blue until the forecast passes December's limit, red from there on. */}
          <Line type="linear" dataKey={cumulative ? (withLimit ? 'forecastUnder' : 'forecastCumulative') : 'forecastDaily'} stroke={line} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} connectNulls={false} />
          {over && <Line type="linear" dataKey="forecastOver" stroke={alarm} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} connectNulls={false} />}
        </ComposedChart>
      </ResponsiveContainer>
      {parts.legend && (
        <Legend
          items={[
            {label: 'Consumed', kind: 'line', color: line},
            {label: 'Forecast', kind: 'dashed', color: line},
            ...(over ? [{label: 'Over limit', kind: 'dashed' as const, color: alarm}] : []),
            ...(withLimit ? [{label: 'Monthly limit', kind: 'dotted' as const, color: ink}] : []),
          ]}
        />
      )}
    </VStack>
  );
}

// The words on the limit's two steps. scripts/check-consistency.ts checks both name the same monthly limit.
export const limitLabels = (limitUsd: number) => ({nov: `${usd(limitUsd)} for Nov`, dec: `+${usd(limitUsd)} for Dec`});

function ConsumptionTip({active, label, rows, mode, series}: {active?: boolean; payload?: unknown[]; label?: number; rows: ConsumptionRow[]; mode: 'cumulative' | 'daily'; series: ConsumptionSeries}) {
  if (!active) return null;
  const row = rows.find(x => x.day === label);
  if (!row) return null;
  const actual = mode === 'cumulative' ? row.cumulative : row.daily;
  const forecast = mode === 'cumulative' ? row.forecastCumulative : row.forecastDaily;
  return (
    <Card padding={2}>
      <VStack gap={0}>
        <Text type="supporting" color="secondary">
          {row.label}
        </Text>
        <Text weight="semibold" hasTabularNumbers>
          {actual !== undefined ? `${usd(actual)} consumed` : `${usd(forecast ?? 0)} forecast`}
        </Text>
        {/* In December, say how much of December's own limit the forecast has used. */}
        {mode === 'cumulative' && row.day >= DEC_1 && series.limitUsd > 0 && forecast !== undefined && (
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {`${usd(forecast - series.novEnd)} of December's ${usd(series.limitUsd)}`}
          </Text>
        )}
      </VStack>
    </Card>
  );
}
