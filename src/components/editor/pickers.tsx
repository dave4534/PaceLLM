'use client';

import type {ComponentProps} from 'react';
import {Item} from '@astryxdesign/core/Item';
import {Tokenizer} from '@astryxdesign/core/Tokenizer';
import type {SearchableItem} from '@astryxdesign/core/Typeahead';
import {agentOwnerName, agents, groups, membersOf, people} from '@/lib/data';
import type {Target} from '@/lib/draft';
import {EntityAvatar} from '../EntityAvatar';

// One choice in Applies to, or in an alert's recipients: a group, a person, an agent or a role.
export type PickItem = SearchableItem<{kind: Target['kind'] | 'role'; ref: string; sub: string}>;

export function groupItem(id: string): PickItem {
  const g = groups.get(id)!;
  return {id: `group:${id}`, label: g.name, auxiliaryData: {kind: 'group', ref: id, sub: `Group · ${membersOf(id).length.toLocaleString('en-US')} people`}};
}
export function personItem(id: string): PickItem {
  const p = people.get(id)!;
  return {id: `person:${id}`, label: p.name, auxiliaryData: {kind: 'person', ref: id, sub: `Person · ${p.title}`}};
}
export function agentItem(id: string): PickItem {
  const a = agents.get(id)!;
  return {id: `agent:${id}`, label: a.name, auxiliaryData: {kind: 'agent', ref: id, sub: `Agent · ${agentOwnerName(id) || 'No owner'}`}};
}
export const activePeople = () => [...people.values()].filter(p => p.status !== 'deactivated').map(p => p.id);

// Matches the start of any word, so "da" finds Data science and Daniel Levi.
export function matches(label: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const l = label.toLowerCase();
  return l.startsWith(q) || l.includes(` ${q}`);
}

// A search result: avatar left of the name, with what it is under it (CLAUDE.md, Search results).
export function PickRow({item}: {item: PickItem}) {
  const d = item.auxiliaryData!;
  return (
    <Item
      startContent={<EntityAvatar id={d.ref} name={item.label} kind={d.kind === 'agent' ? 'agent' : undefined} size={24} />}
      label={item.label}
      description={d.sub}
    />
  );
}


// The one Tokenizer every picker in the product uses (Applies to, alert Recipients). It shows its choices on focus,
// with an avatar left of each name. Spacing around the chips lives in the theme (`tokenizer`), so every instance matches.
// `npm run check` fails if a screen imports Astryx's Tokenizer directly.
export function PickTokenizer(props: Omit<ComponentProps<typeof Tokenizer<PickItem>>, 'renderItem' | 'hasEntriesOnFocus' | 'minQueryLength'>) {
  return <Tokenizer<PickItem> hasEntriesOnFocus minQueryLength={0} maxMenuItems={12} emptySearchText="No one by that name" {...props} renderItem={item => <PickRow item={item} />} />;
}
