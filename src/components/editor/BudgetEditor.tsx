'use client';

import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {Layout, LayoutHeader, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid, GridSpan} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Token} from '@astryxdesign/core/Token';
import {Banner} from '@astryxdesign/core/Banner';
import {Item} from '@astryxdesign/core/Item';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {Tokenizer} from '@astryxdesign/core/Tokenizer';
import {InfoTip} from '@astryxdesign/core/InfoTip';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';
import {Popover} from '@astryxdesign/core/Popover';
import {List, ListItem} from '@astryxdesign/core/List';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {useToast} from '@astryxdesign/core/Toast';
import {Spinner} from '@astryxdesign/core/Spinner';
import {agents, firstName, groups, people, type BudgetRow} from '@/lib/data';
import {impactOf} from '@/lib/engine';
import {poss, tokens, usd} from '@/lib/format';
import {useBudgets} from '@/lib/store';
import {autoName, fillMessage, isOverride, presetsFor, recipientsName, recipientsOf, savedDrafts, standardMessage, targetName, targetsName, targetsOf, toRow, versionsOf, type AlertDef, type Draft, type Target} from '@/lib/draft';
import type {BriefInfo} from '@/lib/brief';
import {BellIcon, CheckIcon, CloseIcon, EditIcon, DeleteIcon, HistoryIcon, ChevronDownIcon, MoreIcon, PlusIcon, SlackIcon, SparkleIcon} from '../icons';
import {EntityAvatar} from '../EntityAvatar';
import {FormSection} from './FormSection';
import {PickRow, agentItem, activePeople, groupItem, matches, personItem, type PickItem} from './pickers';
import {ModeSwitch} from './BriefStep';
import {BudgetImpact} from './BudgetImpact';
import {AddAlertDialog} from './AddAlertDialog';
import {DeleteRequestDialog} from './DeleteRequestDialog';

const SIGN_OFF_ABOVE = 1000;

export type {BriefInfo} from '@/lib/brief';

// People an admin is likely to pick first: everyone who already has an override, plus the named demo people.
function suggestedPeople(list: BudgetRow[], extra?: string): string[] {
  const ids = new Set<string>(['p_maya', 'p_daniel', 'p_noa', 'p_lior', 'p_tamar', 'p_omri', 'p_priya', 'p_jonas', 'p_sofia', 'p_erik']);
  for (const b of list) for (const p of b.personIds) ids.add(p);
  if (extra) ids.add(extra);
  return [...ids].filter(id => people.has(id));
}

// New budget puts the AI brief / Manual switch in the middle, so the title, the switch and the buttons
// sit in three equal columns, as on the brief. Edit budget keeps the title left and the buttons right.
function HeaderRow({centred, children}: {centred: boolean; children: ReactNode}) {
  return centred ? (
    <Grid columns={{minWidth: 200, max: 3}} gap={4}>
      {children}
    </Grid>
  ) : (
    <HStack hAlign="between" vAlign="start" gap={4} wrap="wrap">
      {children}
    </HStack>
  );
}

