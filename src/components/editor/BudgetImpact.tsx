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
import {BellIcon, CalendarIcon, GaugeIcon, PeopleIcon, ShieldIcon, WarningIcon} from '../icons';

type IconType = ComponentType<SVGProps<SVGSVGElement>>;

// One fact per row: an icon the system picks, a short title, and plain supporting text
// (language guidelines, decision 19).
function Row({icon, title, tone, children}: {icon: IconType; title: string; tone?: 'warning'; children: ReactNode}) {
  return (
    <HStack gap={3} vAlign="start">
      <Icon icon={icon} color={tone === 'warning' ? 'warning' : 'secondary'} />
      <HStack width={150}>
        <Text weight="semibold">{title}</Text>
      </HStack>
      <VStack gap={2} width="100%">
        {children}
      </VStack>
    </HStack>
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
        <VStack gap={2}>
          <Heading level={2}>Budget impact</Heading>
          <Text color="secondary">
            Pick who it applies to and a monthly limit. You&apos;ll see who is affected before anything is saved.
          </Text>
        </VStack>
      </Card>
    );
  }

  const target = targetName(draft.target);
  const n = impact.covered.length;
  const shared = row.type === 'Shared';
  const person = draft.target?.kind === 'person';
  const alerts = draft.alerts.map(a => a.percent).sort((a, z) => a - z);
  const alertText = alerts.length ? `Alert at ${alerts.map(a => `${a}%`).join(' and ')}.` : 'No alerts.';
  const audience = alertAudience(draft);

  const what = person
    ? `${target} gets ${usd(row.limitUsd)} a month, set just for ${firstName(draft.target!.id)}. ${row.action} at 100%. ${alertText}`
    : shared
      ? `${poss(target)} ${people(n)} share ${usd(row.limitUsd)} a month. ${row.action} at 100%. ${alertText}`
      : `Each of ${poss(target)} ${people(n)} gets ${usd(row.limitUsd)} a month${row.hardCap ? ', as a hard cap' : ''}. ${row.action} at 100%. ${alertText}`;

  const who = shared
    ? `${people(n)} count toward this shared budget. Their own effective budgets don't change.`
    : `Effective budgets go up for ${people(impact.up.length)}, down for ${impact.down.length}, no change for ${impact.same.length}.`;

  const consumedSoFar = shared ? impact.sharedConsumedUsd : 0;
  const takes = shared
    ? original
      ? `Applies to all of November, including the ${usd(consumedSoFar)} consumed since Nov 1.`
      : `Counts usage from today. ${target} has consumed ${usd(consumedSoFar)} since Nov 1, shown for reference.`
    : 'Applies to all of November, including usage since Nov 1.';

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
    {key: 'was', header: 'Effective now', align: 'end', width: proportional(1.2, {minWidth: 100}), renderCell: r => <Text hasTabularNumbers>{usd(r.was)}</Text>},
    {
      key: 'now',
      header: 'After saving',
      align: 'end',
      width: proportional(1.2, {minWidth: 100}),
      renderCell: r => (
        <Text hasTabularNumbers weight={r.now !== r.was ? 'semibold' : 'normal'}>
          {usd(r.now)}
          {r.now > r.was ? ' (up)' : r.now < r.was ? ' (down)' : ''}
        </Text>
      ),
    },
    {key: 'consumed', header: 'Consumed', align: 'end', width: proportional(1.2, {minWidth: 100}), renderCell: r => <Text hasTabularNumbers>{usd(r.consumed)}</Text>},
  ];

  return (
    <>
      <Card variant="muted">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center">
            <Heading level={2}>Budget impact</Heading>
            <Text type="supporting" color="secondary">
              {caption}
            </Text>
          </HStack>
          <Divider />
          <Row icon={GaugeIcon} title="What it does">
            <Text>{what}</Text>
          </Row>
          <Divider />
          <Row icon={PeopleIcon} title="Who's affected">
            <Text>{who}</Text>
            {n > 0 && (
              <HStack>
                <Button variant="ghost" size="sm" label={`View ${people(n)}`} onClick={() => setListOpen('all')} />
              </HStack>
            )}
          </Row>
          <Divider />
          <Row icon={CalendarIcon} title="Takes effect">
            <Text>{takes}</Text>
          </Row>

          {duplicate && (
            <>
              <Divider />
              <Row icon={WarningIcon} tone="warning" title="Already exists">
                <Text>
                  {target} already has <Text weight="semibold">{duplicate.name}</Text> ({usd(duplicate.limitUsd)}). A group has
                  one budget of each type, so a second one would count the same usage twice.
                </Text>
                <HStack>
                  <Button size="sm" label={`Edit ${duplicate.name} instead`} onClick={() => onEditExisting(duplicate)} />
                </HStack>
              </Row>
            </>
          )}

          {impact.alreadyOver.length > 0 && (
            <>
              <Divider />
              <Row icon={WarningIcon} tone="warning" title="Already over">
                <Text>
                  {shared
                    ? `${target} has consumed ${usd(impact.sharedConsumedUsd)}, over the ${usd(row.limitUsd)} limit. All ${people(n)} will be blocked until Dec 1.`
                    : `${people(impact.alreadyOver.length)} ${impact.alreadyOver.length === 1 ? 'has' : 'have'} consumed more than ${usd(row.limitUsd)} and will be blocked until Dec 1.`}
                </Text>
                <HStack gap={2} wrap="wrap">
                  {!shared && (
                    <Button
                      variant="ghost"
                      size="sm"
                      label={`View ${people(impact.alreadyOver.length)}`}
                      onClick={() => setListOpen('over')}
                    />
                  )}
                  {betterPreset && (
                    <Button
                      size="sm"
                      label={`Use ${betterPreset.label} (${usd(betterPreset.amount)})`}
                      onClick={() => onUsePreset(betterPreset.amount)}
                    />
                  )}
                </HStack>
              </Row>
            </>
          )}

          {impact.liftsHardCap.map(l => (
            <VStack key={l.person} gap={3}>
              <Divider />
              <Row icon={ShieldIcon} tone="warning" title="Lifts a hard cap">
                <Text>
                  {firstName(l.person)}&apos;s {usd(row.limitUsd)} override is above {poss(l.cap.appliesTo)}{' '}
                  {usd(l.cap.limitUsd)} hard cap. {firstName(l.person)} won&apos;t be held to {usd(l.cap.limitUsd)}.
                </Text>
              </Row>
            </VStack>
          ))}

          {needsSignOff && (
            <>
              <Divider />
              <Row icon={WarningIcon} tone="warning" title="Needs sign-off">
                <Text>
                  Raises spend by {usd(impact.monthlyIncreaseUsd)} a month, above the $1,000 that finance approves in
                  advance. The request goes to #finance-approvals in Slack. Nothing changes until someone approves.
                </Text>
              </Row>
            </>
          )}

          <Divider />
          {alerts.length === 0 ? (
            <Row icon={WarningIcon} tone="warning" title="No alerts">
              <Text>
                {row.action === 'Block'
                  ? `${person ? firstName(draft.target!.id) : `${poss(target)} ${people(n)}`} won't hear anything before they're blocked at ${usd(row.limitUsd)}.`
                  : `Nobody is told when ${target} passes ${usd(row.limitUsd)}.`}
              </Text>
              <HStack>
                <Button size="sm" label="Add alert at 80%" onClick={onAddAlert} />
              </HStack>
            </Row>
          ) : (
            <Row icon={BellIcon} title="Alerts">
              <Text>
                {audience === 'admins'
                  ? `Alex gets a Slack message when ${target} reaches ${alerts.map(a => `${a}% (${usd((row.limitUsd * a) / 100)})`).join(' and ')}. Members get none: Monitor never stops them.`
                  : audience === 'every member'
                    ? `${people(n)} get a ${draft.alerts[0].via} when ${target} reaches ${alerts.map(a => `${a}% (${usd((row.limitUsd * a) / 100)})`).join(' and ')}.`
                    : `${person ? firstName(draft.target!.id) : `${poss(target)} ${people(n)}`} ${person ? 'gets' : 'get'} a ${draft.alerts[0].via} at ${alerts.map(a => `${a}% (${usd((row.limitUsd * a) / 100)})`).join(' and ')}. At most ${alerts.length} ${alerts.length === 1 ? 'alert' : 'alerts'} a month per person.`}
              </Text>
              {alerts.length > 3 && (
                <Text color="secondary">More than three alerts a month can feel like spam. People start ignoring them.</Text>
              )}
            </Row>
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
