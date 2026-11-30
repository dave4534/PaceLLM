'use client';

// Phosphor icons, fill weight, shaped so Astryx's Icon can size and colour them.
import type {ComponentType, SVGProps} from 'react';
import type {Icon as PhosphorIcon} from '@phosphor-icons/react';
import {
  ChartPieSlice,
  Wallet,
  Cube,
  Plugs,
  ListMagnifyingGlass,
  UsersThree,
  Key,
  GearSix,
  MagnifyingGlass,
  Plus,
  Sparkle,
  Buildings,
  User,
  Robot,
} from '@phosphor-icons/react';

function fill(Glyph: PhosphorIcon): ComponentType<SVGProps<SVGSVGElement>> {
  const Filled = (props: SVGProps<SVGSVGElement>) => (
    <Glyph weight="fill" {...(props as object)} />
  );
  Filled.displayName = `Fill(${Glyph.displayName ?? 'Icon'})`;
  return Filled;
}

export const OverviewIcon = fill(ChartPieSlice);
export const BudgetsIcon = fill(Wallet);
export const ModelsIcon = fill(Cube);
export const ProvidersIcon = fill(Plugs);
export const LogsIcon = fill(ListMagnifyingGlass);
export const PeopleIcon = fill(UsersThree);
export const KeyIcon = fill(Key);
export const SettingsIcon = fill(GearSix);
export const SearchIcon = fill(MagnifyingGlass);
export const PlusIcon = fill(Plus);
export const SparkleIcon = fill(Sparkle);
export const OrgIcon = fill(Buildings);
export const PersonIcon = fill(User);
export const AgentIcon = fill(Robot);
