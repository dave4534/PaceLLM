'use client';

// Search (Dave, 2026-12-01; in the left menu under the logo since 2026-12-07). Clicking it or pressing ⌘K opens a
// command palette that finds a budget, a person or a group.
import {useEffect, useMemo, useState} from 'react';
import {usePathname, useRouter} from 'next/navigation';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {CommandPalette, CommandPaletteInput} from '@astryxdesign/core/CommandPalette';
import {createStaticSource, type SearchableItem} from '@astryxdesign/core/Typeahead';
import {groups, people} from '@/lib/data';
import {usd} from '@/lib/format';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {EntityAvatar} from '@/components/EntityAvatar';
import {BudgetsIcon} from '../icons';

type Kind = 'budget' | 'person' | 'group';
type Entry = SearchableItem<{kind: Kind; ref: string; sub: string}>;

export function HeaderSearch() {
  const ui = useUi();
  const path = usePathname();
  const router = useRouter();
  const {budgets} = useBudgets();
  const [isOpen, setOpen] = useState(false);
  const [keyboard, setKeyboard] = useState(false);

  // ⌘K (Ctrl+K on Windows) opens it from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const source = useMemo(() => {
    const entries: Entry[] = [
      ...budgets.map(b => ({
        id: `b:${b.id}`,
        label: b.name,
        auxiliaryData: {kind: 'budget' as const, ref: b.id, sub: `Budget · ${usd(b.limitUsd)}${b.type === 'Per user' ? ' each' : ''}`},
      })),
      ...[...people.values()].map(p => ({
        id: `p:${p.id}`,
        label: p.name,
        auxiliaryData: {kind: 'person' as const, ref: p.id, sub: `Person · ${p.title}`},
      })),
      ...[...groups.values()].map(g => ({
        id: `g:${g.id}`,
        label: g.name,
        auxiliaryData: {kind: 'group' as const, ref: g.id, sub: 'Group'},
      })),
    ];
    return createStaticSource(entries);
  }, [budgets]);

  const choose = (id: string) => {
    setOpen(false);
    if (id.startsWith('b:')) ui.openBudget(id.slice(2));
    else if (id.startsWith('p:')) ui.openPerson(id.slice(2));
    // A group has no panel of its own: show its budgets and people in the list instead.
    else if (id.startsWith('g:')) {
      ui.setFilters({query: groups.get(id.slice(2))?.name ?? ''});
      if (path !== '/budgets') router.push('/budgets');
    }
  };

  return (
    <>
      {/* The field only opens the palette: a click, typing or ⌘K hands over to the palette's own input. Not on focus:
          closing the palette puts focus back here, which would open it again (Dave, 2026-12-01). */}
      {/* Boxed like the other search fields (TextInput): same border, corner and white fill, from tokens.
          It behaves like a button, as in Notion (Dave, 2026-12-02): a hover tint and a pointer, never a typing cursor (globals.css). */}
      <VStack
        // A click opens the palette without focusing the field first, so its keyboard focus ring never flashes.
        onMouseDown={e => e.preventDefault()}
        onClick={() => setOpen(true)}
        // The ring shows only after Tab, in every browser (Safari rings a clicked text field otherwise).
        onKeyUp={e => e.key === 'Tab' && setKeyboard(true)}
        onBlur={() => setKeyboard(false)}
        data-keyboard={keyboard}
        height={32}
        width="100%"
        className="pace-header-search"
        vAlign="center"
        style={{
          border: '1px solid var(--color-border-emphasized)',
          borderRadius: 'var(--radius-element)',
          backgroundColor: 'var(--color-background-surface)',
          overflow: 'hidden',
        }}
      >
        <CommandPaletteInput
          label="Search budgets, people, groups"
          placeholder="Search"
          hasAutoFocus={false}
          value=""
          onValueChange={() => setOpen(true)}
          endContent={
            // Two flat key boxes like Dave's reference: a thin border, no raised shadow (Kbd looks raised).
            <HStack gap={1} aria-label="Command K">
              {['⌘', 'K'].map(key => (
                <Text
                  key={key}
                  color="secondary"
                  aria-hidden
                  style={{
                    border: '1px solid var(--color-border-emphasized)',
                    borderRadius: 'var(--radius-inner)',
                    // A fixed square so ⌘ and K are exactly the same size.
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxSizing: 'border-box',
                    width: 'var(--spacing-5)',
                    height: 'var(--spacing-5)',
                  }}
                >
                  {key}
                </Text>
              ))}
            </HStack>
          }
        />
      </VStack>
      <CommandPalette
        isOpen={isOpen}
        onOpenChange={open => {
          setOpen(open);
          // Closing puts focus back on the field, which would ring it. Dave wants no ring after Escape or an
          // outside click (2026-12-01), so let go of focus once the palette has handed it back.
          if (!open) setTimeout(() => (document.activeElement as HTMLElement | null)?.blur(), 0);
        }}
        searchSource={source}
        label="Search budgets, people, groups"
        value=""
        onValueChange={choose}
        input={<CommandPaletteInput label="Search budgets, people, groups" placeholder="Search budgets, people, groups" />}
        emptyBootstrapText="Type a budget, person or group"
        renderItem={(item: Entry) => {
          const d = item.auxiliaryData!;
          return (
            <HStack gap={2} vAlign="center">
              {d.kind === 'person' || d.kind === 'group' ? (
                <EntityAvatar id={d.ref} name={item.label} />
              ) : (
                <Icon icon={BudgetsIcon} />
              )}
              <Text>{item.label}</Text>
              <Text color="secondary">{d.sub}</Text>
            </HStack>
          );
        }}
      />
    </>
  );
}
