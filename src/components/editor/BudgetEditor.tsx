'use client';

import {useMemo, useState} from 'react';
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
import {Token} from '@astryxdesign/core/Token';
import {Banner} from '@astryxdesign/core/Banner';
import {TextInput} from '@astryxdesign/core/TextInput';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {Selector} from '@astryxdesign/core/Selector';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useToast} from '@astryxdesign/core/Toast';
import {firstName, groups, membersOf, people, type BudgetRow} from '@/lib/data';
import {impactOf} from '@/lib/engine';
import {poss, tokens, usd} from '@/lib/format';
import {useBudgets} from '@/lib/store';
import {alertAudience, autoName, presetsFor, targetName, toRow, type Draft} from '@/lib/draft';
import type {BriefDraft} from '@/lib/brief';
import {HistoryIcon, PlusIcon, SlackIcon, SparkleIcon} from '../icons';
import {BudgetImpact} from './BudgetImpact';
import {AddAlertDialog} from './AddAlertDialog';
import {DeleteBudgetDialog} from '../budgets/DeleteBudgetDialog';

const SIGN_OFF_ABOVE = 1000;

export type BriefInfo = {text: string; source: 'assistant' | 'rules'; reasons: BriefDraft['reasons']};

// People an admin is likely to pick first: everyone who already has an override, plus the named demo people.
function suggestedPeople(list: BudgetRow[], extra?: string): string[] {
  const ids = new Set<string>(['p_maya', 'p_daniel', 'p_noa', 'p_lior', 'p_tamar', 'p_omri', 'p_priya', 'p_jonas', 'p_sofia', 'p_erik']);
  for (const b of list) for (const p of b.personIds) ids.add(p);
  if (extra) ids.add(extra);
  return [...ids].filter(id => people.has(id));
}