export function BudgetEditor({
  mode,
  initial,
  original,
  brief,
  onEditBrief,
  onBrief,
  hasSavedDraft = false,
}: {
  mode: 'new' | 'edit';
  initial: Draft;
  original?: BudgetRow;
  brief?: BriefInfo;
  onEditBrief?: () => void;
  onBrief?: () => void; // New budget only: the AI brief / Manual switch goes back to the brief
  hasSavedDraft?: boolean; // the form opened on an autosaved draft
}) {
  const router = useRouter();
  const toast = useToast();
  // The form and Budget impact sit side by side only when the middle pane has room for both
  // (a form column of at least 440 px beside the 420 px panel); otherwise the panel goes under the form.
  const layoutRef = useRef<HTMLDivElement>(null);
  const [isNarrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = layoutRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 860));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const {budgets, save} = useBudgets();
  const [draft, setDraft] = useState<Draft>(initial);
  // A field shows its error once the admin has typed in it or left it, never before.
  const [touched, setTouched] = useState({name: false, limit: false});
  // The alert pop-up: closed, adding, or editing one alert. A new key each time gives it a clean start.
  const [alertDialog, setAlertDialog] = useState<{key: number; isOpen: boolean; editing?: AlertDef}>({key: 0, isOpen: false});
  const [previewAt, setPreviewAt] = useState<number | null>(null);
  // The delete request pop-up. A new key each time gives it a clean start.
  const [deleteDialog, setDeleteDialog] = useState({key: 0, isOpen: false});
  // Edit budget autosaves the form as a draft a moment after each change, and says so beside Cancel.
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved'>(hasSavedDraft ? 'saved' : 'idle');
  const [edited, setEdited] = useState(false);
  const set = (patch: Partial<Draft>) => {
    setDraft(d => ({...d, ...patch}));
    if (mode === 'edit') {
      setEdited(true);
      setSaving('saving');
    }
  };
  useEffect(() => {
    if (mode !== 'edit' || !edited) return;
    const t = setTimeout(() => {
      savedDrafts.set(draft.id, draft);
      setSaving('saved');
    }, 900);
    return () => clearTimeout(t);
  }, [mode, edited, draft]);
  const leave = () => {
    savedDrafts.delete(draft.id);
    router.push('/budgets');
  };
  const versions = useMemo(() => (original ? versionsOf(original) : []), [original]);

  const person = isOverride(draft);
  const agent = draft.target?.kind === 'agent';
  const picked = targetsOf(draft);
  const isDefault = original?.source === 'default';
  const name = draft.nameEdited ? draft.name : autoName(draft);
  // Presets come from one group's members, so they show only when Applies to holds a single group.
  const group = draft.target?.kind === 'group' && !draft.more?.length ? draft.target.id : null;
  const presets = useMemo(() => (group && draft.type === 'Per user' ? presetsFor(group) : []), [group, draft.type]);

  // A group has one budget of each type (Data model, decision 2). With several people and groups picked,
  // it is a duplicate only when a budget of the same type already applies to exactly the same set.
  const sameSet = (b: BudgetRow) => {
    const mine = new Set(picked.map(t => t.id));
    const theirs = [...b.groupIds, ...b.personIds];
    return theirs.length === mine.size && theirs.every(id => mine.has(id));
  };
  const duplicate = agent
    ? (budgets.find(b => b.id !== draft.id && b.agentIds?.includes(draft.target!.id)) ?? null)
    : group
      ? (budgets.find(
          b => b.id !== draft.id && b.source !== 'override' && b.type === draft.type && b.groupIds.includes(group),
        ) ?? null)
      : !person && picked.length > 1
        ? (budgets.find(b => b.id !== draft.id && b.source !== 'override' && b.type === draft.type && sameSet(b)) ?? null)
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
    target: !draft.target ? 'Pick a group, a person or an agent.' : null,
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

  // Applies to searches the whole organisation: every group, every active person and every agent.
  // Before typing, it offers the groups, then the people an admin is likely to pick first.
  // An agent's budget covers that agent alone, so agents and everyone else don't mix.
  const hasPicked = Boolean(draft.target);
  const targetSource = useMemo(
    () => ({
      search: (q: string) => {
        if (agent) return [];
        const all: PickItem[] = [
          ...[...groups.keys()].map(groupItem),
          ...activePeople().map(personItem),
          ...(hasPicked ? [] : [...agents.keys()].map(agentItem)),
        ];
        return all.filter(i => matches(i.label, q));
      },
      bootstrap: () =>
        agent
          ? []
          : [
              ...[...groups.keys()].map(groupItem),
              ...suggestedPeople(budgets, initial.target?.kind === 'person' ? initial.target.id : undefined).map(personItem),
              ...(hasPicked ? [] : [...agents.keys()].map(agentItem)),
            ],
    }),
    [agent, hasPicked, budgets, initial.target],
  );
  const pickedItems = picked.map(t => (t.kind === 'group' ? groupItem(t.id) : t.kind === 'person' ? personItem(t.id) : agentItem(t.id)));

  const submit = () => {
    if (blocked || !row || !impact) return;
    if (needsSignOff) {
      // A longer read than most toasts, so it stays up 12 seconds, not 5.
      toast({
        body: `Request sent to #finance-approvals. ${row.name} stays at ${usd(original!.limitUsd)} until someone approves.`,
        autoHideDuration: 12000,
      });
      leave();
      return;
    }
    save(row);
    const n = impact.covered.length;
    const who = n === 1 ? '1 person' : `${n.toLocaleString('en-US')} people`;
    toast({
      body:
        mode === 'edit'
          ? `Changes saved. ${row.type === 'Shared' ? `${who} count toward ${row.name}.` : `Effective budgets updated for ${who}.`}`
          : agent
            ? `${row.name} created. Only ${targetName(draft.target)}'s usage counts.`
          : person
            ? `Override set: ${firstName(draft.target!.id)}, ${usd(row.limitUsd)}.`
            : `${row.name} created. ${row.type === 'Shared' ? `${who} share it.` : `Effective budgets updated for ${who}.`}`,
    });
    leave();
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

  const sortedAlerts = [...draft.alerts].sort((a, z) => a.percent - z.percent);
  const shownAlert = sortedAlerts.find(a => a.percent === previewAt) ?? sortedAlerts[0];
  const standard = standardMessage(draft);
  const shownText = shownAlert && draft.limit ? fillMessage(shownAlert.message ?? standard, shownAlert.percent, draft.limit) : '';
  // The standard message opens with its subject line. A custom one is shown as written.
  const cut = shownAlert?.message ? -1 : shownText.indexOf('. ');
  const subject = cut > 0 ? shownText.slice(0, cut) : '';
  const body = cut > 0 ? shownText.slice(cut + 2) : shownText;
  const recipient = shownAlert ? recipientsName(recipientsOf(shownAlert, draft), true) : '';

  const primaryLabel = needsSignOff ? 'Submit request' : mode === 'edit' ? 'Save changes' : person ? 'Set override' : 'Create budget';
  // The main button stays off until the form can be saved, and this line says what is left.
  const missing = [errors.name && 'a name', errors.target && 'who it applies to', errors.limit && 'a monthly limit'].filter(Boolean) as string[];
  const missingList = missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}` : missing[0];
  const kindWord = agent ? '' : draft.type === 'Per user' ? 'per-user' : 'shared';
  const blockedReason = missing.length
    ? `To ${mode === 'edit' ? 'save' : person ? 'set this override' : 'create this budget'}, add ${missingList}.`
    : duplicate
      ? `${targetsName(draft)} already ${draft.more?.length ? 'have' : 'has'} a ${kindWord ? `${kindWord} ` : ''}budget. Edit that one instead.`
      : null;

  const openAlert = (editing?: AlertDef) => setAlertDialog(d => ({key: d.key + 1, isOpen: true, editing}));
  const saveAlert = (a: AlertDef) => {
    const was = alertDialog.editing?.percent;
    set({alerts: [...draft.alerts.filter(x => x.percent !== was), a]});
    setPreviewAt(a.percent);
  };

  const impactPanel = (
    <BudgetImpact
      draft={draft}
      row={row}
      impact={impact}
      before={budgets}
      after={after}
      original={original}
      needsSignOff={needsSignOff}
      betterPreset={betterPreset}
      onUsePreset={amount => set({limit: amount})}
      onAddAlert={() => set({alerts: [...draft.alerts, {percent: 80, via: 'Slack DM'}]})}
    />
  );

  return (
    <>
      <Layout
        ref={layoutRef}
        header={
          <LayoutHeader padding={6} paddingBlockEnd={2}>
            <VStack gap={3}>
              <Breadcrumbs>
                <BreadcrumbItem href="/budgets">Budgets</BreadcrumbItem>
                {original && <BreadcrumbItem>{original.name}</BreadcrumbItem>}
                <BreadcrumbItem isCurrent>{mode === 'edit' ? 'Edit' : 'New budget'}</BreadcrumbItem>
              </Breadcrumbs>
              <HeaderRow centred={Boolean(onBrief)}>
                <VStack gap={1}>
                  <Heading level={1}>{mode === 'edit' ? 'Edit budget' : 'New budget'}</Heading>
                  {original && (
                    <Text color="secondary">
                      {original.type === 'Shared'
                        ? `${original.name} · ${usd(original.consumedUsd)} of ${usd(original.limitUsd)} consumed this month`
                        : `${original.name} · ${usd(original.limitUsd)} each · Resets Dec 1`}
                    </Text>
                  )}
                </VStack>
                {onBrief && (
                  <HStack hAlign="center" vAlign="start">
                    <ModeSwitch value="manual" onChange={m => m === 'brief' && onBrief()} />
                  </HStack>
                )}
                <HStack gap={2} vAlign="start" hAlign="end" wrap="wrap">
                  {mode === 'edit' && saving !== 'idle' && (
                    <HStack gap={1} vAlign="center">
                      {saving === 'saving' ? <Spinner size="sm" /> : <Icon icon={CheckIcon} size="sm" color="secondary" />}
                      <Text type="supporting" color="secondary" role="status">
                        {saving === 'saving' ? 'Saving draft' : 'Draft saved'}
                      </Text>
                    </HStack>
                  )}
                  <Button label="Cancel" onClick={leave} />
                  {original && (
                    // Read only: the history shows who changed what and when. Rows can't be loaded back (Dave, 2026-12-01).
                    <Popover
                      label="Version history"
                      alignment="end"
                      width={300}
                      padding={1}
                      content={
                        <List density="compact">
                          <ListItem
                            label="Current version"
                            description={`${usd(original.limitUsd)} · ${original.action} · in effect now`}
                            startContent={<Icon icon={CheckIcon} color="accent" />}
                            endContent={
                              <Text type="supporting" color="secondary">
                                v{versions.length + 1}
                              </Text>
                            }
                          />
                          <ListItem
                            label={
                              <Text type="supporting" color="secondary">
                                {versions.length} autosave versions
                              </Text>
                            }
                          />
                          {versions.map(v => (
                            <ListItem
                              key={v.n}
                              label={v.when}
                              description={`${v.by} · ${usd(v.limit)} · ${v.action}`}
                              startContent={<EntityAvatar id={v.byId} name={v.by} size={24} />}
                              endContent={
                                <Text type="supporting" color="secondary">
                                  v{v.n}
                                </Text>
                              }
                            />
                          ))}
                        </List>
                      }>
                      <Button label="Version history" icon={<Icon icon={HistoryIcon} />} endContent={<Icon icon={ChevronDownIcon} size="sm" />} />
                    </Popover>
                  )}
                  <Button
                    variant="primary"
                    label={primaryLabel}
                    icon={needsSignOff ? <Icon icon={SlackIcon} /> : undefined}
                    isDisabled={blocked}
                    tooltip={blockedReason ?? undefined}
                    onClick={submit}
                  />
                  {/* Deleting needs someone's approval, so it lives here as a request, not as a button under the form. */}
                  {mode === 'edit' && original && !isDefault && (
                    <MoreMenu
                      variant="secondary"
                      label={`More actions for ${original.name}`}
                      icon={<Icon icon={MoreIcon} />}
                      alignment="end"
                      items={[
                        {
                          label: 'Delete budget',
                          icon: <Icon icon={DeleteIcon} />,
                          variant: 'destructive' as const,
                          onClick: () => setDeleteDialog(d => ({key: d.key + 1, isOpen: true})),
                        },
                      ]}
                    />
                  )}
                </HStack>
              </HeaderRow>
              {/* Says what the red asterisk beside a label means. It sits 8 px above the form (Dave, 2026-12-01). */}
              <Text type="supporting" color="secondary">
                Fields marked{' '}
                <Text type="supporting" color="negative">
                  *
                </Text>{' '}
                are required
              </Text>
            </VStack>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="region" label="Budget form">
            <VStack gap={6} padding={6} paddingBlockStart={0}>
              {/* A budget that already exists is a form error, not an impact, so it takes over the banner at the
                  top of the form (Dave, 2026-12-06). The brief's banner comes back once it is fixed. */}
              {duplicate ? (
                <Banner
                  status="warning"
                  title={`${targetsName(draft)} already ${draft.more?.length ? 'have' : 'has'} a ${kindWord ? `${kindWord} ` : ''}budget`}
                  description={`${duplicate.name} (${usd(duplicate.limitUsd)}${duplicate.type === 'Per user' ? ' each' : ''}). ${
                    agent ? 'An agent can have one budget.' : 'Only one budget of each type can apply to the same people.'
                  } Edit it, or change who this one applies to.`}
                  endContent={<Button size="sm" label="Edit existing budget" onClick={() => router.push(`/budgets/${duplicate.id}/edit`)} />}
                />
              ) : brief && (
                <Banner
                  status={brief.notFound ? 'warning' : 'info'}
                  icon={brief.notFound ? undefined : <Icon icon={SparkleIcon} />}
                  title={
                    brief.notFound
                      ? `Couldn't find ${brief.notFound.written}`
                      : brief.via === 'suggestion'
                      ? 'Suggested by Pace Assistant from recent activity'
                      : brief.source === 'rules'
                      ? `Drafted from your ${brief.via === 'chat' ? 'request' : 'brief'} by simple rules`
                      : brief.via === 'chat'
                        ? 'Drafted by Pace Assistant from your request in chat'
                        : 'Drafted from your brief by Pace Assistant'
                  }
                  description={brief.notFound ? `${brief.notFound.closest ? `Did you mean ${brief.notFound.closest}? ` : ''}The rest of your brief is filled in. Pick who it applies to, then check every field.` : brief.via === 'suggestion' ? `${brief.text} Check every field. Nothing is saved yet.` : `"${brief.text}"${brief.source === 'rules' ? ' Pace Assistant could not be reached, so check every field.' : ' Check every field. Nothing is saved yet.'}`}
                  endContent={onEditBrief ? <Button size="sm" label={brief.via === 'suggestion' ? 'Back to brief' : 'Edit brief'} onClick={onEditBrief} /> : undefined}
                />
              )}

              <FormSection title="Basics" description="Name the budget and pick who it applies to.">
                <Grid columns={{minWidth: 240}} gap={4} rowGap={8}>
                  <TextInput
                    label="Name"
                    value={name}
                    onChange={v => {
                      set({name: v, nameEdited: true});
                      setTouched(t => ({...t, name: true}));
                    }}
                    isRequired
                    status={touched.name && errors.name ? {type: 'error', message: errors.name} : undefined}
                  />
                  <VStack gap={1}>
                    <Tokenizer<PickItem>
                      label="Applies to"
                      placeholder={picked.length ? (agent ? '' : 'Add more') : 'Search people, groups and agents'}
                      searchSource={targetSource}
                      value={pickedItems}
                      hasEntriesOnFocus
                      minQueryLength={0}
                      maxMenuItems={12}
                      renderItem={item => <PickRow item={item} />}
                      emptySearchText={agent ? "An agent's budget is for that agent alone." : 'No one by that name'}
                      isRequired
                      isDisabled={mode === 'edit'}
                      disabledMessage={isDefault ? 'Always applies to everyone.' : "Can't change after creation."}
                      onChange={items => {
                        const ts: Target[] = items.map(i => ({kind: i.auxiliaryData!.kind as Target['kind'], id: i.auxiliaryData!.ref}));
                        const [first, ...rest] = ts;
                        const one = ts.length === 1;
                        set({
                          target: first ?? null,
                          more: rest,
                          ...(one && first.kind === 'person' ? {type: 'Per user' as const, hardCap: false} : first?.kind === 'agent' ? {hardCap: false} : {}),
                        });
                      }}
                    />
                    {fromBrief(brief?.reasons.target)}
                  </VStack>
                </Grid>
              </FormSection>

              <FormSection title="Limit" description="How much can be consumed each month, and whether it is split or shared.">
                {!agent && (
                <VStack gap={1}>
                  {changed('type') && (
                    <HStack>
                      <Token size="sm" color="blue" label="Changed" />
                    </HStack>
                  )}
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
                )}

                <VStack gap={2}>
                  {changed('limit') && (
                    <HStack>
                      <Token size="sm" color="blue" label="Changed" />
                    </HStack>
                  )}
                  {/* Spans the Name and Applies to columns, so its right edge lines up with Applies to (Dave, 2026-12-01). */}
                  <TwoColumns>
                      <VStack gap={2}>
                          <NumberInput
                            label="Monthly limit"
                            value={draft.limit}
                            onChange={v => set({limit: v})}
                            onBlur={() => setTouched(t => ({...t, limit: true}))}
                            formatValue={v => usd(v)}
                            units="USD"
                            min={0}
                            isIntegerOnly
                            isRequired
                            description={
                              draft.limit
                                ? `${changed('limit') && original ? `Was ${usd(original.limitUsd)} · ` : ''}≈ ${tokens(draft.limit)} tokens`
                                : 'A whole dollar amount.'
                            }
                            status={touched.limit && errors.limit ? {type: 'error', message: errors.limit} : undefined}
                          />
                          {fromBrief(brief?.reasons.limit)}
                      </VStack>
                  </TwoColumns>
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

                {!person && !agent && draft.type === 'Per user' && !isDefault && (
                  // Eyal didn't follow what a hard cap does (2026-12-06), so an info button beside it explains it with an example.
                  <HStack gap={1} vAlign="start">
                    <CheckboxInput
                      label="Make this a hard cap"
                      description="No other group budget can raise it."
                      value={draft.hardCap}
                      onChange={v => set({hardCap: v, ...(v ? {action: 'Block' as const} : {})})}
                    />
                    <InfoTip label="What is a hard cap?" content={<HardCapHelp />} />
                  </HStack>
                )}
              </FormSection>

              <FormSection title="At the limit" description="What happens to new requests once the limit is reached.">
                <VStack gap={1}>
                  {changed('action') && (
                    <HStack>
                      <Token size="sm" color="blue" label="Changed" />
                    </HStack>
                  )}
                  <RadioList
                    label="At the limit"
                    isLabelHidden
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
              </FormSection>

              <FormSection
                title="Alerts"
                description="A message sent before the limit is reached."
                isActionInColumns
                action={<Button label="Add alert" icon={<Icon icon={PlusIcon} />} onClick={() => openAlert()} />}>
                {sortedAlerts.length === 0 ? (
                  <Text color="secondary">
                    No alerts yet.{' '}
                    {draft.action === 'Block'
                      ? 'Without one, people only find out when a request is rejected.'
                      : 'Without one, nobody is told when the limit is passed.'}
                  </Text>
                ) : (
                  <TwoColumns>
                    <VStack gap={2}>
                      {sortedAlerts.map(a => (
                      <Card key={a.percent} variant="muted" padding={2}>
                        <Item
                          startContent={<Icon icon={BellIcon} color="secondary" />}
                          label={`Alert at ${a.percent}%`}
                          description={`${a.via} to ${recipientsName(recipientsOf(a, draft), true)} · ${a.message ? 'Custom message' : 'Standard message'}`}
                          endContent={
                            <HStack gap={1}>
                              <IconButton
                                variant="ghost"
                                size="sm"
                                label={`Edit alert at ${a.percent}%`}
                                tooltip="Edit alert"
                                icon={<Icon icon={EditIcon} />}
                                onClick={() => openAlert(a)}
                              />
                              <IconButton
                                variant="ghost"
                                size="sm"
                                label={`Remove alert at ${a.percent}%`}
                                tooltip="Remove alert"
                                icon={<Icon icon={CloseIcon} />}
                                onClick={() => set({alerts: draft.alerts.filter(x => x.percent !== a.percent)})}
                              />
                            </HStack>
                          }
                        />
                      </Card>
                    ))}
                    </VStack>
                  </TwoColumns>
                )}
                {fromBrief(brief?.reasons.alerts)}
                {shownAlert && draft.limit && draft.target && (
                  <TwoColumns>
                  <Card padding={3}>
                    <VStack gap={3}>
                      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                        <Text type="supporting" color="secondary">
                          Message preview · {shownAlert.via} to {recipient}
                        </Text>
                        <HStack gap={2} vAlign="center">
                          {sortedAlerts.length > 1 && (
                            <SegmentedControl
                              size="sm"
                              label="Alert to preview"
                              value={String(shownAlert.percent)}
                              onChange={v => setPreviewAt(Number(v))}>
                              {sortedAlerts.map(a => (
                                <SegmentedControlItem key={a.percent} value={String(a.percent)} label={`${a.percent}%`} />
                              ))}
                            </SegmentedControl>
                          )}
                          <Text type="supporting" color="secondary">
                            {shownAlert.message ? 'Custom message' : 'Standard message'}
                          </Text>
                        </HStack>
                      </HStack>
                      <HStack gap={3} vAlign="start">
                        <EntityAvatar id="a_pacellm" name="PaceLLM" />
                        <VStack gap={1}>
                          <Text weight="semibold">PaceLLM</Text>
                          {subject && <Text weight="semibold">{subject}</Text>}
                          <Text>{body}</Text>
                          <HStack gap={2} wrap="wrap">
                            <Button size="sm" label="Ask for more" />
                            {shownAlert.via === 'Slack DM' && <Button size="sm" label="View my usage" />}
                          </HStack>
                        </VStack>
                      </HStack>
                    </VStack>
                  </Card>
                  </TwoColumns>
                )}
              </FormSection>

              {isNarrow && (
                <VStack role="region" aria-label="Budget impact">
                  {impactPanel}
                </VStack>
              )}

              {mode === 'edit' && (
                <Text type="supporting" color="secondary">
                  Changes up to {usd(SIGN_OFF_ABOVE)} a month save right away. Larger ones need finance sign-off.
                </Text>
              )}
            </VStack>
          </LayoutContent>
        }
        // Stays in place while the form scrolls. The space to its left and under it is the same 24 px.
        // When the middle pane is too narrow for both, Budget impact moves under the form instead.
        end={
          isNarrow ? undefined : (
            <LayoutPanel label="Budget impact" role="region" width={420} padding={0}>
              <VStack height="100%" paddingBlockEnd={6} paddingInlineEnd={6}>
                {impactPanel}
              </VStack>
            </LayoutPanel>
          )
        }
      />
      <AddAlertDialog
        key={alertDialog.key}
        isOpen={alertDialog.isOpen}
        onClose={() => setAlertDialog(d => ({...d, isOpen: false}))}
        onSave={saveAlert}
        limit={draft.limit}
        taken={draft.alerts.map(a => a.percent).filter(p => p !== alertDialog.editing?.percent)}
        standard={standard}
        initial={alertDialog.editing}
        draft={draft}
        suggested={suggestedPeople(budgets)}
      />
      <DeleteRequestDialog
        key={`delete-${deleteDialog.key}`}
        budget={original ?? null}
        isOpen={deleteDialog.isOpen}
        onClose={() => setDeleteDialog(d => ({...d, isOpen: false}))}
        onSent={leave}
      />
    </>
  );
}

// Two of the form's columns wide, so the right edge lines up with Applies to. Used by Monthly limit and the alerts (Dave, 2026-12-01).
function TwoColumns({children}: {children: ReactNode}) {
  return (
    <Grid columns={{minWidth: 240}} gap={4}>
      <GridSpan columns={2}>{children}</GridSpan>
    </Grid>
  );
}

// What a hard cap does, in plain words with one example (Eyal, 2026-12-06).
function HardCapHelp() {
  return (
    <VStack gap={2}>
      <Text weight="semibold" color="inherit">
        A limit other groups can&apos;t raise
      </Text>
      <Text color="inherit">
        Someone in several groups usually gets the highest group budget. A hard cap holds even if another group gives
        more.
      </Text>
      <Text color="inherit">Example: Omri is in Contractors ($30 hard cap) and Engineering ($150). Omri gets $30.</Text>
      <Text color="inherit">Two hard caps: the lower one wins. Only an override for one person can raise it.</Text>
    </VStack>
  );
}
