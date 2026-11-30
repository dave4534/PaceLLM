'use client';

import {useState, type ComponentType, type ReactNode, type SVGProps} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Divider} from '@astryxdesign/core/Divider';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {Table, proportional, type TableColumn} from '@astryxdesign/core/Table';
import {firstName, personName, type BudgetRow} from '@/lib/data';
import {consumedBy, resolve, type Impact} from '@/lib/engine';
import {poss, usd} from '@/lib/format';
import type {Draft} from '@/lib/draft';
import {alertAudience, targetName} from '@/lib/draft';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {BellIcon, CalendarIcon, GaugeIcon, PeopleIcon, ShieldIcon, TelescopeFillIcon, WarningIcon} from '../icons';

type IconType = ComponentType<SVGProps<SVGSVGElement>>;

// One fact per item (language guidelines, decision 19): an icon the system picks beside a short label
// and supporting text of 10 words at most. The icon is centred on those two lines.
// An action sits on a third row, lined up with the text.
function Row({icon, title, tone, text, actions}: {icon: IconType; title: string; tone?: 'warning'; text: string; actions?: ReactNode}) {
  return (
    <VStack gap={2}>
      <HStack gap={3} vAlign="center">
        <Icon icon={icon} color={tone === 'warning' ? 'warning' : 'secondary'} />
        <VStack gap={0.5}>
          <Text weight="semibold">{title}</Text>
          <Text color="secondary">{text}</Text>
        </VStack>
      </HStack>
      {actions && (
        <HStack gap={2} wrap="wrap" paddingInlineStart={8}>
          {actions}
        </HStack>
      )}
    </VStack>
  );
}

function people(n: number): string {
  return n === 1 ? '1 person' : `${n.toLocaleString('en-US')} people`;
}

type PersonRow = {id: string; name: string; was: number; now: number; consumed: number};

