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
import {Token} from '@astryxdesign/core/Token';
import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {TabList, Tab} from '@astryxdesign/core/TabList';
import {useUi, type CheatTab} from '@/lib/ui';
import {percent, usd} from '@/lib/format';
import {EntityAvatar} from '@/components/EntityAvatar';
import {Consumed} from './parts';
import {ORDER} from './PersonDetail';
import {
  ActionIcon,
  AllAtOnceIcon,
  BlocksFirstIcon,
  ChevronIcon,
  EffectiveIcon,
  HardCapIcon,
  HighestIcon,
  OrderIcon,
  OrgIcon,
  OverrideIcon,
  PeopleIcon,
  PerUserIcon,
  PersonIcon,
} from '../icons';

type Glyph = ComponentType<SVGProps<SVGSVGElement>>;

// One row per term: the term in a word or two, and up to 10 words on how it works in Pace.
export const GLOSSARY: {icon: Glyph; term: string; text: string}[] = [
  {icon: EffectiveIcon, term: 'Effective budget', text: 'What limits a person now: own limit plus shared budgets.'},
  {icon: PersonIcon, term: 'Own limit', text: "A person's per-user limit. Only one applies at a time."},
  {icon: OrderIcon, term: 'Priority order', text: 'Override, then hard cap, then highest group, then org default.'},
  {icon: OverrideIcon, term: 'Override', text: 'A limit set on one person. It beats every group.'},
  {icon: HardCapIcon, term: 'Hard cap', text: 'A group limit no other group can raise. Lowest wins.'},
  {icon: PerUserIcon, term: 'Per user', text: 'Each person in the group gets their own allowance.'},
  {icon: HighestIcon, term: 'Highest group', text: 'In several groups, the highest per-user limit applies.'},
  {icon: OrgIcon, term: 'Org default', text: 'The fallback limit for anyone with no other limit.'},
  {icon: PeopleIcon, term: 'Shared', text: 'One allowance the whole group spends together.'},
  {icon: AllAtOnceIcon, term: 'Counts everywhere', text: "Usage counts toward all of a person's shared budgets."},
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

// ---- Limit breakdown: an abstract person, laid out like the person page ----

// One example person in Group A and Group B. Illustration only, not product data.
const USED = 200;
type Own = {id: string; name: string; tag: string; limit: number; action: 'Monitor' | 'Block'; kind: 'group' | 'org'; applies: boolean};
const OWN: Own[] = [
  {id: 'cheat-group-a', name: 'Group A', tag: 'Group', limit: 500, action: 'Monitor', kind: 'group', applies: true},
  {id: 'cheat-group-b', name: 'Group B', tag: 'Group', limit: 300, action: 'Block', kind: 'group', applies: false},
  {id: 'org', name: 'Org default', tag: 'Default', limit: 400, action: 'Block', kind: 'org', applies: false},
];
type Shared = {id: string; name: string; consumed: number; limit: number; action: 'Monitor' | 'Block'; first: boolean};
const SHARED: Shared[] = [
  {id: 'cheat-group-a', name: 'Group A · Shared', consumed: 2200, limit: 4000, action: 'Monitor', first: false},
  {id: 'cheat-group-b', name: 'Group B · Shared', consumed: 1700, limit: 2000, action: 'Block', first: true},
];
const WINNER = OWN.find(o => o.applies)!;

function Section({title, subtitle, how, children}: {title: string; subtitle: string; how: string; children: ReactNode}) {
  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={3}>{title}</Heading>
        <Text color="secondary">{subtitle}</Text>
      </VStack>
      {children}
      <Card variant="blue" padding={3}>
        <Text>{how}</Text>
      </Card>
    </VStack>
  );
}

function Row({avatar, name, tags, bar}: {avatar: ReactNode; name: ReactNode; tags?: ReactNode; bar: ReactNode}) {
  return (
    <HStack gap={3} vAlign="start">
      {avatar}
      <StackItem size="fill">
        <VStack gap={1}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            {name}
            {tags}
          </HStack>
          {bar}
        </VStack>
      </StackItem>
    </HStack>
  );
}

function Breakdown() {
  const winnerPercent = percent(USED, WINNER.limit);
  return (
    <VStack gap={6}>
      <Text color="secondary">
        How to read a person&apos;s details. An example person in Group A and Group B, both with their own and a shared budget.
      </Text>

      <Section
        title="Effective budget"
        subtitle="What limits this person now"
        how="The amount comes from the one own limit that applies. Here, Group A's."
      >
        <Card>
          <VStack gap={3}>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Text type="display-3" hasTabularNumbers>
                {usd(WINNER.limit)}
              </Text>
              <Text color="secondary">per month · {WINNER.action}</Text>
            </HStack>
            <Consumed
              name="Example effective budget"
              percent={winnerPercent}
              caption={`${usd(USED)} of ${usd(WINNER.limit)} consumed · From ${WINNER.name}`}
            />
          </VStack>
        </Card>
      </Section>

      <Section
        title="Own limit"
        subtitle="Only one applies"
        how="The priority order picks one. Group limits come third, so the highest group, Group A, wins. The rest are replaced."
      >
        <HStack gap={1} vAlign="center" wrap="wrap">
          {ORDER.map((label, i) => (
            <HStack key={label} gap={1} vAlign="center">
              <Token
                size="sm"
                color={i === 2 ? 'blue' : 'default'}
                label={`${i + 1} ${label}`}
                description={i === 2 ? 'This level applies' : undefined}
              />
              {i < ORDER.length - 1 && <Icon icon={ChevronIcon} size="xsm" color="tertiary" />}
            </HStack>
          ))}
        </HStack>
        <VStack gap={4}>
          {OWN.map(o => (
            <Row
              key={o.name}
              avatar={<EntityAvatar id={o.id} kind={o.kind} name={o.name} />}
              name={
                <Text weight={o.applies ? 'semibold' : 'normal'} color={o.applies ? 'primary' : 'secondary'}>
                  {o.name}
                </Text>
              }
              tags={
                <>
                  <Token size="sm" label={o.tag} />
                  {!o.applies && (
                    <Text type="supporting" color="secondary">
                      Replaced by {WINNER.name}
                    </Text>
                  )}
                </>
              }
              bar={
                <Consumed
                  name={o.name}
                  percent={percent(USED, o.limit)}
                  caption={`${usd(USED)} / ${usd(o.limit)} · ${o.action} at limit`}
                />
              }
            />
          ))}
        </VStack>
      </Section>

      <Section
        title="Shared budgets"
        subtitle="All apply at once"
        how="This person's usage counts toward both, on top of the own limit. Each stops at its own limit, so Group B's may block first."
      >
        <VStack gap={4}>
          {SHARED.map(s => (
            <Row
              key={s.name}
              avatar={<EntityAvatar id={s.id} kind="group" name={s.name} />}
              name={<Text weight="semibold">{s.name}</Text>}
              tags={
                <>
                  <Token size="sm" label="Shared" />
                  {s.first && <Token size="sm" color="red" label="Blocks first" />}
                </>
              }
              bar={
                <Consumed
                  name={s.name}
                  percent={percent(s.consumed, s.limit)}
                  caption={`${usd(s.consumed)} / ${usd(s.limit)} · ${s.action} at limit`}
                />
              }
            />
          ))}
        </VStack>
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
