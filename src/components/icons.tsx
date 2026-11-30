'use client';

// Phosphor icons, shaped so Astryx's Icon can size and colour them.
// Fill weight everywhere, except the menu: regular, with the fill version on the selected item.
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
  DotsThree,
  Info,
  ArrowsClockwise,
  TrendDown,
  Warning,
  SlackLogo,
  CaretRight,
  Gauge,
  CalendarBlank,
  Bell,
  ClockCounterClockwise,
  ShieldWarning,
  Copy,
  Check,
  ArrowCounterClockwise,
  Microphone,
  MicrophoneSlash,
  UserSound,
  Stop,
  X,
} from '@phosphor-icons/react';

function fill(Glyph: PhosphorIcon): ComponentType<SVGProps<SVGSVGElement>> {
  const Filled = (props: SVGProps<SVGSVGElement>) => (
    <Glyph weight="fill" {...(props as object)} />
  );
  Filled.displayName = `Fill(${Glyph.displayName ?? 'Icon'})`;
  return Filled;
}

function regular(Glyph: PhosphorIcon): ComponentType<SVGProps<SVGSVGElement>> {
  const Regular = (props: SVGProps<SVGSVGElement>) => (
    <Glyph weight="regular" {...(props as object)} />
  );
  Regular.displayName = `Regular(${Glyph.displayName ?? 'Icon'})`;
  return Regular;
}

// Menu icons: regular, and fill when selected.
export const nav = {
  overview: {icon: regular(ChartPieSlice), selected: fill(ChartPieSlice)},
  budgets: {icon: regular(Wallet), selected: fill(Wallet)},
  models: {icon: regular(Cube), selected: fill(Cube)},
  providers: {icon: regular(Plugs), selected: fill(Plugs)},
  logs: {icon: regular(ListMagnifyingGlass), selected: fill(ListMagnifyingGlass)},
  people: {icon: regular(UsersThree), selected: fill(UsersThree)},
  keys: {icon: regular(Key), selected: fill(Key)},
  settings: {icon: regular(GearSix), selected: fill(GearSix)},
};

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
export const MoreIcon = fill(DotsThree);
export const InfoIcon = fill(Info);
export const RepeatIcon = fill(ArrowsClockwise);
export const TrendDownIcon = fill(TrendDown);
export const WarningIcon = fill(Warning);
export const SlackIcon = fill(SlackLogo);
export const ChevronIcon = fill(CaretRight);
export const GaugeIcon = fill(Gauge);
export const CalendarIcon = fill(CalendarBlank);
export const BellIcon = fill(Bell);
export const HistoryIcon = fill(ClockCounterClockwise);
export const ShieldIcon = fill(ShieldWarning);
export const CopyIcon = fill(Copy);
export const CheckIcon = fill(Check);
export const RetryIcon = fill(ArrowCounterClockwise);
export const MicIcon = fill(Microphone);
export const MicOffIcon = fill(MicrophoneSlash);
export const WaveIcon = fill(UserSound);
export const StopIcon = fill(Stop);
export const CloseIcon = fill(X);
