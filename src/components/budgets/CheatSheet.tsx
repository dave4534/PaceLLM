'use client';

// The cheat sheet on Budgets (Dave, 2026-12-01): a glossary of the budget terms, and a sketch of how
// to read a person's details. Wording matches the person page (PersonDetail) and the language guidelines.
import type {ComponentType, ReactNode, SVGProps} from 'react';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {TabList, Tab} from '@astryxdesign/core/TabList';
import {useUi, type CheatTab} from '@/lib/ui';
import {percent, usd} from '@/lib/format';
import {EntityAvatar} from '@/components/EntityAvatar';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {usageVariant} from '@/lib/status-colors';
import {
  ActionIcon,
  BlocksFirstIcon,
  EffectiveIcon,
  HardCapIcon,
  HighestIcon,
  OrderIcon,
  OrgIcon,
  OverrideIcon,
  PeopleIcon,
  PerUserIcon,
} from '../icons';

type Glyph = ComponentType<SVGProps<SVGSVGElement>>;

// One row per term: the term in a word or two, and up to 10 words on how it works in Pace.
export const GLOSSARY: {icon: Glyph; term: string; text: string}[] = [
  {icon: EffectiveIcon, term: 'Effective budget', text: "A person's limit now: per-user limit plus shared budgets."},
  {icon: PerUserIcon, term: 'Per-user limit', text: 'Each person gets their own allowance. Only one applies.'},
  {icon: OrderIcon, term: 'Priority order', text: 'Override, then hard cap, then highest group, then org default.'},
  {icon: OverrideIcon, term: 'Override', text: 'A limit set on one person. It beats every group.'},
  {icon: HardCapIcon, term: 'Hard cap', text: 'A group limit no other group can raise. Lowest wins.'},
  {icon: HighestIcon, term: 'Highest group', text: 'In several groups, the highest per-user limit applies.'},
  {icon: OrgIcon, term: 'Org default', text: 'The fallback limit for anyone with no other limit.'},
  {icon: PeopleIcon, term: 'Shared', text: 'One allowance the whole group spends together.'},
  {icon: ActionIcon, term: 'Monitor or Block', text: 'At the limit: log it and continue, or stop requests.'},
  {icon: BlocksFirstIcon, term: 'Blocks first', text: 'The Block budget that will stop this person soonest.'},
];

function Glossary() {
  return (
    <List hasDividers density="spacious" edge="flush">
      {GLOSSARY.map(g => (
        <ListItem
          key={g.term}
          align="first-line"
          startContent={<Icon icon={g.icon} color="secondary" />}
          label={
            <Text type="large" weight="semibold">
              {g.term}
            </Text>
          }
          description={<Text color="secondary">{g.text}</Text>}
        />
      ))}
    </List>
  );
}

// ---- Limit breakdown: an abstract person, laid out like the person page (Dave, 2026-12-01) ----
// Only avatars and bars, with one blue note per section. Illustration only, not product data.

const USED = 200;
// Per-user limits: the same usage against each limit. The first row is the one that applies.
const OWN: {id: string; kind: 'group' | 'org'; limit: number}[] = [
  {id: 'cheat-group-a', kind: 'group', limit: 500},
  {id: 'cheat-y', kind: 'group', limit: 300},
  {id: 'cheat-org', kind: 'org', limit: 400},
];
const SHARED: {id: string; consumed: number; limit: number}[] = [
  {id: 'cheat-group-a', consumed: 2200, limit: 4000},
  {id: 'cheat-y', consumed: 1300, limit: 2000},
];

function Section({title, note, children}: {title: string; note: string; children: ReactNode}) {
  return (
    <VStack gap={3}>
      <Heading level={3}>{title}</Heading>
      <Card variant="gray" padding={3}>
        <Text>{note}</Text>
      </Card>
      {children}
    </VStack>
  );
}

// A replaced per-user limit is light gray (theme 'neutral'), so only the one that applies shows a usage colour (Dave, 2026-12-01).
// The one exception to the usage colour rule, for this illustration only.
function Bar({label, value, isReplaced = false}: {label: string; value: number; isReplaced?: boolean}) {
  return (
    <ProgressBar
      label={`${label}: ${value}% consumed${isReplaced ? ', replaced' : ''}`}
      isLabelHidden
      value={Math.min(value, 100)}
      variant={isReplaced ? 'neutral' : usageVariant(value)}
    />
  );
}

function BarRow({avatar, label, value, isReplaced}: {avatar: ReactNode; label: string; value: number; isReplaced?: boolean}) {
  return (
    <HStack gap={3} vAlign="center">
      {avatar}
      <StackItem size="fill">
        <Bar label={label} value={value} isReplaced={isReplaced} />
      </StackItem>
    </HStack>
  );
}

function Breakdown() {
  const winner = OWN[0];
  return (
    <VStack gap={6}>
      <Section title="Effective budget" note="This person's limit right now, set by the per-user limit that applies.">
        <Card>
          <VStack gap={3}>
            <Text type="display-3" hasTabularNumbers>
              {usd(winner.limit)}
            </Text>
            {/* The same row as the per-user limit that applies, so the two bars are the same width (Dave, 2026-12-02). */}
            <BarRow
              avatar={<EntityAvatar id={winner.id} kind={winner.kind} name="Effective budget" />}
              label="Example effective budget"
              value={percent(USED, winner.limit)}
            />
          </VStack>
        </Card>
      </Section>

      <Section title="Per-user limit" note="Only one applies. The priority order picks it, here the top one. The rest are replaced.">
        <Card>
          <VStack gap={4}>
            {OWN.map((o, i) => (
              <BarRow
                key={o.id}
                avatar={<EntityAvatar id={o.id} kind={o.kind} name={`Per-user limit ${i + 1}`} />}
                label={`Per-user limit ${i + 1}`}
                value={percent(USED, o.limit)}
                isReplaced={i > 0}
              />
            ))}
          </VStack>
        </Card>
      </Section>

      <Section title="Shared budgets" note="All apply at once. Usage counts toward each, and each stops at its own limit.">
        <Card>
          <VStack gap={4}>
            {SHARED.map((s, i) => (
              <BarRow
                key={s.id}
                avatar={<EntityAvatar id={s.id} kind="group" name={`Shared budget ${i + 1}`} />}
                label={`Shared budget ${i + 1}`}
                value={percent(s.consumed, s.limit)}
              />
            ))}
          </VStack>
        </Card>
      </Section>
    </VStack>
  );
}

export function CheatSheet() {
  const {cheatSheet, setCheatSheet} = useUi();
  const tab: CheatTab = cheatSheet ?? 'glossary';
  return (
    <Dialog isOpen={cheatSheet !== null} onOpenChange={open => !open && setCheatSheet(null)} width={640} maxHeight="85dvh">
      <Layout
        header={
          <VStack>
            <DialogHeader title="Cheat sheet" subtitle="How budgets work in Pace" onOpenChange={() => setCheatSheet(null)} hasDivider={false} />
            <TabList value={tab} onChange={v => setCheatSheet(v as CheatTab)} hasDivider>
              <Tab value="glossary" label="Glossary" />
              <Tab value="breakdown" label="Limit breakdown" />
            </TabList>
          </VStack>
        }
        content={<LayoutContent>{tab === 'glossary' ? <Glossary /> : <Breakdown />}</LayoutContent>}
      />
    </Dialog>
  );
}