export function BudgetImpact({
  draft,
  row,
  impact,
  before,
  after,
  original,
  duplicate,
  needsSignOff,
  betterPreset,
  onUsePreset,
  onAddAlert,
  onEditExisting,
  caption = 'Updates as you edit',
}: {
  draft: Draft;
  row: BudgetRow | null;
  impact: Impact | null;
  before: BudgetRow[];
  after: BudgetRow[];
  original?: BudgetRow;
  duplicate: BudgetRow | null;
  needsSignOff: boolean;
  betterPreset: {label: string; amount: number} | null;
  onUsePreset: (amount: number) => void;
  onAddAlert: () => void;
  onEditExisting: (b: BudgetRow) => void;
  caption?: string;
}) {
  const [listOpen, setListOpen] = useState<'all' | 'over' | null>(null);

  if (!row || !impact) {
    return (
      <Card variant="muted">
        <EmptyState
          isCompact
          headingLevel={2}
          icon={<Icon icon={TelescopeFillIcon} size="lg" color="secondary" />}
          title="Impact preview"
          description="Impact appears here once you pick who it applies to and a monthly limit."
        />
      </Card>
    );
  }

  const target = targetName(draft.target);
  const n = impact.covered.length;
  const shared = row.type === 'Shared';
  const person = draft.target?.kind === 'person';
  const first = person ? firstName(draft.target!.id) : '';
  const alerts = draft.alerts.map(a => a.percent).sort((a, z) => a - z);
  const audience = alertAudience(draft);
  const over = impact.alreadyOver.length;

  // Every line below is 10 words or fewer.
  const what = person
    ? `${first} gets ${usd(row.limitUsd)} a month. ${row.action} at 100%.`
    : shared
      ? `${people(n)} share ${usd(row.limitUsd)} a month. ${row.action} at 100%.`
      : row.hardCap
        ? `${people(n)} get ${usd(row.limitUsd)} each, as a hard cap.`
        : `${people(n)} get ${usd(row.limitUsd)} a month each. ${row.action} at 100%.`;

  const who = shared
    ? `${people(n)} count toward it. Their own budgets don't change.`
    : `Effective budgets: ${impact.up.length} go up, ${impact.down.length} go down, ${impact.same.length} stay.`;

  const consumedSoFar = shared ? impact.sharedConsumedUsd : 0;
  const takes = shared
    ? original
      ? `Applies to all of November, including ${usd(consumedSoFar)} already consumed.`
      : `Counts usage from today. ${usd(consumedSoFar)} consumed since Nov 1.`
    : 'Applies to all of November, including usage since Nov 1.';

  const vias = new Set(draft.alerts.map(a => a.via));
  const channel = vias.size > 1 ? 'an alert' : vias.has('Email') ? 'an email' : audience === 'admins' ? 'a Slack message' : 'a Slack DM';
  const points = alerts.length === 1 ? `${alerts[0]}% (${usd((row.limitUsd * alerts[0]) / 100)})` : alerts.map(a => `${a}%`).join(', ');
  const getter = audience === 'admins' ? 'Alex gets' : person ? `${first} gets` : `${people(n)} get`;
  const alertLine =
    alerts.length > 3
      ? `${alerts.length} alerts a month can feel like spam.`
      : `${getter} ${channel} at ${points}.`;

  const ids = listOpen === 'over' ? impact.alreadyOver : impact.covered;
  const rows: PersonRow[] = ids
    .map(id => ({
      id,
      name: personName(id),
      was: resolve(id, before).budget?.limitUsd ?? 0,
      now: resolve(id, after).budget?.limitUsd ?? 0,
      consumed: consumedBy(id),
    }))
    .sort((a, z) => z.consumed - a.consumed);

  const columns: TableColumn<PersonRow>[] = [
    {key: 'name', header: 'Person', width: proportional(2.4, {minWidth: 150})},
    {key: 'was', header: 'Effective now', width: proportional(1.2, {minWidth: 100}), renderCell: r => <Text hasTabularNumbers>{usd(r.was)}</Text>},
    {
      key: 'now',
      header: 'After saving',
      width: proportional(1.2, {minWidth: 100}),
      renderCell: r => (
        <Text hasTabularNumbers weight={r.now !== r.was ? 'semibold' : 'normal'}>
          {usd(r.now)}
          {r.now > r.was ? ' (up)' : r.now < r.was ? ' (down)' : ''}
        </Text>
      ),
    },
    {key: 'consumed', header: 'Consumed', width: proportional(1.2, {minWidth: 100}), renderCell: r => <Text hasTabularNumbers>{usd(r.consumed)}</Text>},
  ];

  return (
    <>
      <Card>
        <VStack gap={3}>
          <VStack gap={0.5}>
            <Heading level={2}>Budget impact</Heading>
            <Text type="supporting" color="secondary">
              {caption}
            </Text>
          </VStack>
          <Divider />
          <Row icon={GaugeIcon} title="What it does" text={what} />
          <Divider />
          <Row
            icon={PeopleIcon}
            title="Who's affected"
            text={who}
            actions={n > 0 ? <Button size="sm" label={`View ${people(n)}`} onClick={() => setListOpen('all')} /> : undefined}
          />
          <Divider />
          <Row icon={CalendarIcon} title="Takes effect" text={takes} />

          {duplicate && (
            <>
              <Divider />
              <Row
                icon={WarningIcon}
                tone="warning"
                title="Already exists"
                text={`${target} already has a ${duplicate.type} budget (${usd(duplicate.limitUsd)}).`}
                actions={<Button size="sm" label="Edit existing budget" onClick={() => onEditExisting(duplicate)} />}
              />
            </>
          )}

          {over > 0 && (
            <>
              <Divider />
              <Row
                icon={WarningIcon}
                tone="warning"
                title="Already over"
                text={
                  shared
                    ? `${usd(impact.sharedConsumedUsd)} already consumed. Everyone is blocked until Dec 1.`
                    : `${people(over)} ${over === 1 ? 'is' : 'are'} over ${usd(row.limitUsd)}. Blocked until Dec 1.`
                }
                actions={
                  !shared || betterPreset ? (
                    <>
                      {!shared && <Button size="sm" label={`View ${people(over)}`} onClick={() => setListOpen('over')} />}
                      {betterPreset && (
                        <Button
                          size="sm"
                          label={`Use ${betterPreset.label} (${usd(betterPreset.amount)})`}
                          onClick={() => onUsePreset(betterPreset.amount)}
                        />
                      )}
                    </>
                  ) : undefined
                }
              />
            </>
          )}

          {impact.liftsHardCap.map(l => (
            <VStack key={l.person} gap={3}>
              <Divider />
              <Row
                icon={ShieldIcon}
                tone="warning"
                title="Lifts a hard cap"
                text={`${firstName(l.person)} won't be held to ${poss(l.cap.appliesTo)} ${usd(l.cap.limitUsd)} hard cap.`}
              />
            </VStack>
          ))}

          {needsSignOff && (
            <>
              <Divider />
              <Row
                icon={WarningIcon}
                tone="warning"
                title="Needs sign-off"
                text={`Adds ${usd(impact.monthlyIncreaseUsd)} a month. Finance approves it in Slack first.`}
              />
            </>
          )}

          <Divider />
          {alerts.length === 0 ? (
            <Row
              icon={WarningIcon}
              tone="warning"
              title="No alerts"
              text={
                row.action === 'Block'
                  ? `Nobody is warned before they're blocked at ${usd(row.limitUsd)}.`
                  : `Nobody is told when ${usd(row.limitUsd)} is passed.`
              }
              actions={<Button size="sm" label="Add alert at 80%" onClick={onAddAlert} />}
            />
          ) : (
            <Row icon={BellIcon} title="Alerts" tone={alerts.length > 3 ? 'warning' : undefined} text={alertLine} />
          )}
        </VStack>
      </Card>

      <Dialog isOpen={listOpen !== null} onOpenChange={open => !open && setListOpen(null)} width={640}>
        <Layout
          header={
            <DialogHeader
              title={listOpen === 'over' ? 'Already over the new limit' : `Who's affected`}
              subtitle={`${people(rows.length)} · ${row.name}`}
              onOpenChange={() => setListOpen(null)}
            />
          }
          content={
            <LayoutContent>
              <VStack gap={2}>
                <Table data={rows.slice(0, 100)} columns={columns} idKey="id" density="compact" />
                {rows.length > 100 && (
                  <Text type="supporting" color="secondary">
                    Showing the 100 people who consumed the most, of {rows.length.toLocaleString('en-US')}.
                  </Text>
                )}
              </VStack>
            </LayoutContent>
          }
        />
      </Dialog>
    </>
  );
}