export function BudgetEditor({
  mode,
  initial,
  original,
  brief,
  onEditBrief,
}: {
  mode: 'new' | 'edit';
  initial: Draft;
  original?: BudgetRow;
  brief?: BriefInfo;
  onEditBrief?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const {budgets, save} = useBudgets();
  const [draft, setDraft] = useState<Draft>(initial);
  const [tried, setTried] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft(d => ({...d, ...patch}));

  const person = draft.target?.kind === 'person';
  const isDefault = original?.source === 'default';
  const name = draft.nameEdited ? draft.name : autoName(draft);
  const group = draft.target?.kind === 'group' ? draft.target.id : null;
  const presets = useMemo(() => (group && draft.type === 'Per user' ? presetsFor(group) : []), [group, draft.type]);

  // A group has one budget of each type (Data model, decision 2).
  const duplicate =
    !person && group
      ? (budgets.find(
          b => b.id !== draft.id && b.source !== 'override' && b.type === draft.type && b.groupIds.includes(group),
        ) ?? null)
      : null;

  const ready = Boolean(draft.target) && (draft.limit ?? 0) > 0;
  const {row, impact, after} = useMemo(() => {
    if (!ready) return {row: null, impact: null, after: budgets};
    const r = toRow({...draft, name}, budgets, original);
    const next = [...budgets.filter(b => b.id !== r.id), r];
    return {row: r, impact: impactOf(budgets, next, r), after: next};
  }, [ready, draft, name, budgets, original]);

  const needsSignOff = mode === 'edit' && (impact?.monthlyIncreaseUsd ?? 0) > SIGN_OFF_ABOVE;
  const betterPreset =
    impact && impact.alreadyOver.length > 0 ? (presets.find(p => p.amount > (draft.limit ?? 0)) ?? null) : null;

  const errors = {
    name: !name.trim() ? 'Enter a budget name.' : null,
    target: !draft.target ? 'Pick a group or a person.' : null,
    limit:
      draft.limit === null || draft.limit <= 0
        ? person
          ? "Enter an amount above 0. To remove someone's override, delete it."
          : 'Enter an amount above 0.'
        : null,
  };
  const blocked = Boolean(errors.name || errors.target || errors.limit || duplicate);
  const changed = (key: 'limit' | 'action' | 'type' | 'hardCap') => {
    if (!original) return false;
    if (key === 'limit') return draft.limit !== original.limitUsd;
    if (key === 'action') return draft.action !== original.action;
    if (key === 'type') return draft.type !== original.type;
    return draft.hardCap !== original.hardCap;
  };

  const targetOptions = useMemo(
    () => [
      {
        type: 'section' as const,
        title: 'Groups',
        options: [...groups.values()].map(g => ({
          value: `group:${g.id}`,
          label: g.name,
          description: `Group · ${membersOf(g.id).length.toLocaleString('en-US')} people`,
        })),
      },
      {
        type: 'section' as const,
        title: 'People',
        options: suggestedPeople(budgets, initial.target?.kind === 'person' ? initial.target.id : undefined).map(id => ({
          value: `person:${id}`,
          label: people.get(id)!.name,
          description: `Person · ${people.get(id)!.title}`,
        })),
      },
    ],
    [budgets, initial.target],
  );

  const submit = () => {
    setTried(true);
    if (blocked || !row || !impact) return;
    if (needsSignOff) {
      toast({body: `Request sent to #finance-approvals. ${row.name} stays at ${usd(original!.limitUsd)} until someone approves.`});
      router.push('/budgets');
      return;
    }
    save(row);
    const n = impact.covered.length;
    const who = n === 1 ? '1 person' : `${n.toLocaleString('en-US')} people`;
    toast({
      body:
        mode === 'edit'
          ? `Changes saved. ${row.type === 'Shared' ? `${who} count toward ${row.name}.` : `Effective budgets updated for ${who}.`}`
          : person
            ? `Override set: ${firstName(draft.target!.id)}, ${usd(row.limitUsd)}.`
            : `${row.name} created. ${row.type === 'Shared' ? `${who} share it.` : `Effective budgets updated for ${who}.`}`,
    });
    router.push('/budgets');
  };

  const fromBrief = (reason?: string) =>
    brief && reason ? (
      <HStack gap={1} vAlign="center">
        <Icon icon={SparkleIcon} size="xsm" color="accent" />
        <Text type="supporting" color="secondary">
          {reason}
        </Text>
      </HStack>
    ) : null;

  const audienceLine =
    alertAudience(draft) === 'the person'
      ? `Sent to ${person ? firstName(draft.target!.id) : 'each person'} when they reach it. Once a month per alert.`
      : alertAudience(draft) === 'every member'
        ? 'Sent to every member when the group reaches it.'
        : 'Sent to Alex in Slack. Members keep working, so they get no alert.';

  const firstAlert = [...draft.alerts].sort((a, z) => a.percent - z.percent)[0];
  const primaryLabel = needsSignOff ? 'Submit request' : mode === 'edit' ? 'Save changes' : person ? 'Set override' : 'Create budget';

  return (
    <>
      <Layout
        header={
          <LayoutHeader padding={6} paddingBlockEnd={4}>
            <VStack gap={3}>
              <Breadcrumbs>
                <BreadcrumbItem href="/budgets">Budgets</BreadcrumbItem>
                {original && <BreadcrumbItem>{original.name}</BreadcrumbItem>}
                <BreadcrumbItem isCurrent>{mode === 'edit' ? 'Edit' : 'New budget'}</BreadcrumbItem>
              </Breadcrumbs>
              <HStack hAlign="between" vAlign="start" gap={4} wrap="wrap">
                <VStack gap={1}>
                  <Heading level={1}>{mode === 'edit' ? 'Edit budget' : 'New budget'}</Heading>
                  <Text color="secondary">
                    {original
                      ? original.type === 'Shared'
                        ? `${original.name} · ${usd(original.consumedUsd)} of ${usd(original.limitUsd)} consumed this month`
                        : `${original.name} · ${usd(original.limitUsd)} each · Resets Dec 1`
                      : 'All budgets reset Dec 1'}
                  </Text>
                </VStack>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Button label="Cancel" onClick={() => router.push('/budgets')} />
                  {original && (
                    <DropdownMenu
                      button={{label: 'Version history', icon: <Icon icon={HistoryIcon} />}}
                      alignment="end"
                      items={[
                        {type: 'section', title: 'Current version', items: [{label: `${usd(original.limitUsd)} · ${original.action}`, description: 'Alex Rivera · in effect now', isDisabled: true}]},
                        {type: 'section', title: 'Earlier', items: [{label: 'Created', description: 'Alex Rivera · the first version', isDisabled: true}]},
                      ]}
                    />
                  )}
                  <Button
                    variant="primary"
                    label={primaryLabel}
                    icon={needsSignOff ? <Icon icon={SlackIcon} /> : undefined}
                    onClick={submit}
                  />
                </HStack>
              </HStack>
            </VStack>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={6}>
            <VStack gap={5} maxWidth={880}>
              {brief && (
                <Banner
                  status="info"
                  icon={<Icon icon={SparkleIcon} />}
                  title={brief.source === 'assistant' ? 'Drafted from your brief by Pace Assistant' : 'Drafted from your brief by simple rules'}
                  description={`"${brief.text}"${brief.source === 'rules' ? ' Pace Assistant could not be reached, so check every field.' : ' Check every field. Nothing is saved yet.'}`}
                  endContent={onEditBrief ? <Button size="sm" label="Edit brief" onClick={onEditBrief} /> : undefined}
                />
              )}
              {tried && blocked && (
                <Banner
                  status="error"
                  title="This budget can't be saved yet"
                  description={[errors.name, errors.target, errors.limit, duplicate ? `${targetName(draft.target)} already has a ${draft.type} budget.` : null]
                    .filter(Boolean)
                    .join(' ')}
                />
              )}

              <Card>
                <VStack gap={5}>
                  <Grid columns={{minWidth: 260}} gap={4}>
                    <VStack gap={1}>
                      <TextInput
                        label="Name"
                        value={name}
                        onChange={v => set({name: v, nameEdited: true})}
                        description={draft.nameEdited ? 'Shown in lists and on user pages.' : 'Filled in from Applies to and Type. You can edit it.'}
                        isRequired
                        status={tried && errors.name ? {type: 'error', message: errors.name} : undefined}
                      />
                    </VStack>
                    <VStack gap={1}>
                      <Selector
                        label="Applies to"
                        description={isDefault ? 'The org default always applies to everyone.' : mode === 'edit' ? "Who a budget applies to can't change. Create a new budget instead." : 'Pick a group or a person.'}
                        placeholder="Pick a group or a person"
                        options={targetOptions}
                        hasSearch
                        searchPlaceholder="Search groups and people"
                        isRequired
                        isDisabled={mode === 'edit'}
                        value={draft.target ? `${draft.target.kind}:${draft.target.id}` : undefined}
                        onChange={v => {
                          if (!v) return;
                          const [kind, id] = v.split(':') as ['group' | 'person', string];
                          set({target: {kind, id}, ...(kind === 'person' ? {type: 'Per user' as const, hardCap: false} : {})});
                        }}
                        status={tried && errors.target ? {type: 'error', message: errors.target} : undefined}
                      />
                      {fromBrief(brief?.reasons.target)}
                    </VStack>
                  </Grid>

                  <VStack gap={1}>
                    <HStack gap={2} vAlign="center">
                      {changed('type') && <Token size="sm" color="blue" label="Changed" />}
                    </HStack>
                    <RadioList
                      label="Type"
                      orientation="horizontal"
                      value={person ? 'Per user' : draft.type}
                      onChange={v => set({type: v as Draft['type'], ...(v === 'Shared' ? {hardCap: false} : {})})}
                      isDisabled={person || mode === 'edit'}
                      disabledMessage={person ? 'A budget for one person is always their own.' : "A budget's type can't change. Create a new budget instead."}>
                      <RadioListItem
                        value="Per user"
                        label="Per user"
                        description={draft.limit ? `Each person gets their own ${usd(draft.limit)}` : 'Each person gets their own amount'}
                      />
                      <RadioListItem
                        value="Shared"
                        label="Shared"
                        description={draft.limit ? `The whole group shares ${usd(draft.limit)}` : 'The whole group shares one amount'}
                      />
                    </RadioList>
                    {fromBrief(brief?.reasons.type)}
                  </VStack>

                  <VStack gap={2}>
                    <HStack gap={2} vAlign="center">
                      {changed('limit') && <Token size="sm" color="blue" label="Changed" />}
                    </HStack>
                    <NumberInput
                      label="Monthly limit"
                      value={draft.limit}
                      onChange={v => set({limit: v})}
                      formatValue={v => usd(v)}
                      units="USD"
                      min={0}
                      isIntegerOnly
                      isRequired
                      description={
                        draft.limit
                          ? `${changed('limit') && original ? `Was ${usd(original.limitUsd)} · ` : ''}≈ ${tokens(draft.limit)} tokens`
                          : 'A whole dollar amount. Tokens are shown as an estimate.'
                      }
                      status={tried && errors.limit ? {type: 'error', message: errors.limit} : undefined}
                    />
                    {fromBrief(brief?.reasons.limit)}
                    {presets.length > 0 && (
                      <VStack gap={2}>
                        <Text type="supporting" color="secondary">
                          Presets, from what {poss(targetName(draft.target))} members consumed this month
                        </Text>
                        <Grid columns={{minWidth: 150}} gap={2}>
                          {presets.map(p => (
                            <SelectableCard
                              key={p.label}
                              label={`${p.label}: ${usd(p.amount)} a month, covers ${p.covers}% of members`}
                              isSelected={draft.limit === p.amount}
                              onChange={() => set({limit: p.amount})}
                              padding={3}>
                              <VStack gap={0.5}>
                                <Text weight="semibold">{p.label}</Text>
                                <Text hasTabularNumbers>{usd(p.amount)} a month</Text>
                                <Text type="supporting" color="secondary">
                                  Covers {p.covers}% of members
                                </Text>
                              </VStack>
                            </SelectableCard>
                          ))}
                        </Grid>
                      </VStack>
                    )}
                  </VStack>

                  {!person && draft.type === 'Per user' && !isDefault && (
                    <CheckboxInput
                      label="Make this a hard cap"
                      description="No group budget can raise this. Only an override can."
                      value={draft.hardCap}
                      onChange={v => set({hardCap: v, ...(v ? {action: 'Block' as const} : {})})}
                    />
                  )}

                  <VStack gap={1}>
                    <HStack gap={2} vAlign="center">
                      {changed('action') && <Token size="sm" color="blue" label="Changed" />}
                    </HStack>
                    <RadioList
                      label="At the limit"
                      orientation="horizontal"
                      value={draft.action}
                      onChange={v => set({action: v as Draft['action']})}
                      isDisabled={draft.hardCap}
                      disabledMessage="A hard cap always blocks.">
                      <RadioListItem value="Monitor" label="Monitor" description="Requests continue and are logged" />
                      <RadioListItem value="Block" label="Block" description="Requests are rejected until Dec 1" />
                    </RadioList>
                    {fromBrief(brief?.reasons.action)}
                  </VStack>

                  <VStack gap={2}>
                    <Text type="label">Alerts</Text>
                    <HStack gap={2} vAlign="center" wrap="wrap">
                      {draft.alerts.length === 0 && <Text color="secondary">No alerts</Text>}
                      {[...draft.alerts]
                        .sort((a, z) => a.percent - z.percent)
                        .map(a => (
                          <Token
                            key={a.percent}
                            label={`Alert at ${a.percent}%${a.via === 'Email' ? ' · Email' : ''}`}
                            onRemove={() => set({alerts: draft.alerts.filter(x => x.percent !== a.percent)})}
                          />
                        ))}
                      <Button size="sm" label="Add alert" icon={<Icon icon={PlusIcon} />} onClick={() => setAlertOpen(true)} />
                    </HStack>
                    <Text type="supporting" color="secondary">
                      {draft.alerts.length === 0
                        ? draft.action === 'Block'
                          ? 'Without an alert, people only find out when a request is rejected.'
                          : 'Without an alert, nobody is told when the limit is passed.'
                        : audienceLine}
                    </Text>
                    {fromBrief(brief?.reasons.alerts)}
                    {firstAlert && draft.limit && draft.target && (
                      <Card variant="muted" padding={3}>
                        <VStack gap={1}>
                          <Text type="supporting" color="secondary">
                            Message preview · {firstAlert.via} to {alertAudience(draft) === 'admins' ? 'Alex' : alertAudience(draft) === 'every member' ? 'every member' : person ? firstName(draft.target.id) : 'each person'}
                          </Text>
                          <Text weight="semibold">
                            {draft.type === 'Shared' && !person
                              ? `${poss(targetName(draft.target))} shared AI budget is ${firstAlert.percent}% consumed`
                              : `You've consumed ${firstAlert.percent}% of your monthly AI budget`}
                          </Text>
                          <Text>
                            {usd((draft.limit * firstAlert.percent) / 100)} of {usd(draft.limit)} consumed. {draft.type === 'Shared' && !person ? 'It' : 'Your budget'} resets Dec 1.{' '}
                            {draft.action === 'Block'
                              ? 'At 100%, new requests are blocked until then. Need more? Ask your admin.'
                              : 'At 100%, requests continue, and your admin is notified.'}
                          </Text>
                        </VStack>
                      </Card>
                    )}
                  </VStack>
                </VStack>
              </Card>

              <BudgetImpact
                draft={draft}
                row={row}
                impact={impact}
                before={budgets}
                after={after}
                original={original}
                duplicate={duplicate}
                needsSignOff={needsSignOff}
                betterPreset={betterPreset}
                onUsePreset={amount => set({limit: amount})}
                onAddAlert={() => set({alerts: [...draft.alerts, {percent: 80, via: 'Slack DM'}]})}
                onEditExisting={b => router.push(`/budgets/${b.id}/edit`)}
              />

              {mode === 'edit' && (
                <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                  <Text type="supporting" color="secondary">
                    Changes up to {usd(SIGN_OFF_ABOVE)} a month save right away. Larger ones need finance sign-off.
                  </Text>
                  {!isDefault && <Button variant="destructive" label="Delete budget" onClick={() => setDeleteOpen(true)} />}
                </HStack>
              )}
            </VStack>
          </LayoutContent>
        }
      />
      <AddAlertDialog
        isOpen={alertOpen}
        onClose={() => setAlertOpen(false)}
        onAdd={a => set({alerts: [...draft.alerts, a]})}
        limit={draft.limit}
        taken={draft.alerts.map(a => a.percent)}
        audienceLine={audienceLine}
      />
      <DeleteBudgetDialog
        budget={original ?? null}
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => router.push('/budgets')}
      />
    </>
  );
}
